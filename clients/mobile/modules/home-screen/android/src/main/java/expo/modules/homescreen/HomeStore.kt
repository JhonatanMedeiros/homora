package expo.modules.homescreen

import android.content.Context
import android.graphics.Color
import org.json.JSONObject

data class Palette(val ink: Int, val muted: Int, val card: Int, val ok: Int, val down: Int, val warn: Int)

/** How system surfaces look. The palettes come from the shared design tokens. */
data class Appearance(
    val theme: String,
    val discreet: Boolean,
    val light: Palette,
    val dark: Palette,
)

private val FALLBACK_LIGHT = Palette(Color.BLACK, Color.DKGRAY, Color.WHITE, 0xFF006933.toInt(), 0xFFB71824.toInt(), 0xFF8A5700.toInt())
private val FALLBACK_DARK = Palette(Color.WHITE, Color.LTGRAY, 0xFF181513.toInt(), 0xFF56D089.toInt(), 0xFFFF645F.toInt(), 0xFFEDCC48.toInt())

private fun palette(value: JSONObject?, fallback: Palette) = runCatching {
    Palette(
        Color.parseColor(value!!.getString("ink")),
        Color.parseColor(value.getString("muted")),
        Color.parseColor(value.getString("card")),
        Color.parseColor(value.getString("ok")),
        Color.parseColor(value.getString("down")),
        Color.parseColor(value.getString("warn")),
    )
}.getOrDefault(fallback)

/** Private preferences of the home screen surfaces. Android does not back them up. */
class HomeStore(context: Context) {
    private val preferences =
        context.applicationContext.getSharedPreferences("homora-home-screen", Context.MODE_PRIVATE)

    /** The pairing in use; null while the phone is connected to no server. */
    var pairing: String?
        get() = preferences.getString("pairing", null)
        set(value) = write { putString("pairing", value) }

    /** Only ever the snapshot of the pairing in use. */
    var snapshot: Snapshot?
        get() = parseSnapshot(preferences.getString("snapshot", null))?.takeIf { it.pairing == pairing }
        set(value) = write { putString("snapshot", value?.toJson()) }

    var selections: Selections
        get() = parseSelections(preferences.getString("selections", null))
        set(value) = write { putString("selections", value.serialize()) }

    /** The launcher shortcuts chosen for one pairing, with the names of their services. */
    val shortcuts: ShortcutSet?
        get() = parseShortcutSet(preferences.getString("shortcuts", null))

    fun setShortcuts(json: String?) = write { putString("shortcuts", json) }

    var appearance: Appearance
        get() {
            val root = runCatching { JSONObject(preferences.getString("appearance", null)!!) }.getOrNull()
            return Appearance(
                theme = root?.optString("theme") ?: "system",
                discreet = root?.optBoolean("discreet") ?: false,
                light = palette(root?.optJSONObject("light"), FALLBACK_LIGHT),
                dark = palette(root?.optJSONObject("dark"), FALLBACK_DARK),
            )
        }
        set(_) = error("Use setAppearance")

    fun setAppearance(json: String) = write { putString("appearance", json) }

    /** When the refresh button was last tapped, while its answer is on the way. */
    var refreshingSince: Long
        get() = preferences.getLong("refreshingSince", 0)
        set(value) = write { putLong("refreshingSince", value) }

    /** Whether the choice the widgets of earlier versions shared was already handed to them. */
    var adopted: Boolean
        get() = preferences.getBoolean("adopted", false)
        set(value) = write { putBoolean("adopted", value) }

    // Committed at once: the process may end as soon as a broadcast or a background task returns.
    private fun write(change: android.content.SharedPreferences.Editor.() -> Unit) {
        preferences.edit().apply(change).commit()
    }
}
