package dev.homora.app.wear

import android.app.PendingIntent
import android.content.Intent
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceService
import dev.homora.app.wear.data.Favorite
import dev.homora.app.wear.data.Repository
import dev.homora.app.wear.data.State
import dev.homora.app.wear.data.favorite
import dev.homora.app.wear.ui.ChooseFavoriteActivity

/** The state of the favorite chosen for this place on the watch face. */
class FavoriteComplicationService : StatusComplicationService() {
    override fun getPreviewData(type: ComplicationType): ComplicationData? =
        data(type, getString(R.string.state_up), "NAS", getString(R.string.preview_favorite), tap = null)

    override fun onComplicationDeactivated(complicationInstanceId: Int) {
        Repository(this).choices.removeSlot(complicationInstanceId)
    }

    override fun data(type: ComplicationType, reading: Reading, slot: Int): ComplicationData? {
        val chosen = Repository(this).choices.get(slot, reading.pairing)
        fun named(id: Int, name: String) = label(id, name, reading.discreet)
        return when (val shown = favorite(reading.connected, reading.current, reading.known, chosen)) {
            Favorite.NeedsConnection ->
                data(type, "–", getString(R.string.app_name), missing(reading), openApp(this, slot))
            Favorite.NeedsChoice -> data(
                type,
                "+",
                getString(R.string.choose),
                getString(R.string.choose_favorite),
                chooser(slot),
            )
            Favorite.Gone -> data(
                type,
                "?",
                getString(R.string.choose),
                getString(R.string.favorite_gone),
                chooser(slot),
            )
            is Favorite.NoData -> {
                val name = shown.name?.let { named(shown.id, it) } ?: getString(R.string.app_name)
                data(type, "–", name, "$name · ${missing(reading)}", openApp(this, slot))
            }
            is Favorite.Shown -> {
                val service = shown.service
                val name = named(service.id, service.name)
                data(
                    type,
                    getString(shortState(shown.state)),
                    name,
                    "$name · ${getString(longState(shown.state))}",
                    openApp(this, slot, service.id, reading.pairing),
                )
            }
        }
    }

    private fun data(
        type: ComplicationType,
        value: String,
        name: String,
        sentence: String,
        tap: PendingIntent?,
    ): ComplicationData? = when (type) {
        ComplicationType.SHORT_TEXT -> short(value, name, sentence, tap)
        ComplicationType.LONG_TEXT -> long(sentence, name, sentence, tap)
        else -> null
    }

    private fun chooser(slot: Int): PendingIntent = PendingIntent.getActivity(
        this,
        slot,
        Intent(this, ChooseFavoriteActivity::class.java)
            .putExtra(ComplicationDataSourceService.EXTRA_CONFIG_COMPLICATION_ID, slot),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )

    /** At most a few letters: the watch face cuts the rest. */
    private fun shortState(state: State) = when (state) {
        State.UP -> R.string.state_up
        State.SLOW -> R.string.state_slow
        State.DOWN -> R.string.state_down
        State.UNKNOWN -> R.string.state_unknown
        State.MAINTENANCE -> R.string.state_maintenance
    }

    private fun longState(state: State) = when (state) {
        State.UP -> R.string.online
        State.SLOW -> R.string.slow
        State.DOWN -> R.string.offline
        State.UNKNOWN -> R.string.unknown
        State.MAINTENANCE -> R.string.maintenance
    }
}
