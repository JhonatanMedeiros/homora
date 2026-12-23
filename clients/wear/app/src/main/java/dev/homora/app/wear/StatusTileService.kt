package dev.homora.app.wear

import android.text.format.DateUtils
import androidx.concurrent.futures.CallbackToFutureAdapter
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.ColorBuilders.argb
import androidx.wear.protolayout.DimensionBuilders.degrees
import androidx.wear.protolayout.DimensionBuilders.dp
import androidx.wear.protolayout.DimensionBuilders.expand
import androidx.wear.protolayout.DimensionBuilders.sp
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.ModifiersBuilders
import androidx.wear.protolayout.ResourceBuilders
import androidx.wear.protolayout.TimelineBuilders
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.TileService
import com.google.common.util.concurrent.ListenableFuture
import dev.homora.app.wear.data.Availability
import dev.homora.app.wear.data.Repository
import dev.homora.app.wear.data.Service
import dev.homora.app.wear.data.Snapshot
import dev.homora.app.wear.data.Status
import dev.homora.app.wear.data.favoriteIds
import dev.homora.app.wear.data.mainProblem
import dev.homora.app.wear.ui.MainActivity
import java.time.Instant
import java.util.concurrent.Executors

private const val RESOURCES_VERSION = "1"
private const val FRESHNESS_MS = 15 * 60_000L
private const val OK = 0xFF5DD68F.toInt()
private const val OK_SOFT = 0xFF173221.toInt()
private const val DOWN = 0xFFFF6B68.toInt()
private const val DOWN_SOFT = 0xFF441C1B.toInt()
private const val INK = 0xFFF5F0EA.toInt()
private const val MUTED = 0xFFA39990.toInt()
private const val WARN = 0xFFF3CD52.toInt()
private const val WARN_SOFT = 0xFF3B2D08.toInt()
private val executor = Executors.newSingleThreadExecutor()

/** A ring with the share of each state, the online count and the main problem. */
class StatusTileService : TileService() {
    override fun onTileRequest(
        requestParams: RequestBuilders.TileRequest,
    ): ListenableFuture<TileBuilders.Tile> = CallbackToFutureAdapter.getFuture { completer ->
        executor.execute {
            runCatching {
                val repository = Repository(this)
                val connected = repository.connection() != null
                val snapshot = repository.refresh(maxAgeMs = 60_000, onRevoked = { updateSurfaces(this) })
                tile(connected, snapshot, repository.favorites(), repository.discreet())
            }.onSuccess(completer::set).onFailure(completer::setException)
        }
        "Homora status tile"
    }

    override fun onTileResourcesRequest(
        requestParams: RequestBuilders.ResourcesRequest,
    ): ListenableFuture<ResourceBuilders.Resources> = CallbackToFutureAdapter.getFuture { completer ->
        completer.set(ResourceBuilders.Resources.Builder().setVersion(RESOURCES_VERSION).build())
        "Homora tile resources"
    }

    private fun tile(
        connected: Boolean,
        snapshot: Snapshot,
        chosen: Set<Int>?,
        discreet: Boolean,
    ): TileBuilders.Tile {
        val status = snapshot.current(System.currentTimeMillis())
        val open = ModifiersBuilders.Clickable.Builder()
            .setId("open")
            .setOnClick(
                ActionBuilders.LaunchAction.Builder()
                    .setAndroidActivity(
                        ActionBuilders.AndroidActivity.Builder()
                            .setPackageName(packageName)
                            .setClassName(MainActivity::class.java.name)
                            .build(),
                    )
                    .build(),
            )
            .build()
        val column = LayoutElementBuilders.Column.Builder()
            .addContent(text(getString(R.string.app_name), 14f, MUTED))
        if (status == null) {
            val message = if (connected) R.string.tile_no_data else R.string.tile_connect
            column.addContent(text(getString(message), 16f, INK))
        } else {
            column
                .addContent(text("${status.online}/${status.total}", 40f, INK))
                .addContent(text(getString(R.string.online), 14f, MUTED))
            val problem = mainProblem(status, favoriteIds(status.services, chosen))
            if (problem == null) {
                column.addContent(pill("● ${quietText(status)}", OK, OK_SOFT))
            } else {
                val offline = problem.availability == Availability.UNAVAILABLE
                val mark = if (offline) "■" else "▲"
                column.addContent(
                    pill(
                        "$mark ${problemText(problem, discreet)}",
                        if (offline) DOWN else WARN,
                        if (offline) DOWN_SOFT else WARN_SOFT,
                    ),
                )
                note(status, problem)?.let { column.addContent(text(it, 12f, MUTED)) }
            }
        }
        val root = LayoutElementBuilders.Box.Builder()
            .setWidth(expand())
            .setHeight(expand())
            .setModifiers(ModifiersBuilders.Modifiers.Builder().setClickable(open).build())
        if (status != null && status.total > 0) root.addContent(ring(status))
        root.addContent(column.build())
        return TileBuilders.Tile.Builder()
            .setResourcesVersion(RESOURCES_VERSION)
            .setFreshnessIntervalMillis(FRESHNESS_MS)
            .setTileTimeline(TimelineBuilders.Timeline.fromLayoutElement(root.build()))
            .build()
    }

