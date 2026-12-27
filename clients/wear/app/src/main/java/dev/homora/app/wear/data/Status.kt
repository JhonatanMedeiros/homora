package dev.homora.app.wear.data

import java.net.URI
import org.json.JSONException
import org.json.JSONObject

/** The contract of `GET /api/device/status` (see `packages/device-contract` and ADR 0037). */
enum class Availability { AVAILABLE, UNAVAILABLE, UNKNOWN }

data class Service(
    val id: Int,
    val name: String,
    val availability: Availability,
    val maintenance: Boolean,
    val downSince: String?,
    // The fields below are absent from older servers.
    val latencyMs: Int? = null,
    val degraded: Boolean = false,
    val groupId: Int? = null,
    /** Pinned in the web. */
    val pinned: Boolean = false,
)

data class Heartbeat(
    val id: Int,
    val name: String,
    val availability: Availability,
    val maintenance: Boolean,
    val manuallyResolved: Boolean,
    val serviceId: Int? = null,
)

data class Group(val id: Int, val name: String)

data class Capacity(
    val name: String,
    val metric: String,
    val freshness: String,
    val severity: String?,
    val percent: Double?,
    val observedAt: String?,
    val maintenance: String? = null,
)

data class Status(
    val total: Int,
    val online: Int,
    val offline: Int,
    val unknown: Int,
    /** Offline first, as the server orders them. */
    val services: List<Service>,
    /** In the order of the web. */
    val groups: List<Group> = emptyList(),
    val features: Set<String> = emptySet(),
    val capacity: List<Capacity> = emptyList(),
    val heartbeats: List<Heartbeat> = emptyList(),
    val heartbeatsTruncated: Boolean = false,
    /** Only the start of the list arrived: `total` still counts every service. */
    val servicesTruncated: Boolean = false,
    /** Older servers say nothing about slowness, which is not the same as nothing being slow. */
    val reportsDegraded: Boolean = false,
    /** Null on an older server; empty when no connectivity reference was marked. */
    val network: List<NetworkLink>? = null,
)

data class Connection(val url: String, val token: String)

/** Null when the text is not the expected contract (wrong address or newer server). */
fun parseStatus(text: String): Status? =
    try {
        val root = JSONObject(text)
        require(root.getInt("version") == 1)
        val summary = root.getJSONObject("summary")
        val services = root.getJSONArray("services")
        Status(
            total = summary.getInt("total"),
            online = summary.getInt("online"),
            offline = summary.getInt("offline"),
            unknown = summary.getInt("unknown"),
            services = (0 until services.length()).map { index ->
                val item = services.getJSONObject(index)
                Service(
                    id = item.getInt("id"),
                    name = item.getString("name"),
                    availability = when (item.getString("status")) {
                        "available" -> Availability.AVAILABLE
                        "unavailable" -> Availability.UNAVAILABLE
                        "unknown" -> Availability.UNKNOWN
                        else -> throw JSONException("Unknown status")
                    },
                    maintenance = item.getBoolean("maintenance"),
                    downSince = if (item.isNull("downSince")) null else item.getString("downSince"),
                    latencyMs = if (item.isNull("latencyMs")) null else item.getInt("latencyMs"),
                    degraded = item.optBoolean("degraded"),
                    groupId = if (item.isNull("groupId")) null else item.getInt("groupId"),
                    pinned = item.optBoolean("pinned"),
                )
            },
            heartbeats = root.optJSONArray("heartbeats").let { list ->
                (0 until (list?.length() ?: 0)).mapNotNull { index ->
                    list?.optJSONObject(index)?.let(::readHeartbeat)
                }
            },
            heartbeatsTruncated = root.optBoolean("heartbeatsTruncated"),
            servicesTruncated = root.optBoolean("servicesTruncated"),
            groups = root.optJSONArray("groups").let { groups ->
                (0 until (groups?.length() ?: 0)).map { index ->
                    val group = groups!!.getJSONObject(index)
                    Group(group.getInt("id"), group.getString("name"))
                }
            },
            capacity = readCapacity(root),
            network = readNetwork(root),
            reportsDegraded = services.length() > 0 &&
                (0 until services.length()).all { services.getJSONObject(it).has("degraded") },
            features = root.optJSONArray("features").let { features ->
                (0 until (features?.length() ?: 0)).map { features!!.getString(it) }.toSet()
            },
        )
    } catch (_: JSONException) {
        null
    } catch (_: IllegalArgumentException) {
        null
    }

/** Optional fields never invalidate the service status on an older or malformed server. */
private fun readCapacity(root: JSONObject): List<Capacity> = runCatching {
    val values = root.optJSONObject("capacity")?.optJSONArray("items") ?: return emptyList()
    if (values.length() > 20) return emptyList()
    (0 until values.length()).mapNotNull { index ->
        val item = values.optJSONObject(index) ?: return@mapNotNull null
        val name = item.optString("name")
        val metric = item.optString("metric")
        val freshness = item.optString("freshness")
        val severity = if (item.isNull("severity")) null else item.optString("severity")
        val percent = if (item.isNull("percent")) null else item.optDouble("percent")
        val observedAt = if (item.isNull("observedAt")) null else item.optString("observedAt")
        val maintenance = item.optString("maintenance").takeIf { it in setOf("active", "missing") }
        if (name.isEmpty() || name.length > 128 || metric !in setOf("cpu", "memory", "disk") || freshness !in setOf("fresh", "stale", "unavailable") || severity !in setOf(null, "normal", "attention", "critical") || (percent != null && (!percent.isFinite() || percent < 0))) null
        else Capacity(name, metric, freshness, severity, percent, observedAt, maintenance)
    }
}.getOrDefault(emptyList())
private fun readHeartbeat(item: JSONObject): Heartbeat? {
    return try {
    val availability = when (item.getString("status")) {
        "available" -> Availability.AVAILABLE
        "unavailable" -> Availability.UNAVAILABLE
        "unknown" -> Availability.UNKNOWN
        else -> return null
    }
    Heartbeat(item.getInt("id"), item.getString("name"), availability,
        item.getBoolean("maintenance"), item.optBoolean("manuallyResolved"),
        item.optInt("serviceId").takeIf { it > 0 })
    } catch (_: JSONException) {
        null
    }
}

private val LOOPBACK = setOf("localhost", "127.0.0.1", "10.0.2.2")

/**
 * The server's base address, or null when it cannot be used. The token travels in every request, so
 * plain HTTP is accepted only to the local host, and only in development builds.
 */
fun normalizeServerUrl(input: String, allowLocalHttp: Boolean): String? {
    val text = input.trim()
    if (text.isEmpty()) return null
    val uri = runCatching { URI(if ("://" in text) text else "https://$text") }.getOrNull() ?: return null
    val host = uri.host ?: return null
    if (uri.rawUserInfo != null || uri.rawQuery != null || uri.rawFragment != null) return null
    val scheme = uri.scheme.lowercase()
    val secure = scheme == "https" || (allowLocalHttp && scheme == "http" && host in LOOPBACK)
    if (!secure) return null
    return "$scheme://${uri.rawAuthority}${uri.rawPath.trimEnd('/')}"
}

fun isTokenShaped(token: String) = Regex("^hmd_[A-Za-z0-9_-]{20,}$").matches(token)
