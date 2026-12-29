export const en = {
  'pageWidgets.widgetHomeAssistantEntities': 'Home Assistant entities',
  'pageWidgets.widgetHomeAssistantEntitiesDesc': 'States of selected Home Assistant entities',
  'homeAssistantEntities.entities': 'Entity IDs',
  'homeAssistantEntities.entitiesHelp':
    'Enter one entity ID per line, such as sensor.temperature. Add up to 8. Homora requests only these IDs.',
  'homeAssistantEntities.empty': 'No entities selected.',
  'homeAssistantEntities.connectionRequired':
    'Choose a Home Assistant connection to load these entities.',
  'homeAssistantEntities.loading': 'Loading entity states…',
  'homeAssistantEntities.error': 'Could not load Home Assistant entity states.',
  'homeAssistantEntities.stale': 'Showing the last successful reading.',
  'homeAssistantEntities.notFound': 'Not found',
  'homeAssistantEntities.unavailable': 'Unavailable',
  'homeAssistantEntities.updated': 'Updated {time}',
  'widgetField.homeAssistant.updated': 'Update time',
} as const;
