package dev.homora.app.wear.data

import java.net.URI
import org.json.JSONException
import org.json.JSONObject

/** The contract of `GET /api/device/status` (see `packages/shared/src/devices.ts` and ADR 0034). */
enum class Availability { AVAILABLE, UNAVAILABLE, UNKNOWN }

data class Service(
    val id: Int,
    val name: String,
    val availability: Availability,
    val maintenance: Boolean,
    val downSince: String?,
)

data class Status(
    val total: Int,
    val online: Int,
    val offline: Int,
    val unknown: Int,
    /** Offline first, as the server orders them. */
    val services: List<Service>,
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
                )
            },
        )
    } catch (_: JSONException) {
        null
    } catch (_: IllegalArgumentException) {
        null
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
