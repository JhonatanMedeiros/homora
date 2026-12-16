package expo.modules.homescreen

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.widget.Button
import android.widget.CheckBox
import android.widget.LinearLayout
import android.widget.RadioButton
import android.widget.RadioGroup
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast

private const val STATE_SCOPE = "scope"
private const val STATE_IDS = "ids"

/**
 * Chooses what one placed widget shows, when it is added and later. It is a screen of the app, so it
 * shows real names also in discreet mode, which covers what is seen without opening anything.
 */
class ConfigureWidgetActivity : Activity() {
    private val widget by lazy {
        intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
    }
    private val scopes = mutableListOf<Selection?>()
    private val checks = mutableMapOf<Int, CheckBox>()
    private lateinit var group: RadioGroup

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        // Leaving without saving leaves a new widget unplaced.
        setResult(RESULT_CANCELED, result())
        val kind = Widgets.kindOf(this, widget) ?: return finish()
        val store = HomeStore(this)
        val pairing = store.pairing
        val snapshot = store.snapshot
        val services = snapshot?.services
        setTitle(R.string.homora_configure_title)

        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            val space = dp(16)
            setPadding(space, space, space, space)
        }
        if (pairing == null || services == null) {
            content.addView(text(getString(R.string.homora_configure_unpaired)))
            content.addView(button(R.string.homora_configure_open) {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("homora://")).setPackage(packageName))
                finish()
            })
            content.addView(button(R.string.homora_configure_add) { done(kind) })
        } else {
            val current = store.selections.get(pairing, widget)
            group = RadioGroup(this)
            if (kind == Kind.SINGLE) {
                services.forEach { add(it.name, Selection.Single(it.id)) }
            } else {
                add(getString(R.string.homora_configure_all), Selection.All)
                add(getString(R.string.homora_favorites), Selection.Favorites)
                snapshot.groups.forEach {
                    add(getString(R.string.homora_configure_group, it.name), Selection.Group(it.id))
                }
                add(getString(R.string.homora_configure_services), null)
            }
            content.addView(group)
            if (kind != Kind.SINGLE) {
                val chosen = (current as? Selection.Services)?.ids.orEmpty().toSet()
                val restored = state?.getIntArray(STATE_IDS)?.toSet() ?: chosen
                services.forEach { service ->
                    val box = CheckBox(this).apply {
                        text = service.name
                        isChecked = service.id in restored
                        minHeight = dp(48)
                        setPadding(dp(8), 0, 0, 0)
                    }
                    checks[service.id] = box
                    content.addView(box, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { marginStart = dp(32) })
                }
            }
            // A group that is gone leaves nothing checked, so that the person chooses again.
            val index = state?.getInt(STATE_SCOPE, -1)?.takeIf { it >= 0 } ?: when {
                current is Selection.Services -> scopes.indexOf(null)
                current != null -> scopes.indexOf(current)
                kind == Kind.SINGLE -> -1
                else -> scopes.indexOf(Selection.All)
            }
            if (index >= 0) group.check(index + 1)
            group.setOnCheckedChangeListener { _, _ -> showChecks() }
            showChecks()
            content.addView(button(R.string.homora_configure_save) { save(kind, pairing) })
            content.addView(button(R.string.homora_configure_cancel) { finish() })
        }
        setContentView(ScrollView(this).apply {
            fitsSystemWindows = true
            addView(content)
        })
    }

    override fun onSaveInstanceState(state: Bundle) {
        super.onSaveInstanceState(state)
        if (!::group.isInitialized) return
        state.putInt(STATE_SCOPE, group.checkedRadioButtonId - 1)
        state.putIntArray(STATE_IDS, checkedIds().toIntArray())
    }

    private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()

    private fun text(value: String) = TextView(this).apply {
        text = value
        textSize = 16f
        setPadding(0, 0, 0, dp(16))
    }

    private fun button(label: Int, onClick: () -> Unit) = Button(this).apply {
        setText(label)
        minHeight = dp(48)
        setOnClickListener { onClick() }
    }

    /** Ids of the radio buttons are positions in [scopes], counted from one. */
    private fun add(label: String, selection: Selection?) {
        scopes.add(selection)
        group.addView(RadioButton(this).apply {
            id = scopes.size
            text = label
            minHeight = dp(48)
        })
    }

    private fun checkedIds() = checks.filterValues { it.isChecked }.keys.toList()

    private fun showChecks() {
        val manual = scopes.getOrNull(group.checkedRadioButtonId - 1) == null && group.checkedRadioButtonId > 0
        checks.values.forEach { it.visibility = if (manual) View.VISIBLE else View.GONE }
    }

    private fun save(kind: Kind, pairing: String) {
        val index = group.checkedRadioButtonId - 1
        val selection = if (index < 0) null else scopes[index]
            ?: checkedIds().takeIf { it.isNotEmpty() }?.let(Selection::Services)
        if (selection == null) {
            val message = if (kind == Kind.SINGLE) R.string.homora_notice_unset else R.string.homora_configure_none
            Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
            return
        }
        val store = HomeStore(this)
        // The server may have changed while this screen was open: its ids mean nothing elsewhere.
        if (store.pairing == pairing) store.selections = store.selections.set(pairing, widget, selection)
        done(kind)
    }

    private fun done(kind: Kind) {
        Widgets.draw(this, kind, intArrayOf(widget))
        setResult(RESULT_OK, result())
        finish()
    }

    private fun result() = Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widget)
}
