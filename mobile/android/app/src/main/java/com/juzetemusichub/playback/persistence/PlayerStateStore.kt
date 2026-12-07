package com.juzetemusichub.playback.persistence

import com.juzetemusichub.playback.domain.TrackItem

data class RestoredPlayerState(
  val queue: List<TrackItem>,
  val index: Int,
  val positionMs: Int,
)

/**
 * Persistence contract for the player. The current implementation is SharedPreferences; Фаза 7
 * replaces it with SQLite/MMKV without touching the facade or the domain.
 */
interface PlayerStateStore {
  fun persist(queue: List<TrackItem>, index: Int, positionMs: Int)
  fun restore(): RestoredPlayerState?
}
