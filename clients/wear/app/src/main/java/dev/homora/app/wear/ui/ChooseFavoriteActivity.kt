package dev.homora.app.wear.ui

import android.content.ComponentName
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.AppScaffold
import androidx.wear.compose.material3.FilledTonalButton
import androidx.wear.compose.material3.ListHeader
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.Text
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceService
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester
import dev.homora.app.wear.FavoriteComplicationService
import dev.homora.app.wear.R
import dev.homora.app.wear.data.Repository
import dev.homora.app.wear.data.favoriteIds
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * Chooses the favorite of one watch face slot. The watch face opens it when the complication is
 * added or edited, and a tap does when the slot has nothing to show.
 */
class ChooseFavoriteActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val slot = intent.getIntExtra(ComplicationDataSourceService.EXTRA_CONFIG_COMPLICATION_ID, -1)
        // Leaving without choosing keeps the slot as it was.
        setResult(RESULT_CANCELED)
        if (slot < 0) return finish()
        val repository = Repository(this)

        setContent {
            var snapshot by remember { mutableStateOf(repository.snapshot()) }
            LaunchedEffect(Unit) {
                snapshot = withContext(Dispatchers.IO) { repository.refresh(maxAgeMs = 60_000) }
            }
            val services = snapshot.status?.services.orEmpty()
            val favorites = favoriteIds(services, repository.favorites())
            val list = rememberTransformingLazyColumnState()
            HomoraTheme {
                AppScaffold {
                    ScreenScaffold(scrollState = list) { padding ->
                        TransformingLazyColumn(state = list, contentPadding = padding) {
                            item { ListHeader { Text(stringResource(R.string.choose_favorite)) } }
                            when {
                                repository.connection() == null ->
                                    item { Note(stringResource(R.string.connect_first)) }
                                favorites.isEmpty() ->
                                    item { Note(stringResource(R.string.no_favorites)) }
                            }
                            items(services.filter { it.id in favorites }, key = { it.id }) { service ->
                                FilledTonalButton(
                                    onClick = {
                                        repository.choices.set(slot, repository.pairing(), service.id)
                                        chosen(slot)
                                    },
                                    modifier = Modifier.fillMaxWidth(),
                                    icon = { StateLight(service) },
                                    secondaryLabel = { Text(stateText(service)) },
                                ) { Text(service.name, maxLines = 2, overflow = TextOverflow.Ellipsis) }
                            }
                        }
                    }
                }
            }
        }
    }

    private fun chosen(slot: Int) {
        ComplicationDataSourceUpdateRequester
            .create(this, ComponentName(this, FavoriteComplicationService::class.java))
            .requestUpdate(slot)
        setResult(RESULT_OK)
        finish()
    }
}
