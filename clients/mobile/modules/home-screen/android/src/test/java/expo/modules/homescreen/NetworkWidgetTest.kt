package expo.modules.homescreen

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

private const val NOW = 10_000_000L

private val LINKS = listOf(
    NetworkEntry(NetworkKind.EXTERNAL, NetworkState.OK, total = 2, answering = 2),
    NetworkEntry(NetworkKind.LOCAL, NetworkState.DOWN, total = 1, answering = 0),
)

private fun snapshot(
    network: NetworkSummary? = NetworkSummary(LINKS),
    failure: Failure? = null,
    receivedAt: Long = NOW,
) = Snapshot("a", emptyList(), emptyList(), NOW - 1, receivedAt, failure, network)

private fun show(snapshot: Snapshot?, now: Long = NOW, discreet: Boolean = false) =
    content(Kind.NETWORK, paired = true, snapshot, selection = null, discreet, now)

class NetworkWidgetTest {
    @Test
    fun putsTheMostSeriousFirstAndNamesNothing() {
        val shown = show(snapshot())
        assertEquals(Label.Network, shown.title)
        assertNull(shown.notice)
        assertEquals(listOf(NetworkKind.LOCAL, NetworkKind.EXTERNAL), shown.links.map { it.kind })
        assertEquals(listOf(RowState.OFFLINE, RowState.ONLINE), shown.links.map { it.state })
        assertEquals(shown, show(snapshot(), discreet = true))
    }

    @Test
    fun showsNoStateOnceTheAnswerIsOldOrTheServerIsOutOfReach() {
        val old = show(snapshot(), now = NOW + CURRENT_FOR_MS + 1)
        assertEquals(Notice.STALE, old.notice)
        assertEquals(emptyList<NetworkRow>(), old.links)
        assertEquals(NOW - 1, old.updatedAt)
        val lost = show(snapshot(failure = Failure.UNREACHABLE))
        assertEquals(Notice.UNREACHABLE, lost.notice)
        assertEquals(emptyList<NetworkRow>(), lost.links)
    }

    @Test
    fun tellsAnOlderServerFromNoReferenceMarked() {
        assertEquals(Notice.NETWORK_UNSUPPORTED, show(snapshot(NetworkSummary(null))).notice)
        assertEquals(Notice.NETWORK_UNSET, show(snapshot(NetworkSummary(emptyList()))).notice)
        // Stored by a version of the app that did not read it yet.
        assertEquals(Notice.LOADING, show(snapshot(network = null)).notice)
        assertEquals(Notice.UNPAIRED, content(Kind.NETWORK, false, null, null, false, NOW).notice)
    }

    @Test
    fun marksAnOldCheckApartFromAnUnknownState() {
        val link = NetworkEntry(NetworkKind.LOCAL, NetworkState.UNKNOWN, 1, 0, stale = true)
        assertEquals(true, show(snapshot(NetworkSummary(listOf(link)))).links.single().oldCheck)
    }

    @Test
    fun keepsTheSummaryThroughTheStoredText() {
        for (network in listOf(null, NetworkSummary(null), NetworkSummary(LINKS)))
            assertEquals(network, parseSnapshot(snapshot(network).toJson())?.network)
    }

    @Test
    fun readsWhatTheAppPublishes() {
        fun read(network: String) = readNetworkSummary(JSONObject("""{"network":$network}"""))
        assertEquals(NetworkSummary(null), read("null"))
        assertEquals(
            listOf(NetworkEntry(NetworkKind.EXTERNAL, NetworkState.UNKNOWN, 1, 1)),
            read("""[{"kind":"external","state":"superb","total":1,"answering":1}]""")?.links,
        )
    }

    /** Part of a list would read as the whole summary. */
    @Test
    fun asksForAnUpdateRatherThanShowPartOfASummary() {
        val good = """{"kind":"external","state":"ok","total":1,"answering":1}"""
        for (bad in listOf(
            """{"kind":"orbital"}""",
            """{"kind":"local","state":"ok"}""",
            """{"kind":"local","state":"ok","total":1.9,"answering":1}""",
            """{"kind":"local","state":"ok","total":"1","answering":1}""",
            """{"kind":"local","state":"ok","total":1,"answering":2}""",
            """{"kind":"local","state":"ok","total":-1,"answering":-1}""",
            good,
            "7",
        )) {
            val stored = """{"pairing":"a","services":[],"receivedAt":$NOW,"network":[$good,$bad]}"""
            val read = parseSnapshot(stored)
            assertEquals(bad, NetworkSummary(null), read?.network)
            assertEquals(bad, Notice.NETWORK_UNSUPPORTED, show(read).notice)
        }
    }

    @Test
    fun linksTheDetailToItsPairing() {
        assertEquals("network?pairing=a+b", networkPath("a b"))
        assertEquals("network", networkPath(null))
    }
}
