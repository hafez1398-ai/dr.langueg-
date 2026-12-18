# LINGUA-AI-FULL-DIAGNOSTIC.ps1 — build sources

`LINGUA-AI-FULL-DIAGNOSTIC.ps1` (repository root) is assembled from the parts in this folder:

| Part | Purpose |
|------|---------|
| `01-header-init.ps1` | Comment help, `param(...)`, globals, helpers (Add-Issue/Add-Check, Get-JsonField, Invoke-Proc, Invoke-HttpProbe, env readers, …) |
| `03-discovery.ps1` | Project root detection + Node probes runner + Section 1 (inventory, stack, dependencies, docs, config, env, .env.example) |
| `04-section2.ps1` | Section 2 — static error/bug detection (tsc, imports, content check, vitest, build, API routes, markers, secrets scan, SQL/security patterns, perf) |
| `05a-section3.ps1` | Section 3 — live functionality probes (pages, headers, health, API auth, CORS, validation, session) |
| `05b-section4.ps1` | Section 4 — LINGUA AI engine reality check (13 capabilities) |
| `06a-section5.ps1` | Section 5 — security (secrets, auth/session, access control, npm audit, user data) |
| `06b-section6.ps1` | Section 6 — infrastructure/release (E2B, frontend/backend, SQLite, ports, APP_PUBLIC_URL, standalone) |
| `07-section7-main.ps1` | Section 7 — severity report (CRITICAL/HIGH/MEDIUM/LOW), report/JSON saving, exit codes, main entry |

The two embedded Node probes live as standalone files:

* `probe-static.cjs` — read-only static analysis of the repo (types, routes, secrets locations, engine flags…)
* `probe-db.cjs` — read-only SQLite probe (`readonly: true`, integrity, WAL size, counts, orphans)

`build.mjs` concatenates the parts (with the probes as here-strings), normalizes to CRLF and writes
`LINGUA-AI-FULL-DIAGNOSTIC.ps1` with a UTF-8 BOM:

```
node tools/diag-build/build.mjs
```

Edit the parts (or the probes) here and rebuild — do not edit the generated script directly.
