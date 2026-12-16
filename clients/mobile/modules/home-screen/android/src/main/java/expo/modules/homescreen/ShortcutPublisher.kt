package expo.modules.homescreen

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.util.Log
import androidx.core.content.pm.ShortcutInfoCompat
import androidx.core.content.pm.ShortcutManagerCompat
import androidx.core.graphics.drawable.IconCompat

/** Hands the shortcuts of the pairing in use to the launcher. */
object ShortcutPublisher {
    fun capacity(context: Context): Int =
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N_MR1) 0
        else minOf(ShortcutManagerCompat.getMaxShortcutCountPerActivity(context), SHOWN_BY_LAUNCHERS)

    /**
     * Never throws: a launcher without shortcuts, or one that refuses them, changes nothing else.
     * [again] publishes what did not visibly change too, for an update of the app.
     */
    fun apply(context: Context, again: Boolean = false) {
        try {
            if (capacity(context) > 0) publish(context, again)
        } catch (error: Exception) {
            Log.w("HomoraShortcuts", "Could not update the shortcuts", error)
        }
    }

    private fun publish(context: Context, again: Boolean) {
        val store = HomeStore(context)
        val set = store.shortcuts?.takeIf { it.pairing == store.pairing }
        val wanted = set?.let { shortcuts(it, store.appearance.discreet) }.orEmpty()
        val byId = wanted.associateBy { it.id }
        val pinned = ShortcutManagerCompat.getShortcuts(context, ShortcutManagerCompat.FLAG_MATCH_PINNED)

        // Pinned copies outlive the list. Those left behind lose their name before they are disabled,
        // because a disabled copy stays on the home screen.
        val stale = pinned.filter { it.id !in byId }
        if (stale.isNotEmpty()) {
            ShortcutManagerCompat.updateShortcuts(
                context,
                stale.map { info(context, Shortcut(it.id, Label.App, ""), 0) },
            )
            ShortcutManagerCompat.disableShortcuts(
                context,
                stale.map { it.id },
                context.getString(R.string.homora_shortcut_unavailable),
            )
        }
        val returning = pinned.filter { it.id in byId && !it.isEnabled }
        if (returning.isNotEmpty())
            ShortcutManagerCompat.enableShortcuts(
                context,
                returning.map { info(context, byId.getValue(it.id), 0) },
            )

        val shown = wanted.take(capacity(context)).mapIndexed { rank, it -> info(context, it, rank) }
        val published = ShortcutManagerCompat.getDynamicShortcuts(context).sortedBy { it.rank }
        // Android limits how often an app in the background may publish, so only changes are sent.
        if (again || published.map { it.id to it.shortLabel.toString() } != shown.map { it.id to it.shortLabel.toString() })
            ShortcutManagerCompat.setDynamicShortcuts(context, shown)
        // Pinned copies that are not among the shown ones keep their label up to date too.
        val others = pinned.mapNotNull { byId[it.id] }.filter { it.id !in shown.map { info -> info.id } }
        if (others.isNotEmpty())
            ShortcutManagerCompat.updateShortcuts(context, others.map { info(context, it, 0) })
    }

    private fun info(context: Context, shortcut: Shortcut, rank: Int): ShortcutInfoCompat {
        val icon = when (shortcut.label) {
            Label.Favorites -> R.drawable.homora_shortcut_favorites
            Label.Incidents -> R.drawable.homora_shortcut_incidents
            else -> R.drawable.homora_shortcut_service
        }
        val label = context.label(shortcut.label)
        return ShortcutInfoCompat.Builder(context, shortcut.id)
            .setShortLabel(label)
            .setLongLabel(label)
            .setIcon(IconCompat.createWithResource(context, icon))
            .setRank(rank)
            // A link with identifiers only, which the app checks against the pairing in use.
            // The task starts over, as for widgets: a link delivered to a task whose process
            // Android ended is lost.
            .setIntent(
                Intent(Intent.ACTION_VIEW, Uri.parse("homora://" + shortcut.path))
                    .setPackage(context.packageName)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK),
            )
            .build()
    }
}
