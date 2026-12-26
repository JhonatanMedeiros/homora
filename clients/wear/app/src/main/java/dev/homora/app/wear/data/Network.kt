package dev.homora.app.wear.data

import java.time.Instant
import org.json.JSONObject

/** The network summary of `GET /api/device/status`: counts only, with no name or address. */
enum class NetworkKind { EXTERNAL, LOCAL }

enum class NetworkState { OK, ATTENTION, DOWN, MAINTENANCE, UNKNOWN }

data class NetworkLink(
    val kind: NetworkKind,
    val state: NetworkState,
    val total: Int,
    val answering: Int,
    val checkedAt: String? = null,
    val downSince: String? = null,
    /** The server's own check is old. */
    val stale: Boolean = false,
)

/**
 * Null when the server sends none, or one that cannot be read whole: a list with entries missing
 * would read as "no reference marked".
 */
fun readNetwork(root: JSONObject): List<NetworkLink>? {
    val values = root.optJSONObject("network")?.optJSONArray("links") ?: return null
    if (values.length() > NetworkKind.entries.size) return null
    val links = (0 until values.length()).map { readLink(values.optJSONObject(it)) ?: return null }
    return links.takeIf { it.distinctBy(NetworkLink::kind).size == it.size }
}

private fun readLink(item: JSONObject?): NetworkLink? {
    if (item == null) return null
    val kind = NetworkKind.entries.firstOrNull { it.name.lowercase() == item.optString("kind") } ?: return null
    val total = item.count("total") ?: return null
    val answering = item.count("answering") ?: return null
    if (answering > total || !item.hasTime("checkedAt") || !item.hasTime("downSince")) return null
    return NetworkLink(
        kind = kind,
        // Whatever cannot be read is unknown, never healthy.
        state = NetworkState.entries.firstOrNull { it.name.lowercase() == item.optString("state") }
            ?: NetworkState.UNKNOWN,
        total = total,
        answering = answering,
        checkedAt = item.time("checkedAt"),
        downSince = item.time("downSince"),
        stale = item.opt("stale") == true,
    )
}

/** A whole number written as one, unlike `optInt`, which cuts 1.9 and reads text. */
private fun JSONObject.count(key: String): Int? = (opt(key) as? Number)?.toDouble()
    ?.takeIf { it >= 0 && it <= Int.MAX_VALUE && it % 1 == 0.0 }
    ?.toInt()

/** Present, and either null or a moment the screen can show. */
private fun JSONObject.hasTime(key: String): Boolean {
    if (!has(key)) return false
    if (isNull(key)) return true
    val text = opt(key) as? String ?: return false
    return runCatching { Instant.parse(text) }.isSuccess
}

private fun JSONObject.time(key: String) = if (isNull(key)) null else getString(key)

/** What the detail writes under the state. */
data class NetworkFacts(val count: Pair<Int, Int>?, val checkedAt: String?, val downSince: String?)

/** A count reads as now, so a saved answer keeps only what is dated. */
fun NetworkLink.facts(cached: Boolean) = NetworkFacts(
    (answering to total).takeUnless { cached },
    checkedAt,
    downSince.takeUnless { cached },
)

private val SEVERITY = listOf(
    NetworkState.DOWN,
    NetworkState.ATTENTION,
    NetworkState.UNKNOWN,
    NetworkState.MAINTENANCE,
    NetworkState.OK,
)

/** What the network tile says. */
sealed interface NetworkGlance {
    data object NeedsConnection : NetworkGlance

    /** Nothing current: the answer is old, or the latest attempt failed. */
    data class NoData(val lastRead: Long?, val failure: Failure?) : NetworkGlance

    /** The server is older than the summary. */
    data object Unsupported : NetworkGlance

    /** No connectivity reference was marked on the server. */
    data object Unset : NetworkGlance

    /** [links] has the most serious first. */
    data class Shown(val links: List<NetworkLink>, val readAt: Long) : NetworkGlance
}

fun networkGlance(connected: Boolean, snapshot: Snapshot, now: Long): NetworkGlance {
    if (!connected) return NetworkGlance.NeedsConnection
    val status = snapshot.current(now)
    if (status == null || snapshot.failure != null) {
        return NetworkGlance.NoData(snapshot.receivedAt.takeIf { snapshot.status != null }, snapshot.failure)
    }
    val links = status.network ?: return NetworkGlance.Unsupported
    if (links.isEmpty()) return NetworkGlance.Unset
    return NetworkGlance.Shown(links.sortedBy { SEVERITY.indexOf(it.state) }, snapshot.receivedAt)
}
