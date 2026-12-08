package com.juzetemusichub.playback.platform

import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.audiofx.Equalizer
import com.juzetemusichub.playback.domain.EqSettings
import com.juzetemusichub.playback.domain.TrackItem

/**
 * Owns the single `MediaPlayer` instance and its per-session equalizer.
 *
 * The adapter only knows how to prepare/play/pause/seek and how to map three dB groups onto the
 * platform equalizer bands; queue and trim decisions belong to the domain.
 *
 * Callbacks are bound to the exact `MediaPlayer` instance that created them: replacing a track
 * releases the old player, and a completion/prepared event from that released instance must not be
 * allowed to advance the freshly selected track.
 */
class MediaPlayerAdapter(
  private val onCompletion: () -> Unit,
) {
  private val attributes: AudioAttributes = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_MEDIA)
    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
    .build()

  private var player: MediaPlayer? = null
  private var equalizer: Equalizer? = null
  private var startWhenReady = false

  val hasPlayer: Boolean get() = player != null
  val isPlaying: Boolean get() = try {
    player?.isPlaying == true
  } catch (_: IllegalStateException) {
    // The player can be mid-release/prepare while the service or UI asks; treat it as paused.
    false
  }
  val eqAvailable: Boolean get() = equalizer != null
  val bandCount: Int get() = equalizer?.numberOfBands?.toInt() ?: 0

  fun prepare(track: TrackItem, startAtMs: Int, autoplay: Boolean, onPrepared: () -> Unit) {
    releaseEqualizer()
    startWhenReady = false
    // Drop the reference *before* releasing: a release can deliver a synchronous completion, and
    // the listener must see that nobody is current anymore instead of jumping to `next()`.
    val previous = player
    player = null
    previous?.setOnCompletionListener(null)
    previous?.release()

    val created = MediaPlayer()
    created.setAudioAttributes(attributes)
    // Without an error listener MediaPlayer falls back to calling onCompletion on failure, which
    // would make a broken file look like a finished one and advance the queue.
    created.setOnErrorListener { _, _, _ -> true }
    created.setOnCompletionListener {
      // A released player can still deliver a queued completion; ignore anything but the current one.
      if (player === created) {
        onCompletion()
      }
    }
    created.setOnPreparedListener {
      if (player !== created) {
        return@setOnPreparedListener
      }
      try {
        val start = if (startAtMs > 0) startAtMs else track.trimStartMs
        if (start > 0) {
          created.seekTo(start.coerceAtMost(created.duration))
        }
        attachEqualizer(created.audioSessionId, track.eq)
        if (autoplay || startWhenReady) {
          created.start()
        }
        startWhenReady = false
        onPrepared()
      } catch (_: IllegalStateException) {
        // This instance was replaced or released while preparing; the new one owns playback.
      }
    }
    created.setDataSource(track.path)
    player = created
    created.prepareAsync()
  }

  fun play() {
    try {
      player?.start()
    } catch (_: IllegalStateException) {
      // Still preparing: start as soon as onPrepared arrives instead of silently dropping the tap.
      startWhenReady = true
    }
  }

  fun pause() {
    startWhenReady = false
    try {
      player?.takeIf { it.isPlaying }?.pause()
    } catch (_: IllegalStateException) {
    }
  }

  fun seekTo(positionMs: Int) {
    try {
      player?.seekTo(positionMs)
    } catch (_: IllegalStateException) {
    }
  }

  fun setVolume(value: Float) {
    player?.setVolume(value, value)
  }

  fun positionMs(): Int = try {
    player?.currentPosition ?: 0
  } catch (_: IllegalStateException) {
    0
  }

  fun durationMs(): Int = try {
    player?.duration ?: 0
  } catch (_: IllegalStateException) {
    0
  }

  fun applyEq(settings: EqSettings) {
    val eq = equalizer ?: return
    try {
      val range = eq.bandLevelRange
      val min = range[0].toInt()
      val max = range[1].toInt()
      for (bandIndex in 0 until eq.numberOfBands.toInt()) {
        val band = bandIndex.toShort()
        val centerHz = eq.getCenterFreq(band) / 1000
        val db = when {
          centerHz < LOW_MAX_HZ -> settings.low
          centerHz < MID_MAX_HZ -> settings.mid
          else -> settings.high
        }
        val level = (db * 100).coerceIn(min, max)
        eq.setBandLevel(band, level.toShort())
      }
      eq.enabled = true
    } catch (_: Throwable) {
      // Effect chain unavailable on this device; playback continues with flat sound.
    }
  }

  fun release() {
    startWhenReady = false
    releaseEqualizer()
    val previous = player
    player = null
    previous?.setOnCompletionListener(null)
    previous?.release()
  }

  private fun attachEqualizer(audioSessionId: Int, settings: EqSettings) {
    releaseEqualizer()
    equalizer = try {
      Equalizer(0, audioSessionId).apply { setEnabled(true) }
    } catch (_: Throwable) {
      null
    }
    applyEq(settings)
  }

  private fun releaseEqualizer() {
    try {
      equalizer?.enabled = false
      equalizer?.release()
    } catch (_: Throwable) {
    }
    equalizer = null
  }

  private companion object {
    /** Boundary between "low" and "mid" bands, and between "mid" and "high", in Hz. */
    const val LOW_MAX_HZ = 300
    const val MID_MAX_HZ = 2500
  }
}
