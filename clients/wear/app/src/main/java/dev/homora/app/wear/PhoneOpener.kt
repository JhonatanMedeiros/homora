package dev.homora.app.wear

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.wear.remote.interactions.RemoteActivityHelper

/**
 * Asks the connected phone to show a service in Homora. The link carries only the id. [done] runs on
 * the main thread and receives false when no phone could be asked.
 */
fun openOnPhone(context: Context, serviceId: Int, done: (Boolean) -> Unit) {
    val intent = Intent(Intent.ACTION_VIEW)
        .addCategory(Intent.CATEGORY_BROWSABLE)
        .setData(Uri.parse("homora://service/$serviceId"))
    val request = RemoteActivityHelper(context).startRemoteActivity(intent)
    request.addListener(
        { done(runCatching { request.get() }.isSuccess) },
        context.mainExecutor,
    )
}
