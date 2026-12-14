import type { en } from './regex.en';

export const ptBR: Record<keyof typeof en, string> = {
  'tools.regex.title': 'Testador de expressões regulares',
  'tools.regex.description':
    'Testa um padrão JavaScript contra um texto de exemplo neste navegador. O padrão não é salvo e não é executado como programa.',
  'tools.regex.keywords':
    'regex expressão regular correspondência substituir grupo captura javascript',
  'tools.regex.pattern': 'Padrão',
  'tools.regex.flags': 'Flags',
  'tools.regex.sample': 'Texto de exemplo',
  'tools.regex.replacement': 'Substituição',
  'tools.regex.example':
    'O padrão encontra os dois números de porta e nomeia cada um. A prévia os envolve. O exemplo permanece no editor.',
  'tools.regex.behavior':
    'Sem g, só a primeira correspondência é usada. Com g, todas as correspondências sem sobreposição são usadas. Uma correspondência vazia avança para a busca não girar. As flags u e v não podem ser combinadas. A substituição segue o JavaScript ($&, $1, $<name>) e nunca é executada como código. Uma substituição vazia remove cada correspondência.',
  'tools.regex.limits':
    'Até 2000 caracteres no padrão, 100000 no texto, 10000 na substituição e 1000 correspondências. Uma busca que passa de 200 milissegundos é interrompida.',
  'tools.regex.flag.d': 'Índices (d)',
  'tools.regex.flag.g': 'Global (g)',
  'tools.regex.flag.i': 'Ignorar maiúsculas (i)',
  'tools.regex.flag.m': 'Multilinha (m)',
  'tools.regex.flag.s': 'Ponto inclui quebras (s)',
  'tools.regex.flag.u': 'Unicode (u)',
  'tools.regex.flag.v': 'Conjuntos Unicode (v)',
  'tools.regex.flag.y': 'Fixo (y)',
  'tools.regex.matches': 'Correspondências: {count}',
  'tools.regex.none': 'Nenhuma correspondência.',
  'tools.regex.truncated':
    'Só as primeiras {count} correspondências foram substituídas. O resto do texto não mudou.',
  'tools.regex.preview': 'Prévia da substituição',
  'tools.regex.previewTruncated': 'A prévia foi encurtada para {limit} caracteres.',
  'tools.regex.list': 'Detalhes das correspondências',
  'tools.regex.emptyMatch': 'Correspondência vazia no caractere {start}.',
  'tools.regex.span': 'Caracteres {start}–{end}.',
  'tools.regex.group': 'Grupo {index}',
  'tools.regex.missing': 'sem correspondência',
  'tools.regex.error.pattern': 'Esse padrão não é JavaScript válido.',
  'tools.regex.error.flags':
    'Use cada uma de d, g, i, m, s, u, v e y no máximo uma vez. u e v não podem ser combinadas.',
  'tools.regex.error.patternSize': 'Esse padrão tem mais de {limit} caracteres.',
  'tools.regex.error.textSize': 'Esse texto tem mais de {limit} caracteres.',
  'tools.regex.error.replacementSize': 'Essa substituição tem mais de {limit} caracteres.',
};
