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
    player?.release()
    player = MediaPlayer().apply {
      setAudioAttributes(attributes)
      setOnCompletionListener { onCompletion() }
      setOnPreparedListener {
        try {
          val start = if (startAtMs > 0) startAtMs else track.trimStartMs
          if (start > 0) seekTo(start.coerceAtMost(duration))
          attachEqualizer(audioSessionId, track.eq)
          if (autoplay) start()
          onPrepared()
        } catch (_: IllegalStateException) {
          // This instance was replaced or released while preparing; the new one owns playback.
        }
      }
      setDataSource(track.path)
      prepareAsync()
    }
  }

  fun play() {
    try {
      player?.start()
    } catch (_: IllegalStateException) {
    }
  }

  fun pause() {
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
    releaseEqualizer()
    player?.release()
    player = null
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
