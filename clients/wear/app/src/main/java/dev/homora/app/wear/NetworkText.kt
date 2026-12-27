package dev.homora.app.wear

import dev.homora.app.wear.data.Failure
import dev.homora.app.wear.data.NetworkKind
import dev.homora.app.wear.data.NetworkLink
import dev.homora.app.wear.data.NetworkState

/** The words of the network summary, shared by its tile and its screen. */

fun kindString(kind: NetworkKind) = when (kind) {
    NetworkKind.EXTERNAL -> R.string.network_external
    NetworkKind.LOCAL -> R.string.network_local
}

fun stateString(link: NetworkLink) = when (link.state) {
    NetworkState.OK -> R.string.network_ok
    NetworkState.ATTENTION -> R.string.network_attention
    NetworkState.DOWN -> R.string.network_down
    NetworkState.MAINTENANCE -> R.string.maintenance
    NetworkState.UNKNOWN -> if (link.stale) R.string.network_old_check else R.string.unknown
}

fun failureString(failure: Failure) = when (failure) {
    Failure.UNAUTHORIZED -> R.string.failure_unauthorized
    Failure.UNREACHABLE -> R.string.failure_unreachable
    Failure.INVALID_ANSWER -> R.string.failure_invalid
    Failure.RATE_LIMITED -> R.string.failure_rate
}
