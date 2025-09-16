// parser.js
// Lightweight heuristic parser and reference counter for Python & C#.
// NOTE: Heuristic only; not a full AST. Accepts false positives.

/**
 * @typedef {Object} Definition
 * @property {string} id unique id (name@file@line)
 * @property {string} name
 * @property {string} filePath
 * @property {number} line 1-based
 * @property {string} type 'function' | 'method'
 * @property {number} startLine
 * @property {number} endLine
 * @property {number} locSpan
 * @property {string=} skipReason
 */

const PY_DEF_REGEX = /^\s*def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/;
const PY_CLASS_REGEX = /^\s*class\s+([A-Za-z_][A-Za-z0-9_]*)\s*[:(]/;
// Very rough C# method: optional attrs, access modifier, return type token(s), name, '('
// Avoid matching control statements by requiring an access modifier OR return type + name + '('
const CS_METHOD_REGEX = /^(?:\s*\[.*\]\s*)*(?:\s*(public|private|protected|internal)\s+)?\s*(?:[\w<>\[\]]+\s+){1,2}([A-Za-z_][A-Za-z0-9_]*)\s*\(/;

function detectLanguage(filePath) {
  if (filePath.endsWith('.py')) return 'python';
  if (filePath.endsWith('.cs')) return 'csharp';
  return 'other';
}

/**
 * Collect definitions per file.
 * @param {Array<{path:string, content:string}>} files
 * @returns {Definition[]}
 */
export function collectDefinitions(files) {
  /** @type {Definition[]} */
  const defs = [];
  for (const f of files) {
    const lang = detectLanguage(f.path);
    if (lang === 'other') continue;
    const lines = f.content.split(/\r?\n/);
    let pyClassIndentStack = [];
    let currentCSharpClass = null;
    if (lang === 'csharp' && /Interface\.cs$/i.test(f.path)) {
      // skip listing definitions from interface files for unused calculation, but we still parse to know names if needed later
    }
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (lang === 'python') {
        const classMatch = line.match(PY_CLASS_REGEX);
        if (classMatch) {
          const indent = line.match(/^\s*/)[0].length;
          pyClassIndentStack.push(indent);
        } else {
          // pop classes if indentation decreased
          const indent = line.match(/^\s*/)[0].length;
          while (pyClassIndentStack.length && indent < pyClassIndentStack[pyClassIndentStack.length - 1]) {
            pyClassIndentStack.pop();
          }
        }
        const m = line.match(PY_DEF_REGEX);
        if (m) {
          const name = m[1];
          if (/^__.*__$/.test(name)) continue; // skip dunder
          const type = pyClassIndentStack.length ? 'method' : 'function';
          // naive end line: scan forward until blank line or dedent for functions
          let end = i;
          for (let j = i + 1; j < lines.length; j++) {
            const l2 = lines[j];
            if (/^\s*$/.test(l2)) { end = j - 1; break; }
            if (/^\S/.test(l2) && l2.startsWith('def ')) { end = j - 1; break; }
            if (/^\S/.test(l2) && type === 'method') { // naive: if new top-level token maybe break
              // continue for methods until class ends (handled by indentation) – skipping complexity
            }
            end = j; // extend
          }
          const locSpan = end - i + 1;
          defs.push({
            id: `${name}@${f.path}@${i + 1}`,
            name,
            filePath: f.path,
            line: i + 1,
            type,
            startLine: i + 1,
            endLine: end + 1,
            locSpan
          });
        }
      } else if (lang === 'csharp') {
        // very light class context detection
        if (/class\s+[A-Za-z_][A-Za-z0-9_]*/.test(line)) currentCSharpClass = true;
        const m = line.match(CS_METHOD_REGEX);
        if (m) {
          const name = m[2];
            // exclude obvious false positives: keywords
          if (/(if|for|while|switch|return|using)/.test(name)) continue;
          if (/override/.test(line)) continue; // skip overrides
          const type = 'method';
          // naive end line: scan forward until closing brace at same or less indent
          let end = i;
          let braceDepth = 0;
          if (line.includes('{')) braceDepth++;
          for (let j = i + 1; j < lines.length; j++) {
            const l2 = lines[j];
            if (l2.includes('{')) braceDepth++;
            if (l2.includes('}')) {
              braceDepth--;
              if (braceDepth <= 0) { end = j; break; }
            }
            end = j;
          }
          const locSpan = end - i + 1;
          defs.push({
            id: `${name}@${f.path}@${i + 1}`,
            name,
            filePath: f.path,
            line: i + 1,
            type,
            startLine: i + 1,
            endLine: end + 1,
            locSpan
          });
        }
      }
    }
  }
  return defs;
}

/**
 * Count references (whole word) across all files for provided symbol names.
 * NOTE: naive approach; counts occurrences in comments/strings.
 * @param {Array<{path:string, content:string}>} files
 * @param {Definition[]} defs
 * @returns {Map<string, number>} name -> total references
 */
export function countReferences(files, defs) {
  const names = Array.from(new Set(defs.map(d => d.name)));
  // Build batched regexes to avoid huge patterns
  const batches = [];
  const batchSize = 50;
  for (let i = 0; i < names.length; i += batchSize) {
    const slice = names.slice(i, i + batchSize).map(n => escapeRegex(n));
    batches.push(new RegExp(`\\b(${slice.join('|')})\\b`, 'g'));
  }
  const refMap = new Map(names.map(n => [n, 0]));
  // Map definition lines for exclusion
  /** @type {Record<string, Set<number>>} */
  const defLinesByFile = {};
  for (const d of defs) {
    defLinesByFile[d.filePath] = defLinesByFile[d.filePath] || new Set();
    defLinesByFile[d.filePath].add(d.line);
  }
  for (const f of files) {
    if (!defLinesByFile[f.path]) {
      // still search for references if none defined here
    }
    const lines = f.content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const lineNo = i + 1;
      let line = lines[i];
      for (const rx of batches) {
        rx.lastIndex = 0;
        let m;
        while ((m = rx.exec(line))) {
          const name = m[1];
          // skip definition line itself
            if (defLinesByFile[f.path] && defLinesByFile[f.path].has(lineNo)) continue;
          refMap.set(name, (refMap.get(name) || 0) + 1);
        }
      }
    }
  }
  return refMap;
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, r => `\\${r}`);
}

/**
 * Build final unused results list
 * @param {Definition[]} defs
 * @param {Map<string, number>} refMap
 */
export function buildUnused(defs, refMap, options = {}) {
  return defs
    .filter(d => !d.skipReason)
    .filter(d => (refMap.get(d.name) || 0) === 0)
    .map(d => ({
      name: d.name,
      filePath: d.filePath,
      line: d.line,
      locSpan: d.locSpan,
      type: d.type,
      refs: 0,
      reason: 'No external refs'
    }));
}
