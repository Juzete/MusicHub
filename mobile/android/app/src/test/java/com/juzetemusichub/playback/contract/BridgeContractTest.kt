package com.juzetemusichub.playback.contract

import com.juzetemusichub.playback.domain.EqSettings
import com.juzetemusichub.playback.persistence.TrackCodec
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Test
import java.io.File

/**
 * Contract tests: the same `testdata/contract` fixtures are decoded on the Kotlin side and on the
 * TypeScript side (`mobile/src/infrastructure/native/contract.test.ts`). A field rename on either
 * side breaks one of them.
 */
class BridgeContractTest {
  private fun fixture(name: String): JSONObject {
    var directory: File? = File(System.getProperty("user.dir") ?: ".")
    while (directory != null) {
      val candidate = File(directory, "testdata/contract/$name")
      if (candidate.isFile) {
        return JSONObject(candidate.readText())
      }
      directory = directory.parentFile
    }
    error("contract fixture not found: $name (cwd=${System.getProperty("user.dir")})")
  }

  @Test
  fun `track fixture decodes to the expected fields`() {
    val item = TrackCodec.fromWireJson(fixture("track.json"))

    assertNotNull(item)
    assertEquals("/audio/sample.m4a", item!!.path)
    assertEquals("Sample", item.title)
    assertEquals(15000L, item.durationMs)
    assertEquals(EqSettings("bass", 9, 6, 0, 1), item.eq)
    assertEquals(1000, item.trimStartMs)
    assertEquals(9000, item.trimEndMs)
  }

  @Test
  fun `track wire round trip keeps every field`() {
    val source = TrackCodec.fromWireJson(fixture("track.json"))!!

    assertEquals(source, TrackCodec.fromWireJson(TrackCodec.toWireJson(source)))
  }

  @Test
  fun `player state fixture decodes to the expected fields`() {
    val state = PlayerStateCodec.fromJson(fixture("player-state.json"))

    assertEquals(1, state.index)
    assertEquals("Sample", state.title)
    assertEquals(true, state.isPlaying)
    assertEquals(4880.0, state.positionMs, 0.0001)
    assertEquals(2, state.queueSize)
    assertEquals(1000, state.trimStartMs)
    assertEquals(9000, state.trimEndMs)
    assertEquals(8000, state.effectiveDurationMs)
  }

  @Test
  fun `player state json round trip keeps every field`() {
    val state = PlayerStateCodec.fromJson(fixture("player-state.json"))

    assertEquals(state, PlayerStateCodec.fromJson(PlayerStateCodec.toJson(state)))
  }
}
