package com.juzetemusichub.playback

import android.app.Notification
import android.content.Context
import android.media.AudioAttributes
import android.os.Handler
import android.os.Looper
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import com.juzetemusichub.playback.contract.PlayerStateDto
import com.juzetemusichub.playback.domain.EqSettings
import com.juzetemusichub.playback.domain.QueueState
import com.juzetemusichub.playback.domain.TrackItem
import com.juzetemusichub.playback.domain.TrimRules
import com.juzetemusichub.playback.persistence.PlayerStateStore
import com.juzetemusichub.playback.persistence.SharedPrefsPlayerStateStore
import com.juzetemusichub.playback.platform.AudioFocusController
import com.juzetemusichub.playback.platform.MediaPlayerAdapter
import com.juzetemusichub.playback.platform.MediaSessionController
import com.juzetemusichub.playback.platform.NotificationController

/**
 * Thin facade over playback: owns the lifecycle, wires the pure [QueueState] and [TrimRules] to the
 * platform controllers, and exposes the React bridge payloads.
 *
 * Deliberately built on platform APIs only (MediaPlayer, MediaSession, Notification.MediaStyle):
 * the third-party React Native players we tried do not work with this React Native version, and the
 * equalizer needs direct access to the audio session anyway.
 */
object PlayerEngine {

  private const val CHANNEL_ID = "playback"

  /** Shared with `PlaybackService.startForeground` and the notification controller. */
  const val NOTIFICATION_ID = 4711
  private const val DUCK_VOLUME = 0.2f
  private const val TRIM_POLL_MS = 250L
  private const val POSITION_EVENT_MS = 700L
  private const val PREVIEW_EVENT_MS = 150L

  private var context: Context? = null
  private val queue = QueueState()

  private var media: MediaPlayerAdapter? = null
  private var focus: AudioFocusController? = null
  private var session: MediaSessionController? = null
  private var notifications: NotificationController? = null
  private var store: PlayerStateStore? = null

