import type { en } from './tv-setup.en';

export const ptBR: Record<keyof typeof en, string> = {
  'settings.section.tv': 'Modo TV',
  'settings.section.tvHint': 'Tablets de parede e monitores',
  'tvSetup.intro':
    'Apresente a saúde do seu homelab em um tablet de parede ou monitor. As escolhas feitas aqui ficam neste navegador.',
  'tvSetup.open': 'Abrir Modo TV',
  'tvSetup.trustedTitle': 'Use apenas em dispositivos confiáveis',
  'tvSetup.trusted':
    'O Modo TV usa a sua sessão autenticada. Quem controlar este navegador pode sair da apresentação e acessar as telas de administração. O que o Modo TV esconde não é uma permissão da conta.',
  'tvSetup.choose': 'O que esta tela deve mostrar?',
  'tvSetup.exit': 'Sair do Modo TV',
  'tvSetup.preset.operations': 'Operações',
  'tvSetup.preset.operationsHint':
    'Visão geral, serviços, monitoramento, infraestrutura e manutenção.',
  'tvSetup.preset.ambient': 'Ambiente',
  'tvSetup.preset.ambientHint': 'Relógio, data e um resumo discreto da saúde.',
  'tvSetup.preset.overview': 'Visão geral',
  'tvSetup.preset.overviewHint': 'Visão geral, serviços, incidentes ativos e manutenção.',
  'tvSetup.preset.custom': 'Personalizado',
  'tvSetup.preset.customHint': 'Escolha você mesmo cada tela, o tempo e o comportamento.',
};
