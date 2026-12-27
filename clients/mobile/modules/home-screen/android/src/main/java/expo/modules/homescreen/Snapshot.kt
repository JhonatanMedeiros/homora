package expo.modules.homescreen

import org.json.JSONArray
import org.json.JSONObject

/** What the app last read from the server in use. It never holds an address or a token. */
data class Snapshot(
    val pairing: String,
    /** Null while nothing was read, or after the server refused the token. */
    val services: List<ServiceEntry>?,
    val groups: List<GroupEntry>,
    /** When the server produced the last good answer. */
    val updatedAt: Long?,
    /** When the phone received it, by its own clock: what decides that it is old. */
    val receivedAt: Long,
    /** Why the latest attempt failed, if it did. */
    val failure: Failure?,
    /** Null until an answer was read by a version of the app that knows the summary. */
    val network: NetworkSummary? = null,
) {
    fun service(id: Int) = services?.firstOrNull { it.id == id }
}

enum class ServiceState { AVAILABLE, UNAVAILABLE, UNKNOWN }

enum class Failure { UNREACHABLE, UNAUTHORIZED, INVALID_ANSWER, RATE_LIMITED }

data class ServiceEntry(
    val id: Int,
    val name: String,
    val state: ServiceState,
    val maintenance: Boolean = false,
    val degraded: Boolean = false,
    val groupId: Int? = null,
    val favorite: Boolean = false,
)

data class GroupEntry(val id: Int, val name: String)

/** [links] is null when the server sends no summary, and empty when no reference was marked. */
data class NetworkSummary(val links: List<NetworkEntry>?)

enum class NetworkKind { EXTERNAL, LOCAL }

enum class NetworkState { OK, ATTENTION, DOWN, MAINTENANCE, UNKNOWN }

/** One kind of connectivity reference, added up: no name or address exists for it. */
data class NetworkEntry(
    val kind: NetworkKind,
    val state: NetworkState,
    val total: Int,
    val answering: Int,
    val stale: Boolean = false,
)

private fun <T> JSONArray.map(read: (JSONObject) -> T): List<T> =
    (0 until length()).map { read(getJSONObject(it)) }

private inline fun <reified E : Enum<E>> enumOf(value: String?): E? =
    enumValues<E>().firstOrNull { it.name.equals(value?.replace('-', '_'), ignoreCase = true) }

fun readServices(array: JSONArray): List<ServiceEntry> = array.map { item ->
    ServiceEntry(
        id = item.getInt("id"),
        name = item.getString("name"),
        // Whatever cannot be read is unknown, never healthy.
        state = enumOf<ServiceState>(item.optString("state")) ?: ServiceState.UNKNOWN,
        maintenance = item.optBoolean("maintenance"),
        degraded = item.optBoolean("degraded"),
        groupId = if (item.isNull("groupId")) null else item.getInt("groupId"),
        favorite = item.optBoolean("favorite"),
    )
}

fun readGroups(array: JSONArray): List<GroupEntry> =
    array.map { GroupEntry(it.getInt("id"), it.getString("name")) }

fun readFailure(value: String?): Failure? = enumOf<Failure>(value)

/** Null when the entry cannot be read as the contract reads it. */
private fun readNetworkEntry(item: JSONObject?): NetworkEntry? {
    if (item == null) return null
    val kind = enumOf<NetworkKind>(item.optString("kind")) ?: return null
    val total = item.count("total") ?: return null
    val answering = item.count("answering") ?: return null
    if (answering > total) return null
    return NetworkEntry(
        kind = kind,
        state = enumOf<NetworkState>(item.optString("state")) ?: NetworkState.UNKNOWN,
        total = total,
        answering = answering,
        stale = item.optBoolean("stale"),
    )
}

private fun JSONObject.count(key: String): Int? = (opt(key) as? Number)?.toDouble()
    ?.takeIf { it >= 0 && it <= Int.MAX_VALUE && it % 1 == 0.0 }
    ?.toInt()

/** Null unless every entry can be read: part of a list would read as the whole summary. */
private fun readNetworkEntries(array: JSONArray): List<NetworkEntry>? {
    val links = (0 until array.length()).map { readNetworkEntry(array.optJSONObject(it)) ?: return null }
    return links.takeIf { it.distinctBy(NetworkEntry::kind).size == it.size }
}

/** Reads the `network` field of what the app publishes and of what is stored. */
fun readNetworkSummary(root: JSONObject): NetworkSummary? =
    if (!root.has("network")) null
    else NetworkSummary(root.optJSONArray("network")?.let(::readNetworkEntries))

private fun NetworkSummary.toJson(): Any = links?.let { list ->
    JSONArray(
        list.map {
            JSONObject()
                .put("kind", it.kind.name)
                .put("state", it.state.name)
                .put("total", it.total)
                .put("answering", it.answering)
                .put("stale", it.stale)
        },
    )
} ?: JSONObject.NULL

fun Snapshot.toJson(): String = JSONObject()
    .put("pairing", pairing)
    .put("updatedAt", updatedAt)
    .put("receivedAt", receivedAt)
    .put("failure", failure?.name)
    .put(
        "services",
        services?.let { list ->
            JSONArray(
                list.map {
                    JSONObject()
                        .put("id", it.id)
                        .put("name", it.name)
                        .put("state", it.state.name)
                        .put("maintenance", it.maintenance)
                        .put("degraded", it.degraded)
                        .put("groupId", it.groupId)
                        .put("favorite", it.favorite)
                },
            )
        },
    )
    .put("groups", JSONArray(groups.map { JSONObject().put("id", it.id).put("name", it.name) }))
    .apply { network?.let { put("network", it.toJson()) } }
    .toString()

/** Null when the stored text cannot be used: a damaged file counts as no data. */
fun parseSnapshot(text: String?): Snapshot? = runCatching {
    val root = JSONObject(text!!)
    Snapshot(
        pairing = root.getString("pairing"),
        services = root.optJSONArray("services")?.let(::readServices),
        groups = root.optJSONArray("groups")?.let(::readGroups).orEmpty(),
        updatedAt = if (root.isNull("updatedAt")) null else root.getLong("updatedAt"),
        receivedAt = root.optLong("receivedAt"),
        failure = if (root.isNull("failure")) null else readFailure(root.getString("failure")),
        network = readNetworkSummary(root),
    )
}.getOrNull()
