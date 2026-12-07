package com.juzetemusichub.playback.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class QueueStateTest {
  private fun track(name: String) =
    TrackItem(path = "/$name.m4a", title = name, durationMs = 15000)

  @Test
  fun `replaceAll selects index zero and clamps restore index`() {
    val queue = QueueState()
    queue.replaceAll(listOf(track("a"), track("b"), track("c")), index = 5)

    assertEquals(3, queue.size)
    assertEquals(2, queue.currentIndex)
    assertEquals("c", queue.current()?.title)
  }

  @Test
  fun `sync keeps the current track by path`() {
    val queue = QueueState()
    queue.replaceAll(listOf(track("a"), track("b"), track("c")))
    queue.next() // b

    val result = queue.sync(listOf(track("x"), track("b"), track("c")))

    assertTrue(result.currentFound)
    assertEquals(1, result.index)
    assertEquals("b", queue.current()?.title)
  }

  @Test
  fun `sync falls back to the first track when the current one is gone`() {
    val queue = QueueState()
    queue.replaceAll(listOf(track("a"), track("b")))
    queue.next() // b

    val result = queue.sync(listOf(track("x"), track("y")))

    assertFalse(result.currentFound)
    assertEquals(0, result.index)
    assertEquals("x", queue.current()?.title)
  }

  @Test
  fun `next and previous wrap around`() {
    val queue = QueueState()
    queue.replaceAll(listOf(track("a"), track("b")))

    assertEquals("b", queue.next()?.title)
    assertEquals("a", queue.next()?.title)
    assertEquals("b", queue.previous()?.title)
  }

  @Test
  fun `remove before current shifts the index`() {
    val queue = QueueState()
    queue.replaceAll(listOf(track("a"), track("b"), track("c")))
    queue.next() // b

    val result = queue.removeAt(0)

    assertTrue(result.removed)
    assertFalse(result.wasCurrent)
    assertEquals(0, result.index)
    assertEquals("b", queue.current()?.title)
  }

  @Test
  fun `remove current keeps the next track selected`() {
    val queue = QueueState()
    queue.replaceAll(listOf(track("a"), track("b"), track("c")))
    queue.next() // b

    val result = queue.removeAt(1)

    assertTrue(result.wasCurrent)
    assertEquals(1, result.index)
    assertEquals("c", queue.current()?.title)
  }

  @Test
  fun `remove last track empties the queue`() {
    val queue = QueueState()
    queue.replaceAll(listOf(track("a")))

    val result = queue.removeAt(0)

    assertTrue(result.isEmpty)
    assertEquals(0, queue.size)
    assertNull(queue.current())
  }

  @Test
  fun `select changes the index without touching the queue`() {
    val queue = QueueState()
    queue.replaceAll(listOf(track("a"), track("b"), track("c")))

    assertTrue(queue.select(2))
    assertEquals("c", queue.current()?.title)
    assertEquals(3, queue.size)
    assertFalse(queue.select(5))
    assertEquals("c", queue.current()?.title)
  }

  @Test
  fun `move keeps the same current track`() {
    val queue = QueueState()
    queue.replaceAll(listOf(track("a"), track("b"), track("c")))
    queue.next() // b at index 1

    val result = queue.move(1, 2) // b moves to the end

    assertTrue(result.moved)
    assertEquals(2, result.index)
    assertEquals("b", queue.current()?.title)
    assertEquals(listOf("a", "c", "b"), queue.items().map { it.title })
  }

  @Test
  fun `setEq and setTrim touch only the target track`() {
    val queue = QueueState()
    queue.replaceAll(listOf(track("a"), track("b")))
    val bass = EqSettings.preset("bass")

    assertTrue(queue.setEq(1, bass))
    assertTrue(queue.setTrim(0, 2000, 9000))

    assertEquals(EqSettings.DEFAULT, queue.get(0)?.eq)
    assertEquals(bass, queue.get(1)?.eq)
    assertEquals(2000, queue.get(0)?.trimStartMs)
    assertEquals(9000, queue.get(0)?.trimEndMs)
    assertFalse(queue.setEq(5, bass))
  }
}
