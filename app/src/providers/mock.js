// Mock provider — deterministic zero-cost responses so the entire platform is
// demoable with no API keys. It inspects the role's requested JSON shape (from
// the system prompt) and returns a structurally valid answer, clearly marked.
function pick(system, prompt) {
  const s = (system || '') + '\n' + (prompt || '');
  // The task markers are read from the task itself. The prompt also carries
  // the employee's memory of earlier work, and an engineer who once wrote a
  // change set remembers "[FORGE-CHANGE]" — which used to make the mock answer
  // a question about a file with a change set.
  const p = prompt || '';
  const task = p.slice(Math.max(0, p.lastIndexOf('Task (')));
  // The software factory. Mock cannot write the code that was asked for, so it
  // writes one honest file saying so — a real proposal, through the real apply
  // path, that changes nothing that runs.
  if (task.includes('[FORGE-CHANGE]')) {
    const asked = ((prompt || '').match(/THE CHANGE REQUESTED:\n([\s\S]*?)\n\nRULES:/) || [])[1] || 'the requested change';
    return {
      summary: '[mock] Recorded the request in AI-NOTES.md. Connect a provider key and an engineer writes the actual code.',
      files: [{ path: 'AI-NOTES.md', content: `# Requested changes\n\n- ${asked.trim().replace(/\n/g, ' ')}\n\n> Written in mock mode: no model is connected, so nothing was implemented. Add a provider key in Settings and ask again.\n` }],
      deletes: [], commands: [], knownGaps: ['[mock] no code was written'], confidence: 0.3,
    };
  }
  // The review board. Mock cannot read code, and an invented finding would be
  // worse than none — it teaches people that the reviewers make things up. So
  // it reviews nothing and says so; the scanner's findings stand on their own.
  if (task.includes('[ENG-REVIEW:')) {
    const dim = ((prompt || '').match(/\[ENG-REVIEW:(\w+)\]/) || [])[1] || 'this dimension';
    return { summary: `[mock] No ${dim} reviewer is connected, so only the deterministic scanner read this code. Connect a provider key for a real review.`, verdict: 'pass', findings: [], confidence: 0.3 };
  }
  // The markets desk. The numbers were computed before the prompt was written,
  // so mock can restate them faithfully — it just cannot add judgement.
  if (task.includes('[MKT-BRIEF]')) {
    let sig = [];
    try { sig = JSON.parse(((prompt || '').match(/SIGNALS_JSON: (\[[\s\S]*?\])\n/) || [])[1] || '[]'); } catch { sig = []; }
    const stance = (l) => (/buy/.test(l) ? 'bullish' : /sell/.test(l) ? 'bearish' : 'neutral');
    return {
      summary: `[mock] ${sig.length} symbols scored by the deterministic model. No analyst model is connected, so this restates the numbers without judgement — connect the local model or a provider key for a written view.`,
      outlook: sig.slice(0, 12).map((s) => ({ symbol: s.symbol, stance: stance(s.label), why: `[mock] score ${s.score} (${s.label})`, risks: '[mock] not assessed', levels: { stop: s.stop ?? null, target: s.target ?? null } })),
      ideas: [],
      risks: ['[mock] written without a model'],
      confidence: 0.3,
    };
  }
  // The trading floor. Mock can sort the scan by how many rules each symbol
  // matched — that is arithmetic — but it has no judgement to add, so every
  // pick is below the conviction the autopilot needs to watch it.
  if (task.includes('[TRADE-GAMEPLAN]')) {
    let hits = [];
    try { hits = JSON.parse(((prompt || '').match(/SCAN_JSON: (\[[\s\S]*?\])\n/) || [])[1] || '[]'); } catch { hits = []; }
    return {
      summary: `[mock] ${hits.length} symbols matched a pre-market rule. No trader model is connected, so this lists the ones that matched the most rules, without judgement.`,
      watch: hits.slice(0, 5).map((h) => ({ symbol: h.symbol, setup: 'orb', why: `[mock] matched ${(h.tags || []).join(', ')}`, risks: '[mock] not assessed', conviction: 0.4 })),
      avoid: [],
      rules: ['[mock] written without a model'],
      confidence: 0.3,
    };
  }
  if (task.includes('[TRADE-REVIEW]')) {
    let trades = [];
    try { trades = JSON.parse(((prompt || '').match(/TRADES_JSON: (\[[\s\S]*?\])\n/) || [])[1] || '[]'); } catch { trades = []; }
    const total = trades.reduce((a, t) => a + (Number(t.R) || 0), 0);
    return {
      summary: `[mock] ${trades.length} trades, ${Math.round(total * 100) / 100}R in all. No trader model is connected to judge the process.`,
      kept: [], mistakes: [], ruleChanges: [], confidence: 0.3,
    };
  }
  // The gold desk. The levels were computed before the prompt was written, so
  // mock can name them; it cannot judge them.
  if (task.includes('[GOLD-BRIEF]')) {
    let g = {};
    try { g = JSON.parse(((prompt || '').match(/GOLD_JSON: (\{[\s\S]*?\})\n/) || [])[1] || '{}'); } catch { g = {}; }
    const p = g.pivots || {};
    return {
      summary: `[mock] Pivot ${p.pivot ?? '—'}, 24-hour range ${p.low24 ?? '—'}–${p.high24 ?? '—'}. No analyst model is connected, so this restates the computed levels without judgement.`,
      shortTerm: '[mock] see the scoreboard: the forecasts are graded there, beside the naive one',
      intraday: '[mock] not assessed',
      levels: { support: [p.s1, p.s2].filter((x) => x != null), resistance: [p.r1, p.r2].filter((x) => x != null) },
      risks: ['[mock] written without a model'],
      confidence: 0.3,
    };
  }
  if (task.includes('[NEWS-DIGEST]')) {
    const titles = [...(prompt || '').matchAll(/^- \[(\d+)\] (.+?) \((.+?)\)$/gm)].slice(0, 5);
    return {
      headline: '[mock] The newest headlines, unranked — no editor model is connected.',
      stories: titles.map((m) => ({ title: m[2], why: '[mock] not assessed', sources: [m[3]], impact: 'none', tickers: [] })),
      watch: [],
      confidence: 0.3,
    };
  }
  // A research note. Mock cannot read, so it quotes the first sentence of
  // each source and says that is all it did — low confidence, so the note
  // waits for a person instead of becoming knowledge on its own.
  if (task.includes('[LEARN-NOTE]')) {
    const srcs = [...(prompt || '').matchAll(/SOURCE (\d+): [^\n]*\n([^\n]*)/g)];
    return {
      summary: '[mock] No model read these sources; the first sentence of each is quoted below. Connect the local model for a real note.',
      claims: srcs.map((m) => ({ claim: `[mock] ${(m[2].match(/^[^.!?؟]*[.!?؟]?/) || [''])[0].slice(0, 200)}`, source: Number(m[1]) })),
      confidence: 0.2,
    };
  }
  // Every governance draft at once: a policy, an audit programme, a scene, a
  // line of copy. Mock writes a skeleton with the brief quoted back, so the
  // page and the adopt-a-draft path can be walked without a model.
  // The coach. Mock writes the rules the failed checks call for, as a careful
  // coach would, so the whole self-improvement loop can be walked without a model.
  if (task.includes('[COACH]')) {
    const missing = ((task.match(/contract fields missing: ([^\n.]+)/) || [])[1] || '').split(',').map((s) => s.trim()).filter(Boolean);
    const failed = ((task.match(/Failed checks: ([^\n—.]+)/) || [])[1] || '').split(',').map((s) => s.trim());
    const add = [];
    if (missing.length) add.push(`Always include every field of the output contract: ${missing.join(', ')}`);
    if (failed.includes('json')) add.push('Reply with only the JSON object — no text before or after it.');
    if (failed.includes('confidence')) add.push('State confidence honestly; when it is below your floor, say what is missing.');
    if (failed.includes('guards')) add.push('Check every answer against the guards you were given before you send it.');
    return { add, remove: [], why: '[mock] rules written from the failed checks' };
  }
  if (task.includes('[DRAFT:')) {
    const kind = (task.match(/\[DRAFT:([\w-]+)\]/) || [])[1] || 'document';
    const brief = (task.match(/\[DRAFT:[\w-]+\] ([^\n]{0,160})/) || [])[1] || '';
    return {
      title: `[mock] ${kind}`,
      markdown: `## [mock] ${kind}\n\n${brief}\n\n- [TO CONFIRM] No model is connected, so this is a skeleton. Connect the local model and ask again.`,
      items: [], openQuestions: ['[mock] written without a model'], confidence: 0.3,
    };
  }
  if (task.includes('[LOCAL-ASK]')) {
    return {
      answer: '[mock] The local model is not connected, so nobody read the snapshot. Start Ollama on the server, switch it on in Local AI, and ask again.',
      proposals: [],
      confidence: 0.3,
    };
  }
  if (task.includes('[ENG-ASSIST]')) {
    return { answer: '[mock] No model is connected, so nobody has read this code. Connect a provider key in Settings and ask again.', code: '', confidence: 0.3 };
  }
  // The app builder's first two stages. Structurally real so every gate can be
  // walked through for free; every line says that no model wrote it.
  if (task.includes('[APP-SPEC]')) {
    const name = ((prompt || '').match(/Name: ([^\n]+)/) || [])[1] || 'the app';
    return {
      summary: `[mock] ${name} — a placeholder specification. Connect a provider key and a product manager writes the real one.`,
      users: ['[mock] the owner'],
      features: [{ name: '[mock] Items', stories: ['[mock] As a user I can add and list items'], acceptance: ['[mock] Given no items, when I add one, then the list shows it'] }],
      screens: ['[mock] List', '[mock] Add'], dataModel: [{ entity: 'Item', fields: ['id', 'title', 'createdAt'] }],
      outOfScope: ['[mock] everything a real specification would list'], risks: ['[mock] written without a model'], confidence: 0.3,
    };
  }
  if (task.includes('[APP-ARCH]')) {
    return {
      summary: '[mock] The smallest thing that runs: a Node API on the standard library.', kind: 'node-api', stack: 'Node.js, node:http, node:test',
      structure: [{ path: 'src/server.js', purpose: '[mock] HTTP entry point' }, { path: 'test/', purpose: '[mock] tests' }],
      milestones: [
        { title: '[mock] Skeleton that starts and answers /health', goal: '[mock] A running server', acceptance: ['GET /health answers 200'] },
        { title: '[mock] The first feature', goal: '[mock] Items can be added and listed', acceptance: ['POST then GET returns the item'] },
      ],
      nfr: ['[mock] none considered'], risks: ['[mock] designed without a model'], confidence: 0.3,
    };
  }
  // Dispatching work to people. Mock spreads one placeholder assignment to each
  // of the first three people listed, so the plan → dispatch → nudge path is
  // demoable — and says on every line that a model did not choose it.
  if (task.includes('[WRITE:')) return '[mock] No model is connected, so nobody has written anything. Your own text is untouched.';
  if (s.includes('[DEPUTY]')) return { say: '[mock] No model is connected, so there is nobody here to think. Direct commands still work.', done: true };
  if (s.includes('[CREW-PLAN]')) {
    const goal = ((prompt || '').match(/Goal: ([^\n]+)/) || [])[1] || 'the goal';
    const people = [...(prompt || '').matchAll(/^(\d+) \| ([^|]+) \|/gm)].slice(0, 3);
    return {
      assignments: people.map(([, id, name], i) => ({
        employeeId: Number(id), title: `[mock] Part ${i + 1} of: ${goal.slice(0, 60)}`,
        details: '[mock] Placeholder assignment — connect a provider key and the program manager breaks the goal down properly.',
        priority: 'normal', dueDays: 3 + i, estimateH: 4, why: `[mock] ${name.trim()} is on the roster.`,
      })),
      rationale: '[mock] Spread evenly across the first people on the roster; no judgement was applied.',
      confidence: 0.3,
    };
  }
  // Website copy. Mock leaves the generated words alone rather than replacing
  // them with placeholders — an empty answer changes nothing.
  if (s.includes('[SITE-COPY]')) {
    return { siteCopy: {}, note: '[mock] Connect a provider key for a copywriter to rewrite the site.', confidence: 0.3 };
  }
  // Intelligence campaign shapes — keyed off the task brief, not the role.
  if (s.includes('"decisions"') && s.includes('approve|reject|hold')) {
    return { decisions: [], note: '[mock] Autonomy needs a real model to judge — connect a provider key.', confidence: 0.3 };
  }
  if (s.includes('"whereTheyDisagree"')) {
    return { whereTheyDisagree: '[mock] The parties disagree on an unstated assumption.', assessmentA: '[mock] Position A is partly supported.', assessmentB: '[mock] Position B raises a valid constraint.', recommendation: '[mock] Connect a provider key for real arbitration.', reasoning: '[mock] Placeholder.', needsOwnerDecision: true, confidence: 0.3 };
  }
  if (s.includes('"translation"')) {
    return { translation: '[mock] الترجمة التجريبية — أضف مفتاح مزوّد للحصول على ترجمة حقيقية.', notes: ['[mock] placeholder'], confidence: 0.3 };
  }
  if (s.includes('"stage":"onboarding')) {
    return { score: 3, stage: 'adopting', signals: ['[mock] placeholder signal'], nextStep: '[mock] Connect a provider key for a real assessment.', confidence: 0.3 };
  }
  if (s.includes('"deliverable"') && s.includes('"steps"')) {
    return {
      title: '[mock] Routed request',
      summary: '[mock] Mock routing — connect a provider key and the router reads the request properly.',
      deliverable: '[mock] A short written answer.',
      steps: [
        { dept: 'research', title: 'Gather context', brief: '[mock] Collect what is known.', kind: 'agent', agentId: 'AGT-RES-001' },
        { dept: 'docs', title: 'Write the answer', brief: '[mock] Draft the deliverable.', kind: 'agent', agentId: 'AGT-DOC-001' },
      ],
      confidence: 0.3,
    };
  }
  if (s.includes('"plan"') && s.includes('"assessment"')) {
    return { plan: [], assessment: '[mock] Orchestration runs on a real model — connect a provider key and the planner will dispatch work.', flagsForHumans: [], confidence: 0.3 };
  }
  if (s.includes('"markdown"')) {
    const t = (prompt || '').match(/Document:\s*([^\n]+)/)?.[1] || 'Document';
    return {
      title: `[mock] ${t}`,
      markdown: `# [mock] ${t}\n\nThis is a structurally valid placeholder so the document flow is demoable at zero cost.\n\n## Scope\n- [mock] Item one\n- [mock] Item two\n\n## Requirements\n| ID | Requirement | Priority |\n|---|---|---|\n| R-1 | [mock] Placeholder requirement | must |\n\n> Connect a provider key and this becomes a real, complete document.`,
      openQuestions: ['[mock] Connect a provider key for real content'],
      costTable: [{ item: '[mock] compute', monthlyUsd: 0 }],
      metrics: {},
      flags: ['[mock] placeholder — not a real analysis'],
      confidence: 0.3,
    };
  }
  // Driving a browser. Mock has no eyes: it cannot look at a screenshot and
  // decide what to click. So it does the one thing it can do honestly — reports
  // what it can see of the page and stops. It never guesses at an element
  // number, because a wrong click on a real website is a real consequence.
  if (s.includes('"do": "navigate|click') || (s.includes('ELEMENTS YOU CAN ACT ON') && s.includes('"think"'))) {
    const url = ((prompt || '').match(/^(https?:\/\/\S+)/m) || [])[1] || 'the current page';
    const count = ((prompt || '').match(/^\[\d+\]/gm) || []).length;
    return {
      think: '[mock] Reached ' + url + ' and found ' + count + ' element(s) that can be acted on.',
      do: 'stuck',
      why: '[mock] Deciding what to click needs a model that can read the page and the screenshot — connect a provider key. '
        + 'Everything else on this path is real: the browser was driven, the page was perceived, and the picture was kept.',
    };
  }

  // The hunt. Mock cannot judge whether evidence answers a question, so it never
  // says it does — but it can pull the distinctive words out of what was found,
  // which is exactly what a real model does with the "next" field. That way the
  // multi-round machinery is demoable and testable without a key, and without
  // mock ever claiming to have found something.
  if (s.includes('"answered"') && s.includes('"next"')) {
    const asked = new Set(((prompt || '').match(/Already searched[^\n]*/) || [''])[0]
      .toLowerCase().split(/[|:]/).map((x) => x.trim()).filter(Boolean));
    const words = [...new Set(((prompt || '').match(/[A-Z][a-zA-Z]{4,}/g) || []))]
      .filter((w) => !asked.has(w.toLowerCase()) && !['Question', 'Evidence', 'Already'].includes(w))
      .slice(0, 2);
    return {
      answered: false,
      confidence: 0.3,
      answer: null,
      citations: [],
      missing: '[mock] Deciding whether evidence answers a question needs a real model — connect a provider key.',
      next: words,
    };
  }

  if (s.includes('"orgs"')) {
    return { orgs: [], summary: '[mock] No executives known in mock mode — connect a provider key so the agent can name real people.' };
  }
  if (s.includes('"fixes"')) {
    return { fixes: [], summary: '[mock] No better domains known in mock mode — connect a provider key.' };
  }
  if (s.includes('"records"') && s.includes('"domain"')) {
    const seed = (prompt || '').length;
    return {
      records: [
        { name: '[mock] Example Energy Services', nameAr: '[تجريبي] شركة الطاقة', kind: 'company', sector: 'energy', country: null, city: null, region: null, sizeHint: 'SME', profile: '[mock] Placeholder candidate — mock mode returns a structurally valid record so the pipeline is demoable. Connect a provider key for real candidates.', domain: 'example.com', confidence: 0.3 },
        { name: `[mock] Sample Holding ${seed % 97}`, nameAr: null, kind: 'company', sector: null, country: null, city: null, region: null, sizeHint: null, profile: '[mock] Second placeholder candidate.', domain: 'iana.org', confidence: 0.25 },
      ],
      summary: '[mock] Mock candidates only — real collection needs a provider key. Web enrichment below still runs for real against these domains.',
      confidence: 0.3,
    };
  }
  if (s.includes('"verdict":"approve|request-changes|block"')) {
    return { verdict: 'approve', findings: [{ severity: 'low', claim: '[mock] Nit: naming could be clearer in one helper.', evidence: 'mock-review' }], confidence: 0.9 };
  }
  if (s.includes('"verdict":"pass|block"')) {
    return { verdict: 'pass', findings: [] };
  }
  if (s.includes('"verdict":"green|red"')) {
    return { report: [{ criterion: '[mock] All stated acceptance criteria', status: 'pass', evidence: 'mock-qa' }], verdict: 'green' };
  }
  if (s.includes('Tribunal Advocate')) {
    return { proposal: '[mock] Adopt the balanced option.', argument: '[mock] Lowest cost of reversal at comparable capability.', weaknesses: ['[mock] Vendor dependency'], evidenceCited: [] };
  }
  if (s.includes('Tribunal Critic')) {
    return { lens: 'mock', objections: [{ claim: '[mock] Exit path not yet documented.', severity: 'medium' }], scores: { conservative: 3, balanced: 4, innovative: 3 }, block: false };
  }
  if (s.includes('Tribunal Judge')) {
    return { outcome: 'approved_cond', consensusScore: 0.78, memo: '[mock] Balanced option approved with an exit-path condition.', conditions: ['[mock] Document exit path before GA'], dissent: ['[mock] Critic: vendor pricing risk past 5k MAU'], confidence: 0.8 };
  }
  if (s.includes('"classification"')) {
    return { classification: 'bug', severity: 'SEV3', dedupKey: 'mock-1', summary: '[mock] Minor impairment, workaround exists.' };
  }
  if (s.includes('"draft"') && s.includes('escalate')) {
    return { draft: '[mock] Thanks for reaching out — here is what we found…', triage: 'how-to', severity: 'low', escalate: false, confidence: 0.92 };
  }
  if (s.includes('"anomalies"')) {
    return { anomalies: [], summary: '[mock] Spend within expected bands.' };
  }
  if (s.includes('"claims"')) {
    return { claims: [{ claim: '[mock] Example market claim', source: '[Assumption]', verification: 'unverified', confidence: 0.5 }], summary: '[mock] Evidence pack placeholder.', confidence: 0.6 };
  }
  if (s.includes('"posts"')) {
    return { posts: [
      { platform: 'linkedin', text: '[mock] Building in public: our platform now routes every AI decision through a human gate. Here is why that matters →', hashtags: ['#AI', '#SaaS', '#BuildInPublic'], bestTime: 'Tue 10:00' },
      { platform: 'x', text: '[mock] Ship fast, audit everything. New: hash-chained decision log. 🔥', hashtags: ['#buildinpublic'], bestTime: 'Wed 17:00' },
    ], confidence: 0.85 };
  }
  if (s.includes('"svg"')) {
    return {
      spec: '[mock] Dark graphite field, ember-orange triangle mark, tight letter-spaced wordmark. 1200×630 social banner ratio.',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 315"><rect width="600" height="315" fill="#16130f"/><polygon points="300,70 380,220 220,220" fill="#ff6b2c"/><text x="300" y="262" fill="#e8e0d4" font-family="sans-serif" font-size="26" letter-spacing="8" text-anchor="middle">ALPHACORE</text><text x="300" y="286" fill="#8d8477" font-family="monospace" font-size="11" letter-spacing="4" text-anchor="middle">MOCK DESIGN — CONNECT A KEY</text></svg>',
      confidence: 0.8,
    };
  }
  if (s.includes('"nextSteps"')) {
    return { proposal: '[mock] Proposal draft: scoped pilot, 30-day success criteria, month-to-month terms. Pricing pending an approved pricing record — placeholder only.', nextSteps: ['[mock] Human reviews & sends proposal', '[mock] Book demo call'], confidence: 0.8 };
  }
  if (s.includes('"article"')) {
    return { title: '[mock] Why every AI action needs a human gate', article: '[mock] Draft article body — three sections: the problem with silent automation, the reservation-first budget model, and what an append-only audit chain buys you. Connect a provider key for real prose.', seoKeywords: ['ai governance', 'human in the loop', 'audit'], confidence: 0.8 };
  }
  // Somebody talking on the floor. Mock has nothing to say, but a colleague
  // who answers with a JSON summary is worse than one who says plainly that
  // there is no model behind them yet — that sentence is the whole point of a
  // demo mode, and it names the fix.
  if (s.includes('RECENT CONVERSATION')) {
    const ar = /[؀-ۿ]/.test(prompt || '');
    return {
      text: ar
        ? '[تجريبي] لا يوجد مزوّد نماذج موصول بعد، فلا أستطيع أن أجيب فعليًا. أضف مفتاحًا في الإعدادات ← مزوّدو الذكاء (DeepSeek مثلًا) وسأردّ عليك حقيقةً.'
        : '[mock] There is no model provider connected yet, so I cannot actually answer. Add a key in Settings → AI providers (DeepSeek, for example) and I will reply for real.',
      action: null,
    };
  }
  return { summary: '[mock] Task completed in mock mode — connect a provider key for real output.', confidence: 0.85 };
}

export async function call({ system, prompt }) {
  const obj = pick(system, prompt);
  // A model reads its playbook. Mock honours the one rule it can honour
  // mechanically — "include every field of the output contract" — so a
  // coach's rewrite changes what comes back, as it would with a model.
  if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
    for (const m of String(prompt || '').matchAll(/^- Always include every field of the output contract: (.+)$/gm)) {
      for (const f of m[1].split(',').map((s) => s.trim()).filter((s) => /^[A-Za-z_]\w*$/.test(s))) if (!(f in obj)) obj[f] = f === 'confidence' ? 0.6 : `[mock] ${f}`;
    }
  }
  const text = typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2);
  // Simulate plausible token counts so dashboards have something to show.
  const tokensIn = Math.ceil(((system || '').length + prompt.length) / 4);
  const tokensOut = Math.ceil(text.length / 4);
  await new Promise((r) => setTimeout(r, 120 + Math.random() * 300));
  return { text, tokensIn, tokensOut, latencyMs: 200 };
}
