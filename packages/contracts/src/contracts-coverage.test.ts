import { expect, it } from 'vitest';
import { z } from 'zod';
import * as contracts from './index.js';
import { routesIn, type RouteContract } from './route.js';

const OPEN_TYPES = new Set(['unknown', 'any', 'custom']);
/** A schema that lets any value through, or any undeclared field of an object. */
const isOpen = (schema: z.ZodType | null | undefined) =>
  schema instanceof z.ZodType &&
  (OPEN_TYPES.has(schema.def.type) ||
    (schema instanceof z.ZodObject && schema.def.catchall instanceof z.ZodUnknown));
const name = (route: RouteContract) => `${route.method} ${route.path}`;
const routes = routesIn(contracts);
const names = routes.map((route) => name(route));

// Each entry says who checks the value instead; add one only with the same kind of reason.
const OPEN_RESPONSES = [
  // The generated document itself; its shape is OpenAPI's, checked by the freshness test.
  'GET /api/v1/openapi.json',
  // Integration and manifest sources declare their shape at run time; the widget checks it.
  'GET /api/widget-sources/:contract',
];
const OPEN_BODIES = [
  // Agent pushes are checked by their stores after the token, so a bad token never parses a body.
  'POST /docker-push/capacity',
  'POST /docker-push/checks',
  'POST /docker-push/inventory',
  'POST /docker-push/state',
  // Checked against the widget type's own definition, which a manifest may declare.
  'POST /api/page-widgets',
  // Checked by the shared appearance rules, which also answer contrast problems.
  'PUT /api/appearance',
  // Parsed by the shared appearance rules, which accept only canonical operations.
  'POST /api/appearance/changes',
  // A theme file, checked by the shared file rules.
  'POST /api/appearance/themes/inspect',
  'PUT /api/page-widgets/:id',
];

it('finds every route once', () => {
  expect(routes.length).toBeGreaterThan(150);
  expect(new Set(names).size).toBe(names.length);
});

it('declares every answer, so undeclared fields never leave the server', () => {
  const open = routes.filter((route) => isOpen(route.response)).map((route) => name(route));
  expect(open.toSorted()).toEqual(OPEN_RESPONSES.toSorted());
});

it('declares every body except those a store checks against rules it owns', () => {
  const open = routes.filter((route) => isOpen(route.body)).map((route) => name(route));
  expect(open.toSorted()).toEqual(OPEN_BODIES.toSorted());
});
