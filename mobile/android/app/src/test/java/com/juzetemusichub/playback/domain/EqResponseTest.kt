package com.juzetemusichub.playback.domain

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

class EqResponseTest {
  private fun fixture(): JSONObject {
    var directory: File? = File(System.getProperty("user.dir") ?: ".")
    while (directory != null) {
      val candidate = File(directory, "testdata/golden/eq-response.json")
      if (candidate.isFile) {
        return JSONObject(candidate.readText())
      }
      directory = directory.parentFile
    }
    error("eq-response fixture not found")
  }

  @Test
  fun `four bands interpolate onto arbitrary hardware band frequencies`() {
    val data = fixture()
    val cases = data.getJSONArray("cases")
    for (index in 0 until cases.length()) {
      val entry = cases.getJSONObject(index)
      val gains = entry.getJSONArray("gains")
      val settings = EqSettings(
        preset = "custom",
        low = gains.getInt(0),
        lowMid = gains.getInt(1),
        mid = gains.getInt(2),
        high = gains.getInt(3),
      )
      val actual = EqResponse.gainAt(settings, entry.getDouble("frequencyHz"))
      assertEquals(entry.getDouble("expected"), actual, 0.0001)
    }
  }
}
