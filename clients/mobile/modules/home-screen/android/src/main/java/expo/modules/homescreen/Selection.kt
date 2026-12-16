package expo.modules.homescreen

import org.json.JSONArray
import org.json.JSONObject

/** What one placed widget shows. Only ids: they mean something with their pairing alone. */
sealed interface Selection {
    data object All : Selection

    data object Favorites : Selection

    data class Group(val id: Int) : Selection

    data class Services(val ids: List<Int>) : Selection

    /** The single-service widget. */
    data class Single(val id: Int) : Selection
}

fun Selection.toJson(): JSONObject = when (this) {
    Selection.All -> JSONObject().put("scope", "all")
    Selection.Favorites -> JSONObject().put("scope", "favorites")
    is Selection.Group -> JSONObject().put("scope", "group").put("id", id)
    is Selection.Services -> JSONObject().put("scope", "services").put("ids", JSONArray(ids))
    is Selection.Single -> JSONObject().put("scope", "service").put("id", id)
}

fun readSelection(value: JSONObject?): Selection? = runCatching {
    when (value!!.getString("scope")) {
        "all" -> Selection.All
        "favorites" -> Selection.Favorites
        "group" -> Selection.Group(value.getInt("id"))
        "services" -> value.getJSONArray("ids").let { ids ->
            Selection.Services((0 until ids.length()).map(ids::getInt))
        }
        "service" -> Selection.Single(value.getInt("id"))
        else -> null
    }
}.getOrNull()

/** The selections of every pairing by placed widget, stored as one text. */
data class Selections(val byPairing: Map<String, Map<Int, Selection>> = emptyMap()) {
    fun get(pairing: String, widget: Int) = byPairing[pairing]?.get(widget)

    fun set(pairing: String, widget: Int, selection: Selection) =
        Selections(byPairing + (pairing to (byPairing[pairing].orEmpty() + (widget to selection))))

    fun removeWidgets(widgets: Collection<Int>) =
        Selections(byPairing.mapValues { (_, all) -> all - widgets.toSet() }.filterValues { it.isNotEmpty() })

    fun removePairing(pairing: String) = Selections(byPairing - pairing)

    /**
     * Gives the widgets placed before this version the choice every widget shared. A group belongs to
     * the server in use, so the other pairings get all services in its place.
     */
    fun adopt(shared: Selection, active: String, others: List<String>, widgets: List<Int>): Selections {
        val elsewhere = if (shared is Selection.Group) Selection.All else shared
        return widgets.fold(this) { result, widget ->
            (listOf(active) + others).fold(result) { next, pairing ->
                if (next.get(pairing, widget) != null) next
                else next.set(pairing, widget, if (pairing == active) shared else elsewhere)
            }
        }
    }

    fun serialize(): String = JSONObject(
        byPairing.mapValues { (_, all) ->
            JSONObject(all.entries.associate { (widget, selection) -> widget.toString() to selection.toJson() })
        },
    ).toString()
}

fun parseSelections(text: String?): Selections = runCatching {
    val root = JSONObject(text!!)
    Selections(
        root.keys().asSequence().associateWith { pairing ->
            val all = root.getJSONObject(pairing)
            all.keys().asSequence().mapNotNull { widget ->
                val selection = readSelection(all.optJSONObject(widget)) ?: return@mapNotNull null
                (widget.toIntOrNull() ?: return@mapNotNull null) to selection
            }.toMap()
        },
    )
}.getOrDefault(Selections())
