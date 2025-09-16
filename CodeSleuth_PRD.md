# Product Requirements Document (PRD) – CodeSleuth

Lightweight, zero‑infrastructure web tool to rapidly surface likely dead (unreferenced) functions in small–medium C# or Python repositories using a purely client‑side static heuristic scan.

---
## 1. Vision & Objectives

**Vision:** Reduce friction for developers performing opportunistic cleanup by giving a 60‑second path from "I wonder what's unused" to an actionable candidate list—no installs, no build, no indexing backend.

**Primary Objective (MVP):** Deliver a single‑page web app where a user drops a ZIP and receives a sortable table of suspected unused functions within 1 minute for repos up to ~5–8K LOC.

**Secondary Objectives:**

1. Make heuristic output transparent (show why each candidate is flagged).
2. Favor speed + clarity over deep accuracy (acceptable false positives; minimize false negatives for trivial cases).
3. Require zero network calls for analysis (privacy + offline compatibility).

**Non‑Goals (MVP):**

- Full semantic compilation / symbol resolution.
- Project dependency graph correctness for large monorepos.
- Persistence, auth, or multi-user collaboration.

---
## 2. Target Users & Personas

| Persona | Need | Friction Today | How CodeSleuth Helps |
| ------- | ---- | -------------- | -------------------- |
| Individual Dev | Quick dead code sweep before refactor | Setting up heavy analyzers | Drag‑and‑scan, instant list |
| Tech Lead | Backlog grooming | Manual grep & guesswork | Exportable CSV of candidates |
| Maintainer | Module trimming | Hard to justify cleanup | Quantified unused count |
| New Contributor | Understand active surface | Reads outdated functions | Highlights likely obsolete entries |

---
## 3. Scope

### In Scope (MVP)

- ZIP upload (client parses in memory via JS `JSZip` or similar).
- Language detection (file extension: `.py`, `.cs`).
- Lightweight lexical parsing to collect function/method definitions.
- Reference scanning (regex token search per identifier) with naive filtering.
- Heuristic unused determination (definition present but zero references excluding own definition line / docstring / comments).
- Results table: columns = Function Name, File, Line, LOC Span, Type (method/function), Reason (e.g., "0 external references"), Quick Actions (copy name).
- Sorting + basic filter (file substring, name substring, hide <N LOC).
- Export JSON & CSV (client‑side generation, download link).

### Near-Term Enhancements (Day 2+)

- Confidence score (e.g., penalize names appearing in reflection patterns, dynamic dispatch hints).
- Batch ignore list (checkbox + export as `.codesleuth-ignore`).
- Basic dependency heat map (module import counts).

### Explicitly Out of Scope (Initial)

- Handling dynamic invocation (reflection, `__getattr__`, DI containers) accurately.
- Multi-GB repos.
- Git integration / PR comments.
- Mixed-language build graph resolution.

---
## 4. Core Feature Breakdown (MVP)

| Feature | Description | Implementation Notes | Complexity |
| ------- | ----------- | -------------------- | ---------- |
| ZIP Import | User drops or selects archive | Use File API + JSZip; reject >10MB (configurable) | Low |
| File Filtering | Only parse `.py` & `.cs` | Skip test dirs by pattern (`/tests?/`, `/__pycache__/`) | Low |
| Definition Extraction | Identify functions/methods | Regex + simple state machine; track start line | Medium |
| Reference Scan | Count occurrences of identifiers | Whole‑repo token scan; word boundary regex | Medium |
| Heuristic Filter | Flag if references == 0 | Exclude definition + inline comments | Low |
| Results Table | Interactive, sortable | Plain HTML table + minimal CSS; progressive render | Low |
| Export | JSON / CSV downloads | Blob + anchor download | Low |
| Performance Guard | Progress indicator + elapsed time | Web Worker for scanning to keep UI responsive | Medium |

---
## 5. Static Analysis Heuristic (MVP)

