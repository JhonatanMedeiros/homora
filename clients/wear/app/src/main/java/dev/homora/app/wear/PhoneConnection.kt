package dev.homora.app.wear

import android.content.Context
import com.google.android.gms.wearable.DataItem
import com.google.android.gms.wearable.DataMap
import com.google.android.gms.wearable.DataMapItem
import dev.homora.app.wear.data.Connection
import dev.homora.app.wear.data.Repository
import dev.homora.app.wear.data.isTokenShaped
import dev.homora.app.wear.data.normalizeServerUrl

/** Both written by the phone app (`modules/wear-sync`). */
const val CONNECTION_PATH = "/homora/connection"
const val PRIVACY_PATH = "/homora/privacy"

/**
 * Applies what the phone sent, once: a data item stays in the Data Layer, and an old one must not
 * undo a connection typed or removed on the watch afterwards.
 */
fun applyPhoneItem(context: Context, item: DataItem): Boolean {
    val path = item.uri.path
    if (path != CONNECTION_PATH && path != PRIVACY_PATH) return false
    val data = DataMapItem.fromDataItem(item).dataMap
    val sentAt = data.getLong("sentAt")
    val seen = context.getSharedPreferences("phone", Context.MODE_PRIVATE)
    val mark = if (path == PRIVACY_PATH) "privacyAt" else "sentAt"
    if (sentAt <= seen.getLong(mark, 0)) return false
    val repository = Repository(context)
    if (path == PRIVACY_PATH) {
        repository.setHiddenByPhone(data.getBoolean("discreet"))
    } else if (!applyConnection(repository, data)) {
        return false
    }
    seen.edit().putLong(mark, sentAt).apply()
    updateSurfaces(context)
    return true
}

private fun applyConnection(repository: Repository, data: DataMap): Boolean {
    val url = data.getString("url").orEmpty()
    val token = data.getString("token").orEmpty()
    if (url.isEmpty() && token.isEmpty()) {
        repository.disconnect()
    } else {
        val address = normalizeServerUrl(url, BuildConfig.DEBUG) ?: return false
        if (!isTokenShaped(token)) return false
        // Absent from phone apps older than the watch face slots.
        repository.connect(Connection(address, token), data.getString("pairing")?.ifEmpty { null })
    }
    return true
}
