package dev.homora.app.wear

import android.app.PendingIntent
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import dev.homora.app.wear.data.Status
import dev.homora.app.wear.data.maintenanceCount

/** How many services are available out of all, saying how many are unknown or in maintenance. */
class SummaryComplicationService : StatusComplicationService() {
    override fun getPreviewData(type: ComplicationType): ComplicationData? {
        val status = Status(12, 11, 1, 0, emptyList())
        return data(type, Reading(true, status, status, 0, null, false, ""), tap = null)
    }

    override fun data(type: ComplicationType, reading: Reading, slot: Int): ComplicationData? =
        data(type, reading, openApp(this, slot))

    private fun data(type: ComplicationType, reading: Reading, tap: PendingIntent?): ComplicationData? {
        val status = reading.current?.takeIf { it.total > 0 }
        val value = status?.let { "${it.online}/${it.total}" } ?: "–"
        val sentence = when {
            reading.current == null -> missing(reading)
            status == null -> getString(R.string.no_services)
            else -> listOfNotNull(
                getString(R.string.summary_online, status.online, status.total),
                status.unknown.takeIf { it > 0 }?.let { getString(R.string.some_unknown, it) },
                maintenanceCount(status).takeIf { it > 0 }?.let { getString(R.string.in_maintenance, it) },
            ).joinToString(" · ")
        }
        return when (type) {
            ComplicationType.SHORT_TEXT -> short(value, getString(R.string.online), sentence, tap)
            ComplicationType.LONG_TEXT -> long(sentence, heading(reading), sentence, tap)
            ComplicationType.RANGED_VALUE -> ring(value, status, sentence, tap)
            else -> null
        }
    }
}
