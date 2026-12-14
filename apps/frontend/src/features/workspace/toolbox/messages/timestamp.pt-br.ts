import type { en } from './timestamp.en';

export const ptBR: Record<keyof typeof en, string> = {
  'tools.timestamp.title': 'Conversor de timestamps',
  'tools.timestamp.description':
    'Converte um horário Unix ou uma data em um fuso. A unidade é sempre explícita.',
  'tools.timestamp.keywords': 'timestamp unix época fuso horário data milissegundos segundos epoch',
  'tools.timestamp.mode': 'Conversão',
  'tools.timestamp.mode.unix': 'Horário Unix para data',
  'tools.timestamp.mode.wall': 'Data para horário Unix',
  'tools.timestamp.unit': 'Unidade',
  'tools.timestamp.unit.seconds': 'Segundos',
  'tools.timestamp.unit.milliseconds': 'Milissegundos',
  'tools.timestamp.unix': 'Horário Unix',
  'tools.timestamp.wall': 'Data e hora',
  'tools.timestamp.zone': 'Fuso horário',
  'tools.timestamp.now': 'Usar o horário atual',
  'tools.timestamp.example':
    '15:00 de 15 de junho de 2024 em America/Sao_Paulo é 2024-06-15T18:00:00.000Z, em UTC−03:00.',
  'tools.timestamp.limits':
    'A unidade nunca é adivinhada pelo tamanho do número. Os milissegundos permanecem exatos. Os deslocamentos são comparados a cada 15 minutos, de UTC−14:00 a UTC+14:00. Um instante que o JavaScript não representa é recusado.',
  'tools.timestamp.utc': 'UTC',
  'tools.timestamp.zoned': 'Fuso escolhido',
  'tools.timestamp.browser': 'Este navegador',
  'tools.timestamp.seconds': 'Segundos Unix',
  'tools.timestamp.milliseconds': 'Milissegundos Unix',
  'tools.timestamp.choice':
    'Esse horário local acontece duas vezes. Escolha o deslocamento a usar.',
  'tools.timestamp.useOffset': 'Usar {offset}',
  'tools.timestamp.error.empty': 'Informe um horário Unix.',
  'tools.timestamp.error.invalid': 'Esse valor não é um horário válido.',
  'tools.timestamp.error.range':
    'Esse instante está fora do intervalo que este navegador representa.',
  'tools.timestamp.error.zone': 'Escolha um fuso IANA, como UTC ou America/Sao_Paulo.',
  'tools.timestamp.error.gap': 'Esse horário local não existe neste fuso.',
  'tools.timestamp.error.wall':
    'Informe data e hora como 2024-06-15T15:00:00, sem deslocamento UTC.',
};
