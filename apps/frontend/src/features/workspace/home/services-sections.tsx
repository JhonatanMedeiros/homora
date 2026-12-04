import { ServicePageEditor } from '@/features/catalog/service-page-editor';
import { cn } from '@homora/ui/lib/utils';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { dependentsOf } from '@/features/topology/dependencies';
import { CategoryFilter } from '@/features/workspace/category-filter';
import { StatusFilter } from '@/features/workspace/status-filter';
import { ServiceDashboardHeader } from '@/features/workspace/service-dashboard-header';
import { t } from '@/i18n';

import type { ServicesScreen } from './use-services-screen';

/** The title row: state filter, view options, impact and the group editor. */
export function ServicesHeader({ screen }: { screen: ServicesScreen }) {
  const {
    services,
    pageIdOf,
    topBar,
    mobile,
    setArrange,
    problemsFirst,
    statusFilter,
    setStatusFilter,
    setNodeFilter,
    deps,
    organizing,
    addButton,
    hostView,
    openForm,
    editingGroup,
    cancelRename,
    groupDraft,
    setGroupDraft,
    saveGroup,
    offline,
    railed,
    countsWithProbes,
    toolbar,
  } = screen;
  return (
    <>
      <ServiceDashboardHeader
        organizing={organizing}
        topBar={topBar}
        compact={mobile}
        stateFilter={
          !organizing && !hostView && !railed && services.length > 0 ? (
            <StatusFilter
              selected={statusFilter}
              counts={countsWithProbes}
              onSelect={setStatusFilter}
            />
          ) : undefined
        }
        serviceCount={services.length}
        toolbar={toolbar}
        showImpact
        impact={{
          nodes: offline,
          pageCount: (node) =>
            new Set(node.affected.map((service) => pageIdOf(service.category))).size,
          indirect: (node) => {
            const direct = new Set(node.affected.map((service) => service.id));
            return dependentsOf([...direct], deps.dependencies).filter((id) => !direct.has(id))
              .length;
          },
          onSeeImpact: (node) => {
            setNodeFilter({ connectionId: node.connectionId, node: node.node });
            setArrange('host');
          },
        }}
        savedOrderNote={organizing && problemsFirst}
        groupEditor={{
          renaming: editingGroup !== null,
          draft: groupDraft,
          onDraftChange: setGroupDraft,
          onSubmit: (event) => void saveGroup(event),
          onCancelRename: cancelRename,
          onAddService: () => openForm(),
          addButton,
        }}
      />
    </>
  );
}

/** A missing card in the form route, the card form, load and action errors, and the screen reader note. */
export function ServicesNotices({ screen }: { screen: ServicesScreen }) {
  const { data, formRoute, navigate, services, srNote, message, editor, allCategories, deps } =
    screen;
  const { focusEditTrigger } = screen;
  return (
    <>
      {typeof formRoute === 'number' &&
        data.loaded &&
        !services.some((item) => item.id === formRoute) && (
          <Alert>
            <AlertDescription>
              {t('route.serviceNotFound')}{' '}
              <Button type="button" variant="link" onClick={() => navigate('/services', true)}>
                {t('route.services')}
              </Button>
            </AlertDescription>
          </Alert>
        )}
      <ServicePageEditor
        editor={editor}
        categories={allCategories}
        services={services}
        dependencies={deps.dependencies}
        onFocusEditTrigger={focusEditTrigger}
      />
      <div role="status" id="message" className="empty:hidden">
        {(message || data.loadError) && (
          <Alert variant="destructive">
            <AlertDescription>
              {message || data.loadError}
              {data.loadError && (
                <Button type="button" variant="link" onClick={() => void data.refresh()}>
                  {t('catalog.retry')}
                </Button>
              )}
            </AlertDescription>
          </Alert>
        )}
      </div>
      <p role="status" className="sr-only">
        {srNote}
      </p>
    </>
  );
}

/** Narrows the cards to one tag. */
export function ServicesTagFilter({ screen }: { screen: ServicesScreen }) {
  const { tagFilter, setTagFilter, organizing, hostView, allTags } = screen;
  return (
    <>
      {!organizing && !hostView && allTags.length > 0 && (
        <div
          role="group"
          aria-label={t('filter.byTag')}
          className="flex flex-wrap items-center gap-1.5"
        >
          <span aria-hidden="true" className="text-xs text-muted-foreground">
            {t('form.tags')}
          </span>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              aria-pressed={tagFilter === tag}
              onClick={() => setTagFilter(tagFilter === tag ? null : tag)}
              className={cn(
                'rounded-full border px-2.5 py-0.5 text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11 pointer-coarse:min-w-11',
                tagFilter === tag
                  ? 'border-primary bg-primary/10 text-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
              )}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/** The group filter, when there are enough groups to choose from. */
export function ServicesCategoryFilter({ screen }: { screen: ServicesScreen }) {
  const { services, selected, setSelected, organizing, hostView, categories, onPage, railed } =
    screen;
  return !organizing && !hostView && !railed && services.length > 0 && categories.length > 2 ? (
    <CategoryFilter
      categories={categories}
      selected={selected}
      onSelect={setSelected}
      counts={(category) =>
        category === null
          ? services.filter(onPage).length
          : services.filter((s) => s.category === category).length
      }
    />
  ) : null;
}
