package com.juzetemusichub.playback.domain

import org.junit.Assert.assertEquals
import org.junit.Test

class EqSettingsTest {
  @Test
  fun `presets map to the expected bands`() {
    assertEquals(EqSettings("flat", 0, 0, 0, 0), EqSettings.preset("flat"))
    assertEquals(EqSettings("bass", 9, 6, 0, 1), EqSettings.preset("bass"))
    assertEquals(EqSettings("vocal", -2, 2, 7, 2), EqSettings.preset("vocal"))
    assertEquals(EqSettings("treble", -1, 0, 1, 8), EqSettings.preset("treble"))
  }

  @Test
  fun `unknown preset is flat`() {
    assertEquals(EqSettings.DEFAULT, EqSettings.preset("nope"))
  }

  @Test
  fun `custom clamps bands and marks the preset custom`() {
    val next = EqSettings.custom(
      EqSettings.DEFAULT,
      low = 40,
      lowMid = null,
      mid = null,
      high = -40,
    )

    assertEquals("custom", next.preset)
    assertEquals(EqSettings.MAX_DB, next.low)
    assertEquals(0, next.lowMid)
    assertEquals(0, next.mid)
    assertEquals(EqSettings.MIN_DB, next.high)
  }
}
