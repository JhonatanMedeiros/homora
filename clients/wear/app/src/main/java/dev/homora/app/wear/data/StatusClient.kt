package dev.homora.app.wear.data

import dev.homora.app.wear.BuildConfig
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

enum class Failure { UNAUTHORIZED, UNREACHABLE, INVALID_ANSWER, RATE_LIMITED }

sealed interface FetchResult {
    data class Success(val status: Status, val body: String) : FetchResult

    data class Failed(val failure: Failure) : FetchResult
}

private const val STATUS_PATH = "/api/device/status"
private const val TIMEOUT_MS = 8_000
private const val MAX_BYTES = 1_000_000

private sealed interface Answer {
    data class Body(val text: String) : Answer

    data class Refused(val failure: Failure) : Answer
}

/** Blocking: call it away from the main thread. */
fun fetchStatus(connection: Connection): FetchResult =
    when (val answer = get(connection, STATUS_PATH)) {
        is Answer.Body -> parseStatus(answer.text)?.let { FetchResult.Success(it, answer.text) }
            ?: FetchResult.Failed(Failure.INVALID_ANSWER)
        is Answer.Refused -> FetchResult.Failed(answer.failure)
    }

/** The last 24 hours of one service, or null when they cannot be read. Blocking. */
fun fetchDayDetail(connection: Connection, id: Int): ServiceDetail? =
    (get(connection, "/api/device/services/$id?range=24h") as? Answer.Body)
        ?.let { parseServiceDetail(it.text) }
        ?.takeIf { it.serviceId == id }

private fun get(connection: Connection, path: String): Answer {
    var http: HttpURLConnection? = null
    return try {
        http = (URL(connection.url + path).openConnection() as HttpURLConnection).apply {
            connectTimeout = TIMEOUT_MS
            readTimeout = TIMEOUT_MS
            // A redirect could carry the token somewhere else.
            instanceFollowRedirects = false
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "HomoraWatch/${BuildConfig.VERSION_NAME} (Wear OS)")
            setRequestProperty("Authorization", "Bearer ${connection.token}")
        }
        when (http.responseCode) {
            200 -> Answer.Body(http.inputStream.use { it.readNBytesCompat(MAX_BYTES) }.decodeToString())
            401 -> Answer.Refused(Failure.UNAUTHORIZED)
            429 -> Answer.Refused(Failure.RATE_LIMITED)
            else -> Answer.Refused(Failure.UNREACHABLE)
        }
    } catch (_: IOException) {
        Answer.Refused(Failure.UNREACHABLE)
    } finally {
        http?.disconnect()
    }
}

/** `InputStream.readNBytes` only exists from Android 13. */
private fun java.io.InputStream.readNBytesCompat(limit: Int): ByteArray {
    val out = java.io.ByteArrayOutputStream()
    val buffer = ByteArray(8_192)
    while (out.size() < limit) {
        val read = read(buffer, 0, minOf(buffer.size, limit - out.size()))
        if (read < 0) break
        out.write(buffer, 0, read)
    }
    return out.toByteArray()
}
