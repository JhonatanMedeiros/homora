package dev.homora.app.wear

import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import androidx.wear.tiles.TileService
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester
import dev.homora.app.wear.data.Availability
import dev.homora.app.wear.data.Service
import dev.homora.app.wear.data.Status
import dev.homora.app.wear.ui.EXTRA_PAIRING
import dev.homora.app.wear.ui.EXTRA_SERVICE
import dev.homora.app.wear.ui.MainActivity

private val COMPLICATIONS = listOf(
    OfflineComplicationService::class.java,
    SummaryComplicationService::class.java,
    SlowComplicationService::class.java,
    FavoriteComplicationService::class.java,
)

/** Asks the system to redraw the tiles and the complications after the data changed. */
fun updateSurfaces(context: Context) {
    TileService.getUpdater(context).requestUpdate(StatusTileService::class.java)
    TileService.getUpdater(context).requestUpdate(NetworkTileService::class.java)
    COMPLICATIONS.forEach {
        ComplicationDataSourceUpdateRequester
            .create(context, ComponentName(context, it))
            .requestUpdateAll()
    }
}

/** The name on the watch face and the tile: a number when names are hidden. */
fun Context.label(id: Int, name: String, discreet: Boolean): String =
    if (discreet) getString(R.string.service_number, id) else name

/** "Files offline" or "Photos slow". */
fun Context.problemText(service: Service, discreet: Boolean): String = getString(
    if (service.availability == Availability.UNAVAILABLE) R.string.one_offline else R.string.one_slow,
    label(service.id, service.name, discreet),
)

/** What to say when no single service needs to be named. */
fun Context.quietText(status: Status): String = when {
    status.offline > 0 -> getString(R.string.many_offline, status.offline)
    status.total == 0 -> getString(R.string.no_services)
    status.unknown > 0 -> getString(R.string.some_unknown, status.unknown)
    else -> getString(R.string.all_online)
}

/**
 * Opens the app, on one service when given. Started over, so that an app left on another screen
 * shows what was tapped.
 */
fun openApp(context: Context, request: Int, service: Int? = null, pairing: String? = null): PendingIntent {
    val intent = Intent(context, MainActivity::class.java)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
    if (service != null) intent.putExtra(EXTRA_SERVICE, service).putExtra(EXTRA_PAIRING, pairing)
    return PendingIntent.getActivity(
        context,
        request,
        intent,
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
}
