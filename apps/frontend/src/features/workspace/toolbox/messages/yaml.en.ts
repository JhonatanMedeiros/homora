/** YAML formatter copy. English defines the keys. */
export const en = {
  'tools.yaml.title': 'YAML formatter',
  'tools.yaml.description':
    'Indent and check YAML in this browser. The result is text and is not executed.',
  'tools.yaml.keywords': 'yaml format indent comment anchor document compose',
  'tools.yaml.source': 'YAML',
  'tools.yaml.example':
    'The comment, the quoted image and the port list are reindented. The original stays on the left.',
  'tools.yaml.limits':
    'Up to 1000000 characters, 100 documents, 64 nested levels, 100000 values and 10 aliases. Aliases are not expanded and << merge keys are not applied.',
  'tools.yaml.losses':
    'Indentation becomes two spaces. Comments, quotes, block text and anchors are kept when the parser accepts them. Document markers and quote style can change. Unknown tags are not executed. This does not convert YAML to JSON.',
  'tools.yaml.warnings': 'Warnings',
  'tools.yaml.warning':
    'The tag or extension at line {line}, column {column} was not executed. The text was kept.',
  'tools.yaml.warningsOmitted': 'Further warnings were omitted.',
  'tools.yaml.error.empty': 'Paste or open a YAML document.',
  'tools.yaml.error.size': 'That text is longer than {limit} characters.',
  'tools.yaml.error.syntax': 'That YAML is invalid at line {line}, column {column}.',
  'tools.yaml.error.depth': 'That document is nested more than {limit} levels.',
  'tools.yaml.error.nodes': 'That document has too many values.',
  'tools.yaml.error.documents': 'That text has more than {limit} documents.',
  'tools.yaml.error.aliases':
    'That document has more than {limit} aliases. They were not expanded.',
  'tools.yaml.downloadName': 'formatted.yaml',
} as const;
