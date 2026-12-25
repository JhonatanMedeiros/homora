package dev.homora.app.wear.ui

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.setValue
import dev.homora.app.wear.data.Repository

/** The service a complication was showing, and the pairing it belongs to. */
const val EXTRA_SERVICE = "dev.homora.app.wear.SERVICE"
const val EXTRA_PAIRING = "dev.homora.app.wear.PAIRING"

/** The network tile opens the app on the network summary. */
const val EXTRA_NETWORK = "dev.homora.app.wear.NETWORK"

class MainActivity : ComponentActivity() {
    /** Counts the taps on the network tile that reached an app already open. */
    private var networkRequests by mutableIntStateOf(0)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val service = intent.getIntExtra(EXTRA_SERVICE, 0).takeIf {
            it > 0 && intent.getStringExtra(EXTRA_PAIRING) == Repository(this).pairing()
        }
        val network = intent.getBooleanExtra(EXTRA_NETWORK, false)
        setContent { HomoraApp(service, network, networkRequests) }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent.getBooleanExtra(EXTRA_NETWORK, false)) networkRequests++
    }
}
