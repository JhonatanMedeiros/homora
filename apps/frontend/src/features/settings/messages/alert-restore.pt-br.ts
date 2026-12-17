import type { en } from './alert-restore.en';

export const ptBR: Record<keyof typeof en, string> = {
  'alertRestore.loading': 'Verificando a fila de alertas restaurada',
  'alertRestore.readError': 'Não foi possível verificar se os alertas restaurados estão pausados.',
  'alertRestore.retry': 'Tentar novamente',
  'alertRestore.title': 'Alertas restaurados estão pausados',
  'alertRestore.pausedAt': 'Pausados em {date}.',
  'alertRestore.snapshotAt': 'Backup criado em {date}.',
  'alertRestore.snapshotUnknown':
    'A data do backup não está disponível; consulte seus registros de backup.',
  'alertRestore.counts':
    'O backup restaurado contém {deliveries} entregas pendentes, {followUps} lembretes ou escalonamentos pendentes e {capacity} alertas de capacidade pendentes. Esses números podem se sobrepor.',
  'alertRestore.risk':
    'Algumas notificações podem ter sido enviadas após o backup. Retomar pode gerar duplicatas. Descartar remove o trabalho pendente restaurado; novos alertas são preservados.',
  'alertRestore.resume': 'Retomar alertas restaurados',
  'alertRestore.discard': 'Descartar trabalho restaurado',
  'alertRestore.confirmResume': 'Retomar alertas pendentes?',
  'alertRestore.confirmDiscard': 'Descartar trabalho pendente?',
  'alertRestore.resumeDetails':
    'Entregas e acompanhamentos restaurados podem ser enviados novamente, inclusive notificações entregues depois do backup.',
  'alertRestore.discardDetails':
    'Entregas, lembretes e escalonamentos pendentes do backup serão cancelados. Novos alertas continuarão sendo processados.',
  'alertRestore.cancel': 'Cancelar',
  'alertRestore.error':
    'Não foi possível salvar a escolha. A fila ainda pode estar pausada; tente novamente.',
};
