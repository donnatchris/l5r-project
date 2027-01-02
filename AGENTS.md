# AGENTS.md

## Project

L5R 4th Edition Character Builder.

## Reference documents

- docs/PRODUCT-DESIGN.md
- docs/ARCHITECTURE.md
- docs/EXTRACTION-ACTIONS-COMBAT.md

## Development principles

- Prefer simplicity over unnecessary abstractions.
- Use strict TypeScript.
- Use named exports.
- Use Prisma-generated types when appropriate.
- Validate external and JSON data with Zod.
- Keep business logic outside React components.
- Keep the rules engine framework-independent.
- Share validation logic between client and server.

## Game rules

- Never invent game rules.
- Never mix rules from different L5R editions.
- Explicitly report ambiguous or missing rules.
- Preserve sourcebook and page references.
- Add unit tests for implemented game mechanics.

## Database

- Prefer relational models for structured data.
- Use typed JSON for variable game mechanics.
- Do not modify the database schema unnecessarily.
- Never execute destructive database commands.

## Workflow

- Inspect existing code before implementing changes.
- Avoid unrelated refactoring.
- Run relevant tests, lint and type checking.
- Report remaining issues and assumptions.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
