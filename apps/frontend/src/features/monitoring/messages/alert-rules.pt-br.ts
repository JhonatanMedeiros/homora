import type { en } from './alert-rules.en';
import { ptBR as transferPortuguese } from './alert-transfer.pt-br';

export const ptBR: Record<keyof typeof en, string> = {
  ...transferPortuguese,
  'alertRules.tab': 'Regras de encaminhamento',
  'alertRules.title': 'Regras de encaminhamento',
  'alertRules.hint':
    'As regras habilitadas são avaliadas por prioridade crescente; a primeira correspondência vence. Sem correspondência, os canais habilitados recebem o alerta, exceto eventos novos de medição e de fontes futuras, que exigem uma regra correspondente. Toda decisão é registrada.',
  'alertRules.empty': 'Nenhuma regra configurada. O encaminhamento padrão é aplicado.',
  'alertRules.add': 'Adicionar regra',
  'alertRules.refresh': 'Recarregar regras',
  'alertRules.edit': 'Editar regra',
  'alertRules.editNamed': 'Editar regra de prioridade {priority}',
  'alertRules.delete': 'Excluir regra',
  'alertRules.deleteNamed': 'Excluir regra de prioridade {priority}',
  'alertRules.stepsCount': 'Etapas de acompanhamento: {count}',
  'alertRules.scheduleSet': 'Horários de notificação configurados',
  'alertRules.deleteTitle': 'Excluir esta regra?',
  'alertRules.deleteDescription':
    'Novos alertas usarão a próxima regra correspondente ou o encaminhamento padrão. Entregas e histórico existentes são preservados.',
  'alertRules.priority': 'Prioridade',
  'alertRules.priorityHint': 'Número único não negativo; números menores são avaliados primeiro.',
  'alertRules.enabled': 'Regra habilitada',
  'alertRules.disabled': 'Desabilitada',
  'alertRules.action': 'Ação',
  'alertRules.deliver': 'Entregar aos canais selecionados',
  'alertRules.discard': 'Descartar entrega externa',
  'alertRules.channels': 'Canais de entrega',
  'alertRules.channelDisabled': '{name} (desabilitado)',
  'alertRules.noChannels':
    'Nenhum canal configurado. Adicione um canal nas configurações de alertas.',
  'alertRules.missingReference': 'Item excluído nº {id} — remova antes de salvar',
  'alertRules.scope': 'Condições de correspondência',
  'alertRules.grouping': 'Agrupar notificações relacionadas',
  'alertRules.grouping.off': 'Não agrupar',
  'alertRules.grouping.monitor': 'Por serviço ou sonda',
  'alertRules.grouping.group': 'Por grupo de serviços',
  'alertRules.groupSeconds': 'Janela de agrupamento em segundos',
  'alertRules.groupHint':
    'De 1 a 900 segundos. Agrupamento indica seleção e janela de tempo em comum, não uma causa.',
  'alertRules.schedule': 'Limitar horários de notificação',
  'alertRules.scheduleHint':
    'Fora desses horários, a entrega é adiada. Silêncios têm precedência. Manutenção é independente.',
  'alertRules.zone': 'Fuso horário IANA',
  'alertRules.windows': 'Janelas semanais de notificação',
  'alertRules.day': 'Dia',
  'alertRules.start': 'Início (HH:MM)',
  'alertRules.end': 'Fim (HH:MM)',
  'alertRules.windowHint':
    'Use 24:00 para a meia-noite no fim do dia. Um fim anterior ao início atravessa a meia-noite.',
  'alertRules.addWindow': 'Adicionar janela',
  'alertRules.removeWindow': 'Remover janela {number}',
  'alertRules.stepTitle': 'Lembretes e escalonamentos',
  'alertRules.stepHint':
    'Os prazos são contados a partir do alerta original. Reconhecimento ou recuperação interrompe as etapas posteriores.',
  'alertRules.stepDiscard':
    'As etapas não são executadas enquanto esta regra descartar a entrega externa.',
  'alertRules.addStep': 'Adicionar etapa',
  'alertRules.removeStep': 'Remover etapa {number}',
  'alertRules.step': 'Etapa {number}',
  'alertRules.stepKind': 'Tipo',
  'alertRules.delay': 'Prazo em minutos',
  'alertRules.repeats': 'Repetições adicionais',
  'alertRules.interval': 'Minutos entre repetições',
  'alertRules.save': 'Salvar regra',
  'alertRules.confirmDiscardTitle': 'Salvar uma regra que descarta alertas?',
  'alertRules.confirmDiscardDescription':
    'Alertas correspondentes não serão enviados a canais externos. A decisão ainda é registrada. Verifique as condições antes de salvar.',
  'alertRules.cancel': 'Cancelar',
  'alertRules.invalid':
    'Verifique prioridade, canais selecionados, janelas e prazos. Todos os valores devem ser válidos.',
  'alertRules.saveError':
    'Não foi possível salvar a regra. Verifique os valores e se a prioridade é única.',
  'alertRules.conflict':
    'Esta regra mudou em outro lugar. Feche o editor, recarregue as regras e revise suas alterações.',
  'alertRules.deleteError': 'Não foi possível excluir a regra. Recarregue e revise-a.',
  'alertRules.loadError':
    'Não foi possível carregar regras ou os serviços, grupos e canais disponíveis.',
  'alertRules.priorityValue': 'Prioridade {priority}',
  'alertRules.simulate': 'Simular encaminhamento',
  'alertRules.simHint':
    'Teste as regras salvas sem enviar uma notificação. Serviço e grupo formam uma combinação hipotética; verifique se o grupo corresponde ao serviço.',
  'alertRules.simMonitor': 'Serviço ou sonda',
  'alertRules.simGroup': 'Grupo de serviços',
  'alertRules.simAny': 'Nenhum / não se aplica',
  'alertRules.simEvent': 'Tipo de evento',
  'alertRules.simSeverity': 'Gravidade',
  'alertRules.simResult': 'Correspondência: {rule}',
  'alertRules.simChannels': 'Canais habilitados: {channels}',
  'alertRules.simNone': 'Nenhum',
  'alertRules.simDiscarded': 'A entrega externa é descartada.',
  'alertRules.simError':
    'Não foi possível simular o encaminhamento. Verifique a seleção e tente novamente.',
  'alertRules.day.0': 'Domingo',
  'alertRules.day.1': 'Segunda-feira',
  'alertRules.day.2': 'Terça-feira',
  'alertRules.day.3': 'Quarta-feira',
  'alertRules.day.4': 'Quinta-feira',
  'alertRules.day.5': 'Sexta-feira',
  'alertRules.day.6': 'Sábado',
};
