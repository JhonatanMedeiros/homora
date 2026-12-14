import type { en } from './json.en';

export const ptBR: Record<keyof typeof en, string> = {
  'tools.json.title': 'Formatador de JSON',
  'tools.json.description':
    'Indenta ou compacta JSON neste navegador. O resultado é texto e não é executado.',
  'tools.json.keywords': 'json formatar indentar compactar chave repetida',
  'tools.json.source': 'JSON',
  'tools.json.pretty': 'Indentar',
  'tools.json.compact': 'Compactar',
  'tools.json.example':
    'A ordem, os dígitos 9007199254740993 e um escape escrito permanecem. Uma chave repetida é avisada e mantida.',
  'tools.json.limits':
    'Até 1000000 caracteres, 64 níveis de aninhamento e 100000 valores. Números e textos são copiados como foram escritos. Chaves repetidas não são fundidas.',
  'tools.json.compare':
    'O texto à esquerda fica como você o deixou, para comparar com o resultado.',
  'tools.json.duplicates': 'Chaves repetidas',
  'tools.json.duplicate':
    'A chave “{key}” está repetida na linha {line}, coluna {column}. As duas cópias foram mantidas.',
  'tools.json.error.empty': 'Cole ou abra um documento JSON.',
  'tools.json.error.size': 'Esse texto tem mais de {limit} caracteres.',
  'tools.json.error.syntax': 'Esse JSON é inválido na linha {line}, coluna {column}.',
  'tools.json.error.depth': 'Esse documento tem mais de {limit} níveis de aninhamento.',
  'tools.json.error.nodes': 'Esse documento tem valores demais.',
  'tools.json.downloadName': 'formatted.json',
};
