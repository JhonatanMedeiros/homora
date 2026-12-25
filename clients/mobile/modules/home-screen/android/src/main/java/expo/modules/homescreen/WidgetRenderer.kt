package expo.modules.homescreen

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import android.text.format.DateUtils
import android.view.View
import android.widget.RemoteViews

private const val SCHEME = "homora://"

/** A link into the app. It carries identifiers only, and the app checks the pairing again. */
fun appLink(context: Context, path: String): PendingIntent {
    // The task starts over, because a link delivered to a task whose process Android ended arrives
    // before JavaScript listens and is lost.
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(SCHEME + path))
        .setPackage(context.packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
    return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
}

fun Context.label(label: Label): String = when (label) {
    Label.App -> getString(R.string.homora_app_name)
    Label.Favorites -> getString(R.string.homora_favorites)
    Label.Selected -> getString(R.string.homora_selected)
    Label.Incidents -> getString(R.string.homora_incidents)
    Label.Network -> getString(R.string.homora_network)
    is Label.Named -> label.name
    is Label.Service -> getString(R.string.homora_generic_service, label.id)
    is Label.Group -> getString(R.string.homora_generic_group, label.id)
}

private fun Context.notice(notice: Notice): String = getString(
    when (notice) {
        Notice.UNPAIRED -> R.string.homora_notice_unpaired
        Notice.LOADING -> R.string.homora_notice_loading
        Notice.UNAUTHORIZED -> R.string.homora_notice_unauthorized
        Notice.UNREACHABLE -> R.string.homora_notice_unreachable
        Notice.INVALID_ANSWER -> R.string.homora_notice_invalid
        Notice.RATE_LIMITED -> R.string.homora_notice_rate
        Notice.STALE -> R.string.homora_notice_stale
        Notice.EMPTY -> R.string.homora_notice_empty
        Notice.NO_FAVORITES -> R.string.homora_notice_no_favorites
        Notice.GROUP_GONE -> R.string.homora_notice_group_gone
        Notice.SELECTION_GONE -> R.string.homora_notice_selection_gone
        Notice.UNSET -> R.string.homora_notice_unset
        Notice.SERVICE_GONE -> R.string.homora_notice_service_gone
        Notice.NETWORK_UNSUPPORTED -> R.string.homora_notice_network_unsupported
        Notice.NETWORK_UNSET -> R.string.homora_notice_network_unset
    },
)

private fun Context.stateText(state: RowState): String = getString(
    when (state) {
        RowState.ONLINE -> R.string.homora_online
        RowState.DEGRADED -> R.string.homora_degraded
        RowState.OFFLINE -> R.string.homora_offline
        RowState.UNKNOWN -> R.string.homora_unknown
        RowState.MAINTENANCE -> R.string.homora_maintenance
    },
)

private fun Context.networkStateText(row: NetworkRow): String = getString(
    when (row.state) {
        RowState.ONLINE -> R.string.homora_network_ok
        RowState.DEGRADED -> R.string.homora_network_attention
        RowState.OFFLINE -> R.string.homora_network_down
        RowState.MAINTENANCE -> R.string.homora_maintenance
        RowState.UNKNOWN ->
            if (row.oldCheck) R.string.homora_network_old else R.string.homora_unknown
    },
)

/** A different shape per state, so that color is not the only difference. */
private fun mark(state: RowState) = when (state) {
    RowState.ONLINE -> "●"
    RowState.DEGRADED -> "▲"
    RowState.OFFLINE -> "■"
    RowState.UNKNOWN -> "○"
    RowState.MAINTENANCE -> "◆"
}

/** Sets colors that follow the home screen theme where Android can, or the chosen theme. */
private class Painter(private val context: Context, private val appearance: Appearance) {
    private val night = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK ==
        Configuration.UI_MODE_NIGHT_YES

    fun paint(views: RemoteViews, id: Int, method: String, color: (Palette) -> Int) {
        val light = color(appearance.light)
        val dark = color(appearance.dark)
        if (appearance.theme == "system" && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            views.setColorInt(id, method, light, dark)
        } else {
            val isDark = appearance.theme == "dark" || (appearance.theme == "system" && night)
            views.setInt(id, method, if (isDark) dark else light)
        }
    }

    fun text(views: RemoteViews, id: Int, value: CharSequence, color: (Palette) -> Int) {
        views.setViewVisibility(id, View.VISIBLE)
        views.setTextViewText(id, value)
        paint(views, id, "setTextColor", color)
    }

    fun state(state: RowState): (Palette) -> Int = when (state) {
        RowState.ONLINE -> Palette::ok
        RowState.DEGRADED -> Palette::warn
        RowState.OFFLINE -> Palette::down
        else -> Palette::muted
    }
}

