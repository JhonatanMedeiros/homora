package dev.homora.app.wear

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.wear.remote.interactions.RemoteActivityHelper

/**
 * Asks the connected phone to show a service in Homora. The link carries only the ids, and the
 * pairing keeps the phone from opening the same number of another server. [done] runs on the main
 * thread and receives false when no phone could be asked.
 */
fun openOnPhone(context: Context, serviceId: Int, pairing: String?, done: (Boolean) -> Unit) {
    val query = pairing?.let { "?pairing=${Uri.encode(it)}" }.orEmpty()
    val intent = Intent(Intent.ACTION_VIEW)
        .addCategory(Intent.CATEGORY_BROWSABLE)
        .setData(Uri.parse("homora://service/$serviceId$query"))
    val request = RemoteActivityHelper(context).startRemoteActivity(intent)
    request.addListener(
        { done(runCatching { request.get() }.isSuccess) },
        context.mainExecutor,
    )
}
