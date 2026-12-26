package expo.modules.homescreen

import android.content.Context
import android.content.Intent
import android.appwidget.AppWidgetManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject

/** What the app tells the home screen. Every change that carries data names its pairing. */
class HomeScreenModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val store
    get() = HomeStore(context)

  override fun definition() = ModuleDefinition {
    Name("HomeScreen")

    Function("setAppearance") { json: String ->
      store.setAppearance(json)
      drawAll()
    }

    Function("setShortcuts") { json: String ->
      store.setShortcuts(json)
      ShortcutPublisher.apply(context)
    }

    Function("shortcutPairing") { store.shortcuts?.pairing }

    Function("shortcutCapacity") { ShortcutPublisher.capacity(context) }

    // Another pairing in use: whatever the previous one showed goes at once.
    Function("setPairing") { pairing: String? ->
      if (store.pairing != pairing) {
        store.snapshot = null
        store.refreshingSince = 0
        store.pairing = pairing
        drawAll()
      }
    }

    Function("publish") { json: String ->
      val root = JSONObject(json)
      val pairing = root.getString("pairing")
      // A late answer of a server no longer in use changes nothing.
      if (store.pairing == pairing) {
        store.snapshot = Snapshot(
          pairing = pairing,
          services = readServices(root.getJSONArray("services")),
          groups = readGroups(root.getJSONArray("groups")),
          updatedAt = root.getLong("updatedAt"),
          receivedAt = System.currentTimeMillis(),
          failure = null,
          network = readNetworkSummary(root),
        )
        store.refreshingSince = 0
        Widgets.drawAll(context)
      }
    }

    Function("publishFailure") { pairing: String, failure: String ->
      if (store.pairing == pairing) {
        val previous = store.snapshot
          ?: Snapshot(pairing, null, emptyList(), null, 0, null)
        val refused = readFailure(failure) == Failure.UNAUTHORIZED
        store.snapshot = previous.copy(
          // A refused token no longer gives access to what was read with it.
          services = previous.services.takeUnless { refused },
          groups = if (refused) emptyList() else previous.groups,
          updatedAt = previous.updatedAt.takeUnless { refused },
          failure = readFailure(failure),
          network = previous.network.takeUnless { refused },
        )
        store.refreshingSince = 0
        if (refused) store.setShortcuts(null)
        drawAll()
      }
    }

    Function("removePairing") { pairing: String ->
      store.selections = store.selections.removePairing(pairing)
      if (store.shortcuts?.pairing == pairing) store.setShortcuts(null)
      drawAll()
    }

    // Once, after updating from a version with one choice for every widget.
    Function("adoptSharedSelection") { json: String ->
      val root = JSONObject(json)
      val target = store
      val listWidgets = listOf(Kind.SERVICES, Kind.SUMMARY, Kind.COMPACT)
        .flatMap { Widgets.ids(context, it).toList() }
      val shared = readSelection(root.getJSONObject("selection"))
      if (!target.adopted && shared != null) {
        val others = root.getJSONArray("others").let { list -> (0 until list.length()).map(list::getString) }
        target.selections = target.selections.adopt(shared, root.getString("active"), others, listWidgets)
        target.adopted = true
        Widgets.drawAll(context)
      }
    }

    Function("placedWidgets") {
      val pairing = store.pairing
      val selections = store.selections
      JSONArray(
        Kind.entries.flatMap { kind ->
          Widgets.ids(context, kind).map { id ->
            JSONObject()
              .put("id", id)
              .put("kind", kind.name.lowercase())
              .put("selection", pairing?.let { selections.get(it, id) }?.toJson() ?: JSONObject.NULL)
          }
        },
      ).toString()
    }

    Function("configure") { widget: Int ->
      context.startActivity(
        Intent(context, ConfigureWidgetActivity::class.java)
          .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widget)
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
    }
  }

  /** Widgets and shortcuts both follow the pairing and the discreet choice. */
  private fun drawAll() {
    Widgets.drawAll(context)
    ShortcutPublisher.apply(context)
  }
}
