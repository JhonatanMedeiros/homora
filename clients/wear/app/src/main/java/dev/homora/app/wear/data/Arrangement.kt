package dev.homora.app.wear.data

/** The favorites of this watch; until the person chooses, the services pinned in the web. */
fun favoriteIds(services: List<Service>, chosen: Set<Int>?): Set<Int> =
    chosen ?: services.filter { it.pinned }.map { it.id }.toSet()

fun toggleFavorite(services: List<Service>, chosen: Set<Int>?, id: Int): Set<Int> {
    val ids = favoriteIds(services, chosen)
    return if (id in ids) ids - id else ids + id
}

sealed interface SectionTitle {
    data object Favorites : SectionTitle

    data class Named(val name: String) : SectionTitle

    /** Services outside every group, below the ones that have a heading. */
    data object Others : SectionTitle
}

/** [title] is null for a lone list that needs no heading. */
data class Section(val title: SectionTitle?, val services: List<Service>)

/** Favorites first, then the groups of the web. A service appears once, in the order of the server. */
fun sections(status: Status, favorites: Set<Int>): List<Section> {
    val (chosen, rest) = status.services.partition { it.id in favorites }
    val known = status.groups.map { it.id }.toSet()
    val headed = buildList {
        add(Section(SectionTitle.Favorites, chosen))
        status.groups.forEach { group ->
            add(Section(SectionTitle.Named(group.name), rest.filter { it.groupId == group.id }))
        }
    }.filter { it.services.isNotEmpty() }
    val others = rest.filter { it.groupId == null || it.groupId !in known }
    if (others.isEmpty()) return headed
    return headed + Section(if (headed.isEmpty()) null else SectionTitle.Others, others)
}

/**
 * The one service to name where only one fits: offline before slow, a favorite before the others,
 * then the longest outage. Maintenance is expected, so it is never the problem.
 */
fun mainProblem(status: Status, favorites: Set<Int>): Service? {
    // A stable sort: the order of the server decides what is left.
    val first = compareByDescending<Service> { it.id in favorites }
        .thenBy(nullsLast<String>()) { it.downSince }
    val expected = status.services.filterNot { it.maintenance }
    return expected.filter { it.availability == Availability.UNAVAILABLE }.sortedWith(first).firstOrNull()
        ?: expected.filter { it.degraded }.sortedWith(first).firstOrNull()
}
