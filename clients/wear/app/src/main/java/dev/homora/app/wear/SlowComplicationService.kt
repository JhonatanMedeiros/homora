package dev.homora.app.wear

import android.app.PendingIntent
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import dev.homora.app.wear.data.Status
import dev.homora.app.wear.data.slowCount

/** How many services answer slowly; a dash whenever that is not known. */
class SlowComplicationService : StatusComplicationService() {
    override fun getPreviewData(type: ComplicationType): ComplicationData? =
        data(type, slow = 2, getString(R.string.slow_count, 2), getString(R.string.app_name), tap = null)

    override fun data(type: ComplicationType, reading: Reading, slot: Int): ComplicationData? {
        val status: Status? = reading.current
        val slow = status?.let(::slowCount)
        val sentence = when {
            status == null -> missing(reading)
            slow == null -> getString(R.string.slow_unknown)
            else -> listOfNotNull(
                getString(R.string.slow_count, slow),
                status.unknown.takeIf { it > 0 }?.let { getString(R.string.some_unknown, it) },
            ).joinToString(" · ")
        }
        return data(type, slow, sentence, heading(reading), openApp(this, slot))
    }

    private fun data(
        type: ComplicationType,
        slow: Int?,
        sentence: String,
        heading: String,
        tap: PendingIntent?,
    ): ComplicationData? = when (type) {
        ComplicationType.SHORT_TEXT ->
            short(slow?.toString() ?: "–", getString(R.string.slow), sentence, tap)
        ComplicationType.LONG_TEXT -> long(sentence, heading, sentence, tap)
        else -> null
    }
}
