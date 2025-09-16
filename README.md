# CodeSleuth (MVP)

Lightweight, zero‑infrastructure web tool to surface likely dead (unreferenced) functions in small–medium C# or Python repositories using a purely client‑side static heuristic scan.

## Features (MVP)

- Drag & drop ZIP (≤10MB soft, ~1000 files)
- Heuristic parsing of Python & C# for function/method definitions
- Whole-word reference counting (naive) excluding definition lines
- Table with sorting, filtering (name, file path, min LOC)
- Export JSON / CSV of current filtered candidates
- Fully client-side; no network calls after initial static asset load
- Web Worker keeps UI responsive

## Limitations

Heuristic only: dynamic dispatch, reflection, generated code, partial classes may produce false positives; comments/strings still counted as references (reduces false negatives but increases noise). Always manually verify before deletion.

## Quick Start

Open `src/index.html` in a modern browser (Chrome/Edge/Firefox). If module worker + import scripts are blocked by local file restrictions, serve a simple static server, e.g.:

```powershell
# From repository root
python -m http.server 8080
# then browse to http://localhost:8080/src/
```

Drop a repository ZIP. View candidate list.

## Development (Vite)

Install dependencies and run dev server (root uses `src/` as Vite root):

```powershell
pnpm install # or npm install / yarn install
npm run dev   # launches local dev server
```

Build production bundle (outputs hashed assets to `dist/`):

```powershell
npm run build
```

Preview production build:

```powershell
npm run preview
```

## GitHub Pages Deployment

1. Enable GitHub Actions for the repository.
2. Add provided workflow (see `.github/workflows/deploy.yml`).
3. Workflow builds and publishes `dist` to `gh-pages` branch (Pages source = `gh-pages` / root).

## File Structure

```text
src/
  index.html       # UI shell
  app.js           # Orchestrates worker + UI
  worker.js        # Decompression + parsing + reference counting
  parser.js        # Heuristic definition & reference logic
  ui.js            # Rendering, sorting, filtering
  exporter.js      # JSON/CSV output
  util.js          # Helpers (debounce placeholder)
COPILOT_INSTRUCTIONS.md
CodeSleuth_PRD.md
```

## Future Improvements

- Confidence score (reflection heuristics, name patterns)
- Ignore list export / re-import (.codesleuth-ignore)
- Smarter exclusion of comments/strings for references
- Tree-sitter / WASM parsing for accuracy
- GitHub Action / CI integration

## Security & Privacy

All code stays local; no uploads. Treat archives as untrusted—tool never executes code.

## License

TBD.