  private val attributes: AudioAttributes = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_MEDIA)
    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
    .build()

  private val trimHandler = Handler(Looper.getMainLooper())

  /** True while the track editor auditions a track beyond its normal trim window. */
  private var previewing = false

  /**
   * MediaPlayer has no "stop at", so the trim end is enforced by watching the position. Polling every
   * quarter second is cheap and lands within a perceptible-but-small window of the chosen point.
   */
  private val trimWatchdog = object : Runnable {
    override fun run() {
      if (previewing) return
      val track = queue.current() ?: return
      if (track.trimEndMs > 0 && positionMs() >= track.trimEndMs) {
        next()
        return
      }
      if (isPlaying()) trimHandler.postDelayed(this, TRIM_POLL_MS)
    }
  }

  /**
   * While playing, pushes a state event periodically so the UI position advances without the JS
   * side polling. The player itself is the source of truth; this is only a wake-up signal.
   */
  private val heartbeat = object : Runnable {
    override fun run() {
      if (!isPlaying()) return
      notifyChanged()
      trimHandler.postDelayed(this, if (previewing) PREVIEW_EVENT_MS else POSITION_EVENT_MS)
    }
  }

  /** Set by the bridge module; used to push state changes to JS instead of polling in UI. */
  var onChanged: (() -> Unit)? = null

  val currentIndex: Int get() = queue.currentIndex

  fun attach(context: Context) {
    if (this.context === context && media != null) return
    this.context = context.applicationContext
    val ctx = this.context ?: return

    store = store ?: SharedPrefsPlayerStateStore(ctx)
    session = session ?: MediaSessionController(
      handlePlay = { play() },
      handlePause = { pause() },
      handleNext = { next() },
      handlePrevious = { previous() },
      handleSeek = { seekTo(it.toInt()) },
      handleStop = { stop() },
    ).also { it.attach(ctx) }
    media = media ?: MediaPlayerAdapter(
      onCompletion = {
        if (previewing) {
          // Auditioning the end of the file must not silently advance to the next track.
          pausePlayback()
          notifyChanged()
        } else {
          next()
        }
      },
    )
    focus = focus ?: AudioFocusController(
      isPlaying = { isPlaying() },
      onPause = { pausePlayback() },
      onResume = { play() },
      onDuck = { media?.setVolume(DUCK_VOLUME) },
      onUnduck = { media?.setVolume(1f) },
    )
    notifications = notifications ?: NotificationController(CHANNEL_ID, NOTIFICATION_ID)
  }

  fun setQueue(items: List<TrackItem>) {
    previewing = false
    queue.replaceAll(items)
    if (queue.isEmpty) {
      // An empty album must not leave the previous track sounding under a fresh queue.
      stop()
      return
    }
    prepareCurrent(autoplay = false)
    persist()
    notifyChanged()
  }

  /**
   * Replaces the album while keeping playback where it is: the currently sounding track is located
   * in the new list by path, so adding a track mid-playback neither restarts nor jumps.
   */
  fun syncQueue(items: List<TrackItem>) {
    previewing = false
    val result = queue.sync(items)
    if (result.currentFound) {
      val settings = queue.current()?.eq ?: EqSettings.DEFAULT
      if (media?.hasPlayer == true) media?.applyEq(settings)
      // A renamed track keeps sounding, but its lock-screen/notification metadata must change too.
      publishMetadata()
    } else if (!result.isEmpty) {
      prepareCurrent(autoplay = false)
    } else {
      stop()
    }
    updatePlaybackState()
    persist()
    notifyChanged()
  }

  fun prepareCurrent(
    autoplay: Boolean,
    startAtMs: Int = 0,
    respectTrimStart: Boolean = true,
  ) {
    val track = queue.current() ?: return
    media?.prepare(track, startAtMs, autoplay, respectTrimStart) {
      publishMetadata()
      if (autoplay) {
        startTrimWatchdog()
        startHeartbeat()
      }
      updatePlaybackState()
      notifyChanged()
    }
  }

  // MARK: - Playback

  fun play() {
    if (media?.hasPlayer != true) {
      if (!queue.isEmpty) prepareCurrent(autoplay = true, respectTrimStart = !previewing)
      return
    }
    val ctx = context ?: return
    if (focus?.request(ctx, attributes) != true) {
      // Another app owns the speakers right now; stay paused instead of stacking two streams.
      return
    }
    media?.play()
    updatePlaybackState()
    persist()
    startTrimWatchdog()
    startHeartbeat()
    notifyChanged()
  }

  /**
   * Selects a queue entry, asks for focus and starts it once prepared. Preferred over
   * `restoreAt`+`play` when a tap must start audio: calling `start()` before `onPrepared` puts
   * MediaPlayer into an error state (-38) and the track would silently stay paused.
   */
  fun playAt(index: Int, positionMs: Int = 0) {
    if (queue.isEmpty) return
    val ctx = context ?: return
    if (!queue.select(index)) return
    previewing = false
    val focused = focus?.request(ctx, attributes) != false
    prepareCurrent(autoplay = focused, startAtMs = positionMs)
    persist()
    notifyChanged()
  }

  /**
   * Audition mode for the trim editor. Unlike [playAt], it ignores trim start/end so any part of
   * the file can be heard; exiting preview restores the normal trim window.
   */
  fun previewAt(index: Int, positionMs: Int): Boolean {
    if (queue.isEmpty) return false
    val ctx = context ?: return false
    val wasCurrent = queue.currentIndex == index
    val alreadyPreviewing = previewing
    if (!queue.select(index)) return false
    previewing = true
    trimHandler.removeCallbacks(trimWatchdog)
    val track = queue.current() ?: return false
    val total = totalDuration(track)
    val target = if (total > 0) positionMs.coerceIn(0, total) else positionMs.coerceAtLeast(0)
    val focused = focus?.request(ctx, attributes) != false
    if (alreadyPreviewing && wasCurrent && media?.hasPlayer == true) {
      media?.seekTo(target)
      if (focused) media?.play()
      startHeartbeat()
    } else {
      prepareCurrent(autoplay = focused, startAtMs = target, respectTrimStart = false)
    }
    updatePlaybackState()
    persist()
    notifyChanged()
    return true
  }

  fun endPreview(): Boolean {
    if (!previewing) return false
    previewing = false
    val track = queue.current()
    if (track != null) {
      val total = totalDuration(track)
      if (total > 0) {
        val start = track.trimStartMs.coerceIn(0, total)
        val end = (if (track.trimEndMs > 0) track.trimEndMs else total).coerceIn(start, total)
        val position = positionMs()
        if (position < start || position >= end) {
          media?.seekTo(start)
        }
        trimHandler.removeCallbacks(trimWatchdog)
        if (isPlaying()) trimHandler.post(trimWatchdog)
      }
    }
    updatePlaybackState()
    persist()
    notifyChanged()
    return true
  }

  fun pause() {
    pausePlayback()
    // An explicit pause is not a focus loss: the next play() asks for focus again.
    focus?.abandon()
    notifyChanged()
  }

  /** Stops the sound without touching the focus request; used when the focus itself is gone. */
  private fun pausePlayback() {
    stopHeartbeat()
    trimHandler.removeCallbacks(trimWatchdog)
    media?.pause()
    updatePlaybackState()
    persist()
  }

  fun next() {
    if (queue.isEmpty) return
    previewing = false
    queue.next()
    prepareCurrent(autoplay = true)
    persist()
    notifyChanged()
  }

  fun previous() {
    if (queue.isEmpty) return
    previewing = false
    queue.previous()
    prepareCurrent(autoplay = true)
    persist()
    notifyChanged()
  }

  /** Removes a track from the album, keeping the sounding one sounding. */
  fun removeTrack(index: Int): Boolean {
    val wasPlaying = isPlaying()
    previewing = false
    val result = queue.removeAt(index)
    if (!result.removed) return false

    if (result.isEmpty) {
      stop()
      return true
    }

    if (result.wasCurrent) {
      prepareCurrent(autoplay = wasPlaying)
    } else {
      updatePlaybackState()
      notifyChanged()
    }
    persist()
    return true
  }

  /** Moves the queue entry at [from] to [to] without touching what is currently sounding. */
  fun move(from: Int, to: Int) {
    val result = queue.move(from, to)
    if (!result.moved) return
    updatePlaybackState()
    persist()
    notifyChanged()
  }

  /** Seeks inside the playback window of the current track; preview may seek anywhere in it. */
  fun seek(positionMs: Int) {
    val track = queue.current() ?: return
    val total = totalDuration(track)
    if (total <= 0) return
    if (previewing) {
      seekTo(positionMs.coerceIn(0, total))
      return
    }
    val start = track.trimStartMs.coerceIn(0, total)
    val end = (if (track.trimEndMs > 0) track.trimEndMs else total).coerceIn(start, total)
    seekTo(positionMs.coerceIn(start, end))
  }

  private fun seekTo(positionMs: Int) {
    media?.seekTo(positionMs)
    updatePlaybackState()
    persist()
    notifyChanged()
  }

  fun stop() {
    previewing = false
    stopHeartbeat()
    trimHandler.removeCallbacks(trimWatchdog)
    media?.release()
    focus?.abandon()
    updatePlaybackState()
    persist()
    notifyChanged()
  }

  fun isPlaying(): Boolean = media?.isPlaying == true

  fun positionMs(): Int = media?.positionMs() ?: 0

  fun stateMap(): WritableMap {
    val track = queue.current()
    val state = PlayerStateDto(
      index = queue.currentIndex,
      title = track?.title ?: "",
      isPlaying = isPlaying(),
      positionMs = positionMs().toDouble(),
      queueSize = queue.size,
      trimStartMs = track?.trimStartMs ?: 0,
      trimEndMs = track?.trimEndMs ?: 0,
      effectiveDurationMs = effectiveDurationMs(track),
    )
    return Arguments.createMap().apply {
      putInt("index", state.index)
      putString("title", state.title)
      putBoolean("isPlaying", state.isPlaying)
      putDouble("positionMs", state.positionMs)
      putInt("queueSize", state.queueSize)
      putInt("trimStartMs", state.trimStartMs)
      putInt("trimEndMs", state.trimEndMs)
      putInt("effectiveDurationMs", state.effectiveDurationMs)
    }
  }

  private fun totalDuration(track: TrackItem?): Int {
    if (track == null) return 0
    return if (track.durationMs > 0) track.durationMs.toInt() else (media?.durationMs() ?: 0)
  }

  private fun effectiveDurationMs(track: TrackItem?): Int {
    if (track == null) return 0
    return TrimRules.effectiveDuration(track.trimStartMs, track.trimEndMs, totalDuration(track))
  }

  fun trimState(index: Int): WritableMap {
    val track = queue.get(index)
    val total = track?.durationMs?.toInt() ?: 0
    return Arguments.createMap().apply {
      putInt("index", index)
      putInt("startMs", track?.trimStartMs ?: 0)
      putInt("endMs", if ((track?.trimEndMs ?: 0) > 0) track!!.trimEndMs else total)
      putInt("durationMs", total)
      putInt("effectiveMs", effectiveDurationMs(track))
      putBoolean("isCurrent", index == queue.currentIndex)
    }
  }

  /**
   * Sets the playback window of one track. Non-destructive by design: the file is never rewritten, so
   * the change is instant, reversible, and costs no storage.
   */
  fun setTrim(index: Int, startRequest: Int?, endRequest: Int?): Boolean {
    val track = queue.get(index) ?: return false
    val total = if (track.durationMs > 0) track.durationMs.toInt() else (media?.durationMs() ?: 0)
    val window = TrimRules.clamp(
      startRequest = startRequest,
      endRequest = endRequest,
      currentStart = track.trimStartMs,
      currentEnd = track.trimEndMs,
      totalMs = total,
    ) ?: return false

    queue.setTrim(index, window.startMs, window.endMs)
    if (index == queue.currentIndex && !previewing) {
      media?.seekTo(window.startMs)
      trimHandler.removeCallbacks(trimWatchdog)
      if (isPlaying()) trimHandler.post(trimWatchdog)
    }
    updatePlaybackState()
    persist()
    notifyChanged()
    return true
  }

  // MARK: - Equalizer

  fun eqState(index: Int): WritableMap {
    val track = queue.get(index)
    val settings = track?.eq ?: EqSettings.DEFAULT
    return Arguments.createMap().apply {
      putInt("index", index)
      putBoolean("isCurrent", index == queue.currentIndex)
      putBoolean("available", media?.eqAvailable == true)
      putInt("bands", media?.bandCount ?: 0)
      putString("preset", settings.preset)
      putInt("low", settings.low)
      putInt("lowMid", settings.lowMid)
      putInt("mid", settings.mid)
      putInt("high", settings.high)
    }
  }

  /** Stores the settings on that track and, if it is the sounding one, applies them immediately. */
  fun setEq(
    index: Int,
    presetName: String?,
    low: Int?,
    lowMid: Int?,
    mid: Int?,
    high: Int?,
  ): Boolean {
    val track = queue.get(index) ?: return false
    val next = if (presetName != null) {
      EqSettings.preset(presetName)
    } else {
      EqSettings.custom(track.eq, low, lowMid, mid, high)
    }
    queue.setEq(index, next)
    if (index == queue.currentIndex) media?.applyEq(next)
    persist()
    notifyChanged()
    return true
  }

  fun queueArray(): WritableArray = Arguments.createArray().apply {
    queue.items().forEach { item ->
      pushMap(Arguments.createMap().apply {
        putString("path", item.path)
        putString("title", item.title)
        putDouble("durationMs", item.durationMs.toDouble())
        putString("eqPreset", item.eq.preset)
        putInt("eqLow", item.eq.low)
        putInt("eqLowMid", item.eq.lowMid)
        putInt("eqMid", item.eq.mid)
        putInt("eqHigh", item.eq.high)
        putInt("trimStartMs", item.trimStartMs)
        putInt("trimEndMs", item.trimEndMs)
      })
    }
  }

  /** Writes the queue, the index and the position so a fresh process can pick playback back up. */
  fun persist() {
    store?.persist(queue.items(), queue.currentIndex, positionMs())
  }

  /**
   * Loads the persisted album without starting playback: after a forced stop the user gets their
   * queue and position back, but audio does not surprise them from the speaker.
   */
  fun restore(): Boolean {
    val restored = store?.restore() ?: return false
    if (restored.queue.isEmpty()) return false
    queue.replaceAll(restored.queue, restored.index)
    prepareCurrent(autoplay = false, startAtMs = restored.positionMs)
    return true
  }

  /** Selects a stored index/position after JS loaded the album from SQLite. */
  fun restoreAt(index: Int, positionMs: Int): Boolean {
    if (!queue.select(index)) return false
    prepareCurrent(autoplay = false, startAtMs = positionMs)
    return true
  }

  private fun publishMetadata() {
    val track = queue.current() ?: return
    session?.publishMetadata(track.title, media?.durationMs()?.toLong() ?: 0L)
  }

  private fun updatePlaybackState() {
    session?.publishState(isPlaying(), positionMs().toLong())
    refreshNotification()
  }

  fun buildNotification(): Notification {
    val ctx = context ?: throw IllegalStateException("PlayerEngine is not attached")
    val controller = notifications ?: throw IllegalStateException("PlayerEngine is not attached")
    val track = queue.current()
    return controller.build(
      context = ctx,
      title = track?.title ?: "Ничего не играет",
      isPlaying = isPlaying(),
      token = session?.token,
    )
  }

  private fun refreshNotification() {
    val ctx = context ?: return
    val controller = notifications ?: return
    val track = queue.current()
    controller.refresh(
      context = ctx,
      title = track?.title ?: "Ничего не играет",
      isPlaying = isPlaying(),
      token = session?.token,
    )
  }

  private fun startTrimWatchdog() {
    trimHandler.removeCallbacks(trimWatchdog)
    trimHandler.post(trimWatchdog)
  }

  private fun startHeartbeat() {
    trimHandler.removeCallbacks(heartbeat)
    trimHandler.postDelayed(heartbeat, if (previewing) PREVIEW_EVENT_MS else POSITION_EVENT_MS)
  }

  private fun stopHeartbeat() {
    trimHandler.removeCallbacks(heartbeat)
  }

  private fun notifyChanged() {
    onChanged?.invoke()
  }
}
