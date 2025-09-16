import { renderTable, setStatus, setProgress, wireSorting, applyFilters, currentFilters, showEmptyState } from './ui.js';
import { exportJson, exportCsv } from './exporter.js';

let worker;
let rawResults = [];
let defsMeta = [];

function ensureWorker() {
  if (!worker) {
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const { type, data } = e.data;
      if (type === 'progress') {
        setStatus(data.message);
        setProgress(data.ratio);
      } else if (type === 'partial') {
        // Could progressively update; currently ignored for simplicity
      } else if (type === 'result') {
        rawResults = data.results;
        defsMeta = data.definitions;
        setProgress(1);
        setStatus(`Completed in ${data.elapsedMs.toFixed(0)}ms. Candidates: ${rawResults.length}`);
        document.getElementById('resultsTable').hidden = false;
        document.getElementById('controls').hidden = false;
        renderTable(rawResults);
        showEmptyState(rawResults.length === 0);
      } else if (type === 'warning') {
        setStatus(prev => prev + `\n⚠ ${data}`);
      } else if (type === 'error') {
        setStatus(`Error: ${data}`);
      }
    };
  }
  return worker;
}

function handleFiles(fileList) {
  const file = fileList[0];
  if (!file) return;
  if (!file.name.toLowerCase().endsWith('.zip')) {
    setStatus('Please provide a .zip file.');
    return;
  }
  setStatus('Reading ZIP...');
  setProgress(0);
  const reader = new FileReader();
  reader.onload = () => {
    const arr = reader.result;
    ensureWorker().postMessage({ type: 'analyze', buffer: arr, name: file.name });
  };
  reader.readAsArrayBuffer(file);
}

function setupDropZone() {
  const dz = document.getElementById('drop-zone');
  dz.addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.zip';
    input.onchange = () => handleFiles(input.files);
    input.click();
  });
  dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag'); });
  dz.addEventListener('dragleave', (e) => { e.preventDefault(); dz.classList.remove('drag'); });
  dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('drag'); handleFiles(e.dataTransfer.files); });
}

function setupFilters() {
  const nameEl = document.getElementById('filterName');
  const fileEl = document.getElementById('filterFile');
  const minLoc = document.getElementById('minLoc');
  const clearBtn = document.getElementById('clearFilters');
  const reRender = () => {
    const filtered = applyFilters(rawResults);
    renderTable(filtered);
    showEmptyState(filtered.length === 0);
  };
  [nameEl, fileEl, minLoc].forEach(el => el.addEventListener('input', reRender));
  clearBtn.addEventListener('click', () => {
    nameEl.value = '';
    fileEl.value = '';
    minLoc.value = '';
    reRender();
  });
  document.getElementById('exportJson').addEventListener('click', () => exportJson(applyFilters(rawResults)));
  document.getElementById('exportCsv').addEventListener('click', () => exportCsv(applyFilters(rawResults)));
}

setupDropZone();
setupFilters();
wireSorting(() => {
  const filtered = applyFilters(rawResults);
  renderTable(filtered);
});

// Expose for debugging
window.__CODE_SLEUTH_STATE__ = { get results() { return rawResults; }, get definitions() { return defsMeta; }, filters: currentFilters };
