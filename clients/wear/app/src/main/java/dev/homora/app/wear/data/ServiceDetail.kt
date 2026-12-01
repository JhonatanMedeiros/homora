package dev.homora.app.wear.data

import org.json.JSONException
import org.json.JSONObject

/** The part of `GET /api/device/services/:id` that fits a watch. */
data class ServiceDetail(
    val serviceId: Int,
    /** Null while there are too few checks to be meaningful. */
    val uptimePct: Double?,
)

/** Null when the text is not the expected contract. */
fun parseServiceDetail(text: String): ServiceDetail? =
    try {
        val root = JSONObject(text)
        require(root.getInt("version") == 1)
        ServiceDetail(
            serviceId = root.getInt("serviceId"),
            uptimePct = if (root.isNull("uptimePct")) null else root.getDouble("uptimePct"),
        )
    } catch (_: JSONException) {
        null
    } catch (_: IllegalArgumentException) {
        null
    }

/** Advertised by a server that answers the detail of a service. */
const val DETAIL_FEATURE = "service-detail"
