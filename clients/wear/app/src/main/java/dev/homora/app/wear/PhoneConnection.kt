package dev.homora.app.wear

import android.content.Context
import com.google.android.gms.wearable.DataItem
import com.google.android.gms.wearable.DataMapItem
import dev.homora.app.wear.data.Connection
import dev.homora.app.wear.data.Repository
import dev.homora.app.wear.data.isTokenShaped
import dev.homora.app.wear.data.normalizeServerUrl

/** Written by the phone app (`modules/wear-sync`). */
const val CONNECTION_PATH = "/homora/connection"

/**
 * Applies what the phone sent, once: a data item stays in the Data Layer, and an old one must not
 * undo a connection typed or removed on the watch afterwards.
 */
fun applyPhoneConnection(context: Context, item: DataItem): Boolean {
    if (item.uri.path != CONNECTION_PATH) return false
    val data = DataMapItem.fromDataItem(item).dataMap
    val sentAt = data.getLong("sentAt")
    val seen = context.getSharedPreferences("phone", Context.MODE_PRIVATE)
    if (sentAt <= seen.getLong("sentAt", 0)) return false
    val repository = Repository(context)
    val url = data.getString("url").orEmpty()
    val token = data.getString("token").orEmpty()
    if (url.isEmpty() && token.isEmpty()) {
        repository.disconnect()
    } else {
        val address = normalizeServerUrl(url, BuildConfig.DEBUG) ?: return false
        if (!isTokenShaped(token)) return false
        repository.connect(Connection(address, token))
    }
    seen.edit().putLong("sentAt", sentAt).apply()
    updateSurfaces(context)
    return true
}
