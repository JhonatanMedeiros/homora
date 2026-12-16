package dev.homora.app.wear

import dev.homora.app.wear.data.Availability
import dev.homora.app.wear.data.Favorite
import dev.homora.app.wear.data.Service
import dev.homora.app.wear.data.SlotChoices
import dev.homora.app.wear.data.State
import dev.homora.app.wear.data.Status
import dev.homora.app.wear.data.favorite
import dev.homora.app.wear.data.maintenanceCount
import dev.homora.app.wear.data.parseStatus
import dev.homora.app.wear.data.slowCount
import dev.homora.app.wear.data.stateOf
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

private fun service(
    id: Int,
    availability: Availability = Availability.AVAILABLE,
    degraded: Boolean = false,
    maintenance: Boolean = false,
) = Service(id, "Service $id", availability, maintenance, null, degraded = degraded)

private fun status(vararg services: Service, reportsDegraded: Boolean = true) =
    Status(services.size, 0, 0, 0, services.toList(), reportsDegraded = reportsDegraded)

class GlanceTest {
    private var stored: String? = null
    private val choices = SlotChoices({ stored }, { stored = it })

    @Test
    fun countsSlowServicesOutsideMaintenance() {
        val read = status(
            service(1, degraded = true),
            service(2, degraded = true, maintenance = true),
            service(3, Availability.UNAVAILABLE, degraded = true),
            service(4),
        )
        assertEquals(1, slowCount(read))
        assertEquals(1, maintenanceCount(read))
    }

    @Test
    fun neverCountsZeroWithoutReadings() {
        assertNull(slowCount(status(service(1), reportsDegraded = false)))
        assertNull(slowCount(status(service(1, Availability.UNKNOWN))))
        assertNull(slowCount(status()))
    }

    @Test
    fun knowsWhetherTheServerReportsSlowness() {
        fun answer(extra: String) =
            """{"version":1,"summary":{"total":1,"online":1,"offline":0,"unknown":0},"services":[
            {"id":1,"name":"A","status":"available","maintenance":false,"downSince":null,"latencyMs":null,"groupId":null$extra}]}"""
        assertEquals(false, parseStatus(answer(""))?.reportsDegraded)
        assertEquals(true, parseStatus(answer(""","degraded":false"""))?.reportsDegraded)
    }

    @Test
    fun saysWhatTheChosenFavoriteIs() {
        val down = service(2, Availability.UNAVAILABLE)
        val read = status(service(1), down)
        assertEquals(Favorite.Shown(down, State.DOWN), favorite(true, read, read, 2))
        assertEquals(State.MAINTENANCE, stateOf(service(1, maintenance = true)))
    }

    @Test
    fun asksForAChoiceAndNeverSubstitutes() {
        val read = status(service(1))
        assertEquals(Favorite.NeedsConnection, favorite(false, null, null, 1))
        assertEquals(Favorite.NeedsChoice, favorite(true, read, read, null))
        assertEquals(Favorite.Gone, favorite(true, read, read, 9))
    }

    @Test
    fun keepsTheNameButNoStateWithOldData() {
        val old = status(service(1, Availability.UNAVAILABLE))
        assertEquals(Favorite.NoData(1, "Service 1"), favorite(true, null, old, 1))
        assertEquals(Favorite.NoData(7, null), favorite(true, null, null, 7))
    }

    @Test
    fun eachSlotKeepsItsOwnChoice() {
        choices.set(10, "a", 1)
        choices.set(11, "a", 2)
        assertEquals(1, choices.get(10, "a"))
        assertEquals(2, choices.get(11, "a"))
    }

    @Test
    fun aChoiceNeverCrossesPairings() {
        choices.set(10, "a", 1)
        assertNull(choices.get(10, "b"))
        choices.set(10, "b", 5)
        assertEquals(1, choices.get(10, "a"))
    }

    @Test
    fun forgetsARemovedSlotAndARemovedPairing() {
        choices.set(10, "a", 1)
        choices.set(10, "b", 2)
        choices.set(11, "a", 3)
        choices.removeSlot(10)
        assertNull(choices.get(10, "a"))
        assertNull(choices.get(10, "b"))
        assertEquals(3, choices.get(11, "a"))
        choices.removePairing("a")
        assertNull(choices.get(11, "a"))
    }

    @Test
    fun startsOverFromAnUnreadableStore() {
        stored = "not json"
        assertNull(choices.get(10, "a"))
        choices.set(10, "a", 1)
        assertEquals(1, choices.get(10, "a"))
    }
}
