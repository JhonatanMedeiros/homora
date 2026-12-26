package expo.modules.homescreen

/** Decides what one widget says. It has no Android types, so that it is tested on the JVM. */

enum class Kind { SERVICES, SUMMARY, COMPACT, SINGLE, NETWORK }

/** After this long without an answer, numbers are no longer presented as current. */
const val CURRENT_FOR_MS = 60 * 60_000L

/** A name to show: words of the app, a real name, or a generic one in discreet mode. */
sealed interface Label {
    data object App : Label

    data object Favorites : Label

    data object Selected : Label

    data object Incidents : Label

    data object Network : Label

    data class Named(val name: String) : Label

    data class Service(val id: Int) : Label

    data class Group(val id: Int) : Label
}

/** Why numbers are missing, or why the widget shows nothing. */
enum class Notice {
    UNPAIRED,
    LOADING,
    UNAUTHORIZED,
    UNREACHABLE,
    INVALID_ANSWER,
    RATE_LIMITED,
    STALE,
    EMPTY,
    NO_FAVORITES,
    GROUP_GONE,
    SELECTION_GONE,
    UNSET,
    SERVICE_GONE,
    NETWORK_UNSUPPORTED,
    NETWORK_UNSET,
}

/** A degraded service is up, so it is also counted as online. */
enum class RowState { ONLINE, DEGRADED, OFFLINE, UNKNOWN, MAINTENANCE }

data class Row(val id: Int, val name: Label, val state: RowState)

data class Counts(val total: Int, val online: Int, val offline: Int)

data class NetworkRow(
    val kind: NetworkKind,
    val state: RowState,
    val answering: Int,
    val total: Int,
    /** Unknown because the server's own check is old. */
    val oldCheck: Boolean = false,
)

data class Content(
    val title: Label,
    val notice: Notice? = null,
    /** Null when there is nothing current to count. */
    val counts: Counts? = null,
    val rows: List<Row> = emptyList(),
    val updatedAt: Long? = null,
    /** Chosen services the server no longer lists. */
    val missing: Int = 0,
    /** Of the network widget, the most serious first. */
    val links: List<NetworkRow> = emptyList(),
)

private fun Failure.notice() = when (this) {
    Failure.UNAUTHORIZED -> Notice.UNAUTHORIZED
    Failure.UNREACHABLE -> Notice.UNREACHABLE
    Failure.INVALID_ANSWER -> Notice.INVALID_ANSWER
    Failure.RATE_LIMITED -> Notice.RATE_LIMITED
}

private fun ServiceEntry.label(discreet: Boolean) =
    if (discreet) Label.Service(id) else Label.Named(name)

private fun ServiceEntry.row(discreet: Boolean) = Row(
    id,
    label(discreet),
    when {
        maintenance -> RowState.MAINTENANCE
        state == ServiceState.AVAILABLE -> if (degraded) RowState.DEGRADED else RowState.ONLINE
        state == ServiceState.UNAVAILABLE -> RowState.OFFLINE
        else -> RowState.UNKNOWN
    },
)

private fun NetworkEntry.row() = NetworkRow(
    kind,
    when (state) {
        NetworkState.OK -> RowState.ONLINE
        NetworkState.ATTENTION -> RowState.DEGRADED
        NetworkState.DOWN -> RowState.OFFLINE
        NetworkState.MAINTENANCE -> RowState.MAINTENANCE
        NetworkState.UNKNOWN -> RowState.UNKNOWN
    },
    answering,
    total,
    oldCheck = state == NetworkState.UNKNOWN && stale,
)

private val SEVERITY =
    listOf(RowState.OFFLINE, RowState.DEGRADED, RowState.UNKNOWN, RowState.MAINTENANCE, RowState.ONLINE)

/** Like the counts, the states are shown only while the answer is current. */
private fun networkContent(snapshot: Snapshot?, problem: Notice?): Content {
    val summary = snapshot?.network
    val links = summary?.links
    val notice = problem ?: when {
        summary == null -> Notice.LOADING
        links == null -> Notice.NETWORK_UNSUPPORTED
        links.isEmpty() -> Notice.NETWORK_UNSET
        else -> null
    }
    return Content(
        Label.Network,
        notice,
        updatedAt = snapshot?.updatedAt,
        links = if (notice != null) emptyList()
        else links.orEmpty().map { it.row() }.sortedBy { SEVERITY.indexOf(it.state) },
    )
}