1. Collect candidate symbols:

   - Python: `def name(` at left indent OR class methods `def name(` inside `class` block.
   - C#: Methods inside classes: match `(public|private|internal|protected)?` followed by return type + identifier + `(`.

2. Skip:

   - Magic / dunder methods (`__init__`, `__str__`, etc.).
   - C# overrides (line contains `override` keyword).
   - Methods named in interface declarations (not easily resolved—heuristic: if file name ends with `Interface.cs`, ignore all definitions there from unused list).

3. Reference counting:

   - Build a map `symbol -> definition metadata`.
   - For each source file, scan tokens; increment count for exact whole‑word matches (case sensitive for C#, case sensitive for Python).
   - Exclude the definition line itself (and its immediate docstring line for Python triple quotes).

4. Mark unused if `referenceCount == 0`.

5. Provide reason: `No external references (heuristic)`. If skipped, optionally include `Skipped: override/magic` (not displayed in main table unless toggle).

Limitations documented prominently in UI: "Heuristic only. Dynamic calls, reflection, partial classes, and generated code may produce false positives. Always verify before deletion."

---
## 6. User Flows

### Flow A: Upload & Scan

1. User opens page → sees drop zone.
2. Drops ZIP → immediate validation (size, extension).
3. “Analyzing…” progress (files processed / total).
4. Completion → table populated.

### Flow B: Filter & Inspect

1. User types filter (e.g., `Controller`).
2. Table narrows; sort by file or name.
3. Click row → detail panel (code excerpt: first line + surrounding context lines optionally).

### Flow C: Export

1. Click Export JSON or Export CSV.
2. Download triggers; no server interaction.

### Flow D: Ignore & Re-run (Enhancement)

1. User selects rows → Add to Ignore.
2. UI re-filters list; export includes ignore metadata.

---
 
## 7. UI Sketch (Textual)

```text
+---------------------------------------------------------+
|  CodeSleuth (beta)                                      |
|  [ Drop ZIP here or Click to Browse ]                   |
|  Status: Scanning 34 / 112 files ... (12.3s)            |
|--------------------------------------------------------|
| Filter: [__________]  Min LOC: [  3 ]  (Export JSON CSV)|
|--------------------------------------------------------|
| Name        | File                      | Line | Refs | Reason |
| get_config  | config/settings.py        |  42  |  0   | No external refs |
| OldHelper   | Utilities/Legacy.cs       | 110  |  0   | No external refs |
| ...                                                      |
+---------------------------------------------------------+
Legend: Heuristic only. Verify before deletion.
```

---
 
## 8. Technology Choices

| Concern | Choice | Rationale |
| ------- | ------ | --------- |
| Packaging | Pure static HTML/JS/CSS | Host anywhere (GitHub Pages, blob) |
| Decompression | JSZip | Widely used, no WASM needed |
| Parsing | Regex + lightweight walkers | Fast to prototype; acceptable accuracy |
| Concurrency | Web Worker | Keep UI responsive for large scans |
| State Mgmt | Simple module with in-memory arrays | Avoid framework overhead |
| Styling | Minimal CSS or Tailwind (optional) | Speed of iteration |

Optional future: WASM + tree-sitter for richer parsing (post‑MVP).

---
 
## 9. Performance & Limits

| Dimension | MVP Target |
| --------- | ---------- |
| Max ZIP Size | 10 MB (soft) |
| Max Files | 1,000 (skip remainder with warning) |
| Max Time to First Results | < 10s for 5MB repo on mid-range laptop |
| Memory Footprint | < 200MB peak in browser |

If limits exceeded: show non-blocking warning banner: "Large repository – partial scan performed.".

---
 
## 10. Success Metrics

| Metric | Definition | MVP Goal |
| ------ | ---------- | -------- |
| Scan Completions | Count of successful analyses | 100+ internal dogfood |
| Median Scan Time | Time from drop → results | < 15s typical repo |
| Actionable Rate | % of flagged items confirmed actually removable (small sample validation) | ≥ 60% |
| Export Usage | % sessions exporting results | ≥ 30% |
| Abandon Rate | Drop ZIP but no results (errors) | < 5% |

Stretch: add client telemetry opt-in (local only or console output for manual capture during dogfooding).

---
 
## 11. Risks & Mitigations

| Risk | Impact | Mitigation |
| ---- | ------ | ---------- |
| High false positives | Wasted engineer time | Clear disclaimer + quick code preview context |
| Large repos freeze UI | Poor UX | Web Worker + chunked processing |
| Regex misses nested constructs | False negatives | Display "Analysis heuristic only" notice |
| Security concerns (ZIP with malicious content) | Potential JS errors | Ignore binaries; text size guard; no execution |
| Over-reliance by teams | Accidental deletion of needed code | Emphasize manual verification step |

---
 
## 12. Open Questions

| Question | Status |
| -------- | ------ |
| Should we show LOC per function? | Leaning yes (already counting) |
| Provide inline diff integration later? | Defer |
| Add language toggle for additional languages? | Defer (gated by parser strategy) |

---
 
## 13. Implementation Plan (Time-Boxed Path)

| Phase | Time | Deliverables |
| ----- | ---- | ------------ |
| Bootstrap | 15 min | HTML shell, drop zone, JSZip import |
| Parse Pass | 20 min | Function extraction + reference counting prototype |
| Table UI | 15 min | Sortable table + filters |
| Export | 5 min | JSON + CSV buttons |
| Polish | 5–10 min | Disclaimers, loading state, minimal styling |

Total MVP ≈ 60–70 minutes.

---
 
## 14. Acceptance Criteria (MVP)

- Given a ZIP under 10MB with at least one `.py` or `.cs` file, when uploaded, user sees results table within 60s.
- Each row includes function name, file path, line number, reference count, and reason string.
- Export buttons yield valid JSON & CSV matching current filtered dataset.
- If no unused functions: show friendly message "No obvious dead code found (heuristic).".
- Browser remains responsive (no main thread lock > 200ms bursts).

---
 
## 15. Glossary

| Term | Meaning |
| ---- | ------- |
| Dead Code (Heuristic) | Function/method with zero textual references elsewhere in repository |
| Reference | Whole-word match of symbol outside its defining line |
| False Positive | Flagged item still reachable dynamically or via reflection |
| Confidence Score | Future metric weighting risk of false positive |

---
 
## 16. Out-of-Scope Clarifications

- No server storage of source; all analysis ephemeral in browser memory.
- No minification / obfuscation resilience.
- No multi-tab collaboration or shared sessions.

---
 
## 17. Future Roadmap (Beyond MVP)

| Idea | Value | Effort (Est) |
| ---- | ----- | ------------ |
| Tree-sitter / WASM parsing | Lower FP / FN | Medium |
| GitHub Action integration | CI dead code awareness | Medium |
| Inline PR bot comments | Developer workflow integration | Medium |
| Call Graph Approximation | Better accuracy | High |
| Configurable ignore patterns | Reduce noise | Low |

---
 
## 18. Developer Notes (Implementation Hints)

Example high-level module layout:

```text
src/
  index.html
  app.js            // orchestrates flow
  parser.js         // definition extraction & reference counting
  worker.js         // optional Web Worker wrapper
  exporter.js       // JSON/CSV generation
  ui.js             // DOM utilities (render table, filters)
```

Pseudo-code (reference):

```javascript
// parser.js (simplified)
export function analyze(files) {
  const defs = collectDefinitions(files);
  const refMap = countReferences(files, defs.map(d => d.name));
  return defs.filter(d => (refMap[d.name] || 0) === 0).map(d => ({ ...d, refs: 0, reason: 'No external refs' }));
}
```

---
 
## 19. Summary

CodeSleuth MVP is intentionally minimal: fast heuristics, transparent limitations, and immediate actionable output. This document focuses scope so the prototype can be “vibe coded” in under an hour while leaving structured hooks for iterative depth.

---
 
### Last Updated

September 2025
