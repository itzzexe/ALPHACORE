# CLAUDE.md — working on AlphaCore

AlphaCore is the operating platform for an AI-native company: one Node process,
one SQLite file, a vanilla-JS console, and ~170 "departments" staffed by AI
agents and people. The README says what it does; `docs/ARCHITECTURE.md` says
how. Read ARCHITECTURE before any structural change — this file is the short
version plus the traps.

## Commands (run from `app/`)

```bash
npm ci                 # one dependency: @anthropic-ai/sdk. Without it ~24 test files fail on import.
npm start              # http://localhost:8484  (node --experimental-sqlite src/server.js)
npm run dev            # same, with --watch
npm test               # ~450 tests, ~15s, writes data/test.db — never the real database
npm run prove          # end-to-end proof of the core promises (mock mode)
npm run prove:platform
npm run openapi        # regenerate public/openapi.json after adding routes   (CI: openapi:check)
npm run readme         # regenerate README numbers after adding departments  (CI: readme:check)
node --experimental-sqlite scripts/launch-audit.mjs   # needs the server running
npm run sweep          # browser sweep of every page; needs Chrome on :9222
```

Run one test file: `node --experimental-sqlite --test test/build-run.test.js`.
A new test file must also be **added to the `test` script in package.json** —
the list is explicit, not a glob.

Node ≥ 22.5 is required (`node:sqlite`). No API key is needed: with no provider
configured, or `ALPHACORE_MOCK=true`, every model call returns a shaped stub.
The env var is `ALPHACORE_MOCK` (not `CRUCIBLE_MOCK`, an old name).

## Layout

