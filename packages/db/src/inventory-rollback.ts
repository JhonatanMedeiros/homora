/** Upgrade tests only: removes the inventory tables, children first, to rebuild an older schema. */
export const INVENTORY_TABLES = [
  'inventory_diagram_edges',
  'inventory_diagram_nodes',
  'inventory_diagrams',
  'inventory_readings',
  'inventory_consumption',
  'inventory_tariffs',
  'inventory_addresses',
  'inventory_subnets',
  'inventory_vlans',
  'inventory_networks',
  'inventory_placements',
  'inventory_racks',
  'inventory_dismissals',
  'inventory_source_links',
  'inventory_monitor_links',
  'inventory_maintenance_parts',
  'inventory_maintenance',
  'inventory_installations',
  'inventory_stoppages',
  'inventory_assets',
  'inventory_locations',
  'inventory_categories',
] as const;

export const UNDO_INVENTORY = INVENTORY_TABLES.map((table) => `DROP TABLE ${table};`).join('\n');
