package expo.modules.homescreen

import android.content.Context
import android.graphics.Color
import org.json.JSONObject

data class Palette(
    val ink: Int,
    val muted: Int,
    val card: Int,
    val ok: Int,
    val down: Int,
    val warn: Int,
    val hero: Int = 0xFF231C17.toInt(),
    val heroInk: Int = 0xFFFCF9F4.toInt(),
    val heroMuted: Int = 0xFFB4A9A0.toInt(),
    val ember: Int = 0xFFF79B35.toInt(),
)

/** How system surfaces look. The palettes come from the shared design tokens. */
data class Appearance(
    val theme: String,
    val discreet: Boolean,
    val light: Palette,
    val dark: Palette,
)

private val FALLBACK_LIGHT = Palette(
    ink = 0xFF201814.toInt(),
    muted = 0xFF6E645C.toInt(),
    card = Color.WHITE,
    ok = 0xFF007C48.toInt(),
    down = 0xFFC52A33.toInt(),
    warn = 0xFFA05C00.toInt(),
    hero = 0xFF231C17.toInt(),
    heroInk = 0xFFFCF9F4.toInt(),
    heroMuted = 0xFFB4A9A0.toInt(),
    ember = 0xFFF79B35.toInt(),
)
private val FALLBACK_DARK = Palette(
    ink = 0xFFF5F0EA.toInt(),
    muted = 0xFFA39990.toInt(),
    card = 0xFF211C18.toInt(),
    ok = 0xFF5DD68F.toInt(),
    down = 0xFFFF6B68.toInt(),
    warn = 0xFFF3CD52.toInt(),
    hero = 0xFF2C221C.toInt(),
    heroInk = 0xFFF7F2EC.toInt(),
    heroMuted = 0xFFB2A69C.toInt(),
    ember = 0xFFFEAB4D.toInt(),
)

private fun optColor(value: JSONObject, key: String, fallback: Int): Int =
    runCatching { if (value.has(key)) Color.parseColor(value.getString(key)) else fallback }.getOrDefault(fallback)

private fun palette(value: JSONObject?, fallback: Palette) = runCatching {
    val obj = value!!
    Palette(
        ink = Color.parseColor(obj.getString("ink")),
        muted = Color.parseColor(obj.getString("muted")),
        card = Color.parseColor(obj.getString("card")),
        ok = Color.parseColor(obj.getString("ok")),
        down = Color.parseColor(obj.getString("down")),
        warn = Color.parseColor(obj.getString("warn")),
        hero = optColor(obj, "hero", fallback.hero),
        heroInk = optColor(obj, "heroInk", fallback.heroInk),
        heroMuted = optColor(obj, "heroMuted", fallback.heroMuted),
        ember = optColor(obj, "ember", fallback.ember),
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
