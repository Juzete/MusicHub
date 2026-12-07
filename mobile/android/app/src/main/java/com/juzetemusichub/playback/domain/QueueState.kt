package com.juzetemusichub.playback.domain

/**
 * Pure queue model: order, current index and per-track settings. No Android, no player APIs.
 *
 * Mutating methods return enough information for the facade to decide which platform action to
 * run (prepare, apply equalizer, stop); they never touch `MediaPlayer` themselves.
 */
class QueueState {
  private val items = mutableListOf<TrackItem>()

  var currentIndex: Int = 0
    private set

  val size: Int get() = items.size
  val isEmpty: Boolean get() = items.isEmpty()

  fun items(): List<TrackItem> = items.toList()

  fun get(index: Int): TrackItem? = items.getOrNull(index)

  fun current(): TrackItem? = items.getOrNull(currentIndex)

  /** Selects an existing index without touching the queue contents. */
  fun select(index: Int): Boolean {
    if (index !in items.indices) return false
    currentIndex = index
    return true
  }

  /** Replaces the whole queue and selects [index] (clamped to the queue size). */
  fun replaceAll(newItems: List<TrackItem>, index: Int = 0) {
    items.clear()
    items.addAll(newItems)
    currentIndex = if (items.isEmpty()) 0 else index.coerceIn(0, items.size - 1)
  }

  data class SyncResult(val currentFound: Boolean, val isEmpty: Boolean, val index: Int)

  /**
   * Replaces the album while keeping playback where it is: the currently sounding track is located
   * in the new list by path, so adding a track mid-playback neither restarts nor jumps.
   */
  fun sync(newItems: List<TrackItem>): SyncResult {
    val playing = current()
    items.clear()
    items.addAll(newItems)
    val restored = playing?.let { current -> items.indexOfFirst { it.path == current.path } } ?: -1
    return if (restored >= 0) {
      currentIndex = restored
      SyncResult(currentFound = true, isEmpty = false, index = restored)
    } else {
      currentIndex = 0
      SyncResult(currentFound = false, isEmpty = items.isEmpty(), index = 0)
    }
  }

  fun next(): TrackItem? {
    if (items.isEmpty()) return null
    currentIndex = if (currentIndex + 1 >= items.size) 0 else currentIndex + 1
    return current()
  }

  fun previous(): TrackItem? {
    if (items.isEmpty()) return null
    currentIndex = if (currentIndex == 0) items.size - 1 else currentIndex - 1
    return current()
  }

  data class RemoveResult(
    val removed: Boolean,
    val wasCurrent: Boolean,
    val isEmpty: Boolean,
    val index: Int,
  )

  fun removeAt(index: Int): RemoveResult {
    if (index !in items.indices) {
      return RemoveResult(
        removed = false,
        wasCurrent = false,
        isEmpty = items.isEmpty(),
        index = currentIndex,
      )
    }
    val wasCurrent = index == currentIndex
    items.removeAt(index)

    if (items.isEmpty()) {
      currentIndex = 0
      return RemoveResult(removed = true, wasCurrent = wasCurrent, isEmpty = true, index = 0)
    }

    currentIndex = when {
      index < currentIndex -> currentIndex - 1
      index > currentIndex -> currentIndex
      else -> currentIndex.coerceAtMost(items.size - 1)
    }
    return RemoveResult(
      removed = true,
      wasCurrent = wasCurrent,
      isEmpty = false,
      index = currentIndex,
    )
  }

  data class MoveResult(val moved: Boolean, val index: Int)

  /** Moves an entry without touching what is currently sounding. */
  fun move(from: Int, to: Int): MoveResult {
    if (from !in items.indices || to !in items.indices || from == to) {
      return MoveResult(moved = false, index = currentIndex)
    }
    val playing = current()
    val item = items.removeAt(from)
    items.add(to, item)
    currentIndex = items.indexOfFirst { it === playing }.coerceAtLeast(0)
    return MoveResult(moved = true, index = currentIndex)
  }

  fun setEq(index: Int, settings: EqSettings): Boolean {
    val track = get(index) ?: return false
    items[index] = track.copy(eq = settings)
    return true
  }

  fun setTrim(index: Int, startMs: Int, endMs: Int): Boolean {
    val track = get(index) ?: return false
    items[index] = track.copy(trimStartMs = startMs, trimEndMs = endMs)
    return true
  }
}
