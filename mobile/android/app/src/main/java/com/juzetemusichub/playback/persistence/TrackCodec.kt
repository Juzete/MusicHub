package com.juzetemusichub.playback.persistence

import com.juzetemusichub.playback.domain.EqSettings
import com.juzetemusichub.playback.domain.TrackItem
import org.json.JSONArray
import org.json.JSONObject

/** JSON (de)serialization for the persisted queue. Kept out of the domain classes. */
object TrackCodec {
  fun toJson(item: TrackItem): JSONObject = JSONObject()
    .put("path", item.path)
    .put("title", item.title)
    .put("durationMs", item.durationMs)
    .put("eq", eqToJson(item.eq))
    .put("trimStartMs", item.trimStartMs)
    .put("trimEndMs", item.trimEndMs)

  fun eqToJson(eq: EqSettings): JSONObject = JSONObject()
    .put("preset", eq.preset)
    .put("low", eq.low)
    .put("lowMid", eq.lowMid)
    .put("mid", eq.mid)
    .put("high", eq.high)

  fun fromJson(entry: JSONObject): TrackItem? {
    val path = entry.optString("path").takeIf { it.isNotEmpty() } ?: return null
    return TrackItem(
      path = path,
      title = entry.optString("title"),
      durationMs = entry.optLong("durationMs"),
      eq = eqFromJson(entry.optJSONObject("eq")),
      trimStartMs = entry.optInt("trimStartMs", 0),
      trimEndMs = entry.optInt("trimEndMs", 0),
    )
  }

  fun eqFromJson(json: JSONObject?): EqSettings = if (json == null) {
    EqSettings.DEFAULT
  } else {
    val low = json.optInt("low", 0)
    EqSettings(
      preset = json.optString("preset", "flat"),
      low = low,
      lowMid = json.optInt("lowMid", low),
      mid = json.optInt("mid", 0),
      high = json.optInt("high", 0),
    )
  }

  fun queueToJson(queue: List<TrackItem>): String {
    val array = JSONArray()
    queue.forEach { array.put(toJson(it)) }
    return array.toString()
  }

  fun queueFromJson(raw: String): List<TrackItem> {
    val parsed = runCatching { JSONArray(raw) }.getOrNull() ?: return emptyList()
    return (0 until parsed.length()).mapNotNull { index ->
      parsed.optJSONObject(index)?.let(::fromJson)
    }
  }

  // --- Bridge wire format (flat), shared with TypeScript `ports/player-port.ts` ---------------

  fun toWireJson(item: TrackItem): JSONObject = JSONObject()
    .put("path", item.path)
    .put("title", item.title)
    .put("durationMs", item.durationMs)
    .put("eqPreset", item.eq.preset)
    .put("eqLow", item.eq.low)
    .put("eqLowMid", item.eq.lowMid)
    .put("eqMid", item.eq.mid)
    .put("eqHigh", item.eq.high)
    .put("trimStartMs", item.trimStartMs)
    .put("trimEndMs", item.trimEndMs)

  fun fromWireJson(json: JSONObject): TrackItem? {
    val path = json.optString("path").takeIf { it.isNotEmpty() } ?: return null
    return TrackItem(
      path = path,
      title = json.optString("title"),
      durationMs = json.optLong("durationMs"),
      eq = EqSettings(
        preset = json.optString("eqPreset", "flat"),
        low = json.optInt("eqLow", 0),
        lowMid = json.optInt("eqLowMid", 0),
        mid = json.optInt("eqMid", 0),
        high = json.optInt("eqHigh", 0),
      ),
      trimStartMs = json.optInt("trimStartMs", 0),
      trimEndMs = json.optInt("trimEndMs", 0),
    )
  }
}
