export const en = {
  'alertRestore.loading': 'Checking the restored alert queue',
  'alertRestore.readError': 'Could not check whether restored alerts are paused.',
  'alertRestore.retry': 'Try again',
  'alertRestore.title': 'Restored alerts are paused',
  'alertRestore.pausedAt': 'Paused on {date}.',
  'alertRestore.snapshotAt': 'Backup created on {date}.',
  'alertRestore.snapshotUnknown': 'The backup date is not available; check your backup records.',
  'alertRestore.counts':
    'The restored snapshot contains {deliveries} pending deliveries, {followUps} pending reminders or escalations and {capacity} pending capacity alerts. These counts may overlap.',
  'alertRestore.risk':
    'Some notifications may already have been sent since the backup. Resuming can send duplicates. Discarding removes the restored pending work; new alerts are kept.',
  'alertRestore.resume': 'Resume restored alerts',
  'alertRestore.discard': 'Discard restored work',
  'alertRestore.confirmResume': 'Resume pending alerts?',
  'alertRestore.confirmDiscard': 'Discard pending work?',
  'alertRestore.resumeDetails':
    'Restored deliveries and follow-ups can be sent again, including notifications already delivered after the backup.',
  'alertRestore.discardDetails':
    'Pending deliveries, reminders and escalations from the snapshot will be cancelled. New alerts will still be processed.',
  'alertRestore.cancel': 'Cancel',
  'alertRestore.error': 'The choice could not be saved. The queue may still be paused; try again.',
};
