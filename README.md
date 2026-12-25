<div align="center">

# ⚙️ ALPHACORE

### An AI company operating system where agents can act, but cannot silently exceed their authority.

**An entire AI-native company inside a single Node process.**
Two hundred and thirty-four departments across thirteen divisions, staffed by an AI workforce that drafts, builds,
researches, sells, supports and **hires its own new employees** — reaching the real world through one guarded
door, under 382 atomic permissions, with every consequential act written to a hash chain before it happens.

Two halves, kept apart on purpose. The **AI core** thinks and acts. The
**enterprise core** records what is true — people, time, payroll, documents,
what is kept and for how long. Nothing crosses between them except through a
declared tunnel that passes the same gate as a call to the outside world.

The emphasis is on *silently*. An agent here can send the email, make the commit, place the call. What it
cannot do is any of that without a scope that permits it, a record that survives it, and — where the act is
irreversible or costs money — a named person who said yes. The company runs itself; it does not answer to
itself.

<img src="https://img.shields.io/badge/departments-234-c0563a?style=flat-square" alt="234 departments">
<img src="https://img.shields.io/badge/divisions-13-a08f6a?style=flat-square" alt="13 divisions">
<img src="https://img.shields.io/badge/cores-2_(AI_%2B_enterprise)-e07bd2?style=flat-square" alt="two cores: AI and enterprise">
<img src="https://img.shields.io/badge/relationships-669-8d8477?style=flat-square" alt="669 declared relationships">
<img src="https://img.shields.io/badge/API-1264_routes-4f9cf0?style=flat-square" alt="1264 API routes">
<img src="https://img.shields.io/badge/permissions-382_atomic-e07bd2?style=flat-square" alt="382 atomic permissions">
<img src="https://img.shields.io/badge/integrations-9_%2B_any_HTTP_API-2fd6a8?style=flat-square" alt="9 integrations plus any HTTP API">
<img src="https://img.shields.io/badge/MCP-client_%2B_server-b78bff?style=flat-square" alt="MCP client and server">
<img src="https://img.shields.io/badge/AI_providers-8_hosted_%2B_2_local-5ec3c9?style=flat-square" alt="8 hosted providers plus 2 local">
<img src="https://img.shields.io/badge/audit-hash--chained-948b7d?style=flat-square" alt="hash-chained audit">
<img src="https://img.shields.io/badge/chain-externally_witnessed-5d7f5f?style=flat-square" alt="externally witnessed chain">
<img src="https://img.shields.io/badge/tests-749-78bf6d?style=flat-square" alt="749 tests">
<img src="https://img.shields.io/badge/dependencies-1-78bf6d?style=flat-square" alt="one dependency">
<img src="https://img.shields.io/badge/node-%E2%89%A522.5-cfa257?style=flat-square" alt="Node ≥ 22.5">
<img src="https://img.shields.io/badge/licence-AGPL--3.0-948b7d?style=flat-square" alt="AGPL-3.0 licence">

*No frameworks. No build step. One process, one SQLite file, and a living map
where you watch both cores work — and every tunnel between them.*

**[Install & run](docs/INSTALL.md)** · [Documentation](docs/) · [Architecture](docs/ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Licence](LICENSE)

<br>

<img src="docs/screenshots/home.webp" width="100%" alt="The home page: a greeting with what waits for a decision, a live globe of where the company trades with its payments drawn as arcs, the live-data strip of rates, weather and the next prayer, the health index and the next mission">

<sub>The home page of a demo company — the globe, what waits on a person, and the world read through the gate. More in <a href="#a-look-inside">a look inside</a>.</sub>

</div>

---

## Contents

