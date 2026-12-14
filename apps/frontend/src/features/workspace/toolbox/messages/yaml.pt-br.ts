import type { en } from './yaml.en';

export const ptBR: Record<keyof typeof en, string> = {
  'tools.yaml.title': 'Formatador de YAML',
  'tools.yaml.description':
    'Indenta e confere YAML neste navegador. O resultado é texto e não é executado.',
  'tools.yaml.keywords': 'yaml formatar indentar comentário âncora documento compose',
  'tools.yaml.source': 'YAML',
  'tools.yaml.example':
    'O comentário, a imagem entre aspas e a lista de portas são reindentados. O original permanece à esquerda.',
  'tools.yaml.limits':
    'Até 1000000 caracteres, 100 documentos, 64 níveis, 100000 valores e 10 aliases. Aliases não são expandidos e chaves de mesclagem << não são aplicadas.',
  'tools.yaml.losses':
    'A indentação passa a ter dois espaços. Comentários, aspas, blocos e âncoras são mantidos quando o analisador os aceita. Marcadores de documento e o estilo das aspas podem mudar. Tags desconhecidas não são executadas. Isto não converte YAML para JSON.',
  'tools.yaml.warnings': 'Avisos',
  'tools.yaml.warning':
    'A tag ou extensão na linha {line}, coluna {column} não foi executada. O texto foi mantido.',
  'tools.yaml.warningsOmitted': 'Os avisos seguintes foram omitidos.',
  'tools.yaml.error.empty': 'Cole ou abra um documento YAML.',
  'tools.yaml.error.size': 'Esse texto tem mais de {limit} caracteres.',
  'tools.yaml.error.syntax': 'Esse YAML é inválido na linha {line}, coluna {column}.',
  'tools.yaml.error.depth': 'Esse documento tem mais de {limit} níveis de aninhamento.',
  'tools.yaml.error.nodes': 'Esse documento tem valores demais.',
  'tools.yaml.error.documents': 'Esse texto tem mais de {limit} documentos.',
  'tools.yaml.error.aliases':
    'Esse documento tem mais de {limit} aliases. Eles não foram expandidos.',
  'tools.yaml.downloadName': 'formatted.yaml',
};
