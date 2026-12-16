package com.juzetemusichub.playback

import android.content.Intent
import android.os.Build
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.juzetemusichub.playback.domain.EqSettings
import com.juzetemusichub.playback.domain.TrackItem

class PlayerModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  init {
    // Push changes to JS instead of making the UI poll. The listener survives while the module is
    // alive; a destroyed React context simply ignores the event.
    PlayerEngine.onChanged = {
      try {
        reactApplicationContext.emitDeviceEvent("PlayerStateChanged")
      } catch (_: Throwable) {
      }
    }
  }

  override fun getName(): String = "Player"

  /** Hands the album to the engine and starts the foreground service that keeps it alive. */
  @ReactMethod
  fun setQueue(tracks: ReadableArray, promise: Promise) {
    try {
      PlayerEngine.attach(reactApplicationContext)
      PlayerEngine.setQueue(parseTracks(tracks))
      startPlaybackService()
      promise.resolve(PlayerEngine.stateMap())
    } catch (error: Throwable) {
      promise.reject("QUEUE_FAILED", error.message, error)
    }
  }

  /**
   * Replaces the album without disturbing playback: used when a track was imported while something
   * is already sounding.
   */
  @ReactMethod
  fun syncQueue(tracks: ReadableArray, promise: Promise) {
    try {
      PlayerEngine.attach(reactApplicationContext)
      PlayerEngine.syncQueue(parseTracks(tracks))
      promise.resolve(PlayerEngine.stateMap())
    } catch (error: Throwable) {
      promise.reject("QUEUE_FAILED", error.message, error)
    }
  }

  /**
   * Brings back the album saved by the previous process: queue, current track and position, but
   * paused. Returns null when there is nothing to restore.
   */
  @ReactMethod
  fun restore(promise: Promise) {
    try {
      PlayerEngine.attach(reactApplicationContext)
      val restored = PlayerEngine.restore()
      if (!restored) {
        promise.resolve(null)
        return
      }
      if (PlayerEngine.isPlaying().not()) {
        startPlaybackService()
      }
      val payload = Arguments.createMap().apply {
        putMap("state", PlayerEngine.stateMap())
        putArray("queue", PlayerEngine.queueArray())
      }
      promise.resolve(payload)
    } catch (error: Throwable) {
      promise.reject("RESTORE_FAILED", error.message, error)
    }
  }

  /** Playback window of one track, in milliseconds. */
  @ReactMethod
  fun getTrim(index: Int, promise: Promise) = guards(promise) { PlayerEngine.trimState(index) }

  /**
   * Omitted keys keep their current value; `endMs = 0` means "to the end of the file".
   */
  @ReactMethod
  fun setTrim(index: Int, options: ReadableMap, promise: Promise) {
    try {
      PlayerEngine.attach(reactApplicationContext)
      PlayerEngine.setTrim(
        index = index,
        startRequest = if (options.hasKey("startMs") && !options.isNull("startMs")) {
          options.getInt("startMs")
        } else {
          null
        },
        endRequest = if (options.hasKey("endMs") && !options.isNull("endMs")) {
          options.getInt("endMs")
        } else {
          null
        },
      )
      promise.resolve(PlayerEngine.trimState(index))
    } catch (error: Throwable) {
      promise.reject("TRIM_FAILED", error.message, error)
    }
  }

  /** One decoder for both `setQueue` and `syncQueue`: no field can be lost on one path only. */
  private fun parseTracks(tracks: ReadableArray): List<TrackItem> =
    (0 until tracks.size()).mapNotNull { index ->
      val entry = tracks.getMap(index) ?: return@mapNotNull null
      val path = entry.getString("path") ?: return@mapNotNull null
      TrackItem(
        path = path,
        title = entry.getString("title") ?: path.substringAfterLast('/'),
        durationMs = if (entry.hasKey("durationMs") && !entry.isNull("durationMs")) {
          entry.getDouble("durationMs").toLong()
        } else {
          0L
        },
        eq = EqSettings(
          preset = if (entry.hasKey("eqPreset")) entry.getString("eqPreset") ?: "flat" else "flat",
          low = if (entry.hasKey("eqLow")) entry.getInt("eqLow") else 0,
          lowMid = if (entry.hasKey("eqLowMid")) entry.getInt("eqLowMid") else 0,
          mid = if (entry.hasKey("eqMid")) entry.getInt("eqMid") else 0,
          high = if (entry.hasKey("eqHigh")) entry.getInt("eqHigh") else 0,
        ),
        trimStartMs = if (entry.hasKey("trimStartMs")) entry.getInt("trimStartMs") else 0,
        trimEndMs = if (entry.hasKey("trimEndMs")) entry.getInt("trimEndMs") else 0,
      )
    }

  @ReactMethod
  fun play(promise: Promise) = guards(promise) {
    startPlaybackService()
    PlayerEngine.play()
    PlayerEngine.stateMap()
  }

  @ReactMethod
  fun pause(promise: Promise) = guards(promise) {
    PlayerEngine.pause()
    PlayerEngine.stateMap()
  }

  @ReactMethod
  fun next(promise: Promise) = guards(promise) {
    PlayerEngine.next()
    PlayerEngine.stateMap()
  }

  @ReactMethod
  fun previous(promise: Promise) = guards(promise) {
    PlayerEngine.previous()
    PlayerEngine.stateMap()
  }

  @ReactMethod
  fun move(from: Int, to: Int, promise: Promise) = guards(promise) {
    PlayerEngine.move(from, to)
    PlayerEngine.stateMap()
  }

  /** Seeks inside the current track's playback window (trim-aware). */
  @ReactMethod
  fun seek(positionMs: Int, promise: Promise) = guards(promise) {
    PlayerEngine.seek(positionMs)
    PlayerEngine.stateMap()
  }

  @ReactMethod
  fun removeTrack(index: Int, promise: Promise) {
    try {
      PlayerEngine.attach(reactApplicationContext)
      PlayerEngine.removeTrack(index)
      promise.resolve(PlayerEngine.stateMap())
    } catch (error: Throwable) {
      promise.reject("REMOVE_FAILED", error.message, error)
    }
  }

  @ReactMethod
  fun getState(promise: Promise) = guards(promise) { PlayerEngine.stateMap() }

  /** Selects a stored index/position after JS loaded the album from its own storage. */
  @ReactMethod
  fun restoreAt(index: Int, positionMs: Int, promise: Promise) = guards(promise) {
    PlayerEngine.restoreAt(index, positionMs)
    PlayerEngine.stateMap()
  }

  /** Selects a queue entry and starts it as soon as it is prepared (tap on a track). */
  @ReactMethod
  fun playAt(index: Int, positionMs: Int, promise: Promise) = guards(promise) {
    PlayerEngine.playAt(index, positionMs)
    PlayerEngine.stateMap()
  }

  /** Track-editor audition: can start anywhere in the track and ignores trim bounds. */
  @ReactMethod
  fun previewAt(index: Int, positionMs: Int, promise: Promise) = guards(promise) {
    PlayerEngine.previewAt(index, positionMs)
    PlayerEngine.stateMap()
  }

  /** Leaves audition mode and restores the normal trim window. */
  @ReactMethod
  fun endPreview(promise: Promise) = guards(promise) {
    PlayerEngine.endPreview()
    PlayerEngine.stateMap()
  }

  /** Tone settings of one track, whether or not it is the sounding one. */
  @ReactMethod
  fun getEq(index: Int, promise: Promise) = guards(promise) { PlayerEngine.eqState(index) }

  /**
   * Either a preset name or individual low/mid/high values in dB; omitted keys keep their current
   * value. Edition sets the preset to `custom` so the track stops claiming to be "Bass" while its
   * numbers say otherwise.
   */
  @ReactMethod
  fun setEq(index: Int, options: ReadableMap, promise: Promise) = guards(promise) {
    PlayerEngine.setEq(
      index = index,
      presetName = if (options.hasKey("preset") && !options.isNull("preset")) options.getString("preset") else null,
      low = if (options.hasKey("low") && !options.isNull("low")) options.getInt("low") else null,
      lowMid = if (options.hasKey("lowMid") && !options.isNull("lowMid")) options.getInt("lowMid") else null,
      mid = if (options.hasKey("mid") && !options.isNull("mid")) options.getInt("mid") else null,
      high = if (options.hasKey("high") && !options.isNull("high")) options.getInt("high") else null,
    )
    PlayerEngine.eqState(index)
  }

  private fun guards(promise: Promise, block: () -> com.facebook.react.bridge.WritableMap) {
    try {
      PlayerEngine.attach(reactApplicationContext)
      promise.resolve(block())
    } catch (error: Throwable) {
      promise.reject("PLAYER_FAILED", error.message, error)
    }
  }

  private fun startPlaybackService() {
    val intent = Intent(reactApplicationContext, PlaybackService::class.java)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      reactApplicationContext.startForegroundService(intent)
    } else {
      reactApplicationContext.startService(intent)
    }
  }
}
