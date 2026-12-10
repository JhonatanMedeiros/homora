export const en = {
  'alertTransfer.title': 'Transfer alert rules',
  'alertTransfer.hint':
    'Exported files contain monitor, group and channel names. Share them only with people you trust; channel settings and secrets are excluded.',
  'alertTransfer.export': 'Download rules',
  'alertTransfer.input': 'Paste alert rules JSON',
  'alertTransfer.invalid': 'Enter a valid alert rules file.',
  'alertTransfer.monitors': 'Monitors',
  'alertTransfer.groups': 'Groups',
  'alertTransfer.channels': 'Channels',
  'alertTransfer.unmapped': 'Do not map',
  'alertTransfer.preview': 'Preview import',
  'alertTransfer.ready': 'Ready',
  'alertTransfer.missing': 'Skipped: map every reference',
  'alertTransfer.conflict': 'Skipped: priority already used',
  'alertTransfer.rule': 'Rule {number}',
  'alertTransfer.apply': 'Import ready rules',
  'alertTransfer.confirm': 'Import these alert rules?',
  'alertTransfer.confirmDetails':
    'Only ready rules will be added. Existing rules and channels remain unchanged.',
  'alertTransfer.cancel': 'Cancel',
  'alertTransfer.success': 'Imported {count} rules.',
  'alertTransfer.error': 'Transfer failed. Check the mappings and preview again.',
} as const;
