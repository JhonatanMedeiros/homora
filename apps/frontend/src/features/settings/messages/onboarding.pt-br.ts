import type { en } from './onboarding.en';

export const ptBR: Record<keyof typeof en, string> = {
  'onboarding.title': 'Primeiros passos',
  'onboarding.progress': '{done} de {total} concluídos',
  'onboarding.groupProgress': '{done}/{total}',
  'onboarding.hide': 'Ocultar',
  'onboarding.hideLabel': 'Ocultar Primeiros passos',
  'onboarding.open': 'Abrir',
  'onboarding.skip': 'Não uso isso',
  'onboarding.undoSkip': 'Desfazer',
  'onboarding.skipped': 'Não usado',
  'onboarding.done': 'Concluído',
  'onboarding.level.essential': 'Essenciais',
  'onboarding.level.recommended': 'Recomendados',
  'onboarding.level.optional': 'Opcionais',
  'onboarding.saveError': 'Não foi possível salvar a lista. Tente de novo.',
  'onboarding.step.service': 'Adicione seu primeiro serviço',
  'onboarding.step.serviceHint': 'Um card com o endereço que você abre todo dia.',
  'onboarding.step.checked': 'Veja um serviço verificado',
  'onboarding.step.checkedHint':
    'O Homora verifica cada serviço sozinho; o primeiro resultado aparece aqui em até um minuto.',
  'onboarding.step.notifications': 'Receba alertas quando algo cair',
  'onboarding.step.notificationsHint': 'Adicione um canal de notificação e envie um teste.',
  'onboarding.step.sign-in': 'Proteja seu acesso',
  'onboarding.step.sign-inHint': 'Adicione uma passkey ou um app autenticador.',
  'onboarding.step.connection': 'Conecte Proxmox, Docker ou um serviço',
  'onboarding.step.connectionHint':
    'Mostre hosts, containers e dados dos serviços junto aos cards.',
  'onboarding.step.device': 'Pareie o app do celular',
  'onboarding.step.deviceHint': 'Status no celular e no relógio, somente leitura.',
  'onboarding.step.agent': 'Adicione um agente remoto',
  'onboarding.step.agentHint':
    'Verifique serviços de outra rede ou deixe um agente de IA propor cards.',
  'onboarding.settings.title': 'Primeiros passos',
  'onboarding.settings.show': 'Mostrar na Home',
  'onboarding.settings.showHint':
    'Uma lista de primeiros passos. Ela some sozinha quando todos estiverem concluídos ou pulados.',
};
