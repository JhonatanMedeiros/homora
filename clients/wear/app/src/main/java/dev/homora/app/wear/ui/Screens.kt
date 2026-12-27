package dev.homora.app.wear.ui

/** What the app shows: a service, by its id (always positive), or one of these. */
const val LIST = 0
const val NETWORK = -1

/** A tap on a tile that reached an app already open. [order] tells one tap from the next. */
data class TileTap(val screen: Int, val order: Int)

/** Where a tap takes an app already open: each tile names its own screen, the launcher none. */
fun tappedScreen(network: Boolean?): Int? = network?.let { if (it) NETWORK else LIST }

/**
 * Where the app goes once the connection or what the phone sent changes. A service belongs to the
 * connection it came from; the network summary is of whichever is in use, so it stays.
 */
fun screenAfterChange(shown: Int, connected: Boolean): Int =
    if (shown == NETWORK && connected) NETWORK else LIST
