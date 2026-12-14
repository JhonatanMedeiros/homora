import type { ScenarioState } from '../types';
import { buildSummaryPageWidgets, createEmptyScenarioBase, recomputePageCounts } from './shared';

const BASE = 6000;

/**
 * Empty Dashboard scenario: zero services, zero user-created groups, and one clean Home page so
 * visitors can build a dashboard from scratch and verify honest empty/unknown states.
 */
export function buildEmptyDashboard(_now: number): ScenarioState {
  const state = createEmptyScenarioBase('empty-dashboard', BASE);
  const pageId = BASE + 1;
  state.pages = [{ id: pageId, name: 'Home', position: 0, groups: 0, widgets: 0 }];
  state.groups = [];
  state.services = [];
  state.pageWidgets = buildSummaryPageWidgets(pageId, BASE + 200);
  state.pages = recomputePageCounts(state);
  return state;
}
