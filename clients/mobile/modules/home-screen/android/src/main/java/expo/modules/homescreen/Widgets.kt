package expo.modules.homescreen

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.SizeF
import android.widget.RemoteViews

/** After this long a refresh that never answered no longer shows as running. */
private const val REFRESHING_FOR_MS = 60_000L

/** The placed widgets and the drawing of each one with its own choice. */
object Widgets {
    /**
     * The first three names are the providers of earlier versions, drawn then by expo-widgets:
     * keeping them keeps the widgets people placed. Renaming one would remove its widgets.
     */
    val providers = mapOf(
        Kind.SERVICES to "dev.homora.app.HomoraServicesProvider",
        Kind.SUMMARY to "dev.homora.app.HomoraSummaryProvider",
        Kind.COMPACT to "dev.homora.app.HomoraCompactProvider",
        Kind.SINGLE to "dev.homora.app.HomoraSingleServiceProvider",
        Kind.NETWORK to "dev.homora.app.HomoraNetworkProvider",
    )

    fun ids(context: Context, kind: Kind): IntArray = AppWidgetManager.getInstance(context)
        .getAppWidgetIds(ComponentName(context.packageName, providers.getValue(kind)))

    fun kindOf(context: Context, widget: Int): Kind? =
        Kind.entries.firstOrNull { widget in ids(context, it) }

    fun drawAll(context: Context) = Kind.entries.forEach { kind -> draw(context, kind, ids(context, kind)) }

    fun draw(context: Context, kind: Kind, widgets: IntArray) {
        if (widgets.isEmpty()) return
        val store = HomeStore(context)
        val manager = AppWidgetManager.getInstance(context)
        val pairing = store.pairing
        val snapshot = store.snapshot
        val selections = store.selections
        val appearance = store.appearance
        val now = System.currentTimeMillis()
        val renderer = WidgetRenderer(
            context,
            appearance,
            pairing,
            refreshing = now - store.refreshingSince in 0 until REFRESHING_FOR_MS,
            refresh = refreshIntent(context),
            now = now,
        )
        widgets.forEach { widget ->
            val selection = pairing?.let { selections.get(it, widget) }
            val content = content(kind, pairing != null, snapshot, selection, appearance.discreet, now)
            manager.updateAppWidget(widget, sized(context, manager, widget, kind, renderer, content))
        }
    }

    private fun refreshIntent(context: Context) = PendingIntent.getBroadcast(
        context,
        0,
        Intent(context, WidgetActionReceiver::class.java).setAction(WidgetActionReceiver.REFRESH),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    /** One layout per size the launcher reports, so that rotating needs no redraw. */
    private fun sized(
        context: Context,
        manager: AppWidgetManager,
        widget: Int,
        kind: Kind,
        renderer: WidgetRenderer,
        content: Content,
    ): RemoteViews {
        val options = manager.getAppWidgetOptions(widget)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            @Suppress("DEPRECATION")
            val sizes = options.getParcelableArrayList<SizeF>(AppWidgetManager.OPTION_APPWIDGET_SIZES)
            if (!sizes.isNullOrEmpty())
                return RemoteViews(sizes.associateWith { renderer.render(kind, content, it.width, it.height) })
        }
        // Portrait: the narrow width with the tall height.
        val width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH)
        val height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)
        val info = manager.getAppWidgetInfo(widget)
        val density = context.resources.displayMetrics.density
        return renderer.render(
            kind,
            content,
            if (width > 0) width.toFloat() else (info?.minWidth ?: 0) / density,
            if (height > 0) height.toFloat() else (info?.minHeight ?: 0) / density,
        )
    }
}
