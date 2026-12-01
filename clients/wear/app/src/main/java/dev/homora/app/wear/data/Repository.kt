package dev.homora.app.wear.data

import android.content.Context

/** The last answer of the server and how the latest attempt went. */
data class Snapshot(val status: Status?, val receivedAt: Long, val failure: Failure?) {
    /** Old numbers are never presented as current ones on the tile and the watch face. */
    fun current(now: Long): Status? = status?.takeIf { now - receivedAt <= CURRENT_FOR_MS }

    companion object {
        const val CURRENT_FOR_MS = 20 * 60_000L
    }
}

class Repository(context: Context) {
    private val connections = ConnectionStore(context)
    private val cache = context.applicationContext.getSharedPreferences("status", Context.MODE_PRIVATE)

    fun connection() = connections.load()

    fun connect(connection: Connection) {
        if (connection == connection()) return
        cache.edit().clear().apply()
        connections.save(connection)
    }

    fun disconnect() {
        connections.clear()
        cache.edit().clear().apply()
    }

    /** Null while the pins of the web are used. Cleared with the connection they belong to. */
    fun favorites(): Set<Int>? =
        cache.getStringSet("favorites", null)?.mapNotNull { it.toIntOrNull() }?.toSet()

    fun setFavorites(ids: Set<Int>) {
        cache.edit().putStringSet("favorites", ids.map { it.toString() }.toSet()).apply()
    }

    fun snapshot() = Snapshot(
        status = cache.getString("body", null)?.let(::parseStatus),
        receivedAt = cache.getLong("receivedAt", 0),
        failure = cache.getString("failure", null)?.let { name ->
            Failure.entries.firstOrNull { it.name == name }
        },
    )

    /**
     * Asks the server, unless the last attempt is younger than [maxAgeMs]. Blocking: call it away
     * from the main thread.
     */
    fun refresh(maxAgeMs: Long = 0, now: Long = System.currentTimeMillis()): Snapshot {
        val connection = connection() ?: return Snapshot(null, 0, null)
        if (now - cache.getLong("attemptedAt", 0) < maxAgeMs) return snapshot()
        val result = fetchStatus(connection)
        // The connection may have changed or been removed while waiting for the answer.
        if (connection() != connection) return snapshot()
        cache.edit().apply {
            putLong("attemptedAt", now)
            when (result) {
                is FetchResult.Success -> {
                    putString("body", result.body)
                    putLong("receivedAt", now)
                    remove("failure")
                }
                is FetchResult.Failed -> {
                    putString("failure", result.failure.name)
                    // A refused token no longer gives access to what was read with it.
                    if (result.failure == Failure.UNAUTHORIZED) remove("body")
                }
            }
        }.apply()
        return snapshot()
    }
}
