package dev.homora.app.wear.ui

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import androidx.wear.compose.foundation.BasicSwipeToDismissBox
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.AppScaffold
import com.google.android.gms.wearable.Wearable
import dev.homora.app.wear.applyPhoneItem
import dev.homora.app.wear.data.Repository
import dev.homora.app.wear.data.favoriteIds
import dev.homora.app.wear.data.toggleFavorite
import dev.homora.app.wear.updateSurfaces
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

private const val POLL_MS = 30_000L
private const val LIST = 0
/** Service ids are positive. */
private const val NETWORK = -1

@Composable
fun HomoraApp(opened: Int? = null, openNetwork: Boolean = false, networkRequests: Int = 0) {
    val context = LocalContext.current
    val repository = remember { Repository(context) }
    // Changes whenever the connection changes, so that everything is read again.
    var version by remember { mutableIntStateOf(0) }
    var connected by remember { mutableStateOf(repository.connection() != null) }
    var snapshot by remember { mutableStateOf(repository.snapshot()) }
    var chosen by remember { mutableStateOf(repository.favorites()) }
    var requested by remember { mutableIntStateOf(0) }
    var hidden by remember { mutableStateOf(repository.hiddenHere()) }
    var hiddenByPhone by remember { mutableStateOf(repository.hiddenByPhone()) }
    // The service in detail, NETWORK or LIST.
    var shown by rememberSaveable { mutableIntStateOf(if (openNetwork) NETWORK else opened ?: LIST) }
    val list = rememberTransformingLazyColumnState()
    val lifecycle = LocalLifecycleOwner.current.lifecycle

    fun changed() {
        connected = repository.connection() != null
        snapshot = repository.snapshot()
        chosen = repository.favorites()
        hiddenByPhone = repository.hiddenByPhone()
        shown = LIST
        version++
        updateSurfaces(context)
    }

    LaunchedEffect(networkRequests) {
        if (networkRequests > 0) shown = NETWORK
    }

    // Polls only while the app is on screen.
    LaunchedEffect(version, requested, lifecycle) {
        lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            // The connection may have been sent before this app was installed.
            Wearable.getDataClient(context).dataItems.addOnSuccessListener { items ->
                var applied = false
                items.forEach { if (applyPhoneItem(context, it)) applied = true }
                items.release()
                if (applied) changed()
            }
            while (true) {
                connected = repository.connection() != null
                snapshot = withContext(Dispatchers.IO) { repository.refresh() }
                updateSurfaces(context)
                delay(POLL_MS)
            }
        }
    }

    HomoraTheme {
        AppScaffold {
            if (!connected) {
                ConnectScreen(onConnect = {
                    repository.connect(it)
                    changed()
                })
                return@AppScaffold
            }
            val services = snapshot.status?.services.orEmpty()
            val favorites = favoriteIds(services, chosen)
            BackHandler(enabled = shown != LIST) { shown = LIST }
            // The system gesture of a watch: swiping right returns to the list.
            BasicSwipeToDismissBox(
                onDismissed = { shown = LIST },
                userSwipeEnabled = shown != LIST,
                backgroundKey = LIST,
                contentKey = shown,
            ) { isBackground ->
                val screen = if (isBackground) LIST else shown
                key(screen) {
                    if (screen == LIST) {
                        ServiceList(
                            snapshot = snapshot,
                            favorites = favorites,
                            list = list,
                            onShow = { shown = it.id },
                            onNetwork = { shown = NETWORK },
                            onRefresh = { requested++ },
                            hidden = hidden,
                            hiddenByPhone = hiddenByPhone,
                            onHide = {
                                repository.setHiddenHere(it)
                                hidden = it
                                updateSurfaces(context)
                            },
                            onDisconnect = {
                                repository.disconnect()
                                changed()
                            },
                        )
                    } else if (screen == NETWORK) {
                        NetworkScreen(snapshot)
                    } else {
                        ServiceDetailScreen(
                            id = screen,
                            snapshot = snapshot,
                            favorite = screen in favorites,
                            onToggleFavorite = {
                                val next = toggleFavorite(services, chosen, screen)
                                repository.setFavorites(next)
                                chosen = next
                                updateSurfaces(context)
                            },
                        )
                    }
                }
            }
        }
    }
}
