package dev.homora.app.wear.ui

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import dev.homora.app.wear.data.Repository

/** The service a complication was showing, and the pairing it belongs to. */
const val EXTRA_SERVICE = "dev.homora.app.wear.SERVICE"
const val EXTRA_PAIRING = "dev.homora.app.wear.PAIRING"

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val service = intent.getIntExtra(EXTRA_SERVICE, 0).takeIf {
            it > 0 && intent.getStringExtra(EXTRA_PAIRING) == Repository(this).pairing()
        }
        setContent { HomoraApp(service) }
    }
}
