package dev.homora.app.wear

import android.content.ComponentName
import android.content.Context
import androidx.wear.tiles.TileService
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester

/** Asks the system to redraw the tile and the complication after the data changed. */
fun updateSurfaces(context: Context) {
    TileService.getUpdater(context).requestUpdate(StatusTileService::class.java)
    ComplicationDataSourceUpdateRequester
        .create(context, ComponentName(context, OfflineComplicationService::class.java))
        .requestUpdateAll()
}
