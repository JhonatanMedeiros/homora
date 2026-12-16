package dev.homora.app.wear.data

import org.json.JSONObject

/** What the watch face says is decided here, without Android types, so that it is tested on the JVM. */

enum class State { UP, SLOW, DOWN, UNKNOWN, MAINTENANCE }

/** Maintenance is expected, so it hides what the checks found. */
fun stateOf(service: Service): State = when {
    service.maintenance -> State.MAINTENANCE
    service.availability == Availability.UNAVAILABLE -> State.DOWN
    service.availability == Availability.UNKNOWN -> State.UNKNOWN
    service.degraded -> State.SLOW
    else -> State.UP
}

/**
 * Null when the count would be a guess: an older server does not report slowness, and nothing is
 * known about services that have not been checked.
 */
fun slowCount(status: Status): Int? {
    if (!status.reportsDegraded || status.services.all { stateOf(it) == State.UNKNOWN }) return null
    return status.services.count { stateOf(it) == State.SLOW }
}

fun maintenanceCount(status: Status): Int = status.services.count { it.maintenance }

sealed interface Favorite {
    data object NeedsConnection : Favorite

    /** Nothing was chosen for this slot with the server in use. */
    data object NeedsChoice : Favorite

    /** [name] is known from an older answer, which says nothing about the state now. */
    data class NoData(val id: Int, val name: String?) : Favorite

    /** The server no longer lists it. Another service is never shown in its place. */
    data object Gone : Favorite

    data class Shown(val service: Service, val state: State) : Favorite
}

fun favorite(connected: Boolean, current: Status?, known: Status?, chosen: Int?): Favorite {
    if (!connected) return Favorite.NeedsConnection
    if (chosen == null) return Favorite.NeedsChoice
    if (current == null) return Favorite.NoData(chosen, known?.services?.firstOrNull { it.id == chosen }?.name)
    val service = current.services.firstOrNull { it.id == chosen } ?: return Favorite.Gone
    return Favorite.Shown(service, stateOf(service))
}

/**
 * The service chosen for each watch face slot, by pairing, so that a service id of one server is
 * never read against another.
 */
class SlotChoices(private val read: () -> String?, private val write: (String) -> Unit) {
    private fun all(): JSONObject = runCatching { JSONObject(read() ?: "{}") }.getOrDefault(JSONObject())

    fun get(slot: Int, pairing: String): Int? =
        all().optJSONObject(pairing)?.optInt(slot.toString())?.takeIf { it > 0 }

    fun set(slot: Int, pairing: String, service: Int) {
        val root = all()
        val chosen = root.optJSONObject(pairing) ?: JSONObject()
        write(root.put(pairing, chosen.put(slot.toString(), service)).toString())
    }

    /** The slot left the watch face. */
    fun removeSlot(slot: Int) {
        val root = all()
        root.keys().forEach { root.optJSONObject(it)?.remove(slot.toString()) }
        write(root.toString())
    }

    fun removePairing(pairing: String) {
        val root = all()
        root.remove(pairing)
        write(root.toString())
    }
}
