package expo.modules.homescreen

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle

open class HomoraWidgetProvider(private val kind: Kind) : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, widgets: IntArray) =
        Widgets.draw(context, kind, widgets)

    override fun onAppWidgetOptionsChanged(
        context: Context,
        manager: AppWidgetManager,
        widget: Int,
        options: Bundle,
    ) = Widgets.draw(context, kind, intArrayOf(widget))

    override fun onDeleted(context: Context, widgets: IntArray) {
        val store = HomeStore(context)
        store.selections = store.selections.removeWidgets(widgets.toList())
    }
}
