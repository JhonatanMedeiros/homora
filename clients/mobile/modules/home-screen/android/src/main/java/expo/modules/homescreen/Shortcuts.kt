package expo.modules.homescreen

import java.net.URLEncoder
import org.json.JSONArray
import org.json.JSONObject

/** Which launcher shortcuts to publish. It has no Android types, so that it is tested on the JVM. */

/** Most launchers show four, whatever Android lets an app register. */
const val SHOWN_BY_LAUNCHERS = 4

sealed interface Destination {
    data object Favorites : Destination

    data object Incidents : Destination

    data class Service(val id: Int, val name: String) : Destination
}

/** What the person chose for one pairing, in their order. */
data class ShortcutSet(val pairing: String, val destinations: List<Destination>)

data class Shortcut(val id: String, val label: Label, val path: String)

private fun encoded(value: String) = URLEncoder.encode(value, "UTF-8")

fun networkPath(pairing: String?) = "network" + (pairing?.let { "?pairing=${encoded(it)}" }.orEmpty())

fun servicePath(id: Int, pairing: String?) =
    "service/$id" + (pairing?.let { "?pairing=${encoded(it)}" }.orEmpty())

/**
 * Ids name the pairing, so that a pinned copy of one server never turns into something of another
 * one that happens to use the same service id.
 */
fun shortcuts(set: ShortcutSet, discreet: Boolean): List<Shortcut> = set.destinations.map { destination ->
    val pairing = set.pairing
    when (destination) {
        Destination.Favorites -> Shortcut(
            "$pairing:favorites",
            Label.Favorites,
            "?filter=favorites&pairing=${encoded(pairing)}",
        )
        Destination.Incidents ->
            Shortcut("$pairing:incidents", Label.Incidents, "incidents?pairing=${encoded(pairing)}")
        is Destination.Service -> Shortcut(
            "$pairing:service:${destination.id}",
            if (discreet) Label.Service(destination.id) else Label.Named(destination.name),
            servicePath(destination.id, pairing),
        )
    }
}

fun parseShortcutSet(text: String?): ShortcutSet? = runCatching {
    val root = JSONObject(text!!)
    val items: JSONArray = root.getJSONArray("items")
    ShortcutSet(
        root.getString("pairing"),
        (0 until items.length()).mapNotNull { index ->
            val item = items.getJSONObject(index)
            when (item.getString("kind")) {
                "favorites" -> Destination.Favorites
                "incidents" -> Destination.Incidents
                "service" -> Destination.Service(item.getInt("id"), item.getString("name"))
                else -> null
            }
        },
    )
}.getOrNull()
