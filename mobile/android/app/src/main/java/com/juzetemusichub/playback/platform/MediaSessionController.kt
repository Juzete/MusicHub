package com.juzetemusichub.playback.platform

import android.content.Context
import android.media.MediaMetadata
import android.media.session.MediaSession
import android.media.session.PlaybackState

/** MediaSession: lock-screen controls, hardware media keys and the session token for the notification. */
class MediaSessionController(
  private val handlePlay: () -> Unit,
  private val handlePause: () -> Unit,
  private val handleNext: () -> Unit,
  private val handlePrevious: () -> Unit,
  private val handleSeek: (Long) -> Unit,
  private val handleStop: () -> Unit,
) {
  private var session: MediaSession? = null

  val token: MediaSession.Token? get() = session?.sessionToken

  fun attach(context: Context) {
    if (session != null) return
    session = MediaSession(context, "JuzeteMusicHub").apply {
      // Without these flags the session refuses to route hardware and lock-screen media keys to
      // the callback below, and the buttons appear to do nothing.
      setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS or MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS)
      setCallback(object : MediaSession.Callback() {
        override fun onPlay() = handlePlay()
        override fun onPause() = handlePause()
        override fun onSkipToNext() = handleNext()
        override fun onSkipToPrevious() = handlePrevious()
        override fun onSeekTo(pos: Long) = handleSeek(pos)
        override fun onStop() = handleStop()
      })
      isActive = true
    }
  }

  fun publishMetadata(title: String, durationMs: Long) {
    session?.setMetadata(
      MediaMetadata.Builder()
        .putString(MediaMetadata.METADATA_KEY_TITLE, title)
        .putString(MediaMetadata.METADATA_KEY_ARTIST, "Импорт")
        .putLong(MediaMetadata.METADATA_KEY_DURATION, durationMs)
        .build(),
    )
  }

  fun publishState(isPlaying: Boolean, positionMs: Long) {
    val state = if (isPlaying) PlaybackState.STATE_PLAYING else PlaybackState.STATE_PAUSED
    session?.setPlaybackState(
      PlaybackState.Builder()
        .setActions(
          PlaybackState.ACTION_PLAY or PlaybackState.ACTION_PAUSE or
            PlaybackState.ACTION_SKIP_TO_NEXT or PlaybackState.ACTION_SKIP_TO_PREVIOUS or
            PlaybackState.ACTION_SEEK_TO or PlaybackState.ACTION_STOP,
        )
        .setState(state, positionMs, if (isPlaying) 1f else 0f)
        .build(),
    )
  }
}