```
app/src/server.js        one process: HTTP, console, workers, scheduler, WebSocket (/live)
app/src/api.js           the route table + path → permission resolver (permFor)
app/src/db.js            schema (append-only migrations) and q / one / exec
app/src/audit.js         the hash-chained audit log
app/src/auth.js          users, sessions, PERMS list, roles
app/src/workflow.js      agents, runs (enqueueRun), leases, retries
app/src/router.js        tier → provider chain; reviewers forced onto a different provider family
app/src/egress.js        the one gate for anything leaving the machine
app/src/links.js         the catalogue: departments (S(...)), divisions, edges, SURFACES
app/src/forge.js         software factory: real git repos under workspace/_apps/<slug>
app/src/deploy.js        releases to servers; app/src/servers.js the fleet
app/src/connectors/      github, slack, gmail, stripe… each op passes egress
app/src/engineering/     the engineering floor: scan.js (deterministic reviewer), reviews.js (review board +
                         quality gate), github.js (hub + webhook), builder.js (app builder), assist.js, metrics.js
app/src/localai.js       the local model: Ollama status, local-first switch, the operator; engine.js runs llama.cpp itself
app/src/learning.js      lessons, corrections, guards (guards.js), web research, model upgrades — writes into memory.js
app/src/markets.js       markets desk (markets/quant.js is the arithmetic); portfolio.js, newsroom.js beside it
app/src/trading.js       the trading floor (day trades): trading/math.js is the day-trader skill's arithmetic, trading/clock.js
                         the NYSE clock; a triggered plan is a bracket order on the portfolio desk; tests hand bars in via `feed`
app/src/gold.js          the gold desk, by the second: gold/models.js the forecasters, Hedge weights, conformal bands, tuning,
                         candles, indicators and the backtest; connectors/goldfeed.js the feed; tests hand the clock in (`now`)
app/src/core2/           the enterprise core (HR, finance, bank, ops, remit) — held apart by rules in ARCHITECTURE
app/src/policies.js      governance floor: policies, iso, internalaudit, aml, insurance, transformation, opscenter,
                         strategy, studio-production; drafts.js is how they all ask an employee to write ([DRAFT:<kind>])
app/public/departments/enterprise.js   their pages; Arabic in i18n-enterprise.js
app/src/assurance.js     the governance map; documents.js official copies (+ /verify/<code>, public); sanctions.js the UN/OFAC lists
app/src/nightshift.js    runs.lane / runs.not_before: drafts wait for the night model; reach.js Telegram for a person's own phone
app/public/components/qr.js            QR codes drawn in the console (no library); verified by decoding, versions 1–10
app/src/processruns.js   the working day: processruns, companyask, intake (+ intake/extract.js), minutes, whatsapp, portal,
                         boardpack, insider; pages in public/departments/workday.js; public/portal.html is the outsiders' page
app/src/localtools.js    tesseract / pdftoppm / ffmpeg / whisper run by name, no shell; tests replace `engines` in intake.js and minutes.js
app/public/meridian.css  the identity: loaded last, redefines the --sx-* tokens every page reads, then the shell and components
app/public/core/command.js  pins, broadcasts banner, capture (N), keys (g+letter, ?), wall mode, first-run setup; motion.js the movement
app/public/views/globe.js   the canvas globe (components/geo.js holds centroids and zones; names come from Intl.DisplayNames)
app/src/deck.js          the home page's own reads: /api/deck/brief and /api/deck/prefs; globe, missions, healthindex, whatif, broadcasts beside it
app/src/livedata.js     live data: connectors/opendata.js reads 13 keyless public services through the gate; od_cache
                         keeps each answer with its time; public/departments/horizon.js holds its page and the cap table's
app/src/radar.js         the horizon radar; atlas.js the market atlas; naming.js the naming studio — all read through
                         livedata.pull, whose second set of services is connectors/openworld.js; pages in public/departments/frontier.js
app/src/equity.js        the cap table: eq_ledger rows (a correction is a negative row), grants vest by the calendar,
                         modelRound / exitWaterfall are arithmetic; issuing is `equity.issue`, human-only
app/src/deputy.js        the deputy (chat and voice): deputy/lexicon.js patterns, risk.js weights, catalogue.js, reports.js; acts only
                         through `invoke` in api.js, as the speaker; UI in public/core/deputy.js + services/voice.js
app/src/craft.js         files by order (make/change/look/analyse), craft/ one file per kind; deputy/craftwords.js the sentences,
                         deputy/crafts.js the acts; pictures are queued and worked in the browser by public/os/retouch.js
app/src/control.js       the control room: CHECKS, the ladder, the automation dial; institution.js + institution/kits.js the
                         ready structures; the three pages are public/departments/deputy.js, styles deputy.css, i18n-deputy.js
app/src/desk.js           the desktop's reads; beside it mail.js (+ mail/), calls.js, stun.js, agenda.js, papers.js, play.js, notices.js,
                         surf.js (+ surf/: a Chrome per person behind a proxy). live.js + ws.js are the one live line
app/public/os/           the desktop and its programs (kit.js is shared; `mount()` makes the page), loaded on first use; os.css, i18n-desk.js
app/public/lib/          the programs' arithmetic, no DOM, tested in Node: office, formula, pivot, charts, path, pixels, chess, clean
app/src/selfimprove.js   the self-improvement loop (si_* tables, playbook_versions); the Coach is AGT-COACH-001, mock answers [COACH];
                         public/views/loopmap.js draws it — the Company map's first tab and #/selfimprove
app/public/app.js        the route table for the console (key → { title, render, poll })
app/public/departments/  page renderers, grouped by area (build.js = forge, sites, deploys)
app/public/departments/studio.js       Dev Studio (the IDE); engineering.js: reviews, GitHub, app builder, metrics
app/public/components/editor.js        the code editor (textarea over a highlighted <pre>), diff, outline
app/public/i18n.js       Arabic dictionary (+ i18n-build.js, i18n-eng.js for the engineering floor)
app/config/agents.json   the AI workforce (id, role, tier, prompt)
app/test/                node:test files, one per area
```

## Adding a department (all seven steps or the audits fail)

1. Tables in `db.js` (or `CREATE TABLE IF NOT EXISTS` at the top of the module, as forge.js does) — append, never edit an existing migration.
2. A module in `src/` with an `overview()` and its actions; each consequential act calls `audit({...})`.
3. Permissions in `auth.js` `PERMS` — split view / manage / irreversible acts.
4. Routes in `api.js` **and** the line in the permission resolver. Handlers receive `(captures, body, url, user)`; the first capture is `p[0]` (`test/routes.test.js` fails on `p[1]`). Unknown `/api/*` paths answer 401 by design.
5. A page renderer in `public/departments/*.js`, registered in `public/app.js` `routes`.
6. A catalogue entry `S(...)` in `links.js`, a place in exactly one SURFACE, and `edge(...)`s only for relationships the code really performs.
7. Tests, then `npm run readme` and `npm run openapi`.

## Rules that get changes refused

