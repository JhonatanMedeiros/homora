package dev.homora.app.wear.data

import android.content.Context
import java.util.UUID

/** The last answer of the server and how the latest attempt went. */
data class Snapshot(val status: Status?, val receivedAt: Long, val failure: Failure?) {
    /** Old numbers are never presented as current ones on the tile and the watch face. */
    fun current(now: Long): Status? = status?.takeIf { now - receivedAt <= CURRENT_FOR_MS }

    companion object {
        const val CURRENT_FOR_MS = 20 * 60_000L
    }
}

/** One request at a time: the tile and every complication are usually asked together. */
private val reading = Any()

class Repository(context: Context) {
    private val connections = ConnectionStore(context)
    private val cache = context.applicationContext.getSharedPreferences("status", Context.MODE_PRIVATE)
    /** Outlives the connection: what was chosen for the watch face and whether names are hidden. */
    private val face = context.applicationContext.getSharedPreferences("face", Context.MODE_PRIVATE)

    val choices = SlotChoices(
        { face.getString("choices", null) },
        { face.edit().putString("choices", it).apply() },
    )

    fun connection() = connections.load()

    /** [fromPhone] is the phone's id of this pairing; a connection typed here has none. */
    fun connect(connection: Connection, fromPhone: String? = null) {
        if (connection == connection() && (fromPhone == null || fromPhone == phonePairing())) return
        forgetLocalChoices()
        if (connection != connection()) cache.edit().clear().apply()
        cache.edit().remove("pairing").putString("phonePairing", fromPhone).apply()
        connections.save(connection)
    }

    fun disconnect() {
        forgetLocalChoices()
        connections.clear()
        cache.edit().clear().apply()
    }

    fun phonePairing(): String? = cache.getString("phonePairing", null)

    /**
     * Names this connection. With the phone's id, choices come back when the phone returns to a
     * server; otherwise a new id is made, also for a connection stored by an earlier version.
     */
    fun pairing(): String = phonePairing()
        ?: cache.getString("pairing", null)
        ?: UUID.randomUUID().toString().also { cache.edit().putString("pairing", it).apply() }

    /** A pairing made here cannot come back, so its choices go with it. */
    private fun forgetLocalChoices() {
        cache.getString("pairing", null)?.let(choices::removePairing)
    }

    /** Either side may hide names; neither can show what the other hid. */
    fun discreet(): Boolean = hiddenByPhone() || hiddenHere()

    fun hiddenByPhone() = face.getBoolean("phoneDiscreet", false)

    fun hiddenHere() = face.getBoolean("discreet", false)

    fun setHiddenByPhone(hidden: Boolean) = face.edit().putBoolean("phoneDiscreet", hidden).apply()

    fun setHiddenHere(hidden: Boolean) = face.edit().putBoolean("discreet", hidden).apply()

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
     * from the main thread. [onRevoked] runs when the token is first refused.
     */
    fun refresh(
        maxAgeMs: Long = 0,
        onRevoked: () -> Unit = {},
    ): Snapshot = synchronized(reading) { read(maxAgeMs, System.currentTimeMillis(), onRevoked) }

    private fun read(maxAgeMs: Long, now: Long, onRevoked: () -> Unit): Snapshot {
        val connection = connection() ?: return Snapshot(null, 0, null)
        if (now - cache.getLong("attemptedAt", 0) < maxAgeMs) return snapshot()
        val result = fetchStatus(connection)
        // The connection may have changed or been removed while waiting for the answer.
        if (connection() != connection) return snapshot()
        val revoked = result is FetchResult.Failed && result.failure == Failure.UNAUTHORIZED &&
            cache.contains("body")
        if (revoked) choices.removePairing(pairing())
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
                    if (result.failure == Failure.UNAUTHORIZED) {
                        remove("body")
                        remove("favorites")
                    }
                }
            }
        }.apply()
        if (revoked) onRevoked()
        return snapshot()
    }
}
