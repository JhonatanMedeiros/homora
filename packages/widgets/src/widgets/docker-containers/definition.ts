import { DOCKER_STATE_DEFAULT_LIMIT, DOCKER_STATE_MAX_LIMIT } from '../../docker-state.js';
import { defineWidget, dockerStateSource } from '../../index.js';

export type DockerContainersConfig = {
  /** Name of a remote Docker source; empty for the local one. Names survive a transfer. */
  source: string;
  limit: number;
};
export const defaultDockerContainersConfig: DockerContainersConfig = {
  source: '',
  limit: DOCKER_STATE_DEFAULT_LIMIT,
};

export const widgetDockerContainersWidget = defineWidget<DockerContainersConfig>({
  type: 'docker-containers',
  version: 1,
  locations: ['page'],
  fields: [
    { id: 'attention', label: 'widgetField.docker.attention' },
    { id: 'inactive', label: 'widgetField.docker.inactive' },
    { id: 'totals', label: 'widgetField.docker.totals' },
  ],
  source: dockerStateSource,
  portable: true,
  sizes: ['normal', 'wide'],
  defaultConfig: defaultDockerContainersConfig,
  parseConfig(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const config = value as Record<string, unknown>;
    const { source, limit } = config;
    if (
      Object.keys(config).some((key) => key !== 'source' && key !== 'limit') ||
      typeof source !== 'string' ||
      source.length > 80 ||
      source.trim() !== source ||
      !Number.isInteger(limit) ||
      (limit as number) < 1 ||
      (limit as number) > DOCKER_STATE_MAX_LIMIT
    )
      return null;
    return { source, limit: limit as number };
  },
});
