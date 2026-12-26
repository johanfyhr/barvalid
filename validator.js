// Barcode type and basic GS1 check
function checkDigitOk(d) {
  const sum = [...d.slice(0, -1)].reverse().reduce((s, n, i) => s + n * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === Number(d.slice(-1));
}

function expandUPCE(e) {
  const [n, a, b, c, d, f, g, check] = e;
  const body = g <= '2' ? a + b + g + '0000' + c + d + f
    : g === '3' ? a + b + c + '00000' + d + f
    : g === '4' ? a + b + c + d + '00000' + f
    : a + b + c + d + f + '0000' + g;
  return n + body + check;
}

function validate(code, format) {
  const link = code.match(/^https?:\/\/\S+?\/01\/(\d{8,14})(?=[\/?#]|$)/);
  const element = code.replace(/^\](C1|d2|Q3)/, '').match(/^(?:\(01\)|01)(\d{14})/);
  const digits = /^\d+$/.test(code);
  const names = { EAN_13: 'EAN-13', EAN_8: 'EAN-8', UPC_A: 'UPC-A', UPC_E: 'UPC-E',
    CODE_128: 'Code 128', CODE_39: 'Code 39', ITF: 'ITF', QR_CODE: 'QR code', DATA_MATRIX: 'DataMatrix' };
  const byLength = { 8: 'EAN-8 (GTIN-8)', 12: 'UPC-A (GTIN-12)', 13: 'EAN-13 (GTIN-13)', 14: 'GTIN-14' };
  const type = names[format] || (digits && byLength[code.length]) || 'Unknown type';

  let gtin = null, note = '';
  if (link) { gtin = link[1]; note = 'GS1 Digital Link'; }
  else if (element && ['CODE_128', 'DATA_MATRIX', 'QR_CODE', undefined].includes(format)) {
    gtin = element[1];
    note = 'Looks like a GS1 element string (AI 01). FNC1 is not verified.';
  } else if (digits && format === 'UPC_E' && code.length === 8) gtin = expandUPCE(code);
  else if (digits && byLength[code.length] && !['CODE_39', 'CODE_128'].includes(format) &&
           (format !== 'ITF' || code.length === 14)) gtin = code;

  if (!gtin) return { type, ok: false, gtin: null, note: 'No valid GTIN found in the code.' };
  if (![8, 12, 13, 14].includes(gtin.length) || !checkDigitOk(gtin))
    return { type, ok: false, gtin, note: 'Wrong length or check digit.' };

  // GS1 prefixes for internal use (in-store and weight codes)
  const full = gtin.padStart(14, '0').slice(1);
  const internal = gtin.length === 8 ? /^[02]/.test(gtin) : /^(02|04|2|002|004)/.test(full);
  if (internal) return { type, ok: false, gtin, note: 'Internal code, not unique outside the company.' };
  return { type, ok: true, gtin, note: note || 'Length and check digit are correct.' };
}

function validationCard(v, code) {
  const div = document.createElement('div');
  div.className = v.ok ? 'label' : 'label error';
  [v.type, v.ok ? '✔ Valid GS1 format' : '✘ Not accepted as a GS1 GTIN', v.note, code].forEach(line => {
    const p = document.createElement('div');
    p.textContent = line;
    div.append(p);
  });
  return div;
}
