package dev.homora.app.wear

import dev.homora.app.wear.data.Availability
import dev.homora.app.wear.data.DETAIL_FEATURE
import dev.homora.app.wear.data.SectionTitle
import dev.homora.app.wear.data.Service
import dev.homora.app.wear.data.Status
import dev.homora.app.wear.data.favoriteIds
import dev.homora.app.wear.data.mainProblem
import dev.homora.app.wear.data.parseServiceDetail
import dev.homora.app.wear.data.parseStatus
import dev.homora.app.wear.data.sections
import dev.homora.app.wear.data.toggleFavorite
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ArrangementTest {
    private val current = parseStatus(contract("status.json"))!!
    private val older = parseStatus(contract("status-v0.8.json"))!!

    private fun titled(status: Status, favorites: Set<Int>) =
        sections(status, favorites).map { section -> section.title to section.services.map { it.name } }

    @Test
    fun readsWhatTheScreensShow() {
        val photos = current.services.first { it.name == "Photos" }
        assertTrue(photos.degraded)
        assertEquals(1500, photos.latencyMs)
        assertEquals(listOf("Storage", "Media"), current.groups.map { it.name })
        assertTrue(DETAIL_FEATURE in current.features)
    }

    @Test
    fun putsWhatNeedsAttentionFirstThenFavoritesAndThenTheGroups() {
        assertEquals(
            listOf(
                // Backup is in maintenance, which is expected, so it stays in its group.
                SectionTitle.Attention to listOf("Files", "Photos"),
                SectionTitle.Favorites to listOf("Media"),
                SectionTitle.Named("Storage") to listOf("Backup"),
            ),
            titled(current, favoriteIds(current.services, null)),
        )
    }

    @Test
    fun listsAnOlderServerWithoutGroups() {
        assertEquals(
            listOf(
                SectionTitle.Attention to listOf("Files"),
                SectionTitle.Others to listOf("Backup", "Media", "Photos"),
            ),
            titled(older, favoriteIds(older.services, null)),
        )
        assertEquals(
            listOf(
                SectionTitle.Attention to listOf("Files"),
                SectionTitle.Favorites to listOf("Photos"),
                SectionTitle.Others to listOf("Backup", "Media"),
            ),
            titled(older, setOf(3)),
        )
    }

    @Test
    fun listsAQuietServerWithoutHeadings() {
        val quiet = older.copy(services = older.services.filter { it.name in setOf("Media", "Photos") })
        assertEquals(listOf(null to listOf("Media", "Photos")), titled(quiet, emptySet()))
    }

    @Test
    fun ordersAttentionByHowSeriousItIs() {
        fun service(id: Int, availability: Availability, degraded: Boolean = false) =
            Service(id = id, name = "Service $id", availability = availability, maintenance = false, downSince = null, degraded = degraded)
        val status = older.copy(
            services = listOf(
                service(1, Availability.UNKNOWN),
                service(2, Availability.AVAILABLE, degraded = true),
                service(3, Availability.UNAVAILABLE),
                service(4, Availability.AVAILABLE),
            ),
        )
        assertEquals(
            SectionTitle.Attention to listOf("Service 3", "Service 2", "Service 1"),
            titled(status, emptySet()).first(),
        )
    }

    @Test
    fun startsFromThePinsAndThenKeepsTheChoiceOfTheWatch() {
        assertEquals(setOf(1, 2), toggleFavorite(current.services, null, 2))
        assertEquals(emptySet<Int>(), toggleFavorite(current.services, null, 1))
        assertEquals(emptySet<Int>(), favoriteIds(current.services, emptySet()))
    }

    @Test
    fun namesTheMostImportantProblem() {
        fun service(id: Int, down: String? = null, maintenance: Boolean = false, degraded: Boolean = false) =
            Service(
                id = id,
                name = "Service $id",
                availability = if (down == null) Availability.AVAILABLE else Availability.UNAVAILABLE,
                maintenance = maintenance,
                downSince = down,
                degraded = degraded,
            )
        fun problem(vararg services: Service, favorites: Set<Int> = emptySet()) =
            mainProblem(Status(services.size, 0, 0, 0, services.toList()), favorites)?.id

        val recent = service(1, down = "2026-01-02T00:00:00.000Z")
        val old = service(2, down = "2026-01-01T00:00:00.000Z")
        val slow = service(3, degraded = true)
        assertEquals(2, problem(recent, old, slow))
        assertEquals(1, problem(recent, old, favorites = setOf(1)))
        // A slow favorite never hides an outage.
        assertEquals(1, problem(slow, recent, favorites = setOf(3)))
        assertEquals(3, problem(slow, service(4)))
        assertNull(problem(service(5, down = "2026-01-01T00:00:00.000Z", maintenance = true), service(6)))
    }

    @Test
    fun readsTheAvailabilityOfAService() {
        val detail = parseServiceDetail(contract("service-detail.json"))!!
        assertEquals(2, detail.serviceId)
        assertEquals(96.5, detail.uptimePct!!, 0.0)
        assertNull(parseServiceDetail("{\"version\":2}"))
    }
}
