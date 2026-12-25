package dev.homora.app.wear

import android.text.format.DateUtils
import androidx.concurrent.futures.CallbackToFutureAdapter
import androidx.wear.protolayout.DimensionBuilders.expand
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.ModifiersBuilders
import androidx.wear.protolayout.ResourceBuilders
import androidx.wear.protolayout.TimelineBuilders
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.TileService
import com.google.common.util.concurrent.ListenableFuture
import dev.homora.app.wear.data.NetworkGlance
import dev.homora.app.wear.data.NetworkLink
import dev.homora.app.wear.data.NetworkState
import dev.homora.app.wear.data.Repository
import dev.homora.app.wear.data.networkGlance
import java.util.concurrent.Executors

private const val RESOURCES_VERSION = "1"
private const val FRESHNESS_MS = 15 * 60_000L
private val executor = Executors.newSingleThreadExecutor()

/**
 * Whether the external and local connectivity references answer, and when that was read. It names
 * nothing, so it says the same with names hidden.
 */
class NetworkTileService : TileService() {
    override fun onTileRequest(
        requestParams: RequestBuilders.TileRequest,
    ): ListenableFuture<TileBuilders.Tile> = CallbackToFutureAdapter.getFuture { completer ->
        executor.execute {
            runCatching {
                val repository = Repository(this)
                val connected = repository.connection() != null
                val snapshot = repository.refresh(maxAgeMs = 60_000, onRevoked = { updateSurfaces(this) })
                tile(networkGlance(connected, snapshot, System.currentTimeMillis()))
            }.onSuccess(completer::set).onFailure(completer::setException)
        }
        "Homora network tile"
    }

    override fun onTileResourcesRequest(
        requestParams: RequestBuilders.ResourcesRequest,
    ): ListenableFuture<ResourceBuilders.Resources> = CallbackToFutureAdapter.getFuture { completer ->
        completer.set(ResourceBuilders.Resources.Builder().setVersion(RESOURCES_VERSION).build())
        "Homora tile resources"
    }

    private fun tile(glance: NetworkGlance): TileBuilders.Tile {
        val column = LayoutElementBuilders.Column.Builder()
            .addContent(text(getString(R.string.network), 14f, MUTED))
        when (glance) {
            NetworkGlance.NeedsConnection -> column.addContent(text(getString(R.string.tile_connect), 16f, INK))
            is NetworkGlance.NoData -> {
                val message = glance.failure?.let(::failureString) ?: R.string.tile_no_data
                column.addContent(text(getString(message), 14f, INK))
                glance.lastRead?.let { column.addContent(text(getString(R.string.stale, clock(it)), 12f, MUTED)) }
            }
            NetworkGlance.Unsupported -> lines(column, R.string.network_unsupported_short)
            NetworkGlance.Unset -> lines(column, R.string.network_unset_short)
            is NetworkGlance.Shown -> {
                glance.links.forEach { column.addContent(row(it)) }
                column.addContent(text(getString(R.string.updated, clock(glance.readAt)), 12f, MUTED))
            }
        }
        val root = LayoutElementBuilders.Box.Builder()
            .setWidth(expand())
            .setHeight(expand())
            .setModifiers(
                ModifiersBuilders.Modifiers.Builder().setClickable(openTile(network = true)).build(),
            )
            .addContent(column.build())
        return TileBuilders.Tile.Builder()
            .setResourcesVersion(RESOURCES_VERSION)
            .setFreshnessIntervalMillis(FRESHNESS_MS)
            .setTileTimeline(TimelineBuilders.Timeline.fromLayoutElement(root.build()))
            .build()
    }

    /** Two short lines, since one of this length would be cut on a round screen. */
    private fun lines(column: LayoutElementBuilders.Column.Builder, message: Int) =
        getString(message).split('\n').forEach { column.addContent(text(it, 14f, INK)) }

    private fun clock(millis: Long) = DateUtils.formatDateTime(this, millis, DateUtils.FORMAT_SHOW_TIME)

    /** The shape of the mark and the words say the state; the color only helps. */
    private fun row(link: NetworkLink): LayoutElementBuilders.LayoutElement {
        val (mark, colors) = when (link.state) {
            NetworkState.OK -> "●" to (OK to OK_SOFT)
            NetworkState.ATTENTION -> "▲" to (WARN to WARN_SOFT)
            NetworkState.DOWN -> "■" to (DOWN to DOWN_SOFT)
            NetworkState.MAINTENANCE -> "◆" to (MUTED to CARD)
            NetworkState.UNKNOWN -> "○" to (MUTED to CARD)
        }
        return LayoutElementBuilders.Column.Builder()
            .addContent(
                pill("$mark ${getString(kindString(link.kind))}", colors.first, colors.second),
            )
            .addContent(text(getString(stateString(link)), 12f, colors.first))
            .build()
    }
}
