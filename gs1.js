// Splits GS1 codes with several data fields (Application Identifiers).
// [name, length, fixed length]
const AI = {
  '00': ['SSCC', 18, true], '01': ['GTIN', 14, true], '02': ['GTIN of contained items', 14, true],
  '10': ['Batch', 20], '11': ['Production date', 6, true], '13': ['Packaging date', 6, true],
  '15': ['Best before', 6, true], '17': ['Expiry date', 6, true], '20': ['Variant', 2, true],
  '21': ['Serial number', 20], '30': ['Quantity', 8], '37': ['Number of units', 8],
  '240': ['Additional ID', 30], '241': ['Customer part number', 30], '400': ['Order number', 30],
  '410': ['Ship to (GLN)', 13, true], '414': ['Location (GLN)', 13, true]
};
const DATES = ['11', '13', '15', '17'];
const GS = '\x1d'; // separator (FNC1) after variable-length fields

function parseGS1(code, format) {
  let s = code.replace(/^\](C1|d2|Q3|e0)/, '').replace(/^\x1d/, '');
  const bracketed = s.startsWith('(');
  const candidate = bracketed || s.includes(GS) ||
    (['CODE_128', 'DATA_MATRIX', 'QR_CODE', undefined].includes(format) && s.length >= 16);
  if (!candidate || /^https?:/.test(s)) return null;
  if (bracketed) s = s.replace(/\((\d{2,4})\)/g, GS + '$1').slice(1);

  const fields = [];
  let i = 0, warning = '';
  while (i < s.length) {
    if (s[i] === GS) { i++; continue; }
    let ai = [2, 3].map(n => s.substr(i, n)).find(a => AI[a]);
    let def = AI[ai];
    // 310n-316n: weight and measures, last digit is the number of decimals
    if (!def && /^3[1-6]\d\d/.test(s.substr(i, 4))) {
      ai = s.substr(i, 4);
      def = [ai.startsWith('310') ? 'Net weight (kg)' : 'Measure ' + ai.slice(0, 3), 6, true];
    }
    if (!def) { warning = 'Unknown field: ' + s.slice(i).split(GS)[0]; break; }
    const [name, length, fixed] = def;
    i += ai.length;
    const sep = s.indexOf(GS, i);
    const end = fixed ? i + length : (sep < 0 ? s.length : sep);
    let value = s.slice(i, end);
    i = end;
    if (fixed ? value.length !== length || !/^\d+$/.test(value) : !value || value.length > length) {
      warning = `Wrong length or content in (${ai}). A separator may be missing.`;
    }
    if (DATES.includes(ai) && /^\d{6}$/.test(value)) {
      const [, y, m, d] = value.match(/(..)(..)(..)/);
      if (+m < 1 || +m > 12 || +d > 31) warning = `Invalid date in (${ai}).`;
      value = `20${y}-${m}` + (d === '00' ? '' : `-${d}`);
    }
    if (ai.length === 4) value = String(Number(value) / 10 ** Number(ai[3]));
    fields.push({ ai, name, value });
  }
  if (!fields.length) return null;
  const gtin = fields.find(f => f.ai === '01' || f.ai === '02')?.value;
  return { fields, gtin, warning };
}

function gs1Card(parsed) {
  const div = document.createElement('div');
  div.className = parsed.warning ? 'label error' : 'label';
  const lines = parsed.fields.map(f => `(${f.ai}) ${f.name}: ${f.value}`);
  if (parsed.warning) lines.push(parsed.warning);
  lines.forEach(line => {
    const p = document.createElement('div');
    p.textContent = line;
    div.append(p);
  });
  return div;
}
