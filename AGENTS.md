<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## VFSN Workspace Execution Rules

- **Sandbox Bypass for Git Writes & Network Calls:** On Windows in this workspace, the command sandbox blocks outbound DNS/network access and `.git/index.lock` creation. Always pass `BypassSandbox: true` on the first attempt for `git add`/`git commit`/`git push` and for any Python/Node script connecting to Neon PostgreSQL, ESPN APIs, or Gemini APIs.
- **Production Builds on Windows (`--webpack` + Sandbox Bypass):** Pass `BypassSandbox: true` for `next build` (so `next/font/google` can reach `fonts.googleapis.com`). If Turbopack panics on `globals.css` / PostCSS worker startup (`node process exited before we could connect to it with exit code: 0`), run `npx next build --webpack`.
- **No Re-Exported Route Segment Configs:** In App Router alias routes, never use `export { default, dynamic } from "..."`. Import the default component and declare `export const dynamic = "force-dynamic";` (or other segment configs) as a literal in the route file itself.
- **PowerShell 5.1 DB & Scratch Scripts:** For ad-hoc Neon DDL deployment or SQL verification scratch scripts outside the repo root, prefer `.\.venv\Scripts\python.exe` with `psycopg2` + `python-dotenv` (no `NODE_PATH` or ESM resolution issues) **written to a `.py` scratch file via `write_file`**—never pass multiline Python or SQL containing `<`/`<=` or nested quotes to `python -c` in PowerShell 5.1. If a Node/TSX scratch script is required, never pass multiline JS/TS to `node -e` / `npx tsx -e` in PowerShell 5.1 and never run an out-of-repo `.mjs` file importing repo packages with plain `node` (Node's native ESM loader ignores `NODE_PATH`); instead write a `.ts` scratch file, load `.env.local` in the shell, set `$env:NODE_PATH='c:\GIT\vfsn\node_modules'`, run via `npx tsx`, and call `@neondatabase/serverless` via `` sql`...` `` or `sql.query("...")`.
- **Route Relocation, Canonical HOF URLs & PowerShell Search:** Canonical Hall of Fame pages live under `src/app/vffl/hof/<slug>/` with query-preserving `redirect()` shims in legacy paths. Whenever moving a page or `"use server"` `actions.ts` via `write_file`, explicitly delete the superseded file, search references recursively with `Get-ChildItem -Path src -Recurse -File | Select-String` (never bash-style `src\**\*` in PowerShell 5.1), and run `git status -u --short` before claiming the move is complete.
- **Parallel Subagent Sandbox Scope:** When delegating work to parallel subagents (`db-specialist`, `data-engineer`), scope subagents to sandbox-safe tasks (file authoring, SQL/schema edits, local unit/syntax tests, `tsc --noEmit`) and run unsandboxed (`BypassSandbox: true`) Neon DDL deployments, live ESPN API fetches, and DB verification scripts from the parent agent after subagents return so concurrent background permission prompts do not time out.
