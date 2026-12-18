import { parseSync } from 'oxc-parser';

/** Parses a TypeScript or TSX source file into an ESTree AST. */
export function parseSource(fileName, source, lang = 'tsx') {
  return parseSync(fileName, source, { lang }).program;
}

/** Visits every ESTree AST node in depth-first pre-order. */
export function walkAst(node, visit) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) walkAst(item, visit);
    return;
  }
  if (typeof node.type !== 'string') return;
  visit(node);
  for (const value of Object.values(node)) walkAst(value, visit);
}

/** Returns the value of a string literal or no-substitution template literal. */
export function stringLiteral(node) {
  if (!node) return;
  if (node.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0)
    return node.quasis[0]?.value.cooked ?? undefined;
}
