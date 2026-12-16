package com.juzetemusichub.audio

import org.junit.Assert.assertEquals
import org.junit.Test

class WaveformMathTest {
  @Test
  fun `frames map into buckets and clamp at the end`() {
    assertEquals(0, WaveformMath.bucketFor(0, 1000, 10))
    assertEquals(5, WaveformMath.bucketFor(500, 1000, 10))
    assertEquals(9, WaveformMath.bucketFor(1000, 1000, 10))
    assertEquals(9, WaveformMath.bucketFor(2000, 1000, 10))
  }

  @Test
  fun `unknown duration falls back to the first bucket`() {
    assertEquals(0, WaveformMath.bucketFor(50, 0, 10))
    assertEquals(0, WaveformMath.bucketFor(50, 1000, 0))
  }

  @Test
  fun `peak is normalized to zero through one`() {
    assertEquals(0f, WaveformMath.normalize(0), 0.0001f)
    assertEquals(0.5f, WaveformMath.normalize(16384), 0.0001f)
    assertEquals(1f, WaveformMath.normalize(32768), 0.0001f)
    assertEquals(1f, WaveformMath.normalize(99999), 0.0001f)
  }
}
