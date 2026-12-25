package dev.homora.app.wear.ui

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import dev.homora.app.wear.data.Repository

/** The service a complication was showing, and the pairing it belongs to. */
const val EXTRA_SERVICE = "dev.homora.app.wear.SERVICE"
const val EXTRA_PAIRING = "dev.homora.app.wear.PAIRING"

/** Set by both tiles: true opens the app on the network summary, false on the list. */
const val EXTRA_NETWORK = "dev.homora.app.wear.NETWORK"

class MainActivity : ComponentActivity() {
    /** The last tap on a tile that reached this activity; not saved, so it is followed once. */
    private var tap by mutableStateOf<TileTap?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val service = intent.getIntExtra(EXTRA_SERVICE, 0).takeIf {
            it > 0 && intent.getStringExtra(EXTRA_PAIRING) == Repository(this).pairing()
        }
        val network = intent.getBooleanExtra(EXTRA_NETWORK, false)
        setContent { HomoraApp(service, network, tap) }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val network = intent.getBooleanExtra(EXTRA_NETWORK, false).takeIf { intent.hasExtra(EXTRA_NETWORK) }
        tappedScreen(network)?.let { tap = TileTap(it, (tap?.order ?: 0) + 1) }
    }
}
