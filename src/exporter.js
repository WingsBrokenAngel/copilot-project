// exporter.js

function downloadBlob(data, filename, type) {
  const blob = new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 100);
}

export function exportJson(rows) {
  downloadBlob(JSON.stringify(rows, null, 2), 'codesleuth-results.json', 'application/json');
}

export function exportCsv(rows) {
  const header = ['name','filePath','line','locSpan','type','refs','reason'];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push(header.map(h => csvEscape(r[h])).join(','));
  }
  downloadBlob(lines.join('\n'), 'codesleuth-results.csv', 'text/csv');
}

function csvEscape(val) {
  if (val == null) return '';
  const s = String(val);
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g,'""') + '"';
  return s;
}
