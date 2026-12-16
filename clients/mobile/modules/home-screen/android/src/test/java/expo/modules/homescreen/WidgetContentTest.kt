package expo.modules.homescreen

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

private const val NOW = 10_000_000L

private val SERVICES = listOf(
    ServiceEntry(1, "Files", ServiceState.AVAILABLE, groupId = 7, favorite = true),
    ServiceEntry(2, "Backup", ServiceState.UNAVAILABLE, groupId = 7),
    ServiceEntry(3, "Photos", ServiceState.AVAILABLE, degraded = true),
    ServiceEntry(4, "Wiki", ServiceState.UNKNOWN, maintenance = true),
)

private fun snapshot(
    services: List<ServiceEntry>? = SERVICES,
    failure: Failure? = null,
    receivedAt: Long = NOW,
) = Snapshot("a", services, listOf(GroupEntry(7, "Storage")), NOW - 1, receivedAt, failure)

private fun show(
    kind: Kind = Kind.SERVICES,
    snapshot: Snapshot? = snapshot(),
    selection: Selection? = null,
    discreet: Boolean = false,
    paired: Boolean = true,
    now: Long = NOW,
) = content(kind, paired, snapshot, selection, discreet, now)

class WidgetContentTest {
    @Test
    fun countsDegradedServicesAsOnline() {
        val all = show()
        assertEquals(Counts(total = 4, online = 2, offline = 1), all.counts)
        assertEquals(
            listOf(RowState.ONLINE, RowState.OFFLINE, RowState.DEGRADED, RowState.MAINTENANCE),
            all.rows.map { it.state },
        )
    }

    @Test
    fun narrowsToWhatTheInstanceChose() {
        assertEquals(listOf(1), show(selection = Selection.Favorites).rows.map { it.id })
        val group = show(selection = Selection.Group(7))
        assertEquals(Label.Named("Storage"), group.title)
        assertEquals(listOf(1, 2), group.rows.map { it.id })
        val chosen = show(selection = Selection.Services(listOf(3, 99, 99)))
        assertEquals(listOf(3), chosen.rows.map { it.id })
        assertEquals(1, chosen.missing)
    }

    @Test
    fun saysWhenTheChoiceNoLongerExistsInsteadOfShowingSomethingElse() {
        val group = show(selection = Selection.Group(8))
        assertEquals(Notice.GROUP_GONE, group.notice)
        assertNull(group.counts)
        assertEquals(emptyList<Row>(), group.rows)
        assertEquals(Notice.SELECTION_GONE, show(selection = Selection.Services(listOf(99))).notice)
        assertEquals(Notice.SERVICE_GONE, show(Kind.SINGLE, selection = Selection.Single(99)).notice)
        assertEquals(Notice.UNSET, show(Kind.SINGLE).notice)
    }

    @Test
    fun showsNoNumbersThatAreNotCurrent() {
        val failures = mapOf(
            Failure.UNREACHABLE to Notice.UNREACHABLE,
            Failure.UNAUTHORIZED to Notice.UNAUTHORIZED,
            Failure.INVALID_ANSWER to Notice.INVALID_ANSWER,
            Failure.RATE_LIMITED to Notice.RATE_LIMITED,
        )
        for ((failure, notice) in failures) {
            val failed = show(snapshot = snapshot(failure = failure))
            assertEquals(notice, failed.notice)
            assertNull(failed.counts)
            assertEquals(NOW - 1, failed.updatedAt)
        }
        assertEquals(Notice.LOADING, show(snapshot = null).notice)
        assertNull(show(now = NOW + CURRENT_FOR_MS).notice)
        val old = show(now = NOW + CURRENT_FOR_MS + 1)
        assertEquals(Notice.STALE, old.notice)
        assertNull(old.counts)
    }

    @Test
    fun keepsTheNameOfTheListWhileItCannotBeRead() {
        val failed = show(snapshot = snapshot(failure = Failure.UNREACHABLE), selection = Selection.Group(7))
        assertEquals(Label.Named("Storage"), failed.title)
        val refused = show(snapshot = snapshot(services = null, failure = Failure.UNAUTHORIZED))
        assertEquals(Label.App, refused.title)
    }

    @Test
    fun showsNothingWithoutAPairing() {
        val unpaired = show(paired = false)
        assertEquals(Notice.UNPAIRED, unpaired.notice)
        assertEquals(emptyList<Row>(), unpaired.rows)
        assertNull(unpaired.updatedAt)
    }

    @Test
    fun namesNothingInDiscreetMode() {
        val contents = listOf(
            show(discreet = true),
            show(discreet = true, selection = Selection.Group(7)),
            show(Kind.SINGLE, selection = Selection.Single(2), discreet = true),
            show(Kind.SINGLE, snapshot(failure = Failure.UNREACHABLE), Selection.Single(2), discreet = true),
        )
        for (content in contents) {
            val labels = listOf(content.title) + content.rows.map { it.name }
            assertEquals(emptyList<Label>(), labels.filterIsInstance<Label.Named>())
        }
        assertEquals(Label.Group(7), contents[1].title)
        assertEquals(Label.Service(2), contents[3].title)
    }

    @Test
    fun keepsTheNameOfTheChosenServiceWhenItCannotBeRead() {
        val failed = show(Kind.SINGLE, snapshot(failure = Failure.UNREACHABLE), Selection.Single(2))
        assertEquals(Label.Named("Backup"), failed.title)
        assertEquals(emptyList<Row>(), failed.rows)
    }
}
