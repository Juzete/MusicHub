package com.juzetemusichub.playback

import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper

/**
 * Keeps playback alive when the UI goes away: it hosts the foreground notification that Android
 * requires for background audio, forwards the notification buttons to [PlayerEngine], and
 * checkpoints the position so a killed process can resume where it stopped.
 */
class PlaybackService : Service() {

  companion object {
    const val ACTION_PLAY = "com.juzetemusichub.playback.PLAY"
    const val ACTION_PAUSE = "com.juzetemusichub.playback.PAUSE"
    const val ACTION_NEXT = "com.juzetemusichub.playback.NEXT"
    const val ACTION_PREVIOUS = "com.juzetemusichub.playback.PREVIOUS"
    private const val CHECKPOINT_INTERVAL_MS = 5_000L
  }

  private val handler = Handler(Looper.getMainLooper())
  private val checkpoint = object : Runnable {
    override fun run() {
      if (PlayerEngine.isPlaying()) {
        PlayerEngine.persist()
        handler.postDelayed(this, CHECKPOINT_INTERVAL_MS)
      }
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    PlayerEngine.attach(this)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    PlayerEngine.attach(this)
    when (intent?.action) {
      ACTION_PLAY -> PlayerEngine.play()
      ACTION_PAUSE -> PlayerEngine.pause()
      ACTION_NEXT -> PlayerEngine.next()
      ACTION_PREVIOUS -> PlayerEngine.previous()
    }
    promoteToForeground()
    scheduleCheckpoints()
    return START_STICKY
  }

  override fun onDestroy() {
    handler.removeCallbacks(checkpoint)
    PlayerEngine.persist()
    super.onDestroy()
  }

  private fun scheduleCheckpoints() {
    handler.removeCallbacks(checkpoint)
    handler.postDelayed(checkpoint, CHECKPOINT_INTERVAL_MS)
  }

  private fun promoteToForeground() {
    val notification = PlayerEngine.buildNotification()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(
        PlayerEngine.NOTIFICATION_ID,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK,
      )
    } else {
      startForeground(PlayerEngine.NOTIFICATION_ID, notification)
    }
  }
}
