import type { en } from './cron.en';

export const ptBR: Record<keyof typeof en, string> = {
  'tools.cron.title': 'Explicador de cron',
  'tools.cron.description':
    'Mostra os próximos horários de uma agenda de cinco campos. Nada é salvo nem executado.',
  'tools.cron.keywords': 'cron agenda heartbeat fuso horário ocorrência calendário',
  'tools.cron.expression': 'Agenda',
  'tools.cron.zone': 'Fuso horário',
  'tools.cron.after': 'Instante de referência',
  'tools.cron.now': 'Usar o horário atual',
  'tools.cron.example':
    '0 9 15 * 1 em UTC, depois de 2026-12-01T00:00:00Z, ocorre em seguida em 2026-12-07T09:00:00Z.',
  'tools.cron.grammar':
    'Campos, nesta ordem: minuto, hora, dia do mês, mês, dia da semana. Domingo é 0 e sábado é 6. Vírgula é lista (1,15), hífen é intervalo (1-5) e barra é passo (*/15).',
  'tools.cron.unsupported':
    'Nomes como MON ou JAN, um campo de segundos e atalhos como @daily não fazem parte da gramática dos heartbeats.',
  'tools.cron.either':
    'O dia do mês e o dia da semana estão ambos restritos, então uma data vale quando qualquer um dos dois coincide. Os heartbeats do Homora usam esta mesma regra.',
  'tools.cron.limits':
    'A expressão é limitada a 200 caracteres. São mostradas cinco ocorrências, e só dentro do horizonte de 366 dias dos heartbeats. O instante de referência precisa de um deslocamento UTC explícito.',
  'tools.cron.local': 'Horário local',
  'tools.cron.offset': 'Deslocamento UTC',
  'tools.cron.utc': 'UTC',
  'tools.cron.field.minute': 'minuto',
  'tools.cron.field.hour': 'hora',
  'tools.cron.field.day': 'dia do mês',
  'tools.cron.field.month': 'mês',
  'tools.cron.field.weekday': 'dia da semana',
  'tools.cron.error.empty': 'Informe uma agenda de cinco campos, como 0 9 * * 1.',
  'tools.cron.error.tooLong': 'Essa agenda tem mais de 200 caracteres.',
  'tools.cron.error.macro':
    'Atalhos como @daily não são aceitos. Escreva os cinco campos numéricos.',
  'tools.cron.error.seconds':
    'Um campo de segundos não é aceito. Use minuto, hora, dia, mês e dia da semana.',
  'tools.cron.error.name':
    'Nomes de mês e de dia da semana não são aceitos. Use números, com domingo em 0.',
  'tools.cron.error.fields': 'Use exatamente cinco campos separados por espaços.',
  'tools.cron.error.field': 'O campo {field} não é uma lista, um intervalo ou um passo numérico.',
  'tools.cron.error.zone': 'Escolha um fuso IANA, como UTC ou America/Sao_Paulo.',
  'tools.cron.error.horizon': 'Nenhuma ocorrência cai dentro do horizonte de 366 dias.',
  'tools.cron.error.clock': 'Informe o instante de referência em UTC, como 2026-12-01T00:00:00Z.',
};
