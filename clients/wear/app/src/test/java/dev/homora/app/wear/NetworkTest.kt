package dev.homora.app.wear

import dev.homora.app.wear.data.Failure
import dev.homora.app.wear.data.NetworkFacts
import dev.homora.app.wear.data.NetworkGlance
import dev.homora.app.wear.data.NetworkKind
import dev.homora.app.wear.data.NetworkLink
import dev.homora.app.wear.data.NetworkState
import dev.homora.app.wear.data.Snapshot
import dev.homora.app.wear.data.Status
import dev.homora.app.wear.data.facts
import dev.homora.app.wear.data.networkGlance
import dev.homora.app.wear.data.parseStatus
import dev.homora.app.wear.data.readNetwork
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

private const val READ_AT = 10_000_000L

private val LINKS = listOf(
    NetworkLink(NetworkKind.EXTERNAL, NetworkState.OK, total = 2, answering = 2),
    NetworkLink(NetworkKind.LOCAL, NetworkState.DOWN, total = 1, answering = 0),
)

private fun snapshot(network: List<NetworkLink>? = LINKS, failure: Failure? = null) =
    Snapshot(Status(0, 0, 0, 0, emptyList(), network = network), READ_AT, failure)

private fun glance(snapshot: Snapshot, now: Long = READ_AT) = networkGlance(true, snapshot, now)

class NetworkTest {
    @Test
    fun readsTheExampleOfTheContractAndAnOlderServer() {
        val links = parseStatus(contract("status.json"))!!.network!!
        assertEquals(listOf(NetworkKind.EXTERNAL, NetworkKind.LOCAL), links.map { it.kind })
        assertEquals(listOf(NetworkState.ATTENTION, NetworkState.DOWN), links.map { it.state })
        assertEquals("2025-12-31T00:00:00.000Z", links[1].downSince)
        assertNull(links[0].downSince)
        assertNull(parseStatus(contract("status-v0.8.json"))!!.network)
    }

    @Test
    fun neverReadsWhatItCannotUnderstandAsHealthyOrAsNothingMarked() {
        fun read(links: String) = readNetwork(JSONObject("""{"network":{"links":$links}}"""))
        assertEquals(
            NetworkState.UNKNOWN,
            read("""[{"kind":"local","state":"superb","total":1,"answering":1,"checkedAt":null,"downSince":null}]""")!!.single().state,
        )
        assertEquals(emptyList<NetworkLink>(), read("[]"))
        assertNull(read("""[{"kind":"orbital","state":"ok","total":1,"answering":1,"checkedAt":null,"downSince":null}]"""))
        assertNull(read("""[{"kind":"local","state":"ok","total":1,"answering":2,"checkedAt":null,"downSince":null}]"""))
        assertNull(readNetwork(JSONObject("{}")))
    }

    @Test
    fun dropsWhatTheContractDrops() {
        fun read(vararg links: String) =
            readNetwork(JSONObject("""{"network":{"links":[${links.joinToString(",")}]}}"""))
        val fields = mapOf(
            "kind" to "\"external\"", "state" to "\"ok\"", "total" to "1", "answering" to "1",
            "checkedAt" to "\"2026-01-01T00:00:00.000Z\"", "downSince" to "null", "stale" to "false",
        )
        fun link(name: String? = null, value: String? = null) = fields.toMutableMap().apply {
            if (name != null) if (value == null) remove(name) else put(name, value)
        }.entries.joinToString(",", "{", "}") { "\"${it.key}\":${it.value}" }

        assertEquals(1, read(link())!!.size)
        assertEquals(1, read(link("total", "1.0"))!!.size)
        for ((name, value) in listOf(
            "total" to "1.9", "total" to "\"1\"", "answering" to "1.2", "answering" to "\"1\"",
            "checkedAt" to "\"soon\"", "checkedAt" to "5", "checkedAt" to "\"\"", "checkedAt" to null,
            "downSince" to "\"soon\"", "downSince" to null,
        ))
            assertNull("$name=$value", read(link(name, value)))
        assertNull(read(link(), link()))
        assertEquals(false, read(link("stale", "\"true\""))!!.single().stale)
    }

    @Test
    fun putsTheMostSeriousFirst() {
        val shown = glance(snapshot()) as NetworkGlance.Shown
        assertEquals(listOf(NetworkKind.LOCAL, NetworkKind.EXTERNAL), shown.links.map { it.kind })
        assertEquals(READ_AT, shown.readAt)
    }

    @Test
    fun showsNoStateWithAnOldAnswerOrALostConnection() {
        assertEquals(
            NetworkGlance.NoData(READ_AT, null),
            glance(snapshot(), READ_AT + Snapshot.CURRENT_FOR_MS + 1),
        )
        assertEquals(
            NetworkGlance.NoData(READ_AT, Failure.UNREACHABLE),
            glance(snapshot(failure = Failure.UNREACHABLE)),
        )
        assertEquals(
            NetworkGlance.NoData(null, Failure.UNAUTHORIZED),
            glance(Snapshot(null, 0, Failure.UNAUTHORIZED)),
        )
    }

    @Test
    fun statesNoCountInThePresentOnceTheAnswerIsSaved() {
        val link = NetworkLink(
            NetworkKind.LOCAL, NetworkState.DOWN, total = 2, answering = 0,
            checkedAt = "2026-01-01T00:00:00Z", downSince = "2026-01-01T00:00:00Z",
        )
        assertEquals(NetworkFacts(0 to 2, link.checkedAt, link.downSince), link.facts(cached = false))
        assertEquals(NetworkFacts(null, link.checkedAt, null), link.facts(cached = true))
    }

    @Test
    fun tellsAnOlderServerFromNoReferenceMarked() {
        assertEquals(NetworkGlance.Unsupported, glance(snapshot(network = null)))
        assertEquals(NetworkGlance.Unset, glance(snapshot(network = emptyList())))
        assertEquals(NetworkGlance.NeedsConnection, networkGlance(false, snapshot(), READ_AT))
    }
}
