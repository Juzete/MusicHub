package com.juzetemusichub.playback.platform

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build

/**
 * Audio focus and ducking.
 *
 * Another app took the audio: a call, a voice message, a video. We pause on a transient or
 * permanent loss, duck instead of stopping when the other app only wants to talk over us, and
 * resume only when the loss was transient — losing focus to a music app must stay paused.
 */
class AudioFocusController(
  private val isPlaying: () -> Boolean,
  private val onPause: () -> Unit,
  private val onResume: () -> Unit,
  private val onDuck: () -> Unit,
  private val onUnduck: () -> Unit,
) {
  private var manager: AudioManager? = null
  private var request: AudioFocusRequest? = null
  private var hasFocus = false
  private var pausedByFocusLoss = false

  private val listener = AudioManager.OnAudioFocusChangeListener { change ->
    when (change) {
      AudioManager.AUDIOFOCUS_LOSS -> {
        pausedByFocusLoss = false
        hasFocus = false
        onPause()
      }
      AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
        pausedByFocusLoss = isPlaying()
        // Keep the request alive: Android hands focus back to us when the call ends.
        onPause()
      }
      AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> onDuck()
      AudioManager.AUDIOFOCUS_GAIN -> {
        hasFocus = true
        onUnduck()
        if (pausedByFocusLoss) {
          pausedByFocusLoss = false
          onResume()
        }
      }
    }
  }

  fun request(context: Context, attributes: AudioAttributes): Boolean {
    val manager = manager ?: (context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager)
      ?.also { this.manager = it } ?: return true
    if (hasFocus) return true

    val granted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val focusRequest = request ?: AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
        .setAudioAttributes(attributes)
        .setAcceptsDelayedFocusGain(false)
        .setWillPauseWhenDucked(false)
        .setOnAudioFocusChangeListener(listener)
        .build()
        .also { request = it }
      manager.requestAudioFocus(focusRequest) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
    } else {
      @Suppress("DEPRECATION")
      manager.requestAudioFocus(
        listener,
        AudioManager.STREAM_MUSIC,
        AudioManager.AUDIOFOCUS_GAIN,
      ) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
    }
    hasFocus = granted
    return granted
  }

  fun abandon() {
    val manager = manager ?: return
    if (!hasFocus) return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      request?.let { manager.abandonAudioFocusRequest(it) }
    } else {
      @Suppress("DEPRECATION")
      manager.abandonAudioFocus(listener)
    }
    hasFocus = false
  }
}
