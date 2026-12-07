package com.juzetemusichub.playback.persistence

import android.content.Context
import com.juzetemusichub.playback.domain.TrackItem

/** SharedPreferences-backed store: queue, index and position survive a killed process. */
class SharedPrefsPlayerStateStore(context: Context) : PlayerStateStore {
  private val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  override fun persist(queue: List<TrackItem>, index: Int, positionMs: Int) {
    prefs.edit()
      .putString("queue", TrackCodec.queueToJson(queue))
      .putInt("index", index)
      .putInt("position", positionMs)
      .apply()
  }

  override fun restore(): RestoredPlayerState? {
    val raw = prefs.getString("queue", null) ?: return null
    val items = TrackCodec.queueFromJson(raw)
    if (items.isEmpty()) return null
    return RestoredPlayerState(
      queue = items,
      index = prefs.getInt("index", 0).coerceIn(0, items.size - 1),
      positionMs = prefs.getInt("position", 0),
    )
  }

  private companion object {
    const val PREFS = "player_state"
  }
}
