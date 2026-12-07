package com.juzetemusichub.playback.platform

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.session.MediaSession
import android.os.Build
import com.juzetemusichub.MainActivity
import com.juzetemusichub.playback.PlaybackService

/** Foreground notification: channel, content, media buttons and its refresh. */
class NotificationController(
  private val channelId: String,
  private val notificationId: Int,
) {
  fun build(
    context: Context,
    title: String,
    isPlaying: Boolean,
    token: MediaSession.Token?,
  ): Notification {
    ensureChannel(context)
    val openApp = PendingIntent.getActivity(
      context,
      0,
      Intent(context, MainActivity::class.java),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val builder = Notification.Builder(context, channelId)
      .setSmallIcon(android.R.drawable.ic_media_play)
      .setContentTitle(title)
      .setContentText("Импорт")
      .setContentIntent(openApp)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setOngoing(isPlaying)
      .addAction(
        action(context, android.R.drawable.ic_media_previous, "Назад", PlaybackService.ACTION_PREVIOUS),
      )
    builder.addAction(
      if (isPlaying) {
        action(context, android.R.drawable.ic_media_pause, "Пауза", PlaybackService.ACTION_PAUSE)
      } else {
        action(context, android.R.drawable.ic_media_play, "Играть", PlaybackService.ACTION_PLAY)
      },
    )
    builder.addAction(
      action(context, android.R.drawable.ic_media_next, "Вперёд", PlaybackService.ACTION_NEXT),
    )
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
      builder.style = Notification.MediaStyle()
        .setMediaSession(token)
        .setShowActionsInCompactView(0, 1, 2)
    }
    return builder.build()
  }

  fun refresh(
    context: Context,
    title: String,
    isPlaying: Boolean,
    token: MediaSession.Token?,
  ) {
    val manager =
      context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    try {
      manager.notify(notificationId, build(context, title, isPlaying, token))
    } catch (_: SecurityException) {
      // Notifications denied by the user: playback still works, the lock-screen entry does not.
    }
  }

  private fun action(
    context: Context,
    icon: Int,
    title: String,
    action: String,
  ): Notification.Action {
    val intent = Intent(context, PlaybackService::class.java).setAction(action)
    val pending = PendingIntent.getService(
      context,
      action.hashCode(),
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    return Notification.Action.Builder(
      android.graphics.drawable.Icon.createWithResource(context, icon),
      title,
      pending,
    ).build()
  }

  private fun ensureChannel(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager =
      context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (manager.getNotificationChannel(channelId) == null) {
      manager.createNotificationChannel(
        NotificationChannel(channelId, "Воспроизведение", NotificationManager.IMPORTANCE_LOW),
      )
    }
  }
}