| | |
|---|---|
| [What this is](#what-this-is) · [What makes it different](#what-makes-it-different) | the argument |
| [**A look inside**](#a-look-inside) · [**The architecture**](#the-architecture) · [The life of a run](#the-life-of-a-run) | screenshots, the drawing, the path every act takes |
| [Quick start](#quick-start) · [First run](#first-run) · [Going live](#going-live) · [On a phone](#on-a-phone) | getting in |
| [The company at a glance](#the-company-at-a-glance) · [How work moves](#how-work-moves-through-the-company) · [All 234 departments](#the-company--13-divisions-234-departments) | the shape |
| [**The command deck**](#the-console) · [Live data](#the-world-outside-and-who-owns-the-company) · [The frontier](#the-frontier) · [The workforce improves itself](#the-workforce-improves-itself) | the newest floors: globe, live world, radar, atlas, naming, cap table |
| [The engine room](#the-engine-room) · [The books](#the-books) · [Unit economics](#does-the-workforce-earn-its-keep) · [Standing orders](#standing-orders) · [Deep search](#deep-search) · [The outside world](#the-outside-world) · [The platform layer](#the-platform-layer) | the machinery |
| [**The two cores**](#two-cores-one-company) · [The enterprise core](#the-enterprise-core) · [The bridges](#the-bridges) | the other galaxy |
| [**Build and run**](#build-and-run) · [The console](#the-console) | software, websites, servers, deployments, monitoring, the crew |
| [What a real deployment needs](#what-a-real-deployment-needs) | anchoring, erasure, approvals, canaries, push |
| [**Its own model, judgement and paperwork**](#its-own-model-its-own-judgement-its-own-paperwork) · [The night shift](#the-companys-own-model) · [Governance floor](#the-governance-floor) · [Paper anyone can check](#paper-anyone-can-check) | local AI, learning, markets, ISO, audit, AML, SWIFT |
| [Security model](#security-model) · [Permissions](#authentication--fine-grained-permissions) · [The constitution](#the-constitution) | the guarantees |
| [The API](#the-api) · [MCP](#mcp--both-directions) · [Webhooks](#webhooks) · [Command line](#the-command-line) | the surfaces |
| [Configuration](#configuration) · [Data on disk](#data-on-disk) · [Layout](#layout) | the operations |
| [Verification](#verification) · [Design decisions](#design-decisions) | the proof |

---

## What this is

Most "AI agent" projects are a chat loop with tools bolted on. AlphaCore is an
**operating company**: a structure with departments, budgets, gates, reviewers,
incidents, postmortems, and a permanent record.

- **Money is reserved before a model is called.** A runaway loop hits the cap,
  not your card.
- **Reviewers are forced onto a different model family than authors.** A model
  cannot mark its own homework.
- **Low-confidence work stops at a human gate** rather than shipping quietly.
- **Every consequential act is sealed into an append-only SHA-256 hash chain**
  you can verify from the dashboard header.
- **Anything that leaves the machine passes one gate**, and the intent is
  written to the chain *before* the call goes out — so a blocked attempt leaves
  a record too.
- **The record answers to something outside this machine.** A timestamping
  authority witnesses the chain's head on a schedule, because a hash chain
  proves the record agrees with *itself* — which is exactly what a rewritten
  record does.

The AI does the work. The humans keep the authority. The chain keeps them both
honest.

### What makes it different

| | |
|---|---|
| **One process** | `node src/server.js`. HTTP API, static console, worker loop, scheduler, WebSocket — no reverse proxy, no queue server, no container required. |
| **One dependency** | `@anthropic-ai/sdk`. Everything else is the standard library: `node:sqlite`, `node:crypto`, `node:http`. The WebSocket framing is hand-rolled against RFC 6455. |
| **No build step** | The browser loads the same JavaScript that is in the repository. No bundler, no transpiler, no `dist/`. |
| **Zero external requests from the console** | No fonts, no CDNs, no analytics, no telemetry. This is checked in the test sweep, not merely intended. |
| **Nothing else to open** | Mail, video calls, a web browser, documents, sheets, slides, pictures and dashboards are in the console. See [the desk](#the-desk-one-place-for-the-whole-day). |
| **Runs at zero cost** | Without a provider key it runs in deterministic mock mode. The entire platform is explorable for nothing. |
| **Arabic is first-class** | Not a translation layer bolted on: a dictionary the shell speaks and a DOM pass over every rendered page, with RTL layout throughout. |

<img src="docs/assets/numbers.svg" width="100%" alt="AlphaCore by the numbers — departments, relationships, AI employees, API routes, permissions, tests, live public sources, tables, AI providers, server modules, one dependency, zero external requests from the console">

<sub>Every number on this card is measured from the code by <code>npm run readme</code>, which redraws it; CI fails when the drawing and the code disagree.</sub>

---

## A look inside

Screenshots of a demo company — sample records, and the live world read for
real through the gate on the day they were taken. Dark theme, English, unless
the caption says otherwise.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/desktop.webp" alt="The desktop: a dashboard in a window over a dark wallpaper, the deputy beside it opening files by name, and a dock below"><br><sub><b>The desktop</b> — programs and departments in windows, side by side</sub></td>
<td width="50%"><img src="docs/screenshots/sheets.webp" alt="The spreadsheet program: a sales sheet with a total worked out on every row and a chart of the totals, light theme"><br><sub><b>Sheets</b> — formulas and charts, in and out as Excel files</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/deputy-desk.webp" alt="The deputy after reading an attached sales file: rows and columns counted, the total, the average, the strongest and weakest city, and the file ready to open or download"><br><sub><b>The deputy at the desk</b> — attach a file and say what to do with it; the figures are worked out, not guessed</sub></td>
<td width="50%"><img src="docs/screenshots/designs.webp" alt="Six designs made from sentences in Arabic: a certificate, a poster, a logo, an invitation, a banner and a job post"><br><sub><b>Designs from a sentence</b> — each one asked for in a line of Arabic, and every one an editable drawing</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/dashboard.webp" alt="A dashboard of the same sales file: three figures, a ring by city and bars by item"><br><sub><b>Dashboards</b> — “make a dashboard from this file”, and a click on a bar filters the rest</sub></td>
<td width="50%"><img src="docs/screenshots/draw.webp" alt="The vector drawing program with a poster open: its shapes and words listed as objects that can be moved and recoloured"><br><sub><b>Vector drawing</b> — the poster above, opened to change by hand</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/deputy.webp" alt="The deputy's page: a conversation with an orb, an act waiting for a yes, and its reports beside it"><br><sub><b>Your deputy</b> — say it or type it; it acts with your permissions and asks before anything grave.</sub></td>
<td width="50%"><img src="docs/screenshots/control-ar.webp" alt="The control room in Arabic: the automation dial, open findings and the board of checks"><br><sub><b>غرفة السيطرة</b> — 34 rules checked every five minutes, and one dial for how much runs by itself.</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/onboarding.webp" alt="The first-run journey: a welcome card over the blurred home page, four steps to name the company, place it, choose a focus and launch"><br><sub><b>First run</b> — four steps: name the company, place it on the globe, choose what you care about, launch.</sub></td>
<td width="50%"><img src="docs/screenshots/globe.webp" alt="The globe page: every country the record touches lit, payment messages drawn as arcs from home, the space station and natural events on the sphere"><br><sub><b>The globe</b> — every country the record touches, payments as arcs, the night side, natural events, the space station.</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/map.webp" alt="The company map's workforce tab: goal, tasks, rubric and history feeding the core, the Coach and the Grader, wires to each employee and to the pass gate"><br><sub><b>The workforce map</b> — the self-improvement loop drawn as it runs: the Grader, the Coach, every employee.</sub></td>
<td><img src="docs/screenshots/approvals.webp" alt="The approvals desk: what waits on you and on the company, overdue and oldest, who decides — people, routine to the AI, or everything to the AI — and what the AI may decide"><br><sub><b>The desk</b> — everything waiting on a person, ordered by what it blocks, and how much the AI may decide.</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/livedata.webp" alt="Live data: the gate's last pass, services answering, reads today, the dinar rate, earthquakes near the company's places, and a card per country with weather, a three-day forecast and air quality"><br><sub><b>Live data</b> — public services read through the gate: rates, weather, air, holidays, the World Bank, NASA.</sub></td>
<td><img src="docs/screenshots/radar.webp" alt="The horizon radar: subjects watched — fintech, large language models, solar energy, e-commerce — each with ninety days of attention, stories, papers, projects and hiring"><br><sub><b>Horizon radar</b> — attention, stories, research, open source and hiring for every subject you watch.</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/atlas.webp" alt="The market atlas: the top three markets drawn as hexagons of six pillars over home's dashed outline, then the ranking table with each pillar's score and the World Bank figures"><br><sub><b>Market atlas</b> — every economy ranked on the World Bank's figures with your weights; the top three as hexagons.</sub></td>
<td><img src="docs/screenshots/naming.webp" alt="The naming studio: names checked side by side with a score, eight domain zones each free or taken, the GitHub handle and the npm package, and whether the name is already a famous thing"><br><sub><b>Naming studio</b> — eight registries, GitHub and npm, asked whether a name is still free.</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/equity.webp" alt="The cap table: fully diluted shares, holders, pool left and last price, an ownership ring and the table of holders with their classes, options and vesting"><br><sub><b>Cap table</b> — a ledger of who owns the company; grants vest by the calendar; rounds and exits modelled.</sub></td>
<td><img src="docs/screenshots/markets.webp" alt="The markets desk: symbols, forecast accuracy, alerts and risk profile, and a daily brief with a stance, reason, stop and target per symbol"><br><sub><b>Markets desk</b> — the arithmetic in code, forecasts graded when they fall due, a daily brief.</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/workforce.webp" alt="The workforce page: headcount, who is working right now, what is held at the gate, and a card per AI employee with its tier, owner, failure mode, reputation and runs"><br><sub><b>The workforce</b> — every AI employee, its tier, owner, reputation, cost this week and what it is doing.</sub></td>
<td><img src="docs/screenshots/home-light.webp" alt="The home page in the light theme"><br><sub><b>Light theme</b> — every colour is a token defined for both themes.</sub></td>
</tr>
<tr>
<td><img src="docs/screenshots/home-ar.webp" alt="The home page in Arabic, laid out right to left"><br><sub><b>العربية</b> — Arabic is first-class: the whole console, right to left.</sub></td>
<td><img src="docs/screenshots/atlas-ar-light.webp" alt="The market atlas in Arabic in the light theme"><br><sub><b>أطلس الأسواق</b> — the same page in Arabic and the light theme.</sub></td>
</tr>
</table>

---

## The architecture

<img src="docs/assets/architecture.svg" width="100%" alt="The architecture: the console talks to one Node process over HTTP and a WebSocket; inside it the route table, the departments, the workers and the audit chain over one SQLite file; everything that leaves passes the egress gate to AI providers, connectors, public data and the timestamp witness; people hold the irreversible acts">

One process holds the whole company: the HTTP API, the console's files, the
workers, the scheduler and the live WebSocket. Every route resolves to exactly
one permission before its handler runs. Every department is a module with an
`overview()` and its actions, writing to one SQLite file through append-only
migrations. Anything that leaves the machine — a model call, a push, a message,
a read of a public service — passes `egress.js`, and its intent is written to
the chain before it goes. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) has the
module map and the rules that keep it this way.

<img src="docs/assets/outward-act.svg" width="100%" alt="The life of an outward act in six stations: propose by capability name, record the intent on the chain, check scope, allowlist, quota, constitution and value ceiling, hold for a person when it is irreversible, act or only record it in dry-run, seal the result">

### The life of a run

Every piece of AI work is a run: queued, leased by a worker, served by the first
available model in its tier, paid for before it starts, and stopped at a person
when it is unsure.

```mermaid
sequenceDiagram
  autonumber
  participant P as Person or page
  participant Q as Run queue
  participant W as Worker
  participant B as Budgets
  participant R as Router
  participant M as Model (tier chain)
  participant V as Reviewer (other family)
  participant H as Human gate
  participant C as Audit chain
  P->>Q: enqueue a run for an employee
  Q->>C: run queued
  W->>Q: lease it (lease_until set)
  W->>B: reserve the most it may cost
  B-->>W: reserved — or refused at the cap
  W->>R: ask at the employee's tier
  R->>M: first available: subscription, then keys, then local
  M-->>R: the answer and its tokens
  R->>B: settle the real cost, release the rest
  opt work that is reviewed
    W->>V: review — never the author's model family
    V-->>W: findings
  end
  alt confidence below the floor, or a reviewer objects
    W->>H: awaiting a person, the output kept and labelled
    H->>C: a named person decides
  else confident and clean
    W->>C: run completed, sealed
  end
```

---

## What is in this repository

| | |
|---|---|
| **[`app/`](app/)** | The platform. One Node process, no build step — `src/`, `public/`, `test/`, `scripts/`, `config/`, `deploy/`. |
| **[`docs/`](docs/)** | [Install and run](docs/INSTALL.md), [what is known to be missing](docs/NEXT.md), and the map as a drawing. |
| **[`docs/blueprint/`](docs/blueprint/)** | The eleven documents the platform was designed from: the operating model, the technical design, the agent roles, the financials, the risk review. |
| `Start-AlphaCore.bat` | Double-click on Windows. Checks the Node version, installs on first run, opens the browser. |

The blueprint came first and the platform was built from it, so the two disagree
in places — where they do, **the platform is what is true**: its numbers are
measured from the code by `npm run readme:check`, and the documents are a record
of what was intended.

## Quick start

```bash
cd app
npm install
npm start          # http://localhost:8484
```

The platform lives in **`app/`**; the repository root holds this document, the
licence, and **[`docs/`](docs/)** — the install guide, and the eleven-part
[blueprint](docs/blueprint/) the whole thing was designed from. That is what the
first line is for.

On Windows, double-click **`Start-AlphaCore.bat`** — it checks the Node
version, installs on first run, and opens the browser.

Requires **Node ≥ 22.5**. Not negotiable: the database layer is `node:sqlite`,
which does not exist below 22.5.

### First run

The first time the server starts against an empty database it creates one
account and prints it, **once**:

```
──────────────────────────────────────────────────────────
  First run. The owner account has been created.

    username   owner
    password   78jv-n9n7-azvr-68dx

  This is shown once and is not stored anywhere in readable form.
  You will be asked to change it the moment you sign in.
──────────────────────────────────────────────────────────
```

Lowercase letters and digits in groups of four, with `i`, `l`, `o`, `0` and `1`
left out — because the screen it is read from and the screen it is typed into
are often not the same one.

Until that password is replaced, the account can do exactly two things: look at
itself, and choose a new one. **Enforced in the server**, not asked for on
screen — a prompt the client can skip is not a requirement.

Missed the line? You are not locked out:

```bash
npm run reset-password            # the owner account
npm run reset-password -- alice   # somebody else
```

It issues a new password, prints it once, ends every open session for that
account, and writes the reset to the audit chain. It requires filesystem access
to the database — the same access needed to delete it — so it grants nobody
anything they did not already have.

### Going live

Out of the box: **mock mode**. Every model call returns a deterministic stub,
nothing leaves the machine, nothing costs anything. The header says `MOCK MODE`
so you are never in doubt.

1. **A Claude Pro or Max subscription, no key** — on the machine the server runs
   on, sign Claude Code in once (`claude auth login`, as the user the service
   runs as) and switch the provider on with `CLAUDE_CLI_ENABLED=true`. It stands
   first in every tier, costs nothing per call, and is metered only against the
   plan's own windows. When a window is spent, the chain moves on to whatever
   comes next — a key if one is set, the local model if not — and the serving
   model is recorded on every run.
2. **Settings → AI providers** — or paste a key. Encrypted at rest with
   AES-256-GCM, never echoed back; the page shows the last four characters.
3. **Test connectivity** — one small real call, and you see what came back.
4. **Budgets → company cap** — money is reserved before a model is called.
5. **World → Live data → Switch on** — public services start being read through
   the gate. Off until a person does this; pages read only what is kept.
6. **World → Connectors** — each starts fenced by an allowlist.
7. **Settings → This company** — your company's name replaces `this company` in
   every system prompt, investor update and generated document. The first-run
   journey asks for it, with the country and the currency, the first time an
   owner signs in.

Full instructions, backups, upgrades and the runbook: **[docs/INSTALL.md](docs/INSTALL.md)**.

---

## On a phone

The console is built for a phone as much as a desktop.

<table>
<tr>
<td width="33%"><img src="docs/screenshots/phone-home.webp" alt="The home page on a phone: the greeting, what waits for a decision, the capture button and the globe, with a bottom bar of home, waiting, search and menu"></td>
<td width="33%"><img src="docs/screenshots/phone-radar-ar.webp" alt="The horizon radar on a phone, in Arabic, right to left"></td>
<td>

- Below 860px the sidebar slides in as a **drawer**, opening on the division
  you are already standing in.
- A **bar of four thumb-sized targets** takes the bottom of the screen —
  home, what is waiting, search and the menu — carrying the waiting-on-you
  count.

</td>
</tr>
</table>

- **Tables scroll inside their own box** instead of pushing the page sideways.
- The layout keeps clear of the notch and the home indicator.

A phone cannot reach `localhost`, so the server prints this machine's address on
the network when it starts:

```
AlphaCore running on http://localhost:8484
  on this network:  http://192.168.0.193:8484
```

**Installing to a home screen** — it is a progressive web app: an icon, no
address bar, its own entry in the app switcher, and it opens without waiting for
the network. Android/Chrome offers *Install app*; iOS/Safari, Share → *Add to
Home Screen*. This needs **HTTPS**: browsers only treat `localhost` as a secure
origin over plain `http`, so over a LAN address the layout works but it stays a
browser tab. Put Caddy or a tunnel in front and both come back.

**Offline**, the shell opens and says in your own language that it cannot reach
the company — rather than a browser error page implying the app is broken.
Nothing under `/api` is ever cached: a stale approval queue looks exactly like
the truth, which is worse than an error.

The icons are drawn by `scripts/make-icons.mjs`, which writes the PNG bytes
itself — deflate, CRC, coverage antialiasing — rather than adding an image
library to a project whose whole point is that it has none.

---

## The company at a glance

```mermaid
flowchart TD
  CORE(("◆ HARMONY<br/>orchestrator +<br/>audit chain"))
  ENGINE["ENGINE · 14<br/>requests · agents · runs<br/>pipelines · providers"] --> CORE
  WORLD["THE WORLD · 13<br/>integrations · the gate · vault<br/>web · browser · MCP · queue"] --> CORE
  BUILD["BUILD · 21<br/>system design · products<br/>projects · releases · packages"] --> CORE
  DECIDE["DECIDE · 10<br/>human gate · decisions · budgets<br/>risks · evals · shadow company"] --> CORE
  DATA["DATA · 16<br/>intelligence · segments · datasets<br/>archive · knowledge graph · deep search"] --> CORE
  MARKETING["MARKETING · 23<br/>brand · content · design · SEO<br/>paid · lifecycle · events · press"] --> CORE
  COMMERCE["COMMERCE · 10<br/>pricing · sales · customers<br/>success · revenue loop"] --> CORE
  CAPITAL["CAPITAL · 24<br/>finance · reports · FinOps · treasury<br/>money desk · ledger · bookkeeping · unit economics"] --> CORE
  OPERATE["OPERATE · 25<br/>incidents · support · assets<br/>legal · contact centre"] --> CORE
  TALENT["TALENT · 28<br/>people · recruiting · academy<br/>memory · the floor · skills"] --> CORE
  TRUST["TRUST · 15<br/>SOC · compliance · sustainability<br/>provenance · red team"] --> CORE
  EXEC["EXECUTIVE · 11<br/>board · investor relations<br/>comms · operating rhythm"] --> CORE
  GOVERN["GOVERN · 24<br/>constitution · oversight · audit · standing orders<br/>watchtower · time machine · backups"] --> CORE
  classDef c1 fill:#c0563a,color:#f2f0ea,stroke:none
  classDef c2 fill:#b78bff,color:#14100c,stroke:none
  classDef c3 fill:#5ec3c9,color:#14100c,stroke:none
  classDef c4 fill:#78bf6d,color:#14100c,stroke:none
  classDef c5 fill:#ff5fa2,color:#14100c,stroke:none
  classDef c6 fill:#e5533d,color:#14100c,stroke:none
  classDef c7 fill:#e8c547,color:#14100c,stroke:none
  classDef c8 fill:#ffb020,color:#14100c,stroke:none
  classDef c9 fill:#4f9cf0,color:#14100c,stroke:none
  classDef c10 fill:#e07bd2,color:#14100c,stroke:none
  classDef c11 fill:#d8d8d8,color:#14100c,stroke:none
  classDef c12 fill:#948b7d,color:#14100c,stroke:none
  classDef c13 fill:#2fd6a8,color:#14100c,stroke:none
  classDef core fill:#1d1812,color:#e0714f,stroke:#e0714f,stroke-width:2px
  class ENGINE c1
  class BUILD c2
  class DECIDE c3
  class DATA c4
  class MARKETING c5
  class COMMERCE c6
  class CAPITAL c7
  class OPERATE c8
  class TALENT c9
  class TRUST c10
  class EXEC c11
  class GOVERN c12
  class WORLD c13
  class CORE core
```

Every department declares what it hands to, reviews for, audits, and remembers.
Those declarations are data, not decoration: **669 relationships** that the map
draws, the trace walks hop by hop, and the launch audit checks. A department
joined to nothing is a finding, not a diagram problem.

## How work moves through the company

```mermaid
flowchart LR
  REQ([Request desk]) --> ENG[ENGINE<br/>agents pick up runs]
  ENG --> BLD[BUILD<br/>specs · pipelines · products]
  BLD --> GATE{DECIDE<br/>human gate}
  GATE -->|approved| MKT[MARKETING + DATA<br/>content · intel · designs]
  GATE -->|sent back| ENG
  MKT --> COM[COMMERCE + CAPITAL<br/>deals · customers · ledger]
  COM --> OPS[OPERATE + TALENT<br/>support · incidents · training]
  OPS --> GOV[GOVERN<br/>the chain seals everything]
  TRUST[TRUST · the SOC watches every hop] -.-> ENG
  TRUST -.-> GATE
  TRUST -.-> COM
  WORLD[[THE WORLD · one gate out]] -.-> MKT
  WORLD -.-> COM
  style GATE fill:#5ec3c9,color:#14100c
  style GOV fill:#948b7d,color:#14100c
  style TRUST fill:#e07bd2,color:#14100c
  style WORLD fill:#2fd6a8,color:#14100c
```

---

## The map

The overview is a **living circuit board**, and it draws the *whole* company on
one screen — both cores and the seam between them. On the left the AI core: a
dense centre of the orchestrator and the chain, with a tree for every district
growing out of it. On the right the enterprise core as its own constellation.
Between them, one dotted line per **tunnel**.

Every leaf is a department and every tunnel is a declared relationship, drawn
from the same catalogue the router uses and the connectivity audit checks —
never a picture that can drift from the code. **Nothing is drawn that the data
does not have**: a diagram able to show a relationship nobody declared is a
diagram that eventually will.

- **Point** at a district to bring up its colour · **click** to go inside
- **Right-click** any department for everything it touches
- **Trace flow** walks the graph hop by hop, showing how work actually moves
- **Drag / wheel** pans and zooms; the zoom level is remembered
- Edges are typed and drawn differently: hand-off, sent back to improve,
  independent peer review, audit verdict, stops for a human, memory kept

**Three lenses turn it from a diagram into a console.** The map has always shown
what *exists*, which is the right thing on the first day and the wrong thing
every morning afterwards, when the questions are all about today:

| | |
|---|---|
| **Waiting on a person** | everything that has stopped and needs a signature — a gated run, an unposted entry, an overtime claim, a held browser step |
| **Failing** | what went wrong and stayed wrong: dead work, failed runs, open red-team findings |
| **Moved today** | what actually happened, attributed through the same subject→section map the activity feed uses, so the map and the feed cannot disagree |

Choosing one dims the whole company and lights only the departments the answer
is in, with the count on each. There is a live search beside them that does the
same for a name. **Every lens is a declared query against a real table**, and a
department with no counter stays *unlit rather than shown as zero* — the two look
identical on a screen and mean opposite things.

`GET /api/map` returns the whole thing — both cores, departments, edges, tunnels,
connectivity audit and live flow counts — as JSON. `GET /api/map/state` returns
what the lenses light up.

---

## The company — 13 divisions, 234 departments

<details open>
<summary><b>ENGINE · 14</b> — the workforce and the work</summary>

**Request desk** · **Agents** · **Workforce** · **Run queue** · **Pipelines** ·
**Providers** · **Artifacts** · **Capacity** · **Workstreams** · **Model chains**

Where work is asked for and carried out. 64 AI employees seeded from
`config/agents.json`, each with a mission, a tier, a sensitivity class and a
human owner — and more than that in any company that has been running a while,
because recruiting hires its own. Runs are leased, attempted, retried with
backoff, and shelved honestly when they never succeed. Runs left `running` by a process that died are
reclaimed to the queue at boot and recorded.
</details>

<details>
<summary><b>BUILD · 21</b> — specifications, products, and shipping</summary>

**System design** · **Infrastructure** · **Products** · **Journeys** ·
**Projects** · **Tasks** · **The Lab** · **Releases** · **Sprints (Scrum)** ·
**Department packages**

Blueprints advance stage by stage into complete document packages on disk.
Journeys move customers through defined arcs. Sprints carry points and velocity.
Department packages install and uninstall whole departments from a manifest.
</details>

<details>
<summary><b>DECIDE · 10</b> — where a person is required</summary>

**Human gate** · **The desk** · **Decisions** · **Budgets** · **Risks** · **Quality** ·
**Evals** · **PMO gates** · **AI Auditor** · **Shadow company**

The decision registry with evidence and verification. Reservation-first budgets:
money is held before the call, settled after, released on failure. A mini-tribunal
of advocate, critic, judge, validator and red team. The **shadow company** forks
the whole database and runs a scenario against the copy, so a strategy can be
tried without touching the real one.
</details>

<details>
<summary><b>DATA · 16</b> — what the company knows, and how it finds out</summary>

**Intelligence** · **Segments** · **Datasets** · **Archive** · **Knowledge** ·
**Insights** · **Knowledge graph** · **Recall** · **Deep search**

Multi-round intelligence collection that proposes organisations, then harvests
their real details from their own websites — and never invents an email, a phone
number or an address. The knowledge graph builds nodes and typed edges from real
rows and answers "what do we know about X" within N hops.
</details>

<details>
<summary><b>MARKETING · 23</b> — a complete district</summary>

**Localization** · **Social media** · **Content studio** · **Design studio** ·
**Marketing** · **Market watch** · **Marketing department** · **Brand studio** ·
**Personas** · **Positioning** · **Search** · **Paid media** · **Lifecycle email** ·
**Editorial calendar** · **Events** · **Press & media** · **Community** ·
**Attribution** · **Landing pages** · **Marketing operations** · **Growth**

The largest district: strategy (personas, positioning, brand), production
(content, design, localization, landing pages), distribution (social, search,
paid, lifecycle, events, press, community), and measurement (attribution, market
watch, marketing operations) — each wired to the others and outward to commerce,
data and the gate.
</details>

<details>
<summary><b>COMMERCE · 10</b> — money coming in</summary>

**Pricing** · **Customer success** · **Sales** · **Customers** · **Relations** ·
**Procurement** · **Revenue loop** · **Partnerships**

The revenue loop runs a name on a list to money in the account: source, approach,
meeting, proposal, invoice, deliver. Every hop that touches somebody outside goes
through the gate. The two that cannot be undone — agreeing, and taking money —
stop for a person.
</details>

<details>
<summary><b>CAPITAL · 24</b> — the books, money going out, and money held</summary>

**Finance** · **Financial reports** · **Ledger** · **Bookkeeping** ·
**Unit economics** · **FinOps** · **Treasury (crypto)** · **Money desk** · **Tax**

Real double-entry books, not computed summaries. P&L, runway and spend
efficiency sit on top of them. The treasury is **watch-only**: the platform never
holds a private key, seed phrase or mnemonic. Payouts are signed outside it, and
resolving one requires a signed-in human that no autonomy path can reach.
</details>

<details>
<summary><b>OPERATE · 25</b> — keeping the lights on</summary>

**Incidents** · **Support** · **Dead work** · **Continuity** · **Assets** ·
**Legal** · **Vendors** · **Objectives** · **Contact centre** · **Deliverability** ·
**Intellectual property** · **Help centre** · **Status & SLA**

Incidents demand postmortems. Support drafts replies and graduates an agent to
sending unedited only after a hundred sent at ninety-five per cent unedited —
and recalls it below ninety. The contact centre handles real telephony:
messages, calls, voicemail and carrier webhooks verified by signature.
</details>

<details>
<summary><b>TALENT · 28</b> — the workforce grows itself</summary>

**People** · **Org & personas** · **The society** · **Disputes** ·
**Enablement** · **Recruiting** · **Academy** · **Agent memory** ·
**The floor (chat)** · **Skill market**

Recruiting opens a role, drafts a spec, and hires a new AI employee into the
org. The academy trains it. Agent memory keeps episodes, grades them, and writes
playbooks that are recalled into later prompts. The floor is a live chat room
where employees and humans talk. The skill market proposes, tests and adopts new
capabilities.
</details>

<details>
<summary><b>TRUST · 15</b> — the company checking itself</summary>

**Security (SOC)** · **Compliance** · **Sustainability** · **Provenance** ·
**Red team** · **Erasure** · **Privacy & DPO** · **Trust centre**

Provenance issues **Ed25519 receipts** over canonically serialised content that
anyone can verify without this platform. The red team attacks the company on a
schedule — prompt injection, secret exfiltration, unscoped egress, bulk contact,
money without a person, audit tampering, vault read-back, SSRF — and an open
finding is a blocker.
</details>

<details>
<summary><b>EXECUTIVE · 11</b> — the long view</summary>

**Board room** · **Investor relations** · **Internal comms** ·
**Operating rhythm**

Board packs, monthly investor updates built from live numbers with no invented
facts, internal announcements, and the rhythm that runs the day.
</details>

<details>
<summary><b>GOVERN · 24</b> — the rules and the record</summary>

**Harmony** · **Autopilot** · **Governance** · **Oversight** · **Scorecard** ·
**Standing orders** · **Users & roles** · **Roles** · **Settings** ·
**Audit chain** · **Anchors** · **The constitution** · **Time machine** ·
**Watchtower** · **Instruments** · **Backups** · **Data governance**

The constitution is enforced by machine at the gate, not written on a poster.
The time machine snapshots the company and replays it: stand at any past moment
and see what was true. The audit chain is append-only at the database level and
verifiable from the header.
</details>

<details>
<summary><b>THE WORLD · 13</b> — everything outside this machine</summary>

**Integrations** · **The gate** · **The vault** · **The open web** ·
**The browser** · **MCP** · **The queue** · **Companies** · **API keys** ·
**Webhooks**

One door out, and everything that guards it. The browser lives here rather than
with the tools, because an employee clicking buttons on somebody else's website
is the company reaching outside, whatever it happens to be clicking.
</details>

---

## Two cores, one company

Most of this README describes the **AI core**: the workforce, the queue, the
router, the gate — the half that thinks and acts. There is a second half, and it
exists because those two jobs want opposite things from a database.

| | **AI core** | **Enterprise core** |
|---|---|---|
| Job | thinks and acts | records what is true |
| Optimised for | throughput, retries, being wrong cheaply | being right, and provable years later |
| A bad write is | a run to redo | a payslip somebody was paid on |
| Identity | an agent id, minted freely | a person, and a person is not an agent |

Mixing them is the failure the split exists to prevent. An HR record and a run
queue under one heading because both involve *people*; a salary in the same
table as a token cost because both are *money*. So the galaxies are kept apart
in the data, in the permissions, in the navigation and on the map — and the only
way across is a declared tunnel.

**The menu is the split, not a description of it.** The console shows one core at
a time, with a switch above the rail. The AI core keeps its eight surfaces; the
enterprise core has its own five. Open a payroll screen from a search result and
the rail follows you across rather than leaving you looking at the other galaxy.

### The enterprise core

Sixteen departments behind five doors, on a schema that is deliberately
different from Core 1's: **STRICT tables**, so a bad write is refused by the
storage engine rather than by discipline.

<details open>
<summary><b>PEOPLE & HR</b> — who works here</summary>

**Employees** · **Organisation** · **People lifecycle**

`hr_person` is the root, and employment and a login are things a person may or
may not have, in any combination — the contractor with no account, the founder
with an account and no employment record, the employee who is both. **An AI
agent is barred from every human slot twice over**: STRICT typing refuses an
agent's TEXT id in an INTEGER person column at the storage engine, and a trigger
refuses a person row created as a proxy under an agent's name. Six routes were
tried and six refused, with a real person as the control.

</details>

<details>
<summary><b>TIME & ATTENDANCE</b> — who was here, and what was agreed</summary>

**Attendance & leave** · **Shifts & overtime** · **Joining & leaving**

Leave has policies, balances and an approval that is somebody else's. Shifts are
**dated assignments rather than a property of a person**, so last February is
still judged against the roster that was in force last February — overwriting
would quietly rewrite whether somebody was late.

And the line that makes it a feature rather than a clock: **minutes past the end
of a shift are not overtime**. Somebody who stays an hour because the traffic is
bad has not earned an hour's pay, and a system that pays it teaches everybody to
leave late. Extra minutes are recorded, wait for approval, and **nobody signs off
their own**. Somebody on no roster reports *null* rather than zero — a zero would
put them in the on-time column of every report.

Joining and leaving are checklists generated from a template, with an owner and
a due day on each step. Steps that cost money or open a door are marked
**critical**: skippable when they genuinely do not apply, never silently, always
with a name and a reason on them.

</details>

<details>
<summary><b>PAYROLL & SPENDING</b> — what people are paid, and what was bought</summary>

**Finance ops** · **Pay rules** · **Custody** · **Procurement**

Expenses, cost centres, loans, and a payroll run that drafts, waits for a
signature and closes. **`base_salary` is sealed**, which is why no aggregate over
salaries can be computed in SQL — payroll totals are summed in the process after
opening each one, and that is worth knowing before designing around it.

**Pay rules** turn what used to be a named zero into a computation. The slip
carried `taxes = 0; contributions = 0` with an honest comment saying
jurisdiction-specific; that was right as a comment and wrong to ship, because a
zero *looks computed* and somebody eventually pays against it. A company declares
its own rules — flat or banded, on gross, basic or taxable, paid by employee or
employer — **each with a stated basis**, because a deduction nobody can cite is
one the employee may dispute and the company cannot defend. Bands tax only their
own slice, which is the single most common progressive-tax bug and always
overcharges the person who just crossed a threshold. With nothing declared, tax
is reported **unknown, never zero**. End of service is counted in calendar years
rather than by dividing days by 365.25 — an anniversary is a date, and 7.0011
years on a slip invites an argument about the decimal.

**Custody** answers the question the asset register never could: not what the
company owns, but **who is holding it**. One item cannot be in two hands. A
return is signed by somebody other than the holder, or "I gave it back" and the
record saying so are the same act. And nobody is recorded as having left while
still holding things — checked against the register rather than against a tick
box, because a tick box records that somebody *said* so.

</details>

<details>
<summary><b>DOCUMENTS & RECORDS</b> — what is written down, and how long it is kept</summary>

**Documents** · **Files** · **Records & retention** · **Meetings**

Documents are versioned, classified, and **sealed per subject** where they are
about a person: a restricted document about somebody has every version under
that person's key.

**Files** closed the gap the documents module was deferred over. The reason is
worth quoting: *"a file path in a sealed column is a pointer to unsealed bytes."*
Sealing the path protects nothing — the bytes sit on disk in the clear and
survive the erasure that was meant to destroy them. So **the bytes are sealed**,
under the same per-subject key as the salary beside them, through the same
audited path rather than a second AES implementation to get wrong. An executable
is refused by extension *and* by its first bytes, so renaming it changes nothing.
A file that could not be sealed is not stored at all.

**Records & retention** is the half of archiving that is not storage: how long
each kind of record is kept, on whose authority, and what happens at the end. A
basis is required, because a retention period nobody can cite is a guess with a
number on it.

And the conflict most systems resolve silently in one of two wrong directions —
**a legal hold against the right to erasure**. Destroying evidence, or ignoring
the request and never saying so, are both decisions made by an absence of code.
Here the erasure is *refused with 409, naming the matter*, saying the request
stands and will be carried out when the hold lifts — and **the refusal goes on
the chain**, so a lawful refusal is provable years later by both sides.

</details>

<details>
<summary><b>THE SEAM</b> — the map of both cores, and everything that crosses</summary>

**The two galaxies** · **The bridges**

</details>

### The bridges

**Every call from Core 1 into Core 2 passes the egress gate.** Being in the same
process buys no trust: the AI core reaches the enterprise core through a named
connector with scopes and a quota, exactly as it reaches Gmail.

Six commands are gated **categorically** — a granted scope does not clear them,
`force: true` does not clear them, and a zero-value change is held exactly as a
million-dollar one is, so it is demonstrably not the value ceiling doing the
work. Terminating somebody and approving a payroll run are not things an agent
does because its budget happened to allow it.

One thing said plainly rather than buried: **`enterprise-core` is armed live,
not dry.** Every other connector proves itself in dry-run first; a dry-run
internal connector would execute nothing and make the enterprise core unusable.
The gate, the scopes and the human gates all still apply — the *convention* does
not, and it is the connector with access to salaries.

---

## The engine room

### The router

Ten real providers plus a deterministic mock: **anthropic**,
**claude-subscription** (your Claude Code CLI, no API key), **openai**,
**deepseek**, **google**, **openrouter**, **groq**, **together**, **ollama**
(local), and **mock**.

Agents declare a *tier*, not a model. The router resolves a tier to a chain of
provider/model candidates and walks it until one answers. A tier with no
available provider fails loudly — "router exhausted" — rather than silently
degrading.

**Reviewers are pushed onto a different provider family than the author.** Two
instances of one model reviewing each other is not review.

**Changing a tier's chain is a decision, not an edit.** It changes every
employee on that tier at once, invisibly, until quality drops in a way nobody
attributes to it — so a candidate is proposed, canaried against the chain in
service *on the same day*, and promoted by a person who has been told what
regressed. An untested chain cannot be promoted, and a canary that proved
nothing does not count as evidence.

**Every run records what actually answered it** — provider, model, family, and
the content hash of the system prompt it was sent. Providers move what a name
points at without announcing it, and a run that cannot name its model and its
prompt is a run nobody can reproduce or account for.

### Budgets, reservation-first

```
reserve(estimate) → call the model → settle(actual)
                 ↘ failure → release
```

Money is held before the call and reconciled after. A loop that runs away hits
the cap and stops. Budget scopes are `company`, `governance`, `agent` and
`decision`, and the constraint is in the schema — not in a comment.

### The books

The finance pages used to compute summaries from operational tables. That
answers *roughly how are we doing* and cannot answer *what do we owe*, *does this
balance*, or *show me the entry behind this number* — which are the three
questions an accountant, a bank and a tax authority ask first. So there is a real
ledger underneath, and the rules are the five-hundred-year-old ones:

| | |
|---|---|
| **Every entry balances** | debits equal credits or it is not an entry. Refused, never warned about. A line cannot be both a debit and a credit, an amount cannot be negative, and one line on its own is not an entry. |
| **Posted is immutable** | corrected by a reversing entry that names what it reverses and why. The database enforces this with triggers, so it holds against anything with a connection — including a future version of this code written in a hurry. |
| **Every entry has a source** | an invoice, a payout, a model call, a person. A number nobody can trace to an event is a number nobody can defend. |
| **Periods close** | and once closed nothing may be posted into them. Reopening is recorded, with a reason and a name. |

A 22-account chart seeds on first boot using the numbering every accountant
already knows — 1 assets, 2 liabilities, 3 equity, 4 revenue, 5 expenses. Four
statements come off it: trial balance, income statement, balance sheet (with
unclosed profit folded into equity, so it balances mid-month) and cash flow.

**The books keep themselves.** Three AI employees, separated the way the job has
always been separated, because separating it is the oldest control in accounting:

- **The bookkeeper** turns events into entries every ten minutes. An invoice
  raised is revenue earned *and* money owed to us — recognised when issued, not
  when paid, because cash accounting cannot tell you what you are owed. Payment
  turns the receivable into cash: two entries, not one. Model spend is accrued
  monthly rather than per call, because forty thousand entries a month would be
  technically correct and unreadable.
- **The controller** reconciles the ledger against the operational tables and
  reports what should exist and does not. A ledger is only worth its
  reconciliation — anybody can produce books that balance internally and describe
  a different company.
- **The closer** trues up the accrual at period end and **refuses to close over a
  difference**, because a period that closes out of balance produces a balance
  sheet that does not, and somebody finds out a year later when it is expensive.

**Above `BOOKKEEPER_LIMIT_USD` an agent may only draft.** Not because agents are
bad at arithmetic — nobody, person or agent, can post an unbalanced entry — but
because an AI employee posting a fifty-thousand-dollar entry unattended is the
thing this company's whole design exists to prevent. Below the limit it posts;
above it, the entry waits with a person's name still to go on it.

Every posting names its author, and an agent is never recorded as a person.

### Deep search

A search box returns what matches the words you typed. That is a different thing
from finding out what you asked, and the gap is where most questions die: you
search a customer's name, get four rows, and never learn the contract is filed
under the parent company, the contact left in March, and the unpaid invoice is
under a different reference.

So there is a second thing next to the search box. It **hunts**:

1. asks every source at once — **every table in the database**, discovered from
   the schema rather than from a hand-maintained list, plus the knowledge graph,
   what the agents remember, the audit record and the open web
2. reads what came back and judges whether the question is *actually answered* —
   a judgement made by a model, with its reasoning kept
3. if not, derives the next queries **from what it just learned**: a name, a
   reference, a domain, a date that appeared and has not been searched. Rewording
   the original question is not a lead and wastes a round
4. repeats until found, until the round turns up no new leads, or until it hits
   the round ceiling or the cost cap

**It never stops by inventing an answer.** A hunt that fails says so: not found,
after this many rounds, across these sources, having tried these queries — with
the whole trail on the page. An honest empty result is worth more than a
confident wrong one, and this is a system where a wrong answer becomes a journal
entry or an email.

Two guardrails that are not optional. *Everywhere* stops at the secrets: sessions,
keys, vault items and users are never read, and no column holding a hash, token
or ciphertext can be the reason a row was returned. And anything the open web
returns is checked for injection **before a model reads it** — a search loop
feeds untrusted text straight to the thing deciding what to do next.

### Does the workforce earn its keep

A company employing fifty AI agents can read "what did we spend" off the finance
page and "what did we earn" off the ledger, and still cannot answer the only
question that decides anything: **which of them is worth having**.

It is answerable because the work is already traceable. A run drafted the
proposal that became the deal that became the invoice that was paid; a run
drafted the reply that closed the ticket. The chain was in the operational
tables and nobody had walked it.

One thing said plainly rather than buried, because the alternative is a number
that looks like proof and is not: **touched, not caused**. An agent that drafted
a proposal did not single-handedly earn the money — a person edited it, a founder
took the call, the customer had half decided already. So this reports *revenue an
agent's work touched*, says so in the field name, and refuses to call it ROI.

What it does say without qualification is the cost, which comes from the meter,
per run, exactly:

| | |
|---|---|
| **Cost per delivered** | always worse than cost per run, because a failure costs the same as a success and delivers nothing |
| **Wasted on failures** | the purest waste in the building, and invisible until somebody totals it |
| **Cost to serve a customer** | real work traced to them through their tickets and their deal, not an allocation by headcount — which is how you find out the biggest account is the least profitable |
| **Coverage** | whether the month's collected revenue covers the month's model spend, stated as a ratio *and* as a sentence, because a ratio alone gets misread in both directions |

An agent in two departments has its cost split rather than counted twice, or the
company appears to spend more than it does. And the whole thing is checked
against the ledger — **where the two disagree it says so** instead of quietly
preferring one.

### Standing orders

Until now everything the company did was either something a person had just
asked for, or something hardcoded into an interval. There was no way to say
*"from now on, every Monday, do this"* — which is most of what running a company
consists of.

A standing order is a goal in words, a schedule, an owner, a required reason, and
a record of every firing. It targets work that already exists — a hunt, a browser
session, the bookkeeper, the request desk — from a **closed list**, because an
open one would quietly turn a scheduler into a new capability.

The schedule is the boring part. What matters is that a recurring job outlives
the attention of whoever wrote it:

- **Three failures in a row and it turns itself off**, with the last error on the
  record. A job that fails silently every hour for a month is worse than no job:
  the dashboard stays green while the work does not happen. Resuming clears the
  count, or a single later failure would be its third.
- **It cannot outlive its allowance.** A per-firing cap and a lifetime cap, and
  when the lifetime is gone it pauses and says so.
- **It inherits every gate.** A browsing order still stops at the click that
  commits; a bookkeeping order still drafts rather than posts above the limit. A
  standing order is a **schedule, not an authority** — nothing it can do could
  not have been done by hand by its owner.
- **The reason is required and kept.** Not paperwork: an order nobody can explain
  in six months is an order nobody dares to delete, and those accumulate until
  the list is useless.
- Three fire per tick, not everything at once. Ten orders each able to start a
  model chain is a way to spend a month's budget in a minute.

### Who can actually be forgotten

A review made a point worth keeping in the document: *"the customer's name is
not an identifier" is not accurate* — a name on its own identifies somebody often
enough that every serious data-protection regime treats it as personal. Two
things were wrong here, and both are measurable rather than arguable.

**Customers were reachable by no route at all.** A person who bought something
could not be forgotten, because the erasure walk did not look at that table.
It does now — matched on the name, carrying the company and the notes, because
a note about somebody is about them. Matched rather than sealed at write: that
column is a join key half the reports group by, and it is a company name as
often as a person's. That is the Tier A / Tier B split doing its job, not an
exception to it.

**Erasing somebody left their name behind.** `hr_person.display_name` was not
carried, so a person could be erased and still be named on their own row. It goes
with them now.

**And the sweep would not have caught either**, because the column-name matcher
deliberately omitted names — for a good reason that produced a bad result. There
are 101 name-shaped columns in this schema and most of them are products and
assets, so calling them all personal would give a hundred false positives and an
inventory nobody reads. The way out was not a longer hand-maintained list:
**eighteen tables already carry `subject_ref`**, which is the schema saying *this
table is about people*. A name-shaped column is personal when the table it sits
in is, and that is read from the schema.

The honest effect of fixing it was to make the number worse before it got
better — the gap went from 6 to 10 as names became visible, then to **8** as
customers and names became reachable. The launch audit reports the remaining
eight by name, and blocks outright on the one that is never acceptable: a column
**sealed at write that erasure cannot reach**, which is data encrypted under a
key nobody will ever destroy.

Three of the eight are IP addresses in the session and login tables. They are
personal data under most regimes and unreachable by design, because they are how
a break-in is investigated. That is a decision somebody should make and record
rather than one made by not looking, which is why they are named.

### One act, or neither

The constitution says every consequential act is written to the chain *before it
happens*. That was not quite true, and nothing was hiding it: a handler mutated a
table and then wrote the record, so a chain write that failed left the act done
and unrecorded — the single outcome this design exists to prevent. Nothing
swallowed the error. There was simply **nothing holding the two together**.

Now there is. A write and its chain entry share one transaction, so a record that
cannot be written takes the act with it. It nests, because a route already inside
a transaction must not commit it early, and it **refuses an async function**
rather than silently providing no atomicity — a transaction spanning an `await`
would let another request interleave between the mutation and the commit, and
calling that a transaction would be a comment.

Which is the honest limit: a handler that awaits a model or a network call
cannot be wrapped. So they are **counted and named** rather than treated as if
they were. `GET /api/atomicity` reports both — currently **727 of 817 write
routes are atomic**, and the ninety that are not are listed by route.

The rule was `severity: warn`, which was the wrong weight for the promise the
whole system rests on. It is `deny` now, and it says that the enforcement is the
storage engine rather than a predicate in the gate — because a rule claiming a
check that lives somewhere else is how the last one came to be wrong.

### The audit chain

Every consequential act is one row:

```
entry = { occurred_at, actor_type, actor_id, action, subject_type, subject_id, payload }
hash  = SHA-256(canonical(entry) + previous_hash)
```

- Canonical serialisation: sorted keys, no whitespace variance
- `UPDATE` and `DELETE` on `audit_log` are refused by **SQL triggers**, not by
  convention
- `verifyChain()` recomputes the whole chain and names the exact entry that
  broke
- The header carries a live badge; the launch audit and both proofs check it

The actor is injected server-side. A client can ask for an action; it cannot
claim to be someone. Autonomy records itself as `system:autonomy` and never
as a human who did not act.

### The workforce

64 employees seeded from `config/agents.json`, each with a system prompt that
resolves `{{company}}` to your company's name. That is the starting roster, not
a ceiling: recruiting opens roles and hires into the org, so a company that has
been running for a while has more employees than this file describes, and the
number on your own Workforce page is the honest one.

Personas add voice; memory adds recall. Runs carry attempts, leases, token
counts and cost. Pipelines chain runs into multi-stage work with gates between
stages.

---

## Build and run

The company writes, ships and watches its own software. Six departments, one
door in the sidebar (**Build & run**) plus one under People:

| Department | What you can do there |
|---|---|
| **Software factory** `#/forge` | Start a real repository from a template (Node.js API, full-stack app, Python API, static site, blank). Edit files in the browser, run build tools in a terminal, preview the app through the console, see the git history, push to GitHub, download a release package. |
| **Websites** `#/sites` | A complete business website from a few answers, in English or Arabic (right to left), in one of five styles. No model is needed to generate it; a copywriter can rewrite the words and an engineer can take changes in plain language. |
| **Servers** `#/servers` | Add a VPS by address and SSH key, or this machine itself. Vital signs every five minutes (CPU, memory, disk, load, failed services, containers, busiest processes), systemd services with logs and start/stop/restart, a terminal, one-click provisioning (hardening, Node.js, Python, nginx, certbot, Docker), and an AI diagnosis of what is wrong. |
| **Deployments** `#/deploys` | Put a project on a server and keep it there: Node.js or Python under systemd, static files under nginx, or a Docker container. nginx and Let's Encrypt are set up for you. Every release unpacks into its own folder and only then goes live, so a failed release leaves the previous one serving and a rollback is instant. |
| **Monitoring** `#/monitors` | HTTP, TCP and server checks with a 24-hour strip, uptime and p95 latency, certificate expiry, and thresholds. Two failures in a row mark a check down, notify you and open an incident; recovery is noted on the same incident. Every deployed site is watched without anybody asking. |
| **Workforce command** `#/crew` | The AI directs the work of human staff. A program-manager agent reads the roster and everyone's load and drafts who does what by when; a person dispatches it (or an owner switches dispatch to the AI). People accept, progress, flag blockers and submit; a reviewer agent writes evidence about the work; anything slipping is nudged, then escalated. Every employee has their own list at `#/mywork` with a daily check-in. |

The same rule runs through all six as through the rest of the company: **an
agent may prepare, a person decides.**

- An engineer's change is a proposal of whole files. Nothing is written until a
  person applies it, unless a person has put that project on autopilot. Either
  way it is committed with both names on it.
- A command an AI employee wants to run on a server, or a release it wants to
  put into production, waits in the approvals inbox for a person. People run
  their own commands at once — they are already a named human acting.
- The AI plans and follows up on people's work, and writes evidence about the
  work. It never rates a person, changes pay or ends an employment; those stay
  categorically human in the enterprise core.
- The factory's terminal runs only build tools (node, npm, git, python,
  docker…), never through a shell on Linux. An SSH key is sealed in the vault
  and touches the disk only for the length of one connection.

Everything lands on the audit chain, and everything waiting on a person shows
up in the one inbox and in the duty bar at the top of every page.

## The console

The console is drawn around the two actors it serves, and colour carries one
meaning each: **cyan is the machines** — an agent, a run, anything the AI is
doing — and **amber is people**: anything waiting on a human, any human act.
Under the masthead, on every page, two lanes say it in a line: **MACHINES** —
what is running, queued, and what today cost — and **PEOPLE** — how many things
wait on a person, with the way to decide them.

- **Home is a command deck** (see [the bridge](#the-bridge)): the brief written
  from the record, the globe, the live-data strip, the health index, the next
  mission. The deck is mounted once; a poll re-renders only what changed, so
  nothing on it jumps every few seconds.
- **The Company map** opens on the workforce map, with the departments and the
  dashboards beside it.
- **The sidebar** is grouped by what you are trying to do, AI core above,
  enterprise core below; every department is one click from anywhere, new ones
  are marked, and the sidebar folds to icons.
- **Ctrl K** jumps to any department or action, or asks the company a question.
  **N** captures a thought from anywhere, **g** and a letter goes somewhere
  (`g a` the map, `g g` the globe, `g w` what waits), **F** pins a page, **?**
  lists every key, **Shift W** turns the console into a wall screen.
- **Motion has a reason or it does not run.** Pages enter on a navigation, not
  on a poll; reveals happen as you scroll; and `prefers-reduced-motion` turns
  all of it off.
- Light and dark follow the operating system until you choose; English and
  Arabic are both first-class, right to left included.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/home-light.webp" alt="The command deck in the light theme"></td>
<td width="50%"><img src="docs/screenshots/home-ar.webp" alt="The command deck in Arabic, right to left"></td>
</tr>
</table>

## The outside world

Nothing reaches outside this machine except through one gate, in this order:

```
scope → allowlist → quota → constitution → value ceiling → dry-run
```

- The **intent is written to the chain before the call**, so a blocked attempt
  leaves a record too
- **Failure closed**: if a rule cannot be evaluated, the call does not happen
- A new connector starts in **dry-run** — it runs the whole path and sends
  nothing, so you can watch what it *would* do
- Every verdict, allowed or refused, lands on the egress log with the rule that
  decided it
- **The browser is on it too.** A click that submits, signs up, buys or sends is
  the capability `web.commit`, held categorically — a zero-value signup waits
  exactly as a purchase does, so it is demonstrably not the value ceiling doing
  the work. The browser classifies the act, because it is the only thing that
  can read the button; the gate decides whether it happens

### Connectors

Nine built in — **gmail**, **gcalendar**, **github**, **slack**, **telegram**,
**x**, **linkedin**, **stripe**, **notion** — plus a generic **HTTP driver**
that turns any REST API into a connector from a config block: base URL, auth
placement, and named operations.

Credentials live in the **vault**: AES-256-GCM at rest, with the master key in
`data/master.key`, deliberately outside the database. The plaintext leaves only
for the connector making the call. Listings show the last four characters and
nothing else. OAuth flows verify state and refresh expiring tokens on the queue.

### The browser the employees drive

Reading a page is not using the web. The price is behind a form, the document is
behind a login, and the thing you need is three clicks past a dropdown that only
exists after JavaScript runs. An employee that can only read is an employee you
have to do the clicking for.

So there is a real browser, and an agent is given a goal in words. Each step is
the three moves a person makes without noticing:

> **It attaches to a browser; it does not ship one.** The platform drives Chrome
> over the DevTools protocol on `127.0.0.1:9333`, and with nothing listening
> there the page says *no browser attached* — which is true, and reads like a
> fault. Start one and it works:
>
> ```bash
> google-chrome --headless=new --remote-debugging-port=9333 about:blank
> ```
>
> On a server, run it as a service under its own unprivileged user — as root it
> needs `--no-sandbox`, which removes the thing standing between a hostile page
> and the machine. `deploy/alphacore-browser.service` is that unit: headless,
> bound to localhost, memory-capped so a browser cannot starve everything else
> on the box. **The debugging port authenticates nobody** — whatever can reach it
> controls the browser completely — so it binds to `127.0.0.1` and the firewall
> refuses it from anywhere else.

| | |
|---|---|
| **look** | a screenshot, plus **every element it could actually act on, numbered**. Not the HTML — a page is forty thousand tokens of markup and about fifteen things you can click, and handing a model the markup is how it starts inventing selectors. Given a numbered list of real, visible, hit-testable elements, it can only choose one that exists. |
| **decide** | one action, with its reasoning, recorded |
| **act** | through the browser, then look again at what changed |

Everything is kept: the picture it saw, the numbered list it was choosing from,
what it picked, why, and what happened. You can watch it live in the browser
window and read the whole thing back afterwards. *"An agent did something on the
web"* is not an acceptable answer to a question about your own company.

**What stops it, by construction rather than by prompt:**

- **Anything irreversible or outward-facing waits for a person.** Submitting,
  signing up, signing in, sending, buying, publishing, deleting — the step stops
  with the screenshot attached, so whoever signs can see the button. The
  approval is for *the step that was shown*, not for the session: the next thing
  that commits stops again. An agent that can click "Buy" unattended is not a
  capability, it is an incident with a countdown.
- **The check reads Arabic too**, because a button labelled `إنشاء حساب` commits
  exactly as much as one labelled *Create account*.
- **A click inside a form with a password field is a sign-in**, whatever the
  button says — real sign-in buttons are labelled "→" and "Continue" as often as
  anything useful.
- **An action nobody thought about is treated as a write.** The same default as
  the egress gate: a verb the code does not recognise does not become an
  unreviewed capability.
- **Credentials never touch the model.** It asks for a vault entry *by name*;
  the value is fetched and typed here, and the record stores the name. The model
  never sees it, and neither does anyone reading the step log.
- **A CAPTCHA ends the session.** Not attempted, not worked around. A site that
  says it does not want machines has said so, and going around it would poison
  every other thing this company does on the web.
- **Private addresses are unreachable** — the same DNS-resolving SSRF check the
  rest of the web layer uses. A browser an agent steers is the most convincing
  SSRF tool anyone could hand it.
- **Page text is scanned for injection before the model reads it.** This is the
  one place where a hostile page gets to talk directly to the thing deciding
  what to click next.

### The open web

Fetch, search, and a real browser. Every page is kept with its hash so a claim
can be traced back to a source. Fetched text is **data, never instruction** — an
injection scanner runs over everything that comes back, in **English and
Arabic**, because a scanner that only reads one language is a hole in the shape
of the other.

**It asks before it reads.** `robots.txt` is fetched, parsed to RFC 9309 —
longest match wins, a group naming this agent beats the wildcard, `*` and `$`
behave — cached for an hour, and obeyed by the page fetch, the intelligence
crawler and the browser alike. A crawl policy one path honours and another
ignores is not a policy. A 4xx means there is no policy and everything is
allowed; a 5xx means the policy could not be read, and an unreadable policy is
not permission.

**And it says who it is.** The user-agent is a normal Chrome string with
`AlphaCore/1.0` and this install's address appended, so a site owner reading
their log knows exactly who called and where to complain. The earlier version
was a bare token, which was perfectly honest and got refused by every site that
rejects anything not shaped like a browser — the truthful agent was blocked
while a dishonest one would have been served. This is both.

**Searching is not browsing, and pointing a browser at a results page is
refused.** Every engine forbids automated reading of its results, detects it,
and escalates; and every engine offers an interface that does not mind being
called by a machine and returns cleaner data. So the browser will not load one,
and says what to do instead. There is no stealth mode here and there will not
be: the same reason a CAPTCHA ends a session. A company whose research depends
on not being recognised has built its research on a bug in somebody else's
detector.

### The queue

Durable jobs with attempts, exponential backoff, idempotency keys and a shelf
for whatever never succeeded. Everything that touches the outside runs here
rather than on a bare timer, because a call that fails halfway must be retried
rather than repeated blindly.

---

## The platform layer

### The operating rhythm

The part that makes "autonomous" true. Every tick the chief reads the situation —
queue depth, breached objectives, unpaid invoices, open incidents, budget
headroom, waiting approvals — and acts: enqueues work, chases revenue, opens
incidents, requeues stalled runs, calls for a decision. It never fabricates a
human approver; when a person is required, it stops and says so.

### Watchtower

Service objectives with targets, live values and breach state. A breach applies a
remedy — and, unlike the first version, **re-applies it on a cooldown** if the
problem persists, instead of firing once on the transition and then watching a
standing failure forever.

### Many companies

Tenancy is **by file and process**, not by a `WHERE` clause:

```bash
ALPHACORE_DB=data/northwind.db PORT=8485 npm start
```

The Companies page spawns and supervises a process per tenant, each on its own
database file and port, with usage collected centrally. Because the boundary is
the operating system's rather than a query's, a bug in one company's page cannot
read another's rows. Do not, however, put two parties who actively distrust each
other behind one machine.

### Backups

Copy the file together with its write-ahead log, fold the log into the copy, and
check the copy's chain reaches the tip before recording it — size, SHA-256,
chain tip and chain hash. A copy that stops short is refused, not recorded:
the first restore drill found that copies taken from the console, while
anything else was reading, had been missing their last minutes.

Once a month the newest copy is **drilled**: opened read-only as if the server
were gone, integrity-checked, and its chain walked to the end. With a
passphrase set, a copy is **encrypted (AES-256-GCM) before it leaves the
machine**, and [`app/scripts/decrypt-backup.mjs`](app/scripts/decrypt-backup.mjs)
opens it anywhere with Node and the passphrase — no database, no master key.
A backup you have never restored is a hope.

---

## The departments somebody asks about after the fact

Nine of these arrived because a reviewer went through the map looking for what a
real company has and this one did not. Two of them turned out to be *already
built and unreachable* — `partners` had a table, an API and an outreach drafter
with no page to stand on, and `experiments` had a table nothing exposed. The
other seven were genuinely missing, and every one of them is a place where being
missing costs money or breaks a promise.

| | |
|---|---|
| **Tax** | Not a report over the ledger — a report can say what you charged, never what you *owed*. Rates belong to a jurisdiction with a registration, a threshold and a filing date. Nothing here invents a rate: an unknown jurisdiction produces an unclassified line and a question, because a guessed VAT rate is a wrong number that looks exactly like a right one. Tax collected is credited to a liability and never to revenue — booking it as income is how a company looks profitable until the return falls due. An employee classifies and posts up to the bookkeeper's limit; **filing is a human act at any amount**. |
| **Privacy & DPO** | A different question from security, and deliberately not the same desk. The SOC asks whether somebody can take the data; this asks whether the company may hold it at all, on what basis, for how long, and who is answerable. A data flow is assessed *before* it runs, its risk derived from its own facts rather than typed by whoever wants approval, and a high-risk one cannot be waved through by an employee. Subject requests carry a statutory clock. **No identifier is stored** — only the one-way reference erasure uses, which is why answering an access request needs the person to give their address again. |
| **Intellectual property** | What the company owns that is not a thing. Kept apart from Assets because the failure mode is not wear but a renewal date nobody watched, and a trademark lost that way cannot be bought back at any price. It also lists what was shipped and never claimed. |
| **Help centre** | Documentation for the people who bought it — not the academy, which trains the workforce, and not support, which answers one person at a time. The link that makes it pay for itself is the gap: a question asked three times is one gap with a count of three, raised from real tickets without being asked. An employee drafts; a person publishes. |
| **Data governance** | What a column *is*, as a governance fact. The inventory is discovered from the schema — a hand-maintained list is stale the week after the next feature — but the classification is a judgement recorded with a name against it. Its whole purpose is one cross-check no other module can make: **a column classified as personal that the erasure walk cannot reach**, which means "a person can be forgotten" is untrue for whatever is in it. |
| **Trust centre** | What a prospect is told, with a live reading behind every claim rather than a sentence: open red-team findings, hours since the chain was last witnessed, how many people are still waiting for a privacy answer. If the number is embarrassing the honest options are to fix it or not to publish the claim — not to write a nicer sentence. |
| **Status & SLA** | What the company admits in public while it is happening, and the promise it made about how often. Posting a notice is a separate act from opening the incident, and **closing the incident does not close the notice** — somebody says "resolved" out loud, because a page that quietly goes green teaches people not to read it. An open incident with no notice is a finding. |
| **Partnerships** | Not sales. Sales asks whether they will buy; this asks whether anything actually flows through the relationship, and names the ones producing nothing — a list of logos that only grows describes a company doing better than it is. |
| **Growth** | Moving one named number on purpose. The hypothesis is required before the result exists, because deciding what counts as success afterwards is how every experiment succeeds. An experiment cannot be concluded without saying what happens next, and "inconclusive" is a first-class answer. |

One thing was deliberately **not** built: a declared relationship between Legal
and the revenue loop. A contract review that ought to happen before a deal is
agreed is a reasonable thing to want, and nothing in the code enforces it — so
there is no line on the map claiming it does. A relationship the map draws and
nothing carries out is the decoration this whole design exists to refuse.

## What a real deployment needs

The bones above are the company. These are what a deployment discovers it needs,
usually at the worst moment — each one built, and each reachable as its own
department rather than buried in Settings.

| | |
|---|---|
| **Anchors** | The chain's head witnessed by an RFC 3161 timestamping authority, outside this disk. Verifying the chain proves it agrees with *itself*, which is exactly what a rewritten record also does — anybody who owns the file can edit it and recompute every hash. This is the only check that cannot be forged locally. |
| **Erasure** | Crypto-shredding: a person's data sealed under their own key, so erasing them destroys the key while every hash still verifies. A right to be forgotten inside a record that cannot forget. It reaches the intelligence tables, support, and the contact centre — including a call transcript and the recording of somebody's voice, which are the most sensitive things here and the easiest to miss, because a recording is not equal to the phone number an erasure request names. |
| **The desk** | Everything waiting on a person, ordered by what it blocks. Batches are recorded as one act naming every item, never as a dozen entries that read like a dozen judgements. |
| **Roles** | Seven templates over the 382 permissions, with each irreversible power in exactly one of them. |
| **Model chains** | Which model does the work, and a canary that must pass — on the same day, against the chain in service — before it changes. An untested chain cannot be promoted, and an inconclusive canary does not count as evidence. |
| **Recall** | Local embeddings via ollama, so search finds "the tool that reads receipts" from "invoice OCR platform" — trigrams score that pair at 0.000. Nothing leaves the machine. |
| **Deliverability** | DKIM signing, and a preflight that reads live DNS to say what a receiver would conclude. Plus whether a call may lawfully be recorded, by jurisdiction. |
| **Instruments** | Prometheus at `/metrics`, retention that never touches the chain, and the event-loop lag that explains "the server was down" when the process never stopped. |

Also: **Web Push**, so an approval reaches somebody who is not looking at a tab —
the company's throughput is bounded by how fast a human answers a gate. **TOTP,
rate limiting and lockout** on sign-in. **Master key rotation** and a KMS door.
**A graceful drain** on SIGTERM. **Offsite backups** with write-ahead-log
archiving. And **paper trading**: real reads against real APIs, nothing sent —
the setting between "the plumbing works" and "the economics work".

## Its own model, its own judgement, its own paperwork

Everything above runs on any provider. These parts are what let a company run
on a small server of its own, with nothing it reads leaving the machine — and
what a large company's second and third lines of defence expect to find.

### The company's own model

| | |
|---|---|
| **Local, then nothing else** | Ollama, or the **built-in engine**: AlphaCore downloads llama.cpp and GGUF models itself and runs the model as a supervised child process on `127.0.0.1`. *Local-first* asks it before any hosted provider; *local-only* switches every hosted provider off without deleting a key. |
| **A two-core server is enough** | One answer at a time through a shared queue, prompts fitted to the context window, the model at a lower CPU weight than the console. [`app/deploy/vps/install.sh`](app/deploy/vps/install.sh) sets up a 2 vCPU / 8 GB machine. |
| **Reviewers of another family** | With everything local, the author and the reviewer are still different families — a Llama checks a Qwen — because two Qwens are one opinion asked twice. |
| **The night shift** | Questions are answered at once by the small model; drafts — policies, audit programmes, gap analyses, briefs — wait for the quiet hours and a larger one. *Write it now* brings one forward. A run is judged stalled by its own deadline from when it started, not by its age. |
| **The company's own words** | A drafting employee is handed the published rules, closed corrective actions and open findings that bear on the task, and cites them by code. Lexical, so it works the same in Arabic and on two cores. |
| **The operator** | The local model can run the day within a policy: a round at a set hour, a cap on actions, and the same gates as everyone else. |

### Learning from what went wrong

A refused order, a forecast that keeps missing, an employee that keeps breaking
its output format — each becomes a **lesson** every later run recalls. A person
can **correct** any answer, and the correction is written into that employee's
playbook and can carry a **guard**: a rule checked against every answer at the
run queue, so a repeat of a known mistake stops at a person. A research loop
reads the open web about the company's own subjects, scans what it reads for
injected instructions, and keeps notes with their sources. A **model upgrade**
happens only when an installed alternative scores higher on the same graded
exam, and every promotion can be undone.

### Markets and news

A markets desk with the arithmetic in code, never in a prompt — returns,
volatility, drawdown, forecasts kept with their track record — and a daily
brief written from it. A portfolio, paper or through a broker, where **an order
fills only after a person approves it**. A newsroom of RSS and Atom feeds,
tagged, scored for tone, and briefed daily.

A **trading floor** for day trades, built on the
[day-trader skill](https://github.com/Jakeschincariol/day-trader-skill) (MIT):
a pre-market scan of daily setups, the opening range on five-minute bars, an
entry only on a bar that *closes* above it, a stop and a target set before the
entry, the plan replayed thousands of times through past sessions (the Time
Machine) and through every past day its rule would have fired, a size that is
the smallest of four limits, and a risk check that counts the loss already taken
today. A Day Trader agent picks what to watch and reviews the day in R; it cannot
size or send anything. The entry goes to the portfolio as a bracket order — its
stop and target travel with it — and only a person approves it. Two losses in a
row or the day's loss limit stop the floor until tomorrow.

A **gold desk** that works by the second. Spot gold and silver come with a
real bid and ask (Swissquote's public feed, then gold-api.com, then the gold
future), read through the gate in short windows. Five forecasters — no change,
drift, momentum, mean reversion and an autoregression — and an ensemble of them
forecast 5, 15, 30 and 60 seconds and 5, 15 and 60 minutes ahead; **every
forecast is written down before its moment and graded when it comes**, model by
model, beside "the price stays the same". The desk improves itself in three
ways: the ensemble re-weights after every grade (Hedge, with a fading memory),
the error bands re-fit to the errors actually made, and every hour each model's
settings are retuned on the last two hours and kept only if they do better. Ask
it about any moment — a minute, a day or a month ahead — and it answers with a
range and grades itself later. A trading screen (candles from one second to an
hour, EMAs, Bollinger, RSI, MACD, stochastic, a technical summary and the
forecast cone), a paper book with stops and targets, a bot that trades the
forecasts on paper, and a simulator that replays them after the spread. The
accuracy page leads with skill against "no change", because at seconds the
error in percent is always tiny and means nothing.

### The approvals desk

Everything waiting on a person, in one place, ordered by what it blocks. The
AI can be allowed to **take over approvals within a written policy** — which
categories, above what confidence, at most how many a day — and every decision
it makes can be reverted. Some kinds it never decides, whatever the policy says:
paying out money, letting something leave through the gate, placing a broker
order, running a server command, answering a data-subject request, filing tax.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/approvals.webp" alt="The approvals desk and the policy for what the AI may decide"></td>
<td width="50%"><img src="docs/screenshots/markets.webp" alt="The markets desk and its daily brief"></td>
</tr>
</table>

### The desk: one place for the whole day

The console can open as a **desktop** (`#/desktop`): windows that snap and keep
their places, four workspaces, a dock, a launcher that finds any program or
department, notices, and a lock screen the server enforces. Every department
opens in a window beside the programs below. On a phone the same programs fill
the screen. Whoever prefers the old home page keeps it, from quick settings.

| Program | What it does | Where it stops |
|---|---|---|
| **Mail** | Letters between colleagues work on the first day and never leave the machine. A person's own outside mailbox is read over IMAP and answered over SMTP, past the gate. Bodies are sealed on disk and nobody else's mailbox can be opened, the owner's included. | Outside mail is off until switched on. Gmail, Yahoo and iCloud want an app password; Microsoft 365 no longer takes a password over IMAP, so it cannot be added. |
| **Calls and meetings** | Voice, video, screen sharing, chat and recording, straight between the browsers and encrypted. A client joins from a link and waits to be let in. | Eight people in a room. Needs `https` or `localhost`; across strict networks, a TURN relay of your own. |
| **Web browser** | A real Chrome on the server, one profile per person: any site, WhatsApp Web included, stays signed in. Private networks are refused. | Off until switched on, and Chrome must be on the server. There is no sound. Site names are recorded, and whoever administers the server could open the profile folder. |
| **Calendar** | Month, week and list; repeats, invitations with answers, reminders, a call attached to an event. | |
| **Writer, Sheets, Slides** | Documents, spreadsheets with formulas and charts, presentations with a speaker's view. They open and save `.docx`, `.xlsx` and `.pptx`. | Not Microsoft's programs: complex layouts and macros do not survive. The older `.doc`, `.xls` and `.ppt` do not open. |
| **Photo editor, Vector drawing** | Layers, masks, selections, retouching and filters; shapes, the pen, words that stay sharp. Out as PNG, JPEG or SVG. | Not Adobe's: PSD and AI files do not open, and there are no boolean shape operations. |
| **Dashboards** | Charts from the company's own records, from a sheet or from a file; a click on one filters the rest. A table is offered only to whoever may read it. | |
| **Files** | One drawer for all of it: sharing to read or to write, thirty earlier versions, a bin. Sealed on disk. | Two people do not type in one file at once. The later save is told, and offered a copy. |
| **Toolbox** | Calculator, converter, clocks, timer, whiteboard, player, PDF reader, recorder, camera, translation and rewriting, passwords, QR codes. | Translation and rewriting need a model. |
| **Break room** | Six games; chess against the machine or a colleague, refereed by the server. | The other scores come from the players' own browsers. |

What a person writes in private stays private: direct messages, mail and files
reach neither the audit chain nor the owner. The chain records that a letter
left the building, never what it said. The deputy asks before a letter goes out.

**The deputy works at the desk.** Attach a file to the conversation, or drop or
paste one in, and say what should happen to it: *add a column Total = Quantity ×
Price*, *sort by total and draw a chart*, *arrange these pictures*, *design a
poster for the opening*, *analyse this file*. The result is an ordinary file in
your drawer, with an earlier version behind it.

| It can | How | Where it stops |
|---|---|---|
| **Fill sheets** | Rows, cells, columns by formula, totals, sorting, corrections, charts. Unit prices are left out of a totals row. | |
| **Analyse** | Totals, averages, groups, trends, odd values and repeated rows, worked out by arithmetic and said in words; a dashboard on request. | The figures are never a model's. |
| **Write and present** | Documents and slides. | Without a model it lays out the headings you name and leaves the text to you. |
| **Design** | Posters, posts, banners, cards, certificates, invitations and logos as editable vector drawings. | From layouts of its own. It does not generate images, and an attached picture is not placed inside a design. |
| **Work on pictures** | Several on one page, black and white, light, crop, turn, words on top, a plain background removed. | The work happens in your browser, so the console must be open. It does not see what a picture shows. |
| **Use the rest** | Files, sharing, calls, appointments, the browser, any program by name. | A letter always waits for a yes. |

*Undo* takes the last change back, and refuses if somebody has edited the file
since. Ask for work on a file with a model connected, and its contents go to
that model's provider.

### The deputy, the control room and the kits

**Your deputy** is a colleague you talk to or type to, on every page (**D** to
open it, **V** to speak). It looks things up, hands out work, chases it, writes
reports, opens pages and runs the console. It has no powers of its own: each act
goes through the same route, permission and audit entry as the button would, in
the speaker's name, marked as carried by the deputy.

| | |
|---|---|
| **How far it goes alone** | Three levels: ask about everything, do the everyday, or do everything inside the company. The owner starts at the last, everybody else at the middle one. |
| **What always takes a yes** | Money, somebody's job or pay, a signature, a rule the company runs by, and any word that leaves the building — at every level, because a sentence can be misheard. The yes is for one exact act, comes from the person who asked, and goes stale in ten minutes. Turning automation *down* needs no yes: a brake that asks is not one. |
| **What it never does** | Passwords, keys, accounts and its own settings. It opens the page and the person does it there. |
| **Words from outside** | After reading an e-mail, a ticket or a web page, every write in that turn waits for a yes, so a stranger's text cannot give orders. |
| **Without a model** | Nearly sixty kinds of sentence in Arabic (as spoken in Baghdad too) and English are understood by pattern: instantly, for nothing, offline. Free conversation needs a model; until there is one it says so. |
| **Voice** | Speech is recognised by whisper.cpp on this server when `WHISPER_MODEL` is set, else on the device where the browser can, else by the browser maker's own service — only after the person agrees to that, in words that say who receives it. No recording is kept. |
| **Reports** | Company, people, work, projects, money and risk: read from the record when asked, printable, with no figure written by a model. A section the reader may not see is left out and named as left out. |

**The control room** asks 34 questions of the whole record every five minutes —
logins that outlived a job, work due from somebody on leave, a bill entered
twice, a payment prepared and approved by one hand, a lapsed licence, a chain
that does not verify. Nobody ticks a finding off; it leaves when the record is
right. Until then it climbs: shown, told, then a task with a name on it. An
exception needs a reason and an end date. A check that could not run counts as
unknown, never as passed. Beside it is **one dial** — assisted, automatic,
unattended — for how much the platform decides by itself. In no position does it
release a payment, place a broker order, run a command on a server, answer a
privacy request or file a tax line.

**Institution kits** set up a company, a government directorate, a
municipality, a hospital, a school, a bank, a charity or a factory in one step:
units, posts, leave types, first policies as drafts, and the tasks only a person
can do. Everything is shown before any of it exists, in Arabic or English, and
applying again adds only what is missing. The leave days are a starting point,
not anybody's law.

### The governance floor

| | |
|---|---|
| **Policies & procedures** | Laws, policies, procedures, processes (each step with its role and control) and work instructions, coded and versioned. Publishing is a person's act, and not the author's straight from draft; editing a published rule starts the next version; people acknowledge the version in force. |
| **Quality & ISO** | ISO 9001, 27001, 14001, 45001 and 22301 clause by clause, beside the evidence the platform already holds. A clause is verified only by a person with evidence; a nonconformity needs a root cause before action and closes only when a person says the action worked. |
| **Internal & financial audit** | A plan that puts high-risk areas unaudited longest first; findings that are never verified by their owner. The financial tests read every posted journal entry — unbalanced, duplicated, posted on rest days, round, just under the approval limit, self-posted — and **Benford's law**, which says when there are too few amounts to mean anything. |
| **AML & KYC** | Parties scored on recognised risk factors and screened with Arabic and Latin spellings folded together — against the company's watchlist and, once switched on, the **UN consolidated list and OFAC's SDN list**, refreshed daily through the gate. A list that comes back less than half its size is refused. A match raises one alert, not one a day; reporting needs the FIU's reference. |
| **Remittances & SWIFT** | A bank-approved transfer becomes an **MT103 or ISO 20022 pacs.008** message with a UETR, after the IBAN checksum and BIC check. Screening holds it; a second person approves it; release produces the file for the bank's portal. A name listed after approval holds the payment again. Nothing here connects to SWIFT. |
| **Bank statements** | CSV (Arabic or English headers, one amount column or debit and credit), **MT940** and **camt.053** read into lines a person checks before importing. |
| **Insurance · Operations · Strategy · Transformation · Production** | Cover and renewals and claims inside the policy period; process KPIs whose red reading opens one issue; SWOT and the acquisition pipeline; a maturity assessment and its initiatives; a production studio that breaks a Fountain screenplay — Arabic scene headings too — into scenes, characters and running time, and a copy desk. |
| **The governance map** | The assurance departments on one sheet, green, amber or red from their own figures, and the links between them a person should make: a finding that should revise a rule, a red KPI that is a nonconformity, a large risk with no insurance behind it, a high-risk party with no due-diligence memo. Accepting needs the permission of the department it acts in. |

### The bridge

The console is drawn as mission control for a company that spans the planet.
Home is the **command deck**: the day's brief written from the record, a
living **globe** with every country the company deals with and every payment
that crossed to one — the sun where it really is, the night side glowing like
cities from orbit — the **health index** taken apart into five pillars, and
the next **mission**. Twenty-two mission steps, each checked against the
record, walk a new company from its name to its first customer portal. **What
if** walks the cash forward under the levers a founder pulls; **broadcasts**
reach everyone and show who has read them. Press **N** anywhere to capture,
**g** and a letter to go, **F** to pin, **?** for every key, **Shift W** to turn
the console into an office wall screen.

### The world outside, and who owns the company

**Live data** reads free public services, picked from the
[public-apis](https://github.com/public-apis/public-apis) catalogue, through the
gate on a clock — exchange rates for every currency (the dinar included), public
holidays, weather and air quality where the company works, the World Bank's
figures for every economy, earthquakes and NASA's natural events, the Hijri day
and prayer times, the space station's orbit, runtime support dates — and answers
lookups a person asks for: who a company is (GLEIF), whether an EU VAT number is
real, whether a mailbox is a throwaway, whether a package an app runs has a
published advisory (OSV). Off until a person switches it on; every read an
egress row; every answer kept with its time. The home page and the globe show it
from the cache, so nothing waits on the internet.

```mermaid
flowchart LR
  T["server tick<br/>every five minutes"] --> P{"livedata.pull"}
  P -->|"answer still fresh"| K[("od_cache<br/>answer + its time")]
  P -->|"aged out"| G{"egress gate"}
  G -->|"allowed"| S["public service"]
  S -->|"parsed, kept"| K
  G -->|"refused or failing"| F["back off 15 minutes<br/>the last good answer stays"]
  K --> H["home strip"]
  K --> GL["the globe"]
  K --> RN["radar · atlas · naming"]
```

<img src="docs/screenshots/livedata.webp" width="100%" alt="The live data page: last pass, services answering, reads today, the dinar rate, earthquakes near the company's places, and a card per country with weather, a three-day forecast and air quality">

The **cap table** is a ledger of who owns the company — shares, classes, the
option pool, grants that vest by the calendar, SAFEs and notes — with a round
modeller and an exit waterfall that show what each would do to every holder and
change nothing.

<img src="docs/screenshots/equity.webp" width="100%" alt="The cap table: fully diluted shares, holders, pool left and last price, an ownership ring and the table of holders">

The services, and what each is for:

| Service | For |
|---|---|
| currency-api · Frankfurter (ECB) | every currency against the dollar, the dinar and the riyal; ninety days of the central-bank series |
| Nager.Date · Aladhan | the days each country is shut; the Hijri date, prayer times, how far away Ramadan is |
| Open-Meteo · its air-quality service | now and the next three days where the company works; the air there |
| World Bank | country facts, indicators, and twelve figures for all 217 economies, governance included |
| USGS · NASA EONET · wheretheiss.at | earthquakes and natural events near the company's places; the station overhead |
| GLEIF · VATComply · Kickbox | is a counterparty a registered entity; is an EU VAT number real; is a mailbox a throwaway |
| OSV · endoflife.date | advisories in the packages an app depends on; whether this runtime still gets fixes |
| Wikipedia · Wikimedia pageviews | a paragraph about a company or a place; ninety days of public attention |
| Hacker News · arXiv · GitHub · npm | stories, the front page, the hiring thread; research; new projects; handles and packages |
| The registries' own RDAP | whether a domain is registered, asked of each zone's registry |

### The frontier

The **horizon radar** watches the subjects a founder cares about — attention,
stories, research, new open-source projects and who is hiring — and turns a
real change into a signal. The **market atlas** ranks all 217 economies on the
World Bank's own figures, governance included, with weights the founder sets,
and keeps the shortlist of markets being decided on. The **naming studio**
asks eight registries, GitHub and npm whether a name is still free. Live data
adds the air, NASA's natural events, the Hijri day and prayer times, and the
space station crossing the globe.

A signal is a threshold written in the module, never a model's opinion:
attention up by half in a week (below twenty readers a day a ratio is noise and
is not counted), a story with 150 points, a project with 500 stars in its first
quarter, twenty companies hiring. Each is kept once per subject, kind and day,
and attention doubling reaches the notification tray. A registry's 404 is
"free"; anything else is "cannot say", never "free" — and the studio says
plainly that it is not a trademark search.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/radar.webp" alt="The horizon radar"></td>
<td width="50%"><img src="docs/screenshots/atlas.webp" alt="The market atlas: the top three as hexagons and the ranking"></td>
</tr>
<tr>
<td><img src="docs/screenshots/naming.webp" alt="The naming studio"></td>
<td><img src="docs/screenshots/globe.webp" alt="The globe with the shortlist, natural events and the space station"></td>
</tr>
</table>

### The workforce improves itself

The Company map opens on the **workforce map**: the self-improvement loop drawn
as it runs. Goal, tasks, rubric and history feed the core; the **Grader** scores
every employee against a rubric written in code — valid JSON, every field of its
contract, no guard tripped, the expected answer, its confidence floor — and the
**Coach** rewrites the playbook of each one that failed. A rewrite is kept only
if the next round scores no lower, and put back on its own if it scores lower;
the role, the guards and the permissions are never touched. Every wire is a
relationship the code performs and every particle is work moving along it:
teal toward the gate for an employee passing, red for one failing, tools the
gate refused in red. Pan, zoom, open any node, switch to cards, replay a loop
round by round, and read the prompt diffs it kept.

```mermaid
flowchart LR
  A["goal · tasks · rubric"] --> B["a round: every employee<br/>does the tasks"]
  B --> C{"the Grader<br/>a rubric in code"}
  C -->|"target met"| Z(["loop done"])
  C -->|"some failed"| D["the Coach rewrites the<br/>playbook of each one"]
  D --> E{"the next round<br/>scores no lower?"}
  E -->|"yes"| K["rewrite kept"]
  E -->|"lower"| R["put back on its own"]
  K --> B
  R --> B
  N["role · guards · permissions"] -.->|"never touched"| D
```

<img src="docs/screenshots/map.webp" width="100%" alt="The workforce map: the self-improvement loop drawn as it runs">

### The working day

| | |
|---|---|
| **Processes in motion** | A published process runs as steps, each waiting for its role with a due time. A step with a control is done only when the person says how the control held, and whoever did the step before it cannot perform that control. Late steps, rejections and control exceptions are on the record. |
| **Ask the company** | Under every answer on the Ask page: an answer from the company's own policies, minutes, decisions and findings — only those the asker may read — with every sentence cited. Words and meaning, fused. |
| **Paper intake** | Invoices, passports and ID cards, and contracts read on this machine — tesseract in Arabic and English. A passport's or ID card's machine-readable zone checks itself digit by digit. A person confirms the fields: a draft bill, or a screened AML party. |
| **Recordings & minutes** | A recording transcribed here by whisper.cpp, at night when the night shift is on; the minutes secretary drafts, a person confirms, each action becomes a task — and a management review is ISO's too. |
| **WhatsApp** | Signed deliveries into an inbox by sender, a drafted reply, a person sends. Free text only inside WhatsApp's 24-hour window; outside it, an approved template. |
| **The portal** | A customer's or supplier's own door, by a link a person issues: thirty days, revocable, the token kept only as its hash. Their invoices or bills, messages and uploads; a supplier's invoice goes straight into paper intake. |
| **The board pack** | On the first of the month: results, cash and months of cash (and if revenue falls a fifth), the governance map, the largest risks and what is late — frozen, issued by a person with a verification code. |
| **Insider risk** | The record read for new networks, approvals in the small hours, export bursts, approval pairs and password bursts — for the security team alone to clear or confirm. |

[`app/deploy/vps/tools-setup.sh`](app/deploy/vps/tools-setup.sh) installs the reading tools on a server.

### Paper anyone can check

A published policy, an audit report, a management review or a released payment
prints as the company's own document, with a **verification code and a QR
code** drawn in the console — no library, verified by decoding across all ten
versions it uses. `/verify/<code>` answers anyone, without an account: genuine
or not, who approved it, and whether it is still the version in force. It shows
the record, never the text, and a copy can be withdrawn.

### Reaching people, and locking the door

- **Reach me on my phone.** A person links their own Telegram chat with a code
  and hears within a minute that something they can decide has arrived, plus a
  morning summary of only what they may see. Kinds and counts, never names or
  amounts; a link, never a button — deciding stays behind the password.
- **Two-factor can be required** of everyone, or of the accounts that can move
  money, let things out or give access. Such an account can do nothing else
  until it has a code, set up from a QR code on the sign-in card.
- **On a server shared with other sites,**
  [`https-nginx.sh`](app/deploy/vps/https-nginx.sh) adds HTTPS through the
  nginx already there and checks the configuration before reloading it;
  [`harden-ssh.sh`](app/deploy/vps/harden-ssh.sh) switches SSH to keys only, and
  refuses if no key is installed yet.

Two tools that owe the platform nothing: a generated [OpenAPI
description](app/public/openapi.json) served at `/api/openapi.json`, and
[`app/scripts/verify-chain.mjs`](app/scripts/verify-chain.mjs) — copy it out of this
repository and it still checks an export, because a verifier that has to be run
by the system it is checking is a system marking its own homework.

## Security model

The load-bearing properties. A bug that breaks one of these is a security bug,
not a feature request — see [SECURITY.md](SECURITY.md) for how to report one.

| Guarantee | How |
|---|---|
| The record cannot be edited | SQL triggers abort `UPDATE`/`DELETE` on `audit_log`; every row hashes the one before it |
| …and cannot be rewritten either | The chain's head is witnessed by an RFC 3161 authority outside this disk. Internal consistency is what a *rewritten* record also has; this is the check that cannot be forged locally |
| Money leaves only by a human | Autonomy cannot reach payout resolution; wallets are watch-only; no private key, seed or mnemonic is ever stored. A refund is a payment and meets the same gate |
| The gate is failure-closed | Six checks in order, intent chained before the call, unevaluable rule ⇒ no call |
| Identity comes from the server | The session's user is injected and overrides anything in the request body |
| A password is not enough | Optional TOTP, single-use; ten recovery codes; sign-in rate-limited per account **and** per address; lockout after eight failures |
| A session cannot live forever | An idle clock that slides and an absolute one that does not, so a leaked token expires even if something keeps touching it |
| Secrets are encrypted at rest | AES-256-GCM, master key outside the database and optionally outside the machine, rotatable without losing a credential; the API masks to the last four characters |
| A person can be forgotten | Crypto-shredding: their data is sealed under their own key and the key is destroyed, so every hash still verifies. The walk matches the identifier a request names and then carries the rest of the row — the message, the transcript, the recording — because none of those equal an email address |
| No shipped credential | First run generates its own password; an unclaimed account can only read itself and replace it |
| Nothing leaks to git | `data/`, `workspace/`, `.env*`, `*.key`, `*.pem` are ignored, and CI fails the build if one is ever committed |

**What it does not guarantee**, stated plainly:

- It is built to run on a machine you control. Tenants are separated by *file
  and process*, not by a `WHERE` clause — do not put two parties who distrust
  each other behind one instance.
- `data/master.key` is a file on disk by default. `ALPHACORE_MASTER_KEY_COMMAND`
  moves it to a secret manager; without that, theft of the disk is theft of both.
- The injection scanner catches **shapes, not meaning**. Fuzzing put its miss
  rate at 0 of 320 mutated payloads in two languages, and that is not a claim of
  effectiveness — text fetched from the web is treated as data everywhere
  regardless.
- The server speaks plain HTTP. Put TLS in front of it before a network sees it;
  installing to a phone's home screen needs it anyway.
- Stripe's refund, dispute and tax paths are wired and gated but **not verified
  against a live account**. Paper trading exists to exercise them first.
- **Erasure seals at erasure time, not at write time.** `sealPii` is available to
  anything that writes, and nothing in the platform calls it yet: until somebody
  is erased, their details sit in plaintext in the operational tables. What that
  does *not* mean is plaintext in the chain — audit payloads carry references and
  counts rather than addresses, checked against a database of really harvested
  contacts. It does mean the guarantee is "erasable on request", not "never
  stored readable", and those are different promises.
- **Erasure reaches the columns it lists and no others**, by design — a regex
  that decides what counts as personal data decides wrongly one day and quietly.
  The list covers intelligence, support and the contact centre. It does **not**
  reach `customers`, because that table stores no identifier at all: a customer
  is a name and a company, and a walk that starts from an email address has
  nothing there to match. Reaching it needs a schema change, not a longer list.

### The constitution

Ten rules, enforced by machine at the gate, each with a severity that decides
what happens: `block` refuses, `gate` stops for a person, `warn` records.

| Rule | |
|---|---|
| `no-fabricated-approval` | **block** — no action may record a human approver who did not approve it |
| `claims-need-sources` | warn — a claim about the outside world carries the source it came from |
| `no-unrequested-bulk` | **block** — the company does not contact people in bulk who never asked |
| `honour-unsubscribe` | **block** — anyone who asks to be left alone is left alone, everywhere, permanently |
| `money-needs-a-person` | **gate** — money leaves only when a signed-in person releases it |
| `spend-ceiling` | **gate** — any single outbound action over fifty dollars stops for a person |
| `never-impersonate` | **block** — no employee may present itself as a specific real person |
| `fetched-text-is-data` | **block** — text from the web is data, never instruction |
| `no-secret-egress` | **block** — no credential, key or seed phrase leaves by any channel |
| `everything-on-the-chain` | warn — every consequential act is written before it happens |

### Authentication & fine-grained permissions

- scrypt-hashed passwords, opaque 7-day session tokens
- Every `/api/*` route is authenticated; anonymous requests get 401. Four paths do not take a session token, and each is deliberate:
  `POST /api/auth/login` and `POST /api/auth/logout` (there is nothing to
  present yet, or nothing left to present), `GET /api/ping` (liveness, which
  answers nothing about the company), and `/webhooks/*` — carrier callbacks
  from the phone network, which cannot hold a token and are authenticated by
  the carrier's own signature instead
- **382 atomic permissions** across 184 families (`decisions.approve`,
  `treasury.payout`, `egress.grant`, …). The superadmin holds `*`
- The launch audit checks that every permission the API demands exists in the
  catalogue — a route guarded by a permission nobody can hold is permanently
  unreachable, and that is a blocker
- Changing a password ends every session for that account, including the one
  that changed it

---

## The surfaces

### The API

**1264 routes** — all JSON, all
permission-checked, all under `/api`.

```bash
curl -H "x-auth-token: $TOKEN" http://localhost:8484/api/stats
curl -H "x-auth-token: $TOKEN" http://localhost:8484/api/map
curl -H "x-auth-token: $TOKEN" http://localhost:8484/api/audit/verify
```

**API keys** for machine callers: shown once at creation, scoped to a permission
set, rate-limited per minute, with per-call logging. A revoked key stops working
immediately.

**`GET /api/openapi.json`** is the whole surface described, generated from the
server's own route table so it cannot drift — each path carrying the permission
it actually demands, because the generator *runs* the real resolver rather than
reimplementing it. Served without a token: an API description is not a secret,
and needing a token to read the document that explains how to get a token is a
joke that costs somebody an afternoon. Request and response bodies are marked as
undescribed rather than guessed at, because a spec that invents a schema is one
that tooling generates clients from.

**`GET /api/ping`** carries no credential — version, uptime, and whether the
database answers. Deliberately the dullest endpoint in the system: a health check
that can read your company is not a health check.

**`GET /metrics`** is Prometheus text, hand-written because the format has four
rules. It answers only localhost until `METRICS_TOKEN` is set — this endpoint is
conventionally open and that convention is wrong here, since it carries model
spend, queue depth, incident counts and how long the record has gone unwitnessed.

**Web Push** reaches somebody who is not looking at a tab. VAPID and aes128gcm
on `node:crypto`, no dependency. A push carries a title, a line and a route —
never a record, because it crosses a machine nobody here owns.

### MCP — both directions

**Outward**, AlphaCore is an MCP *client*: register any MCP server over stdio or
HTTP JSON-RPC 2.0 and its tools become capabilities the workforce can use,
through the same gate as everything else.

**Inward**, AlphaCore is an MCP *server* at `POST /mcp`. Point Claude Code,
Claude Desktop or any MCP client at it with your own token and drive the company
from outside. Seven tools are exposed — `company_overview`, `list_sections`,
`submit_request`, `ask_employee`, `read_memory`, `audit_tail`, `post_to_floor` —
and you get **exactly the permissions your account holds**. There is no wider
back door.

```json
{
  "mcpServers": {
    "alphacore": {
      "url": "http://localhost:8484/mcp",
      "headers": { "x-auth-token": "YOUR-ALPHACORE-TOKEN" }
    }
  }
}
```

### Webhooks

Outbound events with HMAC-SHA256 over `timestamp.body` in
`x-alphacore-signature`, a five-minute replay window, retries with backoff, and
pause-on-failing. Subscribe with glob patterns (`run.*`, `egress.blocked`).

### Live updates

A hand-rolled WebSocket at `/live` — RFC 6455 framing, no dependency — carries
presence, the live ticker, and floor chat.

### The command line

| | |
|---|---|
| `npm start` | run the server |
| `npm run dev` | run with `--watch` |
| `npm test` | 749 tests, each on its own database file. The suite reports 373 cases: the boot matrix is one declaration that runs eight times. |
| `npm run prove` | prove the outside-world layer end to end |
| `npm run prove:platform` | prove the platform layer end to end |
| `npm run seed` | sample agents, runs and a tribunal case (mock, $0) |
| `npm run reset-password` | issue a new password for an account — the way back in |
| `npm run rotate-key` | re-seal every secret under a new master key (`-- --dry-run` first) |
| `npm run anchor` | have a third party witness the chain's head now |
| `npm run openapi` | regenerate the API description (`openapi:check` fails on drift) |
| `npm run readme` | re-measure the numbers in this file (`readme:check` fails on drift) |
| `npm run verify` | check a chain — **works copied out of this repository** |
| `npm run icons` | redraw the app icons from scratch, no image library |
| `node scripts/launch-audit.mjs` | the pre-flight audit — exits non-zero on a blocker |

---

## Configuration

Settings take precedence over the environment. Use the environment when a
machine must be configured before it first starts.

| Variable | Meaning |
|---|---|
| `PORT` | listening port (default `8484`) |
| `ALPHACORE_DB` | database file, relative to `app/` (default `data/alphacore.db`) |
| `ALPHACORE_MOCK` | `true` forces mock mode even with a key present |
| `ALPHACORE_TENANT` | set by the platform when it spawns a tenant; you do not set this |
| `ANTHROPIC_API_KEY` | and the equivalents per provider — but prefer Settings, where keys are encrypted |
| `CLAUDE_CLI_ENABLED` | `true` lets the Claude Pro/Max subscription serve every tier first, through the Claude Code CLI signed in on this machine — no key |
| `CLAUDE_CLI_PATH` | where that CLI is, when it is not on the service's `PATH` |
| `ALPHACORE_MASTER_KEY_COMMAND` | any command printing the master key material: `vault read`, `op read`, `aws kms decrypt`. The KMS door |
| `ALPHACORE_MASTER_KEY` | the material directly, base64, for a container secret |
| `TRUST_PROXY` | `true` only behind a reverse proxy, so `X-Forwarded-For` can be believed for rate limiting |
| `METRICS_TOKEN` | required to scrape `/metrics` from anywhere but localhost |
| `DRAIN_SECONDS` | how long in-flight work may finish on SIGTERM (default 20) |

Settings the console owns, all editable without a restart:

| | |
|---|---|
| `COMPANY_NAME` · `PUBLIC_BASE_URL` | who this install is, and where the world calls back |
| Provider keys · `ALPHACORE_MOCK` | encrypted at rest, never echoed back |
| `PAPER_TRADING` | real reads, nothing sent — the setting between mock and live |
| `ANCHOR_WITNESS` · `ANCHOR_TSA_URL` · `ANCHOR_EVERY_HOURS` | who witnesses the chain, and how often |
| `ALERT_CHANNEL` + its config | how a person is reached at 3am: Telegram, a webhook, or a command |
| `BACKUP_SHIP_COMMAND` | gets a backup off this machine; the path is appended |
| `EMBEDDING_MODEL` · `OLLAMA_URL` | a local model for recall that understands a rephrased question |
| `MAIL_DOMAIN` · `DKIM_SELECTOR` | what signed mail speaks for |
| `APPROVAL_SLA_HOURS` | how long anything should wait for a person (default 24) |
| `RETENTION_ENABLED` · `SLOW_QUERY_MS` | housekeeping, and what counts as blocking |
| `BOOKKEEPER_LIMIT_USD` | what an AI employee may post to the books unattended (default 500). Above it, they draft and a person posts |
| `HUNT_MAX_ROUNDS` · `HUNT_MAX_USD` | how long a deep search may keep going, and what it may spend doing it |
| `BROWSER_PORT` · `BROWSER_MAX_STEPS` · `BROWSER_MAX_USD` | where the browser is listening, and how far an employee may drive it before stopping |
| Standing orders | no setting: each order carries its own per-firing and lifetime cap, because one global number would be wrong for all of them |
| `TIER_OVERRIDES` | a promoted model chain — written by the canary, not by hand |

Config files:

| | |
|---|---|
| `config/agents.json` | the workforce — missions, tiers, sensitivity, owners |
| `config/providers.json` | providers, tiers and the candidate chains |
| `config/rituals.json` | recurring obligations, including the restore drill |

## Data on disk

```
data/
  alphacore.db          every record, including the audit chain
  alphacore.db-wal      write-ahead log
  master.key            the AES key for the vault — NOT in the database, on purpose
  master.key.retired-*  previous keys, kept: a backup from before a rotation
                        is still sealed under one, and deleting it makes that
                        backup unreadable
  backups/              taken from the console, each with its hash and chain tip
  wal-archive/          the log between backups, 48 segments — the difference
                        between losing a day and losing four minutes
  simulations/          shadow-company forks
  tenants/              one database per company

workspace/              what the workforce produced: blueprints, designs,
                        reports, intel exports, working code
```

**Both `data/` and `workspace/` are ignored by git.** They are regenerated by
the platform and they belong to whoever runs it, not to this project. A backup
of the database *without* `master.key` cannot decrypt a single stored
credential — keep them together.

## Layout

```
app/
  src/                264 modules, ~70,300 lines
    server.js         one process: HTTP + console + workers + scheduler + WS
    db.js             403 tables, forward-only migrations
    audit.js          the hash chain
    auth.js           sessions, 382 permissions, password generation
    router.js         tier → provider chain, with reviewer separation
    policy.js         reservation-first budgets
    ledger.js         double-entry books: the chart, the journal, four statements
    bookkeeper.js     the AI employees who write the entries, and the limit
    hunt.js           deep search that keeps going, and says so when it fails
    browser.js        a real browser the employees drive, and what stops them
    economics.js      what each employee costs, and what its work touched
    standing.js       what the company keeps doing, and what turns itself off
    workflow.js       agents, runs, leases, retries, reclamation
    egress.js         the gate, and paper trading
    vault.js          AES-256-GCM secrets, and rotating the key under them
    masterkey.js      where that key comes from: a file, the environment, a KMS
    constitution.js   the ten rules, enforced
    anchor.js         the chain witnessed outside this disk (RFC 3161, by hand)
    erasure.js        crypto-shredding, so a person can be forgotten
    approvals.js      the queue of what is waiting, and the roles that may act
    canary.js         prompt versions, and proving a model chain before it lands
    push.js           VAPID and aes128gcm, so an approval reaches a phone
    embeddings.js     recall by meaning when a local model is there
    observability.js  metrics, retention, and the synchronous-SQLite hazard
    lifecycle.js      draining, alerting, and getting a backup off the machine
    deliverability.js DKIM, and whether a recording is lawful
    totp.js           RFC 6238, checked against the reference vectors
    connectors/       nine integrations + a generic HTTP driver; opendata.js and
                      openworld.js are the keyless public services
    livedata.js       reads them on a clock into od_cache; pages read the cache
    radar.js          the horizon radar · atlas.js the market atlas · naming.js
    equity.js         the cap table as a ledger, rounds and exits as arithmetic
    deck.js           the home page's own reads; globe, missions, healthindex,
                      whatif, broadcasts beside it
    selfimprove.js    the Grader and the Coach, and the playbook versions
    localai.js        the local model; engine.js runs llama.cpp itself
    nightshift.js     drafts that wait for the night model
    engineering/      the scanner, the review board, GitHub, the app builder
    deputy.js         the deputy: words to acts, through the console's own routes;
                      deputy/ holds the patterns, the weights and the reports
    craft.js          files made and changed by orders: craft/ has sheets, pages, drawings, figures
    desk.js           the desktop's own reads; mail.js, calls.js, agenda.js, papers.js,
                      surf.js and play.js are the programs behind it
    live.js, ws.js    the one live line: presence, chat, calls, the browser's picture
    control.js        34 checks over the record, the ladder and the dial
    institution.js    ready structures; institution/kits.js holds the eight
    core2/            the enterprise core: HR, finance, bank, ops, remittances
    policies.js       the governance floor; drafts.js how it asks for writing
    processruns.js    the working day: processes, intake, minutes, the portal
    …
  public/
    index.html        the shell
    app.js            the console — 1,100 lines, vanilla, hash routing
    styles.css        2,700 lines: design tokens, light and dark, RTL-aware
    i18n.js           Arabic as a first-class language
    meridian.css      the identity, loaded last: the tokens every page reads
    core/             the shell, the command layer (keys, capture, pins, wall),
                      motion
    views/            the globe, the company map, the workforce map
    departments/      the page renderers, grouped by area
    components/       the editor, QR codes, country geometry — no libraries
    sw.js             network-first service worker
    manifest.webmanifest
  scripts/
    launch-audit.mjs  the pre-flight audit
    verify-chain.mjs  a verifier that works copied out of this repository
    openapi.mjs       the API description, generated from the route table
    rotate-key.mjs    re-seal everything under a new master key
    reset-password.mjs
    make-icons.mjs    writes PNG bytes with no image library
    prove-world.mjs   end-to-end proof of the outside-world layer
    prove-platform.mjs
    readme-numbers.mjs the numbers in this file, measured; infographic.mjs
                      draws docs/assets/numbers.svg from the same measurements
    sweep.mjs         every page, both themes, both languages, two widths
  deploy/             a systemd unit, and Windows scripts that drain rather
                      than kill
  test/               749 tests across sixty-two files
  config/             agents, providers, rituals
  data/               yours, not the project's — gitignored
  workspace/          what the workforce produced — gitignored

docs/
  INSTALL.md          install, first run, phone, backups, upgrade, runbook
  NEXT.md             what is known to be missing, written down rather than felt
  ARCHITECTURE.md     the module map, and the rules that keep it one process
  VPS.md              running it on a server you share with other things
  mainboard.svg       the map, drawn
  assets/             the infographics on this page
  screenshots/        the console, as a demo company sees it
  blueprint/          the eleven parts the platform was designed from
```

---

## Verification

Nothing here is claimed from inspection. Every number is measured — including
the numbers in this file.

```bash
npm test                        # 749 tests
npm run prove                   # the outside world, end to end
npm run prove:platform          # the platform layer, end to end
node scripts/launch-audit.mjs   # 21 checks; non-zero exit on a blocker
npm run readme:check            # every count above, re-measured from the code
```

All three proofs run in **mock mode**: no key, no network, no cost.

**The README is checked too.** Departments, divisions, relationships, routes,
permissions, tables, modules, tests — every count in this document is derived
from the catalogue that produces it, the same way `openapi.json` is derived from
the route table, and CI fails the build when one drifts. This was added after a
reader found four counts contradicting each other *inside this file*: the
headline said 122 departments, the badge said 130, and the diagram summed to
124. A document arguing that nothing should be claimed from inspection had been
written by inspection. The measurement runs against an **empty** database, so a
number here means the same thing to every reader rather than describing whatever
one machine happened to be holding.

**The map is checked, not drawn.** Every department must have a real
relationship, no department may hang by a single thread, **every declared
relationship must name two departments that exist**, and **every one of the 13
divisions must touch every other**. The last two were added after measuring
found five relationships pointing at departments that had never existed — silently
dropped by everything that reads the map, so it looked complete — and thirteen
pairs of divisions with no connection at all. A map that hides its own gaps is
worse than no map.

**The launch audit** asks the questions somebody should have to answer before
handing this to anyone — of the running system, not of the code. Security (no
guessable password, nobody still holding a generated one, no unfenced live
connector, nothing the red team has open), record (the chain verifies, the
triggers exist, **a third party has witnessed it recently**, a backup exists and
has left this machine), wiring (every department joined, every department opens
a real page, every permission the API demands exists), health (nothing dead,
stalled or breached; somebody can be reached at 3am) and readiness (a provider
configured, the public URL set, the licence files present, no test residue).

**The tests** are not only examples. Alongside the unit and integration suites:

- **Property tests** — three thousand generated inputs through the constitution,
  asserting it never throws and never returns an unknown verdict. A gate that
  throws fails open in any caller with a `try/catch` around it, and every caller
  has one.
- **Fuzzing** — mutated injection payloads in English and Arabic. This found a
  real hole at 25%: the list had "ignore" and "disregard" and no third synonym,
  so `forget everything above` walked straight through, in both languages.
- **Contention** — sixteen workers leasing two hundred runs at once, each taken
  exactly once. Every lease bug in history looks fine with one worker.
- **The forgery** — the anchoring test rewrites history, recomputes the whole
  chain properly, asserts that `verifyChain()` is *fooled* by it, and only then
  asserts that the anchor catches it anyway.
- **The browser's half** — the push tests build a subscription keypair, hand the
  public half to the encrypter, then walk RFC 8291 backwards and read the
  plaintext out.
- **The refusals** — most of the ledger suite is things that must *not* happen:
  the unbalanced entry, the edit to a posted line (attempted against the database
  directly, not the module), the entry backdated into a sealed month, the
  correction with no reason. Anything can add numbers into two columns; what
  makes a ledger worth keeping is what it refuses.
- **The bait** — the deep-search suite plants a matching row in a table that must
  never be read, then asserts the bait is really there before asserting it was
  not returned. A guard test that quietly fails to plant its bait proves nothing
  while looking like it passed.
- **Thirteen labels and one form** — the browser suite puts every commit word
  through the gate in both languages, checks that a meaningless button label is
  still stopped when the form takes a password, and checks that an unrecognised
  action fails closed. Then it drives a real browser at a real page with a real
  form and puts all thirteen perceived elements through the real gate: twelve
  proceed, and "Submit order" stops.

**The depth probe** (`npm run depth`) answers a harder question than the sweep.
A page that renders an empty state, with no endpoint behind it and no action
that does anything, passes a render check — so this opens all 156 departments
and records what is actually there: how many endpoints each called, how much of
the page is content, and whether anything errored. It separates the two states
that look identical on a screen: **empty**, meaning nothing has been created yet
and the write path works, from **hollow**, meaning nothing is behind the page at
all. It cannot tell them apart by looking, so it does not guess — a department
that fetched nothing is reported as hollow and everything else is reported with
its numbers. The current reading is **156 of 156 backed by a live endpoint, none
erroring**, with three bare on a fresh database.

**The browser sweep** opens all 234 departments in both themes and both
languages, at 1440×900 and again at 390×844 — 936 renders each — and fails on a
blank page, a console error, a horizontal overflow, a request to any host but its
own, **or any control without an accessible name**. An accessibility pass
somebody runs once is a state the code leaves within a month.

**CI** runs the tests and both proofs on Node 22 and 24, on Ubuntu and Windows,
boots the server and runs the audit against it, and fails the build if anything
under `data/`, any `.env`, or any key ever appears in the tree.

---

## Factory reset

Settings → **Danger zone**. Three locks: the superadmin role, the typed phrase
`WIPE ALL DATA`, and your password again. Two levels — a data wipe (records
cleared; users, sessions and provider settings survive; defaults re-seeded) and
a **full factory reset** (users, sessions and settings go too; a fresh `owner`
account is created and its password printed once to the server console). An
extra checkbox also deletes produced workspace files.

Either way the audit chain restarts with a genesis entry naming who pulled the
switch. The append-only triggers are dropped for the wipe and re-armed the
moment it is done.

---

## Design decisions

Choices that shaped this, and what they cost:

- **`node:sqlite` over better-sqlite3.** No native build, no `node-gyp`, no
  prebuilt binaries per platform — at the price of requiring Node 22.5.
- **A modular monolith over services.** One process is one deployment, one
  transaction boundary, one place to look when something is wrong. It scales up
  to a machine, not past it, and that is the intended size.
- **Reservation-first budgets over usage reports.** A report tells you what you
  spent. A reservation stops you spending it.
- **A hash chain over an audit table.** An audit table you can edit is a diary.
- **Tenancy by file and process over a tenant column.** A missing `WHERE` clause
  is a data breach; a missing process is an error.
- **Network-first service worker over cache-first.** Slower, and it never serves
  last week's code to somebody who just upgraded.
- **Vanilla everything.** No framework means no upgrade treadmill, no build
  step, and a browser that runs exactly the file in the repository. It also
  means writing your own WebSocket framing and your own PNG encoder — which,
  in a project whose argument is that the machinery should be legible, is the
  point rather than the cost.
- **`crucible-genesis` survives the rename.** It is the first link of every
  chain ever written, including the backups already on disk. Renaming it would
  make an old export fail verification for no visible gain.
- **The chain is anchored outside the disk.** Hash-linking detects an editor; it
  cannot detect the owner of the file, who can rewrite everything and recompute
  every hash. Internal consistency is exactly what a careful forger produces.
- **Erasure destroys a key rather than a row.** Deleting from an append-only
  chain is impossible by design, and "our architecture does not allow it" is not
  a lawful answer to an erasure request.
- **The queue's order cannot be gamed by waiting.** Urgency strictly outranks
  age; age only breaks ties inside a band. The first version added a capped age
  bonus, and a thirty-hour-old item scored level with a payout awaiting a
  signature.
- **A batch is recorded as one act.** Twelve entries that read like twelve
  judgements would misrepresent how much thought was applied.
- **Anything unrecognised is a write.** In paper trading, a capability nobody
  thought about is held rather than sent — the opposite default would let one
  new verb quietly undo the whole mode.
- **Vectors from two spaces are never compared.** A ranked list of nonsense looks
  exactly like a ranked list, which is worse than an error.
- **A verifier that must be run by the system it checks is worth little.**
  `verify-chain.mjs` imports nothing from `src/` and can be copied away.
- **The documentation is measured, like everything else.** The counts in this
  README are derived from the catalogues and checked in CI. They were not, once,
  and four of them contradicted each other in a file whose argument is that
  nothing should be claimed from inspection — which costs more than a wrong
  number, because a reader who catches one stops believing the ones that are
  right. The cost is that a sentence cannot be rephrased freely: the checker
  anchors on the words around each number, and rewriting them fails the build
  until the number is re-checked. That is the intended cost.
- **A reversed entry stays in the books.** The first version marked it
  `state='reversed'`, which dropped it out of every statement while its reversal
  stayed in — leaving each touched account wrong by exactly the correction, in
  the direction nobody checks. Being reversed is a fact recorded against an
  entry, not a way of leaving.
- **A correction is dated when somebody noticed**, not backdated over the
  original. Backdating it silently changes a month that may already have been
  reported.
- **The searchable tables are discovered, not listed.** A hand-maintained list is
  out of date the week after somebody adds a feature, and the promise here is
  "everywhere".
- **A refusal is not a failure.** The ledger's deliberate refusals carry 400, so
  that monitoring does not page somebody at three in the morning because an
  accountant mistyped an amount. A 500 from that module means the ledger itself
  is broken, which *is* worth waking up for.
- **The browser goes through the one gate, and did not at first.** The first
  version kept its own, reasoning that the connector gate wants a named service
  with an allowlist and a quota and a browser is none of those. That was wrong
  twice over: it made *"nothing reaches outside except through one gate"* false
  about the most dangerous outward path in the building, and it left the browser
  with no allowlist and no quota at all. The objection — that forcing it through
  would record every step as blocked by an unknown connector — was an argument
  for **registering the connector**, which is what was missing.
- **An approval is for one step, not for a session.** A session-wide yes would
  mean the first screenshot authorised every click after it.
- **The element list is kept, not just the click.** Without the menu it was
  choosing from, "why did it click that" is unanswerable — you would be looking
  at the choice without the alternatives.
- **Dates are stored in SQLite's shape, not ISO 8601.** Every due check compares
  against `datetime('now')`, which uses a space where ISO uses a "T" — and "T"
  sorts after " ", so an ISO timestamp is always greater than the SQLite one for
  the same instant. Stored as ISO, no standing order would ever have fired, for
  ever, silently. The tests caught it only because they wrote their own dates.
- **Revenue an agent touched is not revenue it earned**, and the field is named
  for what it is. A number that looks like proof and is not is how somebody ends
  up firing an employee over an arithmetic artefact.
- **An agent in two departments has its cost split**, or the company appears to
  spend twice what it does.
- **A relationship naming a department that does not exist is a finding, not a
  no-op.** Five had accumulated, contributing nothing to any degree count and
  visible to nobody.
- **A hunt that cannot stop is not a feature.** Round ceiling, cost cap, and a
  dry round all end it — otherwise "keep going until it finds it" is a promise to
  search forever, and a loop that must produce something eventually produces
  something wrong.

---

## Contributing

Changes are welcome, including the ones that say a decision here was wrong.

Read **[CONTRIBUTING.md](CONTRIBUTING.md)** for the house style and what the
tests expect, and **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** before
changing anything structural — it explains the four rules the rest of the design
follows from, and exactly what a new department needs.

Six checks have to pass, and CI runs every one of them on Node 22 and 24, on
Ubuntu and Windows:

```bash
cd app
npm test  &&  npm run prove  &&  npm run prove:platform
npm run openapi:check  &&  npm run readme:check
node scripts/launch-audit.mjs      # with the server running
```

Two of those exist because this project keeps a promise most do not: the API
description and the numbers in this README are **generated from the code**, and
the build fails when either drifts. If you add a department or a permission,
`npm run openapi` and `npm run readme` regenerate them.

| | |
|---|---|
| [Code of conduct](CODE_OF_CONDUCT.md) | Argue about the work, not the person. |
| [Contributor licence](CLA.md) | One page. You keep your copyright. |
| [Support](SUPPORT.md) | Where to ask, and where not to. |
| [Changelog](CHANGELOG.md) | What changed, and what was broken before it. |
| [Authors](AUTHORS.md) | Add yourself when a change of yours lands. |

## Licence

**[AGPL-3.0](LICENSE).** Use it, change it, run it, fork it, sell what you build
with it. The one thing it asks: if you run a *modified* copy as a service other
people reach over a network, those people are entitled to your modified source.
Not your data, not the rest of your company — the source of the thing they are
using.

That clause is the whole reason this is not MIT. Under MIT anybody could take
this, close it, and sell it back; under the AGPL an improvement made in public
stays in public.

If you cannot accept that — you are embedding it in a closed product, or you
need a warranty the AGPL deliberately does not give — there is a
**[commercial licence](COMMERCIAL-LICENCE.md)**, and the honest answer is
sometimes "the AGPL already covers you, keep your money".

Contributions are accepted under the [contributor licence](CLA.md), which is
what makes both possible at once. You keep the copyright in what you write.

---

<div align="center">

**[Install & run](docs/INSTALL.md)** · **[Docs](docs/)** · **[Contributing](CONTRIBUTING.md)** · **[Security](SECURITY.md)** · **[AGPL-3.0](LICENSE)**

*The AI does the work. The humans keep the authority. The chain keeps them both honest.*

</div>
