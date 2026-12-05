// Public interface of the widget monitoring sources; other folders import only from here.
export {
  createWidgetMonitoring,
  type MonitoringQuery,
  type MonitoringSourceKind,
  type WidgetMonitoringDependencies,
} from './readers.js';