- **The audit chain is append-only.** Never UPDATE/DELETE `audit_log`, never write a human actor where the system acted.
- **No irreversible outward act without a human gate** — money, merges, PR approvals, publishing, messages to people. Agents propose; people apply. GitHub `APPROVE` and `repo.merge` are human-only.
- **Anything leaving the machine goes through `egress.js`** (connectors do this via `wire()`); the intent is chained before the call.
- **The console makes zero external requests.** No CDN, fonts, analytics, Monaco from a CDN, etc. — the sweep checks it. Vendor nothing that phones home.
- **No framework, no build step, one dependency.** The browser runs the files as written.
- **Secrets** live in the vault (`vault.js`, `vaultSecret('GITHUB_TOKEN')`), never in code, logs, or `data/`.
- Commands in forge projects run through an allowlist (`allowedBins`) without a shell; keep it that way.

## The engineering floor

- Agents work through markers in their task prompt (`[FORGE-CHANGE]`, `[ENG-REVIEW:<dim>]`, `[ENG-ASSIST]`,
  `[APP-SPEC]`, `[APP-ARCH]`). Mock mode (`src/providers/mock.js`) answers by marker, read from the task part
  only — an agent's memory of earlier work contains other markers. A new agent task needs a mock branch.
- Long work is a run plus a server tick that folds the result back (`syncForge`, `syncReviews`, `syncBuilds`,
  `syncAssist` in `server.js`). Treat any run state other than queued/leased/running as finished;
  `awaiting_human` still carries output (low confidence), so use it and label it.
- Reviewers only find. Fixing is `fixFindings` → a forge change set a person applies. Dismissing a
  critical/high finding needs a person and a reason. Posting to GitHub (review, issue, push) is
  `github.post` and human-only. GitHub `APPROVE` and merge are never offered.
- Clone/pull/push go through `egress.attempt` by capability name; in dry-run they are recorded, not done.
- New scanner rules go in `src/engineering/scan.js` with a dimension, severity and fix; add a test for what
  it must catch and for the false positive it must not (see `test/engineering.test.js`).
- `node scripts/review-diff.mjs --base=origin/main` runs the scanner over a branch's diff (CI does this).

## House style

- Comments explain **why**, never what. The codebase has a dry, explanatory voice — match it.
- Two spaces, single quotes, semicolons. ES modules everywhere.
- Every UI string goes through `t()` / `esc(t('…'))` and gets an Arabic entry in `public/i18n.js`. Arabic is first-class: RTL-safe layout (`padding-inline-start`, not `padding-left`), never letter-spacing on Arabic.
- Colours are design tokens (`var(--sx-mute)`), valid in light and dark themes.
- Interactive elements need accessible names (the sweep fails otherwise).
- Errors meant for the user: `refuse('message', status)` inside modules.
- Commit messages are sentences, not `feat(x):` — e.g. "The factory gets a reviewer that reads before it signs".

## Traps

- `npm test` without `npm ci` fails with ERR_MODULE_NOT_FOUND on `@anthropic-ai/sdk` — install first.
- Tests set their own DB, `ALPHACORE_APPS_ROOT` and `ALPHACORE_MEMORY_DIR` (playbooks); never import modules in a way that touches `data/alphacore.db`.
- Windows: package managers are `.cmd` and go through cmd.exe in forge; arguments with cmd metacharacters are refused on purpose.
- Two pages claiming the same hash throw at import (`registerRoutes`).
- The README carries measured numbers; edit counts with `npm run readme`, not by hand.
- A run that is `running` is stalled when its `lease_until` passes (set when it starts), not by its age: night-shift runs are hours old when they begin.
- A table a catalogue count (`links.js` `n(...)`) reads must be created in `db.js`, not at a module's top — the catalogue may load first.
- `meetings` is Core 2's people-only Meetings (`mtg_*`); the AI minute-taker is `minutes` (`rec_meetings`). Check a department id is free before adding one.
- Role templates grant every `*.view`; a read permission that must stay narrow (alerts about colleagues) is named otherwise — `insider.watch`.
- A portal visitor is audited as actor type `external` (`portal:<id>`): neither staff nor the system.
- The coach's rules live in a `## Rules from the coach` section placed *before* the playbook's first other heading:
  recall hands an employee only the first 2,600 characters of its playbook.
