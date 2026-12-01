package dev.homora.app.wear.ui

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnState
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.FilledTonalButton
import androidx.wear.compose.material3.ListHeader
import androidx.wear.compose.material3.ListSubHeader
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.Text
import dev.homora.app.wear.R
import dev.homora.app.wear.data.SectionTitle
import dev.homora.app.wear.data.Service
import dev.homora.app.wear.data.Snapshot
import dev.homora.app.wear.data.sections

@Composable
fun ServiceList(
    snapshot: Snapshot,
    favorites: Set<Int>,
    list: TransformingLazyColumnState,
    onShow: (Service) -> Unit,
    onRefresh: () -> Unit,
    onDisconnect: () -> Unit,
) {
    var confirming by remember { mutableStateOf(false) }
    val notes = failureNotes(snapshot)
    ScreenScaffold(scrollState = list) { padding ->
        // Scrolls with the rotating bezel as well as by touch.
        TransformingLazyColumn(state = list, contentPadding = padding) {
            item { ListHeader { Text(stringResource(R.string.services)) } }
            notes.forEach { (text, color) -> item { Note(text, color) } }
            val status = snapshot.status
            if (status == null) {
                if (snapshot.failure == null) item { Note(stringResource(R.string.loading)) }
            } else {
                item {
                    Note(
                        if (status.total == 0) stringResource(R.string.no_services)
                        else stringResource(R.string.summary_online, status.online, status.total),
                    )
                }
                sections(status, favorites).forEach { section ->
                    section.title?.let { title ->
                        item {
                            ListSubHeader {
                                Text(
                                    when (title) {
                                        SectionTitle.Favorites -> stringResource(R.string.favorites)
                                        SectionTitle.Others -> stringResource(R.string.others)
                                        is SectionTitle.Named -> title.name
                                    },
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                    }
                    items(section.services, key = { it.id }) { ServiceRow(it, onShow) }
                }
            }
            item {
                Button(onClick = onRefresh, modifier = Modifier.fillMaxWidth()) {
                    Text(stringResource(R.string.refresh))
                }
            }
            item {
                FilledTonalButton(
                    onClick = { if (confirming) onDisconnect() else confirming = true },
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Text(stringResource(if (confirming) R.string.forget_confirm else R.string.forget))
                }
            }
        }
    }
}

@Composable
private fun ServiceRow(service: Service, onShow: (Service) -> Unit) {
    val state = stateText(service)
    FilledTonalButton(
        onClick = { onShow(service) },
        modifier = Modifier.fillMaxWidth(),
        icon = { StateLight(service) },
        secondaryLabel = { Text(state, color = service.color()) },
    ) {
        Text(service.name, maxLines = 2, overflow = TextOverflow.Ellipsis)
    }
}
