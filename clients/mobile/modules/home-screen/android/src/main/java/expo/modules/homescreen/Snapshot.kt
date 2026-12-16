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
    )
}.getOrNull()
