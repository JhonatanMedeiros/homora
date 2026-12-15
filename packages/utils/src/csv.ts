/** RFC 4180 CSV: quoted fields, doubled quotes and line breaks inside quotes. */

export function parseCsv(text: string, maxRows: number): string[][] | null {
  const source = text.codePointAt(0) === 0xfeff ? text.slice(1) : text;
  const header = source.slice(0, source.search(/\r|\n|$/u));
  // Spreadsheets in comma-decimal locales write semicolons.
  const separator = header.split(';').length > header.split(',').length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const endRow = () => {
    row.push(field);
    if (row.some((value) => value.trim() !== '')) rows.push(row);
    row = [];
    field = '';
  };
  for (let index = 0; index < source.length; index++) {
    const char = source[index]!;
    if (quoted) {
      if (char !== '"') field += char;
      else if (source[index + 1] === '"') {
        field += '"';
        index++;
      } else quoted = false;
    } else if (char === '"' && field === '') quoted = true;
    else if (char === separator) {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[index + 1] === '\n') index++;
      endRow();
      if (rows.length > maxRows) return null;
    } else field += char;
  }
  if (quoted) return null;
  if (field !== '' || row.length > 0) endRow();
  return rows.length > maxRows ? null : rows;
}

function csvCell(value: string) {
  const safe = /^[=+\-@\t\r]/u.test(value) ? `'${value}` : value;
  return /[",\r\n;]/u.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/**
 * Quotes what needs quoting. A value a spreadsheet would run as a formula is prefixed with an
 * apostrophe, so a name such as `=1+1` stays text when the file is opened.
 */
export function toCsv(rows: readonly (readonly string[])[]): string {
  return `${rows.map((row) => row.map((value) => csvCell(value)).join(',')).join('\r\n')}\r\n`;
}
