/** JSON formatter copy. English defines the keys. */
export const en = {
  'tools.json.title': 'JSON formatter',
  'tools.json.description':
    'Indent or compact JSON in this browser. The result is text and is not evaluated.',
  'tools.json.keywords': 'json format indent compact duplicate key pretty',
  'tools.json.source': 'JSON',
  'tools.json.pretty': 'Indent',
  'tools.json.compact': 'Compact',
  'tools.json.example':
    'Order, the digits 9007199254740993 and a written escape stay as they are. A repeated key is reported and kept.',
  'tools.json.limits':
    'Up to 1000000 characters, 64 nested levels and 100000 values. Numbers and strings are copied as written. Repeated keys are not merged.',
  'tools.json.compare':
    'The text on the left stays as you left it, so you can compare it with the result.',
  'tools.json.duplicates': 'Repeated keys',
  'tools.json.duplicate':
    'The key “{key}” is repeated at line {line}, column {column}. Both copies are kept.',
  'tools.json.error.empty': 'Paste or open a JSON document.',
  'tools.json.error.size': 'That text is longer than {limit} characters.',
  'tools.json.error.syntax': 'That JSON is invalid at line {line}, column {column}.',
  'tools.json.error.depth': 'That document is nested more than {limit} levels.',
  'tools.json.error.nodes': 'That document has too many values.',
  'tools.json.downloadName': 'formatted.json',
} as const;
