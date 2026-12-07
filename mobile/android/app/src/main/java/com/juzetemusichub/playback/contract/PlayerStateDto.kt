package com.juzetemusichub.playback.contract

import org.json.JSONObject

/**
 * Wire DTO of the player state, shared with TypeScript `ports/player-port.ts`.
 * Field names are part of the contract; changes must be mirrored in the fixture and both tests.
 */
data class PlayerStateDto(
  val index: Int,
  val title: String,
  val isPlaying: Boolean,
  val positionMs: Double,
  val queueSize: Int,
  val trimStartMs: Int,
  val trimEndMs: Int,
  val effectiveDurationMs: Int,
)

object PlayerStateCodec {
  fun fromJson(json: JSONObject): PlayerStateDto = PlayerStateDto(
    index = json.optInt("index", 0),
    title = json.optString("title"),
    isPlaying = json.optBoolean("isPlaying", false),
    positionMs = json.optDouble("positionMs", 0.0),
    queueSize = json.optInt("queueSize", 0),
    trimStartMs = json.optInt("trimStartMs", 0),
    trimEndMs = json.optInt("trimEndMs", 0),
    effectiveDurationMs = json.optInt("effectiveDurationMs", 0),
  )

  fun toJson(state: PlayerStateDto): JSONObject = JSONObject()
    .put("index", state.index)
    .put("title", state.title)
    .put("isPlaying", state.isPlaying)
    .put("positionMs", state.positionMs)
    .put("queueSize", state.queueSize)
    .put("trimStartMs", state.trimStartMs)
    .put("trimEndMs", state.trimEndMs)
    .put("effectiveDurationMs", state.effectiveDurationMs)
}
