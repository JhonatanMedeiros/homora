/** Text for knowledge insights and activity. */
import type { insightsEn as en } from '../english/index';

export const ptBR: Record<keyof typeof en, string> = {
  'knowledge.view.insights': 'Indicadores',
  'knowledge.view.activity': 'Atividade',
  'knowledge.insights.window': 'Período',
  'knowledge.insights.windowHint':
    'Cada período são as últimas N × 24 horas até agora, pelo momento em que os incidentes se recuperaram.',
  'knowledge.insights.coverage': 'Incidentes documentados',
  'knowledge.insights.origin.automatic': 'Detectados pelo monitoramento',
  'knowledge.insights.origin.manual': 'Relatados manualmente',
  'knowledge.insights.documented': '{documented} de {resolved} resolvidos têm solução ({percent}%)',
  'knowledge.insights.noneResolved': 'Nenhum incidente resolvido neste período',
  'knowledge.insights.openRecords': 'Abrir esses registros',
  'knowledge.insights.recurring': 'Falhas recorrentes',
  'knowledge.insights.noRecurring': 'Nenhuma falha se repetiu no mesmo monitor neste período.',
  'knowledge.insights.recurringLine':
    '{name} — {failure}: {count} vezes, com solução: {documented}',
  'knowledge.insights.latest': 'Último incidente',
  'knowledge.insights.latestFor': 'Último incidente de {name}',
  'knowledge.insights.runs': 'Execuções de listas',
  'knowledge.insights.runTotals': 'Iniciadas neste período: {total}, ainda em andamento: {active}.',
  'knowledge.insights.runCount_one': '{count} execução.',
  'knowledge.insights.runCount': '{count} execuções.',
  'knowledge.insights.openRuns': 'Abrir as execuções',
  'knowledge.insights.duration': 'Duração dos incidentes',
  'knowledge.insights.durationHint':
    'Incidentes automáticos, cada um contado uma vez. Uma diferença é correlação: talvez os incidentes mais difíceis sejam os que levam a seguir um procedimento.',
  'knowledge.insights.withRun': 'Com uma execução iniciada durante o incidente',
  'knowledge.insights.withoutRun': 'Sem execução',
  'knowledge.insights.mean_one': '{mean} em média, {count} incidente',
  'knowledge.insights.mean': '{mean} em média, {count} incidentes',
  'knowledge.insights.noData': 'Nenhum incidente para medir',
  'knowledge.insights.stale': 'Procedimentos sem mudança há {days} dias',
  'knowledge.insights.noStale': 'Todo procedimento ativo foi revisado recentemente.',
  'knowledge.insights.revised': 'Última revisão em {time}',
  'knowledge.activity.changes': 'Soluções e revisões recentes',
  'knowledge.activity.empty': 'Nada foi escrito ainda.',
  'knowledge.activity.solution': 'Solução registrada para {name}',
  'knowledge.activity.revision': '{title}, revisão {revision}',
};
