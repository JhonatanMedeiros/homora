import type { en } from './messages.en.js';

export const ptBR: Record<keyof typeof en, string> = {
  'pageWidgets.widgetHomeAssistantEntities': 'Entidades do Home Assistant',
  'pageWidgets.widgetHomeAssistantEntitiesDesc':
    'Estado das entidades selecionadas no Home Assistant',
  'homeAssistantEntities.entities': 'IDs das entidades',
  'homeAssistantEntities.entitiesHelp':
    'Informe um ID por linha, como sensor.temperatura. Adicione até 8. O Homora consulta somente esses IDs.',
  'homeAssistantEntities.empty': 'Nenhuma entidade selecionada.',
  'homeAssistantEntities.connectionRequired':
    'Escolha uma conexão do Home Assistant para carregar estas entidades.',
  'homeAssistantEntities.loading': 'Carregando estados das entidades…',
  'homeAssistantEntities.error':
    'Não foi possível carregar os estados das entidades do Home Assistant.',
  'homeAssistantEntities.stale': 'Exibindo a última leitura bem-sucedida.',
  'homeAssistantEntities.notFound': 'Não encontrada',
  'homeAssistantEntities.unavailable': 'Indisponível',
  'homeAssistantEntities.updated': 'Atualizada {time}',
  'widgetField.homeAssistant.updated': 'Horário de atualização',
};
