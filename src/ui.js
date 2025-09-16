// ui.js
let sortState = { key: 'name', dir: 1 };

export const currentFilters = {
  get name() { return document.getElementById('filterName').value.trim(); },
  get file() { return document.getElementById('filterFile').value.trim(); },
  get minLoc() { return parseInt(document.getElementById('minLoc').value, 10) || 0; }
};

export function setStatus(msgOrFn) {
  const el = document.getElementById('status');
  const current = el.textContent;
  el.textContent = typeof msgOrFn === 'function' ? msgOrFn(current) : msgOrFn;
}

export function setProgress(ratio) {
  const bar = document.getElementById('progressBar');
  const span = bar.querySelector('span');
  bar.hidden = false;
  span.style.width = Math.min(1, Math.max(0, ratio)) * 100 + '%';
  if (ratio >= 1) setTimeout(() => { bar.hidden = true; }, 1500);
}

export function renderTable(rows) {
  rows = sortRows(rows);
  const tbody = document.querySelector('#resultsTable tbody');
  tbody.innerHTML = rows.map(r => `<tr data-file="${escapeHtml(r.filePath)}" data-name="${escapeHtml(r.name)}">
    <td>${escapeHtml(r.name)}</td>
    <td class="muted">${escapeHtml(r.filePath)}</td>
    <td>${r.line}</td>
    <td>${r.locSpan ?? ''}</td>
    <td>${r.type}</td>
    <td>${r.refs}</td>
    <td>${escapeHtml(r.reason)}</td>
  </tr>`).join('');
}

export function applyFilters(rows) {
  const { name, file, minLoc } = currentFilters;
  return rows.filter(r => (!name || r.name.toLowerCase().includes(name.toLowerCase()))
    && (!file || r.filePath.toLowerCase().includes(file.toLowerCase()))
    && (!minLoc || (r.locSpan || 0) >= minLoc));
}

function sortRows(rows) {
  const { key, dir } = sortState;
  return [...rows].sort((a,b) => {
    let av = a[key]; let bv = b[key];
    if (typeof av === 'string') av = av.toLowerCase();
    if (typeof bv === 'string') bv = bv.toLowerCase();
    if (av < bv) return -1 * dir;
    if (av > bv) return 1 * dir;
    return 0;
  });
}

export function wireSorting(onSort) {
  document.querySelectorAll('#resultsTable th').forEach(th => {
    th.addEventListener('click', () => {
      const key = th.getAttribute('data-sort');
      if (sortState.key === key) sortState.dir *= -1; else { sortState.key = key; sortState.dir = 1; }
      onSort();
    });
  });
}

export function showEmptyState(show) {
  const el = document.getElementById('empty');
  el.hidden = !show;
  if (show) document.getElementById('resultsTable').hidden = true;
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
}
