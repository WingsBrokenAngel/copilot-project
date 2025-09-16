# Copilot Project Instructions – CodeSleuth

Purpose: Guide AI code assistants (Copilot / Chat) to generate code and suggestions aligned with the CodeSleuth MVP vision: a zero-infrastructure, single-page, fully client-side heuristic scanner surfacing likely unused (dead) Python & C# functions quickly (<60s) for small–medium repos (≤ ~8K LOC / 10MB zip).

---

## 1. Core Product Context

- Name: CodeSleuth (MVP)
- Form: Static web app (pure HTML + JS + CSS). No backend services, no network calls during analysis.
- Input: User-provided ZIP archive (drag & drop or file select). Maximum soft limits: 10MB, ~1,000 files.
- Output: Sortable/filterable table of suspected unused functions/methods with metadata and export (JSON/CSV).
- Heuristic Nature: Accept false positives; minimize trivial false negatives. Must expose reasoning for each candidate.
- Performance Target: <15s typical scan for 5MB repo, UI remains responsive via Web Worker.

### 1.1 Non-Goals (Do NOT propose for MVP)

- Full semantic/static compilation, AST-heavy frameworks (unless trivially embedded later)
- Server-side processing, storage, auth, telemetry collection
- Handling dynamic dispatch/reflection accurately
- Large monorepos / multi-GB repos / language count expansion
- Git integration, PR comments, CI bots (future roadmap only)

---

## 2. Target Users & Tone

Personas: Individual devs, tech leads, maintainers, new contributors performing opportunistic cleanup.

Assistant Tone: Practical, concise, speed-oriented, transparent about heuristic limitations. Avoid over-engineering.

When suggesting code:

- Prefer smallest working implementation first (“vibe-coded” baseline) with clear extension seams.
- Emphasize clarity over abstraction; avoid premature layering.

---

## 3. Architectural Principles (MVP)

- Single-page app, no framework requirement. Vanilla JS Modules preferred. Optional lightweight utility libs allowed only if they don’t require build tooling.
- Suggested module layout:
  - `index.html` – shell + drop zone + minimal inline bootstrapping
  - `app.js` – orchestration (wiring UI ↔ worker)
  - `worker.js` – scanning logic off main thread
  - `parser.js` – definition extraction + reference counting
  - `ui.js` – DOM rendering (table, filters, progress)
  - `exporter.js` – JSON/CSV generation
  - `util.js` – shared helpers (timing, size checks, simple debouncers)
- All analysis runs fully in memory; no persistence.
- Progressive rendering: show progress (files processed / total, elapsed ms) early.
- Fail soft: skip unreadable files with warnings (collected + optionally displayed).

---

## 4. Functional Requirements Guidance

Copilot should generate code that:

1. Accepts a dropped ZIP (File API) → decompress via JSZip (or similar) in a Web Worker if possible.
2. Filters only `.py` and `.cs` files; skip directories matching `/tests?/`, `__pycache__/`, hidden/system files, and binary-like content (heuristic: if >20% non-printable bytes → skip).
3. Extracts function/method definitions using lightweight regex/state heuristics:
   - Python: lines starting with optional indentation + `def name(`; class context tracked by preceding `class` indentation.
   - C#: lines with optional access modifier + return type token + method name + `(`; ignore interface files (`*Interface.cs`) for unused listing.
4. Skips: Python dunder methods (`__.*__`), C# methods containing `override`, methods in interface files.
5. Counts references across all files by whole-word matching (case-sensitive) excluding the definition line (and immediate docstring line for Python triple quotes).
6. Flags unused if reference count == 0; reason string: `No external refs`.
7. Renders a table with: Name | File | Line | LOC Span (optional if cheap) | Type (function/method) | Refs | Reason.
8. Supports filtering: substring on file path, substring on name, minimum LOC filter, hide zero-length or trivial wrappers (future optional).
9. Exports current filtered dataset as JSON and CSV via Blob download.
10. If no candidates: show `No obvious dead code found (heuristic).`.

---

## 5. Non-Functional / Quality Requirements

- Responsiveness: Main thread tasks <200ms; heavy parsing in a Web Worker.
- Memory: Avoid storing duplicate large strings—store file text once, pass minimized structures to worker.
- Time Measurement: Provide elapsed time + possibly per-phase timing (decompress vs parse vs scan) if trivial.
- Safety: Never execute code. Do not use `eval`. Treat archive content as untrusted.
- Graceful Degradation: If Web Worker unsupported, fallback to main thread with a warning.

---

## 6. Performance Strategies Copilot Should Favor

