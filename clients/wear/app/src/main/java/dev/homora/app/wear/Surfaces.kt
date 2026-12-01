package dev.homora.app.wear

import android.content.ComponentName
import android.content.Context
import androidx.wear.tiles.TileService
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester
import dev.homora.app.wear.data.Availability
import dev.homora.app.wear.data.Service
import dev.homora.app.wear.data.Status

/** Asks the system to redraw the tile and the complication after the data changed. */
fun updateSurfaces(context: Context) {
    TileService.getUpdater(context).requestUpdate(StatusTileService::class.java)
    ComplicationDataSourceUpdateRequester
        .create(context, ComponentName(context, OfflineComplicationService::class.java))
        .requestUpdateAll()
}

/** "Files offline" or "Photos slow". */
fun Context.problemText(service: Service): String = getString(
    if (service.availability == Availability.UNAVAILABLE) R.string.one_offline else R.string.one_slow,
    service.name,
)

/** What to say when no single service needs to be named. */
fun Context.quietText(status: Status): String = when {
    status.offline > 0 -> getString(R.string.many_offline, status.offline)
    status.total == 0 -> getString(R.string.no_services)
    status.unknown > 0 -> getString(R.string.some_unknown, status.unknown)
    else -> getString(R.string.all_online)
}
