package dev.homora.app.wear

import android.app.PendingIntent
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import dev.homora.app.wear.data.Availability
import dev.homora.app.wear.data.Service
import dev.homora.app.wear.data.Status
import dev.homora.app.wear.data.favoriteIds
import dev.homora.app.wear.data.mainProblem

/**
 * The services offline on the watch face, naming the main problem where the shape has room; a dash
 * when there is no current data. Placed complications are bound to this class name.
 */
class OfflineComplicationService : StatusComplicationService() {
    override fun getPreviewData(type: ComplicationType): ComplicationData? {
        val sample = Service(1, "NAS", Availability.UNAVAILABLE, maintenance = false, downSince = null)
        val status = Status(12, 11, 1, 0, listOf(sample))
        return data(type, Reading(true, status, status, 0, null, false, ""), tap = null)
    }

    override fun data(type: ComplicationType, reading: Reading, slot: Int): ComplicationData? =
        data(type, reading, openApp(this, slot))

    private fun data(type: ComplicationType, reading: Reading, tap: PendingIntent?): ComplicationData? {
        val status = reading.current
        val value = status?.offline?.toString() ?: "–"
        val problem = status?.let { mainProblem(it, favoriteIds(it.services, reading.favorites)) }
        val sentence = when {
            status == null -> missing(reading)
            problem != null -> problemText(problem, reading.discreet)
            else -> quietText(status)
        }
        return when (type) {
            // The watch face cuts a long name; the number stays whole.
            ComplicationType.SHORT_TEXT -> short(
                value,
                problem?.takeIf { it.availability == Availability.UNAVAILABLE }
                    ?.let { label(it.id, it.name, reading.discreet) }
                    ?: getString(R.string.offline),
                sentence,
                tap,
            )
            ComplicationType.LONG_TEXT -> long(sentence, heading(reading), sentence, tap)
            ComplicationType.RANGED_VALUE -> ring(value, status, sentence, tap)
            else -> null
        }
    }
}
