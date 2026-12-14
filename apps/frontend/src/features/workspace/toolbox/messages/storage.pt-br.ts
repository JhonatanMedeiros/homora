import type { en } from './storage.en';

export const ptBR: Record<keyof typeof en, string> = {
  'tools.storage.title': 'Conversor de armazenamento',
  'tools.storage.description':
    'Converte uma quantidade de armazenamento entre unidades decimais e binárias.',
  'tools.storage.keywords':
    'armazenamento bytes kilobyte kibibyte megabyte gigabyte terabyte petabyte tb tib',
  'tools.storage.quantity': 'Quantidade',
  'tools.storage.unit': 'Unidade',
  'tools.storage.example':
    '4 TB são 4.000.000.000.000 bytes, cerca de 3,638 TiB. 1 KiB são 1.024 bytes e 1 kB são 1.000.',
  'tools.storage.bases':
    'Unidades decimais (kB, MB, GB, TB, PB) crescem de 1.000 em 1.000. Unidades binárias (KiB, MiB, GiB, TiB, PiB) crescem de 1.024 em 1.024. Um B é um byte nos dois sistemas.',
  'tools.storage.limits':
    'Até 40 dígitos, e nada a partir de 10^30 bytes. Os bytes permanecem um número racional exato. Um único separador seguido de exatamente três dígitos, como 1.000 ou 1,000, é recusado porque os dois idiomas leem isso de formas diferentes.',
  'tools.storage.exact': 'Bytes exatos',
  'tools.storage.exactDigits': 'Dígitos exatos',
  'tools.storage.fractional': 'Esta quantidade não é um número inteiro de bytes.',
  'tools.storage.rounding':
    'Um valor com = é exato. Um valor com ≈ está arredondado para três casas decimais e não é a quantidade exata.',
  'tools.storage.equivalents': 'Equivalências',
  'tools.storage.error.empty': 'Informe uma quantidade.',
  'tools.storage.error.invalid':
    'Informe um número decimal. Separadores de milhar entram em grupos de três, e a marca decimal segue este idioma.',
  'tools.storage.error.ambiguous':
    'Esse separador pode ser um grupo de milhar ou três casas decimais. Escreva a quantidade de um jeito só.',
  'tools.storage.error.negative': 'Informe zero ou uma quantidade positiva.',
  'tools.storage.error.large': 'Essa quantidade é maior do que este conversor aceita.',
  'tools.storage.error.unit': 'Escolha uma unidade.',
};