- Page entrance motion runs only when `afterRender` follows a navigation (`onRender(fn)` receives `fresh`): a page that
  polls must not jump every few seconds. Home mounts the deck once and re-renders only `#hq-rest` on a poll.
- New colours belong in `meridian.css` as tokens defined for both `:root` and `:root[data-theme="dark"]`.
- Live data is off until a person switches it on (`livedata.manage`). Pages and the home brief read the cache only —
  a page that called a public service on render would make the console wait on the internet. Tests replace
  `globalThis.fetch`; nothing in `npm test` reaches the network.
- Domain checks ask each registry's own RDAP server (`RDAP` in openworld.js): rdap.org answers 429 after a few names.
  A registry's 404 is free; anything else is "cannot say" — never report it as free.
- The hiring search on HN Algolia forgives typos; postings are kept only if every word of the subject is in them.
- The ECB fallback for exchange rates has no dinar or riyal: `MERGE.fx` in livedata.js carries the missing currencies
  over from the last answer. Do not store a fallback answer whole.
- The trading floor sizes and checks at the worst fill the order allows (its limit), not the trigger price: sizing at
  the trigger let a full-size order breach the portfolio's caps by a few dollars and be held. A bracket's legs were
  approved with the entry, so `bracketExit` fills them on paper without asking again; at a broker they fill there.
- The gold desk ticks every second on its own clock (`goldTick`); keep each second small. Forecasts are graded on the
  in-memory one-second series, and its learned state (weights, bands, settings) lives in `gold_state`, not in memory
  alone. Its accuracy page leads with skill against "no change": percent error is always tiny at seconds.
- The deputy has no powers of its own. A new route is `weighty` to it until `deputy/risk.js` says otherwise: add
  anything that moves money, touches a job, signs or leaves the building to the grave lists, and secrets to `HANDS`.
- What the deputy does is audited as the person with `via: deputy#<id>` in the payload (`audit.withVia`); what the
  control room does by itself is audited as the system. Never swap them.
- A file's text is a stranger's words: once the deputy has read one (`ctx.read`), file work goes on and anything
  heavier waits for a yes. Do not widen that. A design is built from a brief; never let it take markup.
- An order list on a file is atomic, and undo passes `onlyIf` so it cannot overwrite somebody's newer edit.
- `RATE` in `public/lib/insight.js` names columns that are averaged, never added up: prices, percentages, ages.
- Never put `dir` on an element placed with `inset-inline-start`: it resolves against its own direction, and numbers
  in an Arabic sheet were drawn off the page. Put `dir` on a `<bdi>` inside.
- A route that waits on anything is declared `async` in `api.js`, even when it only returns another function's promise:
  otherwise it runs inside a transaction, answers 500 and rolls back after the call has left (`test/async-routes.test.js`).
- The rotation test has a key file of its own (`ALPHACORE_KEY_FILE`). Never let a test rotate `data/master.key`.
- An attribute missing from `SATTR` in `public/lib/clean.js` is lost from every drawing when it is opened, then saved.
- Screenshots in `docs/screenshots/` come from a throwaway demo company with invented names, never from real data.
- The deputy's page has no `poll`: the conversation keeps itself current, and a redraw would eat what is being typed.
- A control check returns findings or throws; a throw is counted `unknown`. Never catch inside a check and return [].
- Private means private: `dm` channels, mail and papers are never broadcast, audited with content, or readable by the
  owner. Every query in `mail.js`, `papers.js` and the `dm` half of `chat.js` starts from who is asking.
- A guest's socket (`client.guest`) hears its own room only. New broadcasts in `live.js` must skip guests.
- Programs live in `.app[data-no-i18n]`: the DOM translation pass skips them, so every string there needs `t()` / `say()`.
  A notice with a name inside it is matched by `AR_TOLD` in `i18n-desk.js`, not looked up.
- Bare class names in `public/os/` collide across programs (`.pop` was both a notice and a 2048 tile). Prefix them.
- Call chat is not echoed to its sender, and a one-to-one call ends six seconds after one side leaves.
- `node -e "import('./src/…')"` without `ALPHACORE_DB` opens the real database. Set it first.
- A connector that gains capabilities lists them in `added`; `seedConnectors` offers them to older installs only when
  their stored scopes still hold everything the driver had before.
- The workforce map updates itself in place; `renderOverview` returns early while it is mounted so the page poll
  does not rebuild it (and restart every particle) every five seconds.
