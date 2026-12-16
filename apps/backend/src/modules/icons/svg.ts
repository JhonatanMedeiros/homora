/**
 * An SVG is only ever an input here: it is drawn into a static raster and the markup is thrown
 * away. It is still refused when it asks for anything beyond its own shapes.
 */
const FORBIDDEN = [
  /<!doctype/i,
  /<!entity/i,
  /<\?xml-stylesheet/i,
  /<\s*(?:[a-z]+:)?(?:script|foreignobject|image|iframe|embed|object|audio|video)\b/i,
  /<\s*(?:[a-z]+:)?(?:animate|animatemotion|animatetransform|set)\b/i,
  /[\s"'/]on[a-z]+\s*=/i,
  /@import/i,
  /javascript:/i,
  /data:/i,
  // CSS escapes could spell any of the above another way.
  /\\/,
];

const decodeNumericEntities = (text: string) =>
  text.replaceAll(/&#(x[0-9a-f]+|\d+);/gi, (_match, code: string) =>
    String.fromCodePoint(
      Math.min(
        0x10ffff,
        code.startsWith('x') || code.startsWith('X') ? Number(`0${code}`) : Number(code),
      ),
    ),
  );

/** Every reference must point inside the same file. */
function refersOutside(text: string) {
  for (const [, quoted, single] of text.matchAll(/href\s*=\s*(?:"([^"]*)"|'([^']*)')/gi))
    if (!(quoted ?? single ?? '').trim().startsWith('#')) return true;
  for (const [, target] of text.matchAll(/url\(\s*["']?\s*([^"')]*)/gi))
    if (!target!.startsWith('#')) return true;
  return false;
}

export function isSvg(data: Buffer) {
  if (data.includes(0)) return false;
  const head = data.toString('utf8', 0, 4096).replace(/^﻿/, '').trimStart();
  return head.startsWith('<') && /<(?:[a-z]+:)?svg[\s/>]/i.test(head);
}

export function isUnsafeSvg(data: Buffer) {
  const source = data.toString('utf8');
  return [source, decodeNumericEntities(source)].some(
    (text) => FORBIDDEN.some((pattern) => pattern.test(text)) || refersOutside(text),
  );
}
