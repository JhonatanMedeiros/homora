/** Regular expression tester copy. English defines the keys. */
export const en = {
  'tools.regex.title': 'Regular expression tester',
  'tools.regex.description':
    'Test a JavaScript pattern against sample text in this browser. The pattern is not saved and is not run as a program.',
  'tools.regex.keywords': 'regex regular expression match replace capture group javascript',
  'tools.regex.pattern': 'Pattern',
  'tools.regex.flags': 'Flags',
  'tools.regex.sample': 'Sample text',
  'tools.regex.replacement': 'Replacement',
  'tools.regex.example':
    'The pattern finds both port numbers and names each one. The preview wraps them. The sample stays in the editor.',
  'tools.regex.behavior':
    'Without g, only the first match is used. With g, every non-overlapping match is used. An empty match moves forward so the search cannot spin. The flags u and v cannot be combined. Replacement follows JavaScript ($&, $1, $<name>) and is never run as code. An empty replacement removes each match.',
  'tools.regex.limits':
    'Up to 2000 characters in the pattern, 100000 in the sample, 10000 in the replacement and 1000 matches. A search longer than 200 milliseconds is stopped.',
  'tools.regex.flag.d': 'Indices (d)',
  'tools.regex.flag.g': 'Global (g)',
  'tools.regex.flag.i': 'Ignore case (i)',
  'tools.regex.flag.m': 'Multiline (m)',
  'tools.regex.flag.s': 'Dot matches line breaks (s)',
  'tools.regex.flag.u': 'Unicode (u)',
  'tools.regex.flag.v': 'Unicode sets (v)',
  'tools.regex.flag.y': 'Sticky (y)',
  'tools.regex.matches': 'Matches: {count}',
  'tools.regex.none': 'No matches.',
  'tools.regex.truncated':
    'Only the first {count} matches were replaced. The rest of the text is unchanged.',
  'tools.regex.preview': 'Replacement preview',
  'tools.regex.previewTruncated': 'The preview was shortened to {limit} characters.',
  'tools.regex.list': 'Match details',
  'tools.regex.emptyMatch': 'Empty match at character {start}.',
  'tools.regex.span': 'Characters {start}–{end}.',
  'tools.regex.group': 'Group {index}',
  'tools.regex.missing': 'not matched',
  'tools.regex.error.pattern': 'That pattern is not valid JavaScript.',
  'tools.regex.error.flags':
    'Use each of d, g, i, m, s, u, v and y at most once. u and v cannot be combined.',
  'tools.regex.error.patternSize': 'That pattern is longer than {limit} characters.',
  'tools.regex.error.textSize': 'That sample is longer than {limit} characters.',
  'tools.regex.error.replacementSize': 'That replacement is longer than {limit} characters.',
} as const;
