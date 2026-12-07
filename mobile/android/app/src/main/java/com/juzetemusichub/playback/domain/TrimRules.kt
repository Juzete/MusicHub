package com.juzetemusichub.playback.domain

/**
 * Playback-window rules for a track. Pure Kotlin: no Android and no player APIs, so the clamping
 * behaviour is testable as a JVM unit.
 */
object TrimRules {
  const val MIN_LENGTH_MS = 1000

  data class Window(val startMs: Int, val endMs: Int) {
    val effectiveMs: Int get() = (endMs - startMs).coerceAtLeast(0)
  }

  /**
   * Clamps the requested window to `[0, totalMs]` and keeps at least [MIN_LENGTH_MS].
   * Returns `null` when the total duration is not known yet.
   */
  fun clamp(
    startRequest: Int?,
    endRequest: Int?,
    currentStart: Int,
    currentEnd: Int,
    totalMs: Int,
  ): Window? {
    if (totalMs <= 0) return null

    var start = (startRequest ?: currentStart).coerceIn(0, totalMs)
    var end = (endRequest ?: currentEnd).let { if (it <= 0 || it > totalMs) totalMs else it }

    if (end - start < MIN_LENGTH_MS) {
      if (startRequest != null) {
        start = (end - MIN_LENGTH_MS).coerceAtLeast(0)
      } else {
        end = (start + MIN_LENGTH_MS).coerceAtMost(totalMs)
      }
    }
    return Window(start, end)
  }

  /** What actually plays: trim end if set, otherwise the whole file. */
  fun effectiveDuration(startMs: Int, endMs: Int, totalMs: Int): Int {
    val end = if (endMs > 0) endMs else totalMs
    return (end - startMs).coerceAtLeast(0)
  }
}
