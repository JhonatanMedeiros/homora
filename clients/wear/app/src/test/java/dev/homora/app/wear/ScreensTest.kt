package dev.homora.app.wear

import dev.homora.app.wear.ui.LIST
import dev.homora.app.wear.ui.NETWORK
import dev.homora.app.wear.ui.screenAfterChange
import dev.homora.app.wear.ui.tappedScreen
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class ScreensTest {
    @Test
    fun takesAnOpenAppToWhatTheTileShows() {
        assertEquals(NETWORK, tappedScreen(true))
        // The status tile is about the services.
        assertEquals(LIST, tappedScreen(false))
        // The launcher names no screen.
        assertNull(tappedScreen(null))
    }

    @Test
    fun keepsTheNetworkWhenThePhoneSendsSomething() {
        assertEquals(NETWORK, screenAfterChange(NETWORK, connected = true))
        assertEquals(LIST, screenAfterChange(NETWORK, connected = false))
        // A service belongs to the connection it came from.
        assertEquals(LIST, screenAfterChange(7, connected = true))
        assertEquals(LIST, screenAfterChange(LIST, connected = true))
    }
}
