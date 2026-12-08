package com.juzetemusichub.importing

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.util.concurrent.Future

/**
 * One shared cancellation flag for the whole import pipeline.
 *
 * A link import is a chain (capture → download → extract); the user cancels it as a whole, so the
 * flag lives outside the individual modules. Long loops check [check] and abort with
 * [CancelledException]; the enclosing module turns that into a `CANCELLED` rejection.
 */
object ImportControl {
  @Volatile
  private var cancelled = false

  @Volatile
  private var activeFuture: Future<*>? = null

  val isCancelled: Boolean
    get() = cancelled

  fun reset() {
    cancelled = false
    activeFuture = null
  }

  fun cancel() {
    cancelled = true
    // Best-effort: interrupts the thread blocked on yt-dlp's future. Python itself may finish in
    // the background, but the JS side gets CANCELLED and the partial file is removed.
    activeFuture?.cancel(true)
  }

  fun check() {
    if (cancelled) {
      throw CancelledException()
    }
  }

  fun watch(future: Future<*>) {
    activeFuture = future
  }

  class CancelledException : RuntimeException("Импорт отменён")
}

/** Pushes `ImportProgress` events to JS; the UI renders the phase and the fraction. */
object ImportEvents {
  fun progress(
    context: ReactApplicationContext,
    phase: String,
    progress: Double,
    bytes: Long = 0L,
  ) {
    try {
      context.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit(
          "ImportProgress",
          Arguments.createMap().apply {
            putString("phase", phase)
            putDouble("progress", progress.coerceIn(0.0, 1.0))
            putDouble("bytes", bytes.toDouble())
          },
        )
    } catch (_: Throwable) {
      // A dropped progress tick must never fail the import itself.
    }
  }
}
