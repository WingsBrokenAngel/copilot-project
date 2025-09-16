// worker.js (ESM)
import JSZip from 'jszip';
import { collectDefinitions, countReferences, buildUnused } from './parser.js';

self.onmessage = async (e) => {
  const { type } = e.data;
  if (type === 'analyze') {
    const { buffer, name } = e.data;
    const t0 = performance.now();
    try {
      const zip = await JSZip.loadAsync(buffer);
      const entries = Object.values(zip.files);
      const files = [];
      const MAX_FILES = 1000;
      let processed = 0;
      for (const zf of entries) {
        if (zf.dir) continue;
        const path = zf.name;
        if (!/\.(py|cs)$/i.test(path)) continue;
        if (/__pycache__|\btests?\b|\bvenv\b/i.test(path)) continue;
        if (files.length >= MAX_FILES) {
          postMessage({ type: 'warning', data: 'File limit reached; partial scan.' });
          break;
        }
        const content = await zf.async('string');
        // skip binary-like
        const nonPrintable = content.slice(0, 2000).split('').filter(c => c.charCodeAt(0) < 9 || c.charCodeAt(0) > 126).length;
        if (nonPrintable / Math.max(1, content.length) > 0.2) continue;
        files.push({ path, content });
        processed++;
        if (processed % 25 === 0) {
          postMessage({ type: 'progress', data: { message: `Loaded ${processed} files`, ratio: processed / entries.length } });
        }
      }
      postMessage({ type: 'progress', data: { message: `Parsing definitions (${files.length} files)`, ratio: 0.3 } });
      const defs = collectDefinitions(files);
      postMessage({ type: 'progress', data: { message: `Counting references (defs: ${defs.length})`, ratio: 0.55 } });
      const refMap = countReferences(files, defs);
      postMessage({ type: 'progress', data: { message: 'Building unused list', ratio: 0.85 } });
      const results = buildUnused(defs, refMap, {});
      const elapsedMs = performance.now() - t0;
      postMessage({ type: 'result', data: { results, definitions: defs, elapsedMs } });
    } catch (err) {
      postMessage({ type: 'error', data: String(err) });
    }
  }
};
