package com.juzetemusichub.playback.domain

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class TrimRulesTest {
  @Test
  fun `clamps start into range`() {
    val window = TrimRules.clamp(-500, 10000, 0, 0, 15000)!!

    assertEquals(0, window.startMs)
    assertEquals(10000, window.endMs)
  }

  @Test
  fun `end beyond total becomes total`() {
    val window = TrimRules.clamp(null, 20000, 3000, 0, 15000)!!

    assertEquals(3000, window.startMs)
    assertEquals(15000, window.endMs)
  }

  @Test
  fun `moving start keeps minimum length`() {
    val window = TrimRules.clamp(14950, null, 0, 15000, 15000)!!

    assertEquals(14000, window.startMs)
    assertEquals(15000, window.endMs)
  }

  @Test
  fun `moving end keeps minimum length`() {
    val window = TrimRules.clamp(null, 500, 0, 15000, 15000)!!

    assertEquals(0, window.startMs)
    assertEquals(1000, window.endMs)
  }

  @Test
  fun `unknown total returns null`() {
    assertNull(TrimRules.clamp(null, null, 0, 0, 0))
  }

  @Test
  fun `effective duration uses trim end or total`() {
    assertEquals(15000, TrimRules.effectiveDuration(0, 0, 15000))
    assertEquals(10000, TrimRules.effectiveDuration(5000, 0, 15000))
    assertEquals(9000, TrimRules.effectiveDuration(3000, 12000, 15000))
    assertEquals(0, TrimRules.effectiveDuration(20000, 0, 15000))
  }
}
