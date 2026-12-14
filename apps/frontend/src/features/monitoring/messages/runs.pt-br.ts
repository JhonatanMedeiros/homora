/** Text for checklist runs. */
import type { en } from './runs.en';

export const ptBR: Record<keyof typeof en, string> = {
  'knowledge.run.title': 'Listas de verificação',
  'knowledge.run.start': 'Iniciar lista',
  'knowledge.run.startFor': 'Iniciar a lista de verificação de {title}',
  'knowledge.run.inProgress': 'Em andamento',
  'knowledge.run.result.helped': 'Ajudou',
  'knowledge.run.result.not-helped': 'Não ajudou',
  'knowledge.run.result.inconclusive': 'Inconclusivo',
  'knowledge.run.result.abandoned': 'Abandonada',
  'knowledge.run.line':
    'Revisão {revision} · {done} de {total} etapas · iniciada por {author}, {time}',
  'knowledge.run.resume': 'Continuar',
  'knowledge.run.resumeFor': 'Continuar a lista de {title}, iniciada em {time}',
  'knowledge.run.openFor': 'Abrir a lista de {title}, iniciada em {time}',
  'knowledge.run.none': 'Nenhuma execução ainda.',
  'knowledge.run.usage_one': 'Executado {count} vez, a última em {time}.',
  'knowledge.run.usage': 'Executado {count} vezes, a última em {time}.',
  'knowledge.run.pick': 'Buscar um procedimento para seguir',
  'knowledge.run.stepNote': 'Nota sobre {step} (privada)',
  'knowledge.run.saveNote': 'Salvar nota',
  'knowledge.run.notes': 'Notas (privadas)',
  'knowledge.run.saveNotes': 'Salvar notas',
  'knowledge.run.outcome': 'Resultado',
  'knowledge.run.finish': 'Finalizar lista',
  'knowledge.run.finishHint': 'Finalizar registra como foi. Não resolve o incidente.',
  'knowledge.run.openRunbook': 'Abrir o procedimento',
  'knowledge.run.olderRevision':
    'Esta execução segue um texto anterior. O procedimento está agora na revisão {revision}.',
  'knowledge.run.delete': 'Excluir execução',
  'knowledge.run.deleteTitle': 'Excluir esta execução?',
  'knowledge.run.deleteConfirm':
    'As etapas marcadas, as notas e o resultado são removidos e deixam de ser contados. O procedimento e o incidente não mudam.',
  'knowledge.run.deleted': 'Execução excluída.',
};
