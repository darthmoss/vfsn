<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## VFSN Workspace Execution Rules

- **Sandbox Bypass for Git Writes & Network Calls:** On Windows in this workspace, the command sandbox blocks outbound DNS/network access and `.git/index.lock` creation. Always pass `BypassSandbox: true` on the first attempt for `git add`/`git commit`/`git push` and for any Python/Node script connecting to Neon PostgreSQL, ESPN APIs, or Gemini APIs.
- **Production Builds on Windows (`--webpack` + Sandbox Bypass):** Pass `BypassSandbox: true` for `next build` (so `next/font/google` can reach `fonts.googleapis.com`). If Turbopack panics on `globals.css` / PostCSS worker startup (`node process exited before we could connect to it with exit code: 0`), run `npx next build --webpack`.
- **No Re-Exported Route Segment Configs:** In App Router alias routes, never use `export { default, dynamic } from "..."`. Import the default component and declare `export const dynamic = "force-dynamic";` (or other segment configs) as a literal in the route file itself.
- **PowerShell 5.1 Node/TSX Scratch Scripts:** Never pass multiline JS/TS containing regexes, quotes, `&`, or template backticks to `node -e` / `npx tsx -e` in PowerShell 5.1. Write a file in the scratch directory, load `.env.local` in the shell before invoking `npx tsx` (avoiding ESM import hoisting ahead of env loading), set `$env:NODE_PATH='c:\GIT\vfsn\node_modules'` for scratch scripts outside the repo root, and call `@neondatabase/serverless` via tagged template `` sql`...` `` or `sql.query("...")` rather than `sql("...")`.
- **Route Relocation, Canonical HOF URLs & PowerShell Search:** Canonical Hall of Fame pages live under `src/app/vffl/hof/<slug>/` with query-preserving `redirect()` shims in legacy paths. Whenever moving a page or `"use server"` `actions.ts` via `write_file`, explicitly delete the superseded file, search references recursively with `Get-ChildItem -Path src -Recurse -File | Select-String` (never bash-style `src\**\*` in PowerShell 5.1), and run `git status -u --short` before claiming the move is complete.