/** The services a list widget covers, its title and what is wrong with the choice. */
private data class Scope(
    val title: Label,
    val services: List<ServiceEntry>,
    val notice: Notice?,
    val missing: Int = 0,
)

private fun scope(
    snapshot: Snapshot,
    services: List<ServiceEntry>,
    selection: Selection,
    discreet: Boolean,
): Scope = when (selection) {
    Selection.All -> Scope(Label.App, services, Notice.EMPTY.takeIf { services.isEmpty() })
    Selection.Favorites -> services.filter { it.favorite }.let {
        Scope(Label.Favorites, it, Notice.NO_FAVORITES.takeIf { _ -> it.isEmpty() })
    }
    is Selection.Group -> {
        val group = snapshot.groups.firstOrNull { it.id == selection.id }
        val members = services.filter { it.groupId == selection.id }
        when {
            // Showing everything instead would answer another question.
            group == null -> Scope(Label.App, emptyList(), Notice.GROUP_GONE)
            else -> Scope(
                if (discreet) Label.Group(group.id) else Label.Named(group.name),
                members,
                Notice.EMPTY.takeIf { members.isEmpty() },
            )
        }
    }
    is Selection.Services -> {
        val chosen = services.filter { it.id in selection.ids }
        Scope(
            Label.Selected,
            chosen,
            Notice.SELECTION_GONE.takeIf { chosen.isEmpty() },
            missing = selection.ids.distinct().size - chosen.size,
        )
    }
    // A list widget never stores it.
    is Selection.Single -> Scope(Label.App, services.filter { it.id == selection.id }, null)
}

/**
 * [snapshot] is the answer of the pairing in use, and [selection] what this instance chose with that
 * pairing; a list widget without a choice shows everything.
 */
fun content(
    kind: Kind,
    paired: Boolean,
    snapshot: Snapshot?,
    selection: Selection?,
    discreet: Boolean,
    now: Long,
): Content {
    if (!paired) return Content(Label.App, Notice.UNPAIRED)
    val single = kind == Kind.SINGLE
    val chosen = (selection as? Selection.Single)?.id
    val services = snapshot?.services
    // The name of the one service stays on screen when its state cannot be read.
    val title = chosen
        ?.takeIf { single }
        ?.let { id -> snapshot?.service(id)?.label(discreet) ?: Label.Service(id).takeIf { discreet } }
        ?: Label.App
    val updatedAt = snapshot?.updatedAt
    val problem = when {
        snapshot == null -> Notice.LOADING
        snapshot.failure != null -> snapshot.failure.notice()
        services == null -> Notice.LOADING
        now - snapshot.receivedAt > CURRENT_FOR_MS -> Notice.STALE
        else -> null
    }
    if (kind == Kind.NETWORK) return networkContent(snapshot, problem)
    if (single && chosen == null) return Content(Label.App, Notice.UNSET)
    if (problem != null || snapshot == null || services == null) {
        // A list keeps the name of what it was showing, so that two of them stay apart. A refused
        // token left no services, and then nothing of the server is named.
        val named = if (single || services == null) title
        else scope(snapshot!!, services, selection ?: Selection.All, discreet).title
        return Content(named, problem, updatedAt = updatedAt)
    }
    if (single) {
        val service = snapshot.service(chosen!!)
            ?: return Content(Label.App, Notice.SERVICE_GONE, updatedAt = updatedAt)
        return Content(title, rows = listOf(service.row(discreet)), updatedAt = updatedAt)
    }
    val scope = scope(snapshot, services, selection ?: Selection.All, discreet)
    val rows = scope.services.map { it.row(discreet) }
    return Content(
        title = scope.title,
        notice = scope.notice,
        counts = Counts(
            total = rows.size,
            online = scope.services.count { it.state == ServiceState.AVAILABLE },
            offline = scope.services.count { it.state == ServiceState.UNAVAILABLE },
        ).takeIf { scope.notice != Notice.GROUP_GONE && scope.notice != Notice.SELECTION_GONE },
        rows = rows,
        updatedAt = updatedAt,
        missing = scope.missing,
    )
}