    /** Since when the service is down and how many others are offline too. */
    private fun note(status: Status, problem: Service): String? {
        if (problem.availability != Availability.UNAVAILABLE) return null
        val since = problem.downSince
            ?.let { runCatching { Instant.parse(it).toEpochMilli() }.getOrNull() }
            ?.let { getString(R.string.since, DateUtils.formatDateTime(this, it, DateUtils.FORMAT_SHOW_TIME)) }
        val others = (status.offline - 1).takeIf { it > 0 }?.let { getString(R.string.more_offline, it) }
        return listOfNotNull(since, others).joinToString(" · ").ifEmpty { null }
    }

    private fun ring(status: Status): LayoutElementBuilders.Arc {
        val arc = LayoutElementBuilders.Arc.Builder()
            .setAnchorAngle(degrees(0f))
            .setAnchorType(LayoutElementBuilders.ARC_ANCHOR_START)
        listOf(status.online to OK, status.offline to DOWN, status.unknown to MUTED)
            .filter { it.first > 0 }
            .forEach { (count, color) ->
                arc.addContent(
                    LayoutElementBuilders.ArcLine.Builder()
                        .setLength(degrees(360f * count / status.total))
                        .setThickness(dp(7f))
                        .setColor(argb(color))
                        .build(),
                )
            }
        return arc.build()
    }

    private fun pill(value: String, color: Int, background: Int) =
        LayoutElementBuilders.Box.Builder()
            .setModifiers(
                ModifiersBuilders.Modifiers.Builder()
                    .setPadding(
                        ModifiersBuilders.Padding.Builder()
                            .setStart(dp(12f))
                            .setEnd(dp(12f))
                            .setTop(dp(4f))
                            .setBottom(dp(4f))
                            .build(),
                    )
                    .setBackground(
                        ModifiersBuilders.Background.Builder()
                            .setColor(argb(background))
                            .setCorner(ModifiersBuilders.Corner.Builder().setRadius(dp(999f)).build())
                            .build(),
                    )
                    .build(),
            )
            .addContent(
                LayoutElementBuilders.Text.Builder()
                    .setText(value)
                    .setMaxLines(1)
                    .setOverflow(LayoutElementBuilders.TEXT_OVERFLOW_ELLIPSIZE)
                    .setFontStyle(
                        LayoutElementBuilders.FontStyle.Builder()
                            .setSize(sp(13f))
                            .setWeight(LayoutElementBuilders.FONT_WEIGHT_BOLD)
                            .setColor(argb(color))
                            .build(),
                    )
                    .build(),
            )
            .build()

    private fun text(value: String, size: Float, color: Int) =
        LayoutElementBuilders.Text.Builder()
            .setText(value)
            .setMaxLines(1)
            .setOverflow(LayoutElementBuilders.TEXT_OVERFLOW_ELLIPSIZE)
            .setFontStyle(
                LayoutElementBuilders.FontStyle.Builder()
                    .setSize(sp(size))
                    .setColor(argb(color))
                    .build(),
            )
            .setModifiers(
                ModifiersBuilders.Modifiers.Builder()
                    .setPadding(
                        ModifiersBuilders.Padding.Builder().setStart(dp(24f)).setEnd(dp(24f)).build(),
                    )
                    .build(),
            )
            .build()
}