- Single pass tokenization where possible; avoid repeated regex scans per symbol (prefer building a combined symbol regex like `\b(sym1|sym2|sym3)\b` chunked to manageable size groups).
- Short-circuit scanning if file set exceeds limit: process first N (configurable, default 1000) and record warning.
- Use incremental progress updates (postMessage every X files or 100ms).

---

## 7. Data Structures (Suggested)

- `definitions: Array<{ id, name, filePath, line, type, locSpan, skipReason? }>`
- `references: Map<name, count>`
- `results: Array<{ name, filePath, line, locSpan, type, refs, reason }>`
- Avoid nesting large objects; prefer flat arrays for serialization speed.

---

## 8. Edge Cases Copilot Must Consider

- Multiple functions with same name in different files (distinct rows).
- Methods shadowing global function names—count references separately per symbol name aggregate (risk of FP accepted) but reason should stay generic.
- Symbols appearing in comments or strings (Optional: either count or attempt naive exclusion; MVP may accept counting them—document tradeoff if asked).
- Large single file near limit—still should not freeze UI; chunk scanning by lines.
- ZIP containing nested folders; maintain relative paths.
- Files with Windows vs Unix line endings.

---

## 9. Anti-Patterns (Reject / Refactor Suggestions)

Copilot should NOT propose for MVP:

- Adding React/Vue/Angular just for table rendering.
- Introducing build steps (Webpack/Vite/Rollup) unless user explicitly escalates scope.
- Deep AST libs (tree-sitter/WASM) now—only mention as future improvement if asked.
- Server calls, telemetry beacons, remote logging.
- Overly abstract class hierarchies for simple modules.

---

## 10. Future Hooks (Design for Extension without Implementing Now)

- Placeholder optional `confidenceScore` field (null for now) in result objects.
- Space for ignore list injection (e.g., `ignoredSymbolNames` array checked before final results push).
- Modular parsing so alternative language handlers can register (`parsers.push(handler)` pattern).

---

## 11. Coding Style & Conventions

- ES2020+ syntax; use `const`/`let`, arrow functions where straightforward.
- Prefer pure functions for parsing & scanning; side effects isolated to `app.js` and `ui.js`.
- Minimal global state; encapsulate module-level caches.
- Defensive checks: early returns on invalid ZIP, oversized, empty result sets.
- Comments: brief rationale above non-trivial regex or heuristics.

---

## 12. Testing & Validation (Lightweight)

- Provide small inline sample harness for a few synthetic files (simulate 2 Python + 2 C# strings) for local dev validation.
- Quick sanity function: ensures a known unused function is flagged, a referenced one is not.
- Avoid heavy test frameworks; simple assertions in a dev-only script or console logs acceptable.

---

## 13. Prompts & Helper Instructions Examples

When user asks: "Add Python parsing":

- Provide regex + edge case notes; ensure dunder skip; include line capture.

When user asks: "Improve performance":

- Suggest batching symbol regex, Web Worker chunking, avoiding repeated decompression.

When user asks: "Why is X flagged?":

- Explain heuristic: zero textual references excluding its own definition line.

---

## 14. Security & Privacy Notes

- Keep all processing local; never suggest uploading code externally.
- Treat file names and contents as sensitive; no logging to remote endpoints.

---

## 15. Glossary Inline (for assistant quick reference)

- Dead Code (Heuristic): symbol with zero whole-word matches outside definition line.
- Reference: Whole-word token match in any other file line.
- False Positive: Actually used indirectly (reflection/dynamic).

---

## 16. Quick Start Skeleton (For Generation)

Provide minimal baseline only when scaffolding is requested:

```html
index.html
<script type="module" src="app.js"></script>
<div id="drop-zone">Drop ZIP or Click</div>
<div id="status"></div>
<table id="results"></table>
```

`app.js` orchestrates: setupDropZone -> load-> spawnWorker -> receive results -> render.

---

## 17. Response Preferences Summary

- Default to minimal, working, extensible code.
- Always surface limitations of heuristic when relevant.
- Offer optional future improvement pointers at end, not embedded in core solution.
- Keep answers scannable: bullet points > paragraphs when enumerating options.

---

## 18. Acceptance Alignment Checklist (for Assistant Self-Check)

Before finalizing a code suggestion, ensure:

- Stays client-side only.
- Uses only required dependencies (JSZip). No bundler assumptions.
- Handles both Python & C# basic method patterns.
- Provides reason strings.
- Avoids needless complexity.

---

## 19. Update Policy

Revise this file only when PRD materially changes (scope, languages, limits). Keep it concise and action-oriented.

---

End of Copilot Instructions.
