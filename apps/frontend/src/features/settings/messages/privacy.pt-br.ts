import type { en } from './privacy.en';

export const ptBR: Record<keyof typeof en, string> = {
  'settings.section.privacy': 'Privacidade',
  'settings.section.privacyHint': 'O que sai desta instalação',
  'privacy.title': 'Relatórios de erro',
  'privacy.hint': 'Salvo no servidor',
  'privacy.errors': 'Enviar relatórios de erro',
  'privacy.errorsHint':
    'Ajuda a corrigir falhas. Envia ao PostHog o tipo do erro, o ponto do código em que ele ocorreu, a versão do Homora e um identificador aleatório da instalação. Nunca mensagens de erro, endereços, nomes de máquinas ou de serviços, nem dados da conta.',
  'privacy.unavailable':
    'Esta instalação não tem um projeto de relatórios de erro configurado, então nada pode ser enviado.',
  'privacy.blocked':
    'DO_NOT_TRACK, HOMORA_TELEMETRY_DISABLED ou CI está definido no servidor, então nada é enviado.',
};
