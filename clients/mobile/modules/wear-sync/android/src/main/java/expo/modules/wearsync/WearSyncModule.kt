package expo.modules.wearsync

import com.google.android.gms.tasks.Task
import com.google.android.gms.wearable.DataItem
import com.google.android.gms.wearable.PutDataMapRequest
import com.google.android.gms.wearable.Wearable
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Must match `CONNECTION_PATH` and the keys read by the watch app. */
private const val PATH = "/homora/connection"

/**
 * Shares the connection with the watch through the Wearable Data Layer, which delivers it only to
 * an app with the same application id and signing key.
 */
class WearSyncModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("WearSync")

    // Sending reports a missing watch, so that the person knows nothing arrived.
    AsyncFunction("send") { url: String, token: String, promise: Promise ->
      Wearable.getNodeClient(context).connectedNodes
        .continueWithTask { nodes ->
          check(nodes.result.isNotEmpty()) { "No watch connected" }
          put(url, token)
        }
        .settle(promise)
    }

    // An empty connection tells the watch to forget the one it has. It is stored even with the
    // watch away, and the Data Layer delivers it when the watch comes back.
    AsyncFunction("clear") { promise: Promise -> put("", "").settle(promise) }
  }

  private fun put(url: String, token: String): Task<DataItem> {
    val request = PutDataMapRequest.create(PATH).apply {
      dataMap.putString("url", url)
      dataMap.putString("token", token)
      // A data item is delivered only when it changes.
      dataMap.putLong("sentAt", System.currentTimeMillis())
    }.asPutDataRequest().setUrgent()
    return Wearable.getDataClient(context).putDataItem(request)
  }

  private fun Task<*>.settle(promise: Promise) {
    addOnSuccessListener { promise.resolve(null) }
    addOnFailureListener { error ->
      promise.reject("ERR_WEAR_SYNC", error.message ?: "Could not reach the watch", error)
    }
  }
}