/** Draws the [content] of one widget at one size. */
class WidgetRenderer(
    private val context: Context,
    private val appearance: Appearance,
    private val pairing: String?,
    private val refreshing: Boolean,
    private val refresh: PendingIntent,
    private val now: Long,
) {
    private val painter = Painter(context, appearance)

    fun render(kind: Kind, content: Content, widthDp: Float, heightDp: Float): RemoteViews {
        val fontScale = context.resources.configuration.fontScale
        val total = if (kind == Kind.NETWORK) content.links.size else content.rows.size
        val plan = planSize(kind, widthDp, heightDp, fontScale, total)
        val layout = when (kind) {
            Kind.SERVICES -> R.layout.homora_widget_services
            Kind.SUMMARY -> R.layout.homora_widget_summary
            Kind.COMPACT -> R.layout.homora_widget_compact
            Kind.SINGLE -> R.layout.homora_widget_single
            Kind.NETWORK -> R.layout.homora_widget_services
        }
        val heroSurface = kind == Kind.SUMMARY || kind == Kind.COMPACT
        val views = RemoteViews(context.packageName, layout)
        painter.paint(views, R.id.homora_background, "setColorFilter", if (heroSurface) Palette::hero else Palette::card)
        views.setOnClickPendingIntent(R.id.homora_root, appLink(context, ""))
        views.setOnClickPendingIntent(R.id.homora_refresh, refresh)
        painter.paint(views, R.id.homora_refresh, "setColorFilter", if (heroSurface) Palette::heroInk else Palette::ink)
        views.setImageViewResource(
            R.id.homora_refresh,
            if (refreshing) R.drawable.homora_ic_waiting else R.drawable.homora_ic_refresh,
        )
        views.setContentDescription(
            R.id.homora_refresh,
            context.getString(if (refreshing) R.string.homora_refreshing else R.string.homora_refresh),
        )
        when (kind) {
            Kind.SERVICES -> list(views, content, plan)
            Kind.SUMMARY -> summary(views, content, plan)
            Kind.COMPACT -> compact(views, content, plan)
            Kind.SINGLE -> single(views, content, plan)
            Kind.NETWORK -> network(views, content, plan)
        }
        return views
    }

    /** "Updated 10:00", or "Last update 10:00" under a notice. */
    private fun updated(content: Content): String? = content.updatedAt?.let { at ->
        val flags = DateUtils.FORMAT_SHOW_TIME or
            if (DateUtils.isToday(at)) 0 else DateUtils.FORMAT_SHOW_DATE or DateUtils.FORMAT_NUMERIC_DATE
        val time = DateUtils.formatDateTime(context, at, flags)
        context.getString(
            if (content.counts == null && content.rows.isEmpty() && content.links.isEmpty())
                R.string.homora_last_update
            else R.string.homora_updated,
            time,
        )
    }

    private fun hide(views: RemoteViews, vararg ids: Int) =
        ids.forEach { views.setViewVisibility(it, View.GONE) }

    private fun show(views: RemoteViews, id: Int, value: String?, color: (Palette) -> Int) {
        if (value.isNullOrEmpty()) hide(views, id) else painter.text(views, id, value, color)
    }

    private fun list(views: RemoteViews, content: Content, plan: SizePlan) {
        val notice = content.notice?.let(context::notice)
            ?: content.missing.takeIf { it > 0 }?.let {
                context.resources.getQuantityString(R.plurals.homora_missing, it, it)
            }
        header(views, content, plan)
        show(views, R.id.homora_notice, notice, Palette::muted)
        views.removeAllViews(R.id.homora_rows)
        // A notice takes the place of one row.
        val rows = if (notice == null) plan.rows else (plan.rows - 1).coerceAtLeast(0)
        content.rows.take(rows).forEach { row ->
            val line = RemoteViews(context.packageName, R.layout.homora_widget_row)
            val name = context.label(row.name)
            val state = context.stateText(row.state)
            painter.text(line, R.id.homora_row_mark, mark(row.state), painter.state(row.state))
            painter.text(line, R.id.homora_row_name, name, Palette::ink)
            if (plan.stateText) painter.text(line, R.id.homora_row_state, state, painter.state(row.state))
            else hide(line, R.id.homora_row_state)
            line.setContentDescription(R.id.homora_row, "$name, $state")
            line.setOnClickPendingIntent(R.id.homora_row, appLink(context, servicePath(row.id, pairing)))
            views.addView(R.id.homora_rows, line)
        }
        val hidden = content.rows.size - rows.coerceAtMost(content.rows.size)
        show(
            views,
            R.id.homora_more,
            hidden.takeIf { it > 0 && plan.overflow }?.let { context.getString(R.string.homora_more, it) },
            Palette::muted,
        )
    }

    /** The header of the widgets that list rows. */
    private fun header(views: RemoteViews, content: Content, plan: SizePlan) {
        if (plan.header) {
            painter.text(views, R.id.homora_title, context.label(content.title), Palette::ink)
            show(views, R.id.homora_updated, updated(content).takeIf { plan.detail }, Palette::muted)
        } else {
            // The refresh button keeps its place.
            views.setViewVisibility(R.id.homora_title, View.INVISIBLE)
            hide(views, R.id.homora_updated)
        }
    }

    private fun network(views: RemoteViews, content: Content, plan: SizePlan) {
        val open = appLink(context, networkPath(pairing))
        views.setOnClickPendingIntent(R.id.homora_root, open)
        header(views, content, plan)
        val notice = content.notice?.let(context::notice)
        show(views, R.id.homora_notice, notice, Palette::muted)
        views.removeAllViews(R.id.homora_rows)
        content.links.take(plan.rows).forEach { link ->
            val line = RemoteViews(context.packageName, R.layout.homora_widget_row)
            val kind = context.getString(
                if (link.kind == NetworkKind.EXTERNAL) R.string.homora_network_external
                else R.string.homora_network_local,
            )
            val state = context.networkStateText(link)
            painter.text(line, R.id.homora_row_mark, mark(link.state), painter.state(link.state))
            painter.text(
                line,
                R.id.homora_row_name,
                context.getString(R.string.homora_network_row, kind, link.answering, link.total),
                Palette::ink,
            )
            if (plan.stateText) painter.text(line, R.id.homora_row_state, state, painter.state(link.state))
            else hide(line, R.id.homora_row_state)
            line.setContentDescription(
                R.id.homora_row,
                context.getString(R.string.homora_network_description, kind, state, link.answering, link.total),
            )
            line.setOnClickPendingIntent(R.id.homora_row, open)
            views.addView(R.id.homora_rows, line)
        }
        val hidden = content.links.size - plan.rows.coerceAtMost(content.links.size)
        show(
            views,
            R.id.homora_more,
            hidden.takeIf { it > 0 && plan.overflow }?.let { context.getString(R.string.homora_more, it) },
            Palette::muted,
        )
    }

    private fun countText(content: Content) =
        content.counts?.let { "${it.online}/${it.total}" } ?: "–"

    private fun summary(views: RemoteViews, content: Content, plan: SizePlan) {
        val counts = content.counts
        val online = context.getString(R.string.homora_online)
        show(views, R.id.homora_title, context.label(content.title).takeIf { plan.header }, Palette::heroMuted)
        painter.text(views, R.id.homora_count, countText(content), Palette::ember)
        views.setContentDescription(
            R.id.homora_count,
            counts?.let { context.getString(R.string.homora_count_description, it.online, it.total) }
                ?: content.notice?.let(context::notice).orEmpty(),
        )
        // Bright status tones stay legible on the dark espresso hero surface in both light and dark modes.
        show(views, R.id.homora_online, "● $online".takeIf { counts != null }) { 0xFF5DD68F.toInt() }
        show(
            views,
            R.id.homora_offline,
            counts?.let { "■ ${context.getString(R.string.homora_offline_count, it.offline)}" },
        ) { 0xFFFF6B68.toInt() }
        val note = content.notice?.let(context::notice)
        val detail = listOfNotNull(note, updated(content).takeIf { plan.detail }).joinToString("\n")
        show(views, R.id.homora_updated, detail.takeIf { note != null || plan.detail }, Palette::heroMuted)
    }

    private fun compact(views: RemoteViews, content: Content, plan: SizePlan) {
        val counts = content.counts
        painter.text(views, R.id.homora_count, countText(content), Palette::ember)
        val (status, color) = when {
            content.notice != null -> context.notice(content.notice) to Palette::heroMuted
            counts != null && counts.offline > 0 ->
                "■ ${context.getString(R.string.homora_offline_count, counts.offline)}" to { _: Palette -> 0xFFFF6B68.toInt() }
            else -> "● ${context.getString(R.string.homora_online)}" to { _: Palette -> 0xFF5DD68F.toInt() }
        }
        views.setContentDescription(
            R.id.homora_count,
            counts?.let { context.getString(R.string.homora_count_description, it.online, it.total) + ". " + status }
                ?: status,
        )
        show(views, R.id.homora_status, status.takeIf { plan.stateText }, color)
        show(views, R.id.homora_updated, updated(content).takeIf { plan.detail }, Palette::heroMuted)
    }

    private fun single(views: RemoteViews, content: Content, plan: SizePlan) {
        val row = content.rows.firstOrNull()
        val name = context.label(row?.name ?: content.title)
        show(views, R.id.homora_title, name.takeIf { plan.header }, Palette::ink)
        val state = row?.let { context.stateText(it.state) }
        val line = when {
            row != null && !plan.header -> "${mark(row.state)} $name"
            row != null && plan.stateText -> "${mark(row.state)} $state"
            row != null -> mark(row.state)
            plan.stateText -> content.notice?.let(context::notice).orEmpty()
            else -> "–"
        }
        painter.text(views, R.id.homora_status, line, row?.let { painter.state(it.state) } ?: Palette::muted)
        val spoken = listOfNotNull(name, state ?: content.notice?.let(context::notice), updated(content))
        views.setContentDescription(R.id.homora_status, spoken.joinToString(", "))
        show(views, R.id.homora_updated, updated(content).takeIf { plan.detail }, Palette::muted)
        val link = row?.let { appLink(context, servicePath(it.id, pairing)) }
        if (link != null) views.setOnClickPendingIntent(R.id.homora_root, link)
    }
}
