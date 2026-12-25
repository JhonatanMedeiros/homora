package dev.homora.app.wear.ui

import android.text.format.DateUtils
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.ListHeader
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.Text
import dev.homora.app.wear.R
import dev.homora.app.wear.data.NetworkLink
import dev.homora.app.wear.data.NetworkState
import dev.homora.app.wear.data.Snapshot
import dev.homora.app.wear.data.facts
import dev.homora.app.wear.kindString
import dev.homora.app.wear.stateString
import java.time.Instant

/** The connectivity references added up by kind, or why there is nothing to show. */
@Composable
fun NetworkScreen(snapshot: Snapshot) {
    val list = rememberTransformingLazyColumnState()
    val notes = failureNotes(snapshot)
    val status = snapshot.status
    val links = status?.network
    val cached = snapshot.current(System.currentTimeMillis()) == null || snapshot.failure != null

    ScreenScaffold(scrollState = list) { padding ->
        TransformingLazyColumn(state = list, contentPadding = padding) {
            item { ListHeader { Text(stringResource(R.string.network)) } }
            notes.forEach { (text, color) -> item { Note(text, color) } }
            when {
                status == null -> if (snapshot.failure == null) item { Note(stringResource(R.string.loading)) }
                links == null -> item { Note(stringResource(R.string.network_unsupported)) }
                links.isEmpty() -> item { Note(stringResource(R.string.network_unset)) }
                else -> {
                    links.forEach { link -> item { LinkCard(link, cached) } }
                    item { Note(stringResource(R.string.updated, moment(snapshot.receivedAt))) }
                    item {
                        // Nothing scrolls it above the bottom curve, so it is narrowed and lifted.
                        Box(Modifier.padding(start = 16.dp, end = 16.dp, bottom = 16.dp)) {
                            Note(stringResource(R.string.network_hint))
                        }
                    }
                }
            }
        }
    }
}

/** A saved answer says nothing about now, so it gets no color. */
private fun NetworkLink.color(cached: Boolean): Color = when {
    cached -> Muted
    state == NetworkState.OK -> Ok
    state == NetworkState.ATTENTION -> Warn
    state == NetworkState.DOWN -> Down
    else -> Muted
}

@Composable
private fun LinkCard(link: NetworkLink, cached: Boolean) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .semantics(mergeDescendants = true) {}
            .background(Card, RoundedCornerShape(20.dp))
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Text(
            stringResource(kindString(link.kind)),
            color = Ink,
            fontFamily = BodyFont,
            fontWeight = FontWeight.Bold,
            style = MaterialTheme.typography.bodyMedium,
        )
        Text(
            stringResource(if (cached) R.string.network_old_data else stateString(link)),
            color = link.color(cached),
            style = MaterialTheme.typography.labelMedium,
        )
        val facts = link.facts(cached)
        facts.count?.let { (answering, total) ->
            Detail(stringResource(R.string.network_answering, answering, total))
        }
        val checked = millis(facts.checkedAt)
        Detail(
            if (checked == null) stringResource(R.string.network_never)
            else stringResource(R.string.network_checked, moment(checked)),
        )
        val since = millis(facts.downSince)
        if (since != null) Detail(stringResource(R.string.network_down_since, moment(since)))
    }
}

/** With the date once it is not from today: a saved answer may be from any day. */
@Composable
private fun moment(millis: Long): String {
    val date = if (DateUtils.isToday(millis)) 0 else DateUtils.FORMAT_SHOW_DATE
    return DateUtils.formatDateTime(LocalContext.current, millis, DateUtils.FORMAT_SHOW_TIME or date)
}

@Composable
private fun Detail(text: String) = Text(text, color = Muted, style = MaterialTheme.typography.bodySmall)

private fun millis(value: String?) =
    value?.let { runCatching { Instant.parse(it).toEpochMilli() }.getOrNull() }
