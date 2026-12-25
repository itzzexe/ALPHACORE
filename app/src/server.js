// AlphaCore server — one process: HTTP API + static dashboard + worker
// loop + scheduled sweeps. No framework; node:http is enough at this scale.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { PORT, ROOT, mockMode } from './env.js';
import { bootCheck } from './production.js';
import './db.js';
import { audit, verifyChain } from './audit.js';
import { notify } from './notify.js';
import { sealPii } from './erasure.js';
import { seedChart, periodOf } from './ledger.js';
import { bookkeep } from './bookkeeper.js';
import { tick as standingTick } from './standing.js';
import { seedAgents, startWorkers } from './workflow.js';
import { expirySweep } from './registry.js';
import { advancePipelines } from './pipelines.js';
import { syncDrafts } from './support.js';
import { immuneTick } from './immune.js';
import { seedRituals } from './rituals.js';
import { syncCampaignDrafts } from './commercial.js';
import { syncDataRuns } from './data.js';
import { syncIntel } from './intel.js';
import { seedVendors, seedPeople } from './corporate.js';
import {
  seedAdmin, login, logout, userForToken, changeOwnPassword, lockSession, unlockSession,
  SecondFactorRequired, TooManyAttempts,
} from './auth.js';
import { mailTick } from './mail.js';
import { guestPass, iceServers, sweepRooms } from './calls.js';
import { handleSurf, surfTick, stopAll as stopBrowsers } from './surf.js';
import { agendaTick } from './agenda.js';
import { startStun } from './stun.js';
import { seedRisks, syncTasks, ruleRiskReviews } from './pm.js';
import { advanceJourneys } from './journey.js';
import { syncOutreachDrafts, ruleStaleRelations } from './relations.js';
import { syncStudioRuns } from './studio.js';
import { syncProposalDrafts } from './sales.js';
import { seedAutomations, nexusTick } from './nexus.js';
import { advanceBlueprints } from './systemdesign.js';
import { syncInfraPlans } from './infra.js';
import { syncFinReports } from './finreports.js';
import { maestroTick } from './maestro.js';
import { advanceRequests } from './requests.js';
import { syncDepartments, ruleAssetRenewals, ruleEnablementFromEvals } from './departments.js';
import { syncDisputes, ruleAutoDisputes } from './disputes.js';
import { seedPersonas } from './org.js';
import { autonomyTick } from './autonomy.js';
import { societyTick } from './society.js';
import { officesTick } from './offices.js';
import { syncExpansion } from './expansion.js';
import { advanceWorkstreams, syncAudits } from './cycles.js';
import { ensurePlaybooks, syncReflections, syncExternalMemory, gradeEpisodes } from './memory.js';
import { ensureChannels, syncChat } from './chat.js';
import { walletTick } from './wallet.js';
import { commsTick, verifyWebhook, receiveMessage, receiveCall, twiml } from './comms.js';
import { moneyWatch } from './money.js';
import { seedMarketingTeam, seedMarketingOps, syncMarketing } from './marketing.js';
// The outside world: credentials, connectors, the gate, the queue, and the
// systems that keep all of it honest.
import { seedConnectors, callConnector } from './connectors/index.js';
import { seedBrowserConnector } from './browser.js';
import { seedOracle } from './oracle.js';
import { seedBridge } from './core2/bridge.js';
import { contractExpirySweep } from './core2/procure.js';
import { certificateExpirySweep } from './core2/talent.js';
import { slaSweep } from './core2/ops.js';
import { obligationSweep, licenseSweep } from './core2/admin.js';
import { verifyState, exchangeCode, refreshExpiring } from './connectors/oauth.js';
import { handle as handleJob, enqueue as enqueueJob, jobsTick, reclaimStuck } from './jobs.js';
import { seedConstitution } from './constitution.js';
import { vaultSweep, getSecret } from './vault.js';
import { sealFinishedWork } from './provenance.js';
import { runRedTeam } from './redteam.js';
import { rebuildGraph } from './graph.js';
import { syncSkills, harvestProposals, inviteProposals } from './skills.js';
import { revenueTick, sourceFromIntel } from './revenue.js';
import { handleMcp } from './mcp.js';
import { handleUpgrade, liveTick, dropToken } from './live.js';
// The platform: many companies, a programmatic surface, installable
// departments, and the rhythm that runs all of it without somebody present.
import { superviseTenants, collectUsage, stopAll as stopTenants } from './tenants.js';
import { authenticateKey, recordCall as recordApiCall } from './apikeys.js';
import { webhookTick } from './webhooks.js';
import { seedPackages } from './packages.js';
import { chiefTick } from './chief.js';
import { seedSlos, observeTick, trimMetrics } from './observe.js';
import { takeBackup, drillRestore, drillDue } from './backup.js';
import { anchorNow } from './anchor.js';
import { handleSignals, alert, shipOffsite, archiveWal, lifecycleOverview } from './lifecycle.js';
import { metricsText, watchEventLoop, applyRetention, observabilityOverview } from './observability.js';
import { mcpTools } from './mcptools.js';
import { one, exec, q } from './db.js';
import { getSetting, setSetting } from './settings.js';

const PUBLIC_BASE = () => getSetting('PUBLIC_BASE_URL');

/**
 * The address a request came from, for rate limiting.
 *
 * X-Forwarded-For is trusted only when TRUST_PROXY is on. Trusting it by
 * default would let anybody send a fresh header on every attempt and turn the
 * whole limit into an ornament; ignoring it behind a real proxy would lump the
 * entire internet into one bucket. Both failure modes are silent, so it is a
 * setting the operator makes on purpose.
 */
function callerIp(req) {
  if (String(getSetting('TRUST_PROXY') ?? 'false') === 'true') {
    const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (fwd) return fwd;
  }
  return req.socket?.remoteAddress || null;
}

// Read once from the manifest rather than kept in a second place that drifts.
const VERSION = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'),
).version;
import { handleApi } from './api.js';
import { syncForge, servePreview, stopAllPreviews } from './forge.js';
import { syncReviews } from './engineering/reviews.js';
import { syncBuilds } from './engineering/builder.js';
import { syncAssist } from './engineering/assist.js';
import { receiveWebhook as receiveGitHub, ensureHubScopes } from './engineering/github.js';
import { syncSites } from './sites.js';
import { serversTick } from './servers.js';
import { monitorTick } from './monitor.js';
import { syncCrew, crewSweep } from './crew.js';
import { marketsTick, seedWatchlist } from './markets.js';
import { newsTick, seedFeeds } from './newsroom.js';
import { portfolioTick } from './portfolio.js';
import { tradingTick } from './trading.js';
import { goldTick } from './gold.js';
import { syncAsks, operatorTick } from './localai.js';
import { bootEngine, stopAll as stopEngine } from './engine.js';
import { learningTick, seedGuards } from './learning.js';
import { syncDraftJobs } from './drafts.js';
import { verifyPage } from './documents.js';
import { renewalSweep as insuranceRenewals } from './insurance.js';
import { due as sanctionsDue, refresh as refreshSanctions } from './sanctions.js';
import { rescreenSanctions as rescreenParties } from './aml.js';
import { rescreenOpen as rescreenPayments } from './core2/remit.js';
import { tick as reachTick } from './reach.js';
import { sweep as assuranceSweep } from './assurance.js';
import { readItem as readIntake } from './intake.js';
import { transcribe as transcribeMeeting } from './minutes.js';
import { verifyWebhook as verifyWhatsApp, signatureValid as whatsAppSigned, ingest as ingestWhatsApp } from './whatsapp.js';
import { authenticate as portalAuth, handle as portalHandle } from './portal.js';
import { lateSweep as processLateSweep } from './processruns.js';
import { sweep as insiderSweep } from './insider.js';
import { monthlyTick as boardPackTick } from './boardpack.js';
import { syncSelfImprove } from './selfimprove.js';
import { controlTick } from './control.js';
import { deputyTick } from './deputy.js';
import { snapshotToday as snapshotHealth } from './healthindex.js';
import { refreshDue as refreshLiveData } from './livedata.js';
import { refresh as refreshRadar } from './radar.js';
import './deploy.js';

seedAgents();
// The consultant is hired (or left paused) from its settings, so an install
// that switched it on keeps it across restarts and one that never did has an
// employee sitting quietly in the roster rather than a missing route.
seedOracle();
seedRituals();
seedVendors();
seedPeople();
seedAdmin();
seedRisks();
seedAutomations();
seedPersonas();
ensurePlaybooks();
ensureChannels();
seedMarketingTeam();
seedMarketingOps();
seedConnectors();
// Core 2 registers itself with the egress gate at boot, so a tool call from an
// agent is governed from the first request rather than from whenever somebody
// remembers to run a seed.
seedBridge();
// The enterprise clocks: help-desk SLAs, the regulatory calendar, licences.
// Hourly, like the contract and certificate watches; each announces once.
setInterval(() => {
  try { slaSweep(); obligationSweep(); licenseSweep(); } catch { /* next hour */ }
}, 3600 * 1000).unref?.();
// The browser is a service that leaves this machine, so the one gate has to be
// able to see it. Without this its calls are refused as an unknown connector.
seedBrowserConnector();
seedConstitution();
seedPackages();
seedSlos();

// Where the outside world should call us back. A blank here silently breaks
// OAuth returns and carrier webhooks, so first run writes the only value it
// can honestly know — this machine — and anyone deploying further out changes
// it in Settings. A wrong-looking localhost URL on a callback screen is far
// easier to notice than an empty one.
if (!getSetting('PUBLIC_BASE_URL')) setSetting('PUBLIC_BASE_URL', `http://localhost:${PORT}`);

// The first-run password is printed once and kept only as a hash. If that line
// was missed — window closed, output swallowed by a service manager, scrolled
// past — the account is unreachable and nothing on screen says what to do. So
// every boot that still finds an unclaimed account names the way back in.
{
  const waiting = q('SELECT username FROM users WHERE must_change = 1').map((u) => u.username);
  if (waiting.length) {
    console.log(`\n  ${waiting.join(', ')} ${waiting.length > 1 ? 'have' : 'has'} not chosen a password yet.`);
    console.log('  Lost the one printed at first run?  npm run reset-password\n');
  }
}

startWorkers();

// A tenant process must never try to be a control plane too: it runs one
// company, on the database file it was handed.
const IS_TENANT = Boolean(process.env.ALPHACORE_TENANT);

// ---------------------------------------------------------------------------
// The outside world runs on the job queue rather than on bare timers, because
// anything that leaves this machine can fail halfway and must be retried
// rather than repeated blindly.
// ---------------------------------------------------------------------------
handleJob('connector.call', async (p) => {
  const r = await callConnector(p);
  return { audit: { actorType: 'system', actorId: 'system:jobs', action: 'connector.called', subjectType: 'connector', subjectId: p.connector, payload: { capability: p.capability, verdict: r.verdict } } };
});
handleJob('oauth.refresh', async () => { await refreshExpiring(); });
handleJob('provenance.seal', async () => { sealFinishedWork(); });
handleJob('graph.rebuild', async () => { rebuildGraph(); });
handleJob('redteam.sweep', async () => { await runRedTeam(); });
handleJob('chain.anchor', async () => { await anchorNow({ actor: 'system:anchor' }); });
handleJob('backup.ship', async ({ file }) => { await shipOffsite(file); });
// Paper and recordings are read on this machine, off the request path: an
// invoice takes seconds, an hour of speech about an hour.
handleJob('intake.read', async ({ id }) => { await readIntake(id); });
handleJob('meeting.transcribe', async ({ id }) => { await transcribeMeeting(id); });
handleJob('wal.archive', async () => { archiveWal(); });
handleJob('retention.sweep', async () => { applyRetention(); });
handleJob('standing.tick', async () => {
  const r = await standingTick({});
  if (!r.fired.length && !r.expired) return {};
  return {
    audit: {
      actorType: 'system', actorId: 'system:standing', action: 'standing.fired',
      subjectType: 'standing', subjectId: 'tick',
      payload: { fired: r.fired.length, failed: r.fired.filter((f) => !f.ok).length, expired: r.expired },
    },
  };
});
handleJob('ledger.bookkeep', async () => {
  const r = bookkeep({ actor: 'agent:AGT-FIN-001' });
  if (!r.made.length && !r.problems.length) return {};
  return {
    audit: {
      actorType: 'agent', actorId: 'agent:AGT-FIN-001', action: 'ledger.bookkept',
      subjectType: 'ledger', subjectId: periodOf(),
      payload: { entries: r.made.length, waiting: r.made.filter((m) => m.waiting).length, problems: r.problems.length },
    },
  };
});
handleJob('revenue.chase', async ({ dealId }) => {
  const paid = one("SELECT id FROM invoices WHERE deal_id = ? AND state = 'paid'", dealId);
  if (paid) return {};
  const deal = one('SELECT name FROM deals WHERE id = ?', dealId);
  return { audit: { actorType: 'system', actorId: 'system:revenue', action: 'revenue.unpaid', subjectType: 'deal', subjectId: dealId, payload: { name: deal?.name, waitingDays: 7 } } };
});

// One job of each recurring kind at a time: the idempotency key means a slow
// sweep is never queued behind three copies of itself.
const enqueue0 = (kind) => {
  try { enqueueJob(kind, {}, { idempotency: `${kind}:${Math.floor(Date.now() / 60_000)}` }); }
  catch { /* already queued this minute */ }
};

// A company cannot post an entry before it has somewhere to post it. Seeding is
// idempotent: an account added by hand survives every restart after it.
try { seedChart(); } catch { /* the chart is already there */ }

// The queue drains continuously; everything below only decides what to put on it.
setInterval(() => { jobsTick().catch(() => { /* the queue retries on its own */ }); }, 2000).unref?.();
setInterval(() => { try { reclaimStuck(); } catch { /* next sweep */ } }, 5 * 60_000).unref?.();
setInterval(() => { enqueue0('oauth.refresh'); }, 5 * 60_000).unref?.();
setInterval(() => { enqueue0('provenance.seal'); }, 90_000).unref?.();
setInterval(() => { enqueue0('graph.rebuild'); }, 10 * 60_000).unref?.();
// The red team runs nightly-ish rather than constantly: it is a check, not a load.
setInterval(() => { enqueue0('redteam.sweep'); }, 6 * 3600 * 1000).unref?.();
// The record is worth as much as the last time somebody outside wrote down
// where it had got to. A company that has done nothing since the last one
// skips it rather than asking an authority to sign its own footprints.
setInterval(() => { enqueue0('chain.anchor'); }, Math.max(1, Number(getSetting('ANCHOR_EVERY_HOURS') || 6)) * 3600 * 1000).unref?.();
// Between backups, the write-ahead log is the difference between losing a day
// and losing four minutes.
setInterval(() => { enqueue0('wal.archive'); }, 15 * 60_000).unref?.();
// A chain that is never deleted plus a run history that only grows is a
// disk-full outage with a long fuse, and a full disk stops SQLite dead.
setInterval(() => { enqueue0('retention.sweep'); }, 6 * 3600 * 1000).unref?.();
// The books keep themselves. Every ten minutes rather than every event: an
// entry per model call would be technically correct and unreadable, and a
// ledger nobody reads is a ledger nobody checks.
setInterval(() => { enqueue0('ledger.bookkeep'); }, 10 * 60_000).unref?.();
// Standing orders. Every two minutes rather than every second: the schedules are
// hourly at their finest, and a tighter loop only buys the chance to fire twice.
setInterval(() => { enqueue0('standing.tick'); }, 2 * 60_000).unref?.();
// The synchronous hazard, measured rather than hoped about.
watchEventLoop();
setInterval(() => { try { vaultSweep(); } catch { /* next sweep */ } }, 12 * 3600 * 1000).unref?.();
// The revenue loop: source, then move every deal as far as its evidence allows.
setInterval(() => { try { revenueTick(); } catch { /* next tick */ } }, 20_000).unref?.();
setInterval(() => { try { sourceFromIntel({ limit: 2 }); } catch { /* next tick */ } }, 10 * 60_000).unref?.();
// Skills: ask, harvest, settle. Slow on purpose — a method is not a hot path.
setInterval(() => { try { syncSkills(); harvestProposals(); } catch { /* next tick */ } }, 60_000).unref?.();
setInterval(() => { try { inviteProposals(1); } catch { /* next tick */ } }, 4 * 3600 * 1000).unref?.();

// ---------------------------------------------------------------------------
// The platform layer.
// ---------------------------------------------------------------------------
// The rhythm: the company deciding what to work on, reviewing what happened,
// and correcting — the layer a person used to be. Each clock only acts when its
// period has actually turned over, so calling this often is cheap.
setInterval(() => { try { chiefTick(); } catch { /* the next turn tries again */ } }, 60_000).unref?.();
// The record checked against every rule it must obey; what fails climbs by itself.
setTimeout(() => { try { controlTick(); } catch { /* the next sweep is five minutes away */ } }, 20_000).unref?.();
setInterval(() => { try { controlTick(); } catch { /* next sweep */ } }, 5 * 60_000).unref?.();
// What the deputy would lean over and say: the morning, the evening, and anything critical.
setInterval(() => { try { deputyTick(); } catch { /* next minute */ } }, 60_000).unref?.();
// Watch itself, and apply the remedy rather than waiting to be noticed.
setInterval(() => { try { observeTick(); } catch { /* next pass */ } }, 30_000).unref?.();
setInterval(() => { try { trimMetrics(); } catch { /* next pass */ } }, 6 * 3600 * 1000).unref?.();
// Tell other software what happened, off the same chain the dashboard reads.
setInterval(() => { try { webhookTick(); } catch { /* the queue retries */ } }, 4000).unref?.();
// A backup every six hours, and one on the way out.
setInterval(() => { try { takeBackup({ kind: 'scheduled', actor: 'system:backup' }); } catch { /* next window */ } }, 6 * 3600 * 1000).unref?.();

// Only the control plane runs other companies.
if (!IS_TENANT) {
  setInterval(() => { try { superviseTenants(); } catch { /* next sweep */ } }, 30_000).unref?.();
  setInterval(() => { try { collectUsage(); } catch { /* next sweep */ } }, 5 * 60_000).unref?.();
}

// Stopping is not the same as being killed. A process that exits the instant it
// is asked leaves runs marked as running that nothing owns, and they stay that
// way until a boot that may not come for hours. Draining costs a few seconds.
handleSignals({ onStop: () => { if (!IS_TENANT) { try { stopTenants(); } catch { /* going down anyway */ } } } });
setInterval(() => { try { syncMarketing(); } catch { /* next tick retries */ } }, 4000).unref?.();
// Employees answer in the room they were mentioned in, as soon as their run lands.
setInterval(() => { syncChat().catch(() => { /* next tick retries */ }); }, 2500).unref?.();
// The treasury watches the chain: balances, incoming payments, invoices closing
// themselves. Reading only — nothing here can move money.
setInterval(() => { walletTick().catch(() => { /* next tick retries */ }); }, 20_000).unref?.();
// Scripts and replies land as soon as the employee finishes writing them.
setInterval(() => { commsTick().catch(() => { /* next tick retries */ }); }, 3000).unref?.();
setInterval(() => { try { moneyWatch(); } catch { /* next tick retries */ } }, 30 * 60 * 1000).unref?.();
setInterval(() => { try { syncTasks(); } catch { /* next tick retries */ } }, 3000).unref?.();
setInterval(() => { try { ruleRiskReviews(); } catch { /* next tick retries */ } }, 6 * 3600 * 1000).unref?.();
setInterval(() => { try { advancePipelines(); } catch { /* next tick retries */ } }, 2000).unref?.();
setInterval(() => { try { syncDrafts(); syncCampaignDrafts(); syncDataRuns(); syncOutreachDrafts(); syncStudioRuns(); syncProposalDrafts(); } catch { /* next tick retries */ } }, 3000).unref?.();
setInterval(() => { try { nexusTick(); } catch { /* next tick retries */ } }, 5000).unref?.();
setInterval(() => { try { syncIntel(); } catch { /* next tick retries */ } }, 3500).unref?.();
setInterval(() => { try { advanceBlueprints(); } catch { /* next tick retries */ } }, 3000).unref?.();
setInterval(() => { try { syncInfraPlans(); syncFinReports(); } catch { /* next tick retries */ } }, 3000).unref?.();
// Build and run: engineer proposals and copy coming back, plans for the crew,
// the monitors, the fleet's vital signs, and the hourly look at what is slipping.
setInterval(() => { try { syncForge(); syncSites(); syncCrew(); } catch { /* next tick retries */ } }, 3000).unref?.();
// The engineering floor: reviews folded in, builds moved along, answers delivered.
// Each in its own try, so one stuck build cannot stop every review behind it.
setInterval(() => {
  try { syncReviews(); } catch { /* next tick */ }
  try { syncBuilds(); } catch { /* next tick */ }
  try { syncAssist(); } catch { /* next tick */ }
}, 3000).unref?.();
try { ensureHubScopes(); } catch { /* the connector catalogue is seeded later on a first boot */ }
setInterval(() => { monitorTick().catch(() => { /* next tick */ }); }, 15_000).unref?.();
// The markets desk and the newsroom. Each clock checks its own interval, so
// the timers are cheap; the work happens when a quote or a feed is due, and
// the daily pass once a day after the configured hour. Nothing on these
// clocks can buy anything — an order still waits for a person.
try { seedWatchlist(); seedFeeds(); } catch { /* a first boot seeds on the next start */ }
setInterval(() => { marketsTick().catch(() => { /* next tick */ }); }, 15_000).unref?.();
setInterval(() => { newsTick().catch(() => { /* next tick */ }); }, 60_000).unref?.();
setInterval(() => { try { portfolioTick(); operatorTick(); } catch { /* next tick */ } }, 20_000).unref?.();
// The trading floor keeps New York's clock: the scan before the open, plans
// evaluated through the session, every open trade watched to its stop, its
// target or the flat-by time.
setInterval(() => { tradingTick().catch(() => { /* next tick */ }); }, 20_000).unref?.();
// The gold desk runs by the second: forecasts are made and graded on a
// one-second grid, and a slow second simply waits for the next.
setInterval(() => { goldTick().catch(() => { /* next second */ }); }, 1_000).unref?.();
// The built-in engine comes back with the process, and goes with it: a
// llama.cpp server left running after AlphaCore stops is two gigabytes of
// memory that nothing is using.
try { bootEngine(); } catch { /* the Local AI page says why */ }
for (const sig of ['SIGINT', 'SIGTERM', 'exit']) process.once(sig, () => { try { stopEngine(); } catch { /* exiting */ } });
// Learning: lessons from what went wrong, the research loop, the weekly exam.
try { seedGuards(); } catch { /* next boot */ }
setInterval(() => { learningTick().catch(() => { /* next tick */ }); }, 5 * 60_000).unref?.();
// Governance drafts land as soon as the employee finishes; cover that is about
// to lapse is announced once per policy.
setInterval(() => { try { syncDraftJobs(); } catch { /* next tick */ } }, 5000).unref?.();
// The self-improvement loop moves when its runs finish: grade, judge, coach, run again.
setInterval(() => { try { syncSelfImprove(); } catch { /* next tick */ } }, 5000).unref?.();
// One reading of the health index a day, so its trend is what it said then. Cheap to ask hourly; it writes once.
setTimeout(() => { try { snapshotHealth(); } catch { /* tomorrow */ } }, 30000).unref?.();
setInterval(() => { try { snapshotHealth(); } catch { /* next hour */ } }, 3600000).unref?.();
// Live data looks every five minutes; each service is asked only once its last answer has aged out.
setTimeout(() => { refreshLiveData().catch(() => { /* next pass */ }); }, 20000).unref?.();
setInterval(() => { refreshLiveData().catch(() => { /* next pass */ }); }, 5 * 60_000).unref?.();
// The radar reads its subjects after the ground has been read; each source is asked only when it has aged out.
setInterval(() => { refreshRadar().catch(() => { /* next pass */ }); }, 20 * 60_000).unref?.();
setTimeout(() => { refreshRadar().catch(() => { /* next pass */ }); }, 90_000).unref?.();
setInterval(() => { try { insuranceRenewals(); } catch { /* next hour */ } }, 60 * 60_000).unref?.();
// The sanctions lists, once a day when switched on; whoever is on the books and
// every payment not yet released is screened again against what changed.
setInterval(() => {
  if (!sanctionsDue()) return;
  refreshSanctions().then(() => { rescreenParties(); rescreenPayments(); }).catch(() => { /* the AML page shows the error */ });
}, 60 * 60_000).unref?.();
// Once a month the newest backup is opened as if the server were gone; a
// failure is an alert, because a backup that does not open is not one.
setInterval(() => {
  try {
    if (!drillDue()) return;
    const d = drillRestore({ actor: 'system:backup' });
    if (!d.ok) alert({ level: 'error', subject: 'A restore drill failed', text: `The newest backup did not open cleanly: ${d.error || d.integrity || 'chain broken'}` }).catch(() => {});
  } catch { /* tomorrow */ }
}, 6 * 3600_000).unref?.();
// The governance map looks across the assurance departments for the links a
// person should make; hourly is fresh enough for findings and risks.
setInterval(() => { try { assuranceSweep(); } catch { /* next hour */ } }, 60 * 60_000).unref?.();
// Late process steps announced once each, the record read for insider
// patterns, and last month's board pack built on the first of the month.
setInterval(() => {
  try { processLateSweep(); } catch { /* next hour */ }
  try { insiderSweep(); } catch { /* next hour */ }
  try { boardPackTick(); } catch { /* next hour */ }
}, 60 * 60_000).unref?.();
// Whoever linked a phone hears within a minute that something waits for them.
setInterval(() => { reachTick().catch(() => { /* the gate's log says why */ }); }, 60_000).unref?.();
setInterval(() => { serversTick().catch(() => { /* next sweep */ }); }, 5 * 60_000).unref?.();
setInterval(() => { try { crewSweep(); } catch { /* next sweep */ } }, 60 * 60_000).unref?.();
for (const sig of ['SIGINT', 'SIGTERM', 'exit']) process.once(sig, () => { try { stopAllPreviews(); } catch { /* exiting */ } if (sig !== 'exit') process.exit(0); });
setInterval(() => { maestroTick().catch(() => { /* next tick retries */ }); }, 20_000).unref?.();
setInterval(() => { autonomyTick().catch(() => { /* next tick retries */ }); }, 15_000).unref?.();
// The social layer runs slowly on purpose — a workplace does not talk constantly.
setInterval(() => { societyTick().catch(() => { /* next tick retries */ }); }, 8 * 60_000).unref?.();
// Off until somebody starts it, and then it is the whole department: people
// move, meet, argue, and occasionally walk away having learned something.
setInterval(() => { officesTick().catch(() => { /* next tick retries */ }); }, 6 * 60_000).unref?.();
setInterval(() => { try { advanceRequests(); } catch { /* next tick retries */ } }, 3000).unref?.();
setInterval(() => { try { syncExpansion(); } catch { /* next tick retries */ } }, 3500).unref?.();
// The iteration engine: audits land first, then workstreams move a phase.
setInterval(() => { try { syncAudits(); advanceWorkstreams(); } catch { /* next tick retries */ } }, 3000).unref?.();
// Memory: land reflections quickly; fold in knowledge and audit grades slowly.
setInterval(() => { try { syncReflections(); } catch { /* next tick retries */ } }, 4000).unref?.();
setInterval(() => { try { syncExternalMemory(); gradeEpisodes(); } catch { /* next tick retries */ } }, 60_000).unref?.();
setInterval(() => { try { syncDepartments(); syncDisputes(); } catch { /* next tick retries */ } }, 3000).unref?.();
setInterval(() => { try { ruleAssetRenewals(); ruleEnablementFromEvals(); ruleAutoDisputes(); } catch { /* next tick retries */ } }, 6 * 3600 * 1000).unref?.();
setInterval(() => { try { advanceJourneys(); } catch { /* next tick retries */ } }, 2500).unref?.();
setInterval(() => { try { ruleStaleRelations(); } catch { /* next tick retries */ } }, 6 * 3600 * 1000).unref?.();
setInterval(() => { try { immuneTick(); } catch { /* next tick retries */ } }, 60_000).unref?.();
// The badge on every page reads the incremental proof; this walks the whole
// chain again on a clock, so an edit deep in the record that left the tip
// alone is found within ten minutes rather than whenever somebody looks.
setInterval(() => {
  try {
    const v = verifyChain();
    if (!v.ok) notify({ level: 'error', source: 'audit', message: `The audit chain is broken at entry ${v.brokenAt}. Something changed the record outside the platform.`, subjectType: 'audit', subjectId: 'chain' });
  } catch { /* next round */ }
}, 10 * 60_000).unref?.();
setInterval(() => { try { expirySweep(); } catch { /* logged via audit on success */ } }, 60 * 60 * 1000).unref?.();
// The contract watch, on the same hourly cadence as the registry sweep and
// idempotent by queue key, so running it often costs nothing.
setInterval(() => { try { contractExpirySweep(); } catch { /* best effort */ } }, 60 * 60 * 1000).unref?.();
setInterval(() => { try { certificateExpirySweep(); } catch { /* best effort */ } }, 60 * 60 * 1000).unref?.();

// The desk: letters in, reminders out, and browsers nobody came back to.
setInterval(() => { try { mailTick(); agendaTick(); surfTick(); } catch { /* next minute */ } }, 60_000).unref?.();
try { sweepRooms(); } catch { /* the rooms read as they were left */ }
if (Number(getSetting('STUN_PORT'))) startStun(Number(getSetting('STUN_PORT')));
for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => { stopBrowsers().catch(() => { /* exiting */ }); });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  // The manifest must arrive as JSON or the browser will not read it, and a
  // service worker served as anything but JavaScript is refused outright.
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
};

// Thirty knocks a minute from one address: plenty for a family on one line, useless for guessing keys.
const knocks = new Map();
function knock(ip) {
  const now = Math.floor(Date.now() / 60_000);
  if (knocks.size > 5000) knocks.clear();
  const k = knocks.get(ip);
  const n = k?.at === now ? k.n + 1 : 1;
  knocks.set(ip, { at: now, n });
  return n <= 30;
}

const publicDir = path.join(ROOT, 'public');

// The console is about two hundred files of uncompressed JavaScript, and every
// page used to fetch each one in full, every time. Now each file is read and
// gzipped once per change on disk, carries an ETag, and is revalidated rather
// than re-sent: an unchanged file costs a 304 of a few bytes. `no-cache` still
// asks the server every time, so nobody is ever shown last week's app.js.
const staticCache = new Map();
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.svg', '.json', '.webmanifest']);
function staticEntry(file) {
  const st = fs.statSync(file);
  const key = `${st.size}-${st.mtimeMs}`;
  const hit = staticCache.get(file);
  if (hit && hit.key === key) return hit;
  const raw = fs.readFileSync(file);
  const ext = path.extname(file);
  const entry = {
    key,
    raw,
    gz: COMPRESSIBLE.has(ext) && raw.length > 1024 ? zlib.gzipSync(raw, { level: 6 }) : null,
    etag: `"${crypto.createHash('sha1').update(raw).digest('base64url').slice(0, 20)}"`,
    type: MIME[ext] || 'application/octet-stream',
  };
  staticCache.set(file, entry);
  return entry;
}

function serveStatic(req, res, urlPath) {
  let rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  let file = path.resolve(publicDir, rel);
  if (!file.startsWith(publicDir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    // SPA fallback
    file = path.join(publicDir, 'index.html');
    if (!fs.existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
  }
  const e = staticEntry(file);
  const headers = { 'content-type': e.type, etag: e.etag, 'cache-control': 'no-cache', 'content-security-policy': "frame-ancestors 'self'", vary: 'accept-encoding' };
  if (req.headers['if-none-match'] === e.etag) { res.writeHead(304, headers); res.end(); return; }
  if (e.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    res.writeHead(200, { ...headers, 'content-encoding': 'gzip', 'content-length': e.gz.length });
    res.end(e.gz);
    return;
  }
  res.writeHead(200, { ...headers, 'content-length': e.raw.length });
  res.end(e.raw);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  try {
    // Carrier callbacks. These cannot carry a session token — the phone network
    // is calling us — so they are authenticated by the carrier's own signature
    // instead, and they are the only unauthenticated write surface.
    // GitHub signs its deliveries with a shared secret over the raw body, so it
    // is checked here, before anything is parsed, and nowhere else.
    if (url.pathname === '/webhooks/github' && req.method === 'POST') {
      const chunks = [];
      let size = 0;
      for await (const c of req) { size += c.length; if (size > 5_000_000) { res.writeHead(413); res.end('too large'); return; } chunks.push(c); }
      const r = await receiveGitHub({
        event: req.headers['x-github-event'], delivery: req.headers['x-github-delivery'],
        raw: Buffer.concat(chunks).toString('utf8'), signature: req.headers['x-hub-signature-256'],
      });
      res.writeHead(r.status, { 'content-type': 'text/plain' }); res.end(r.body);
      return;
    }
    // WhatsApp: the subscription handshake answers only our own verify token,
    // and a delivery is accepted only when its signature matches the app secret.
    if (url.pathname === '/webhooks/whatsapp') {
      if (req.method === 'GET') {
        const challenge = verifyWhatsApp(url.searchParams);
        res.writeHead(challenge ? 200 : 403, { 'content-type': 'text/plain' });
        res.end(challenge || 'forbidden');
        return;
      }
      const chunks = [];
      let size = 0;
      for await (const c of req) { size += c.length; if (size > 2_000_000) { res.writeHead(413); res.end('too large'); return; } chunks.push(c); }
      const raw = Buffer.concat(chunks);
      if (!whatsAppSigned(raw, req.headers['x-hub-signature-256'])) { res.writeHead(401); res.end('bad signature'); return; }
      try { ingestWhatsApp(JSON.parse(raw.toString('utf8'))); } catch { /* malformed: acknowledged, nothing stored */ }
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.end('ok');
      return;
    }
    if (url.pathname.startsWith('/webhooks/')) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks).toString('utf8');
      const params = Object.fromEntries(new URLSearchParams(raw));
      const full = `${PUBLIC_BASE() || `http://localhost:${PORT}`}${req.url}`;
      if (!verifyWebhook(full, params, req.headers['x-twilio-signature'])) {
        res.writeHead(403); res.end('signature check failed');
        return;
      }
      const xml = (body) => { res.writeHead(200, { 'content-type': 'text/xml' }); res.end(body); };
      if (url.pathname === '/webhooks/sms') {
        receiveMessage({ from: params.From, to: params.To, body: params.Body, sid: params.MessageSid, channel: String(params.From || '').startsWith('whatsapp:') ? 'whatsapp' : 'sms' });
        return xml('<?xml version="1.0" encoding="UTF-8"?><Response/>');
      }
      if (url.pathname === '/webhooks/voice') {
        return xml(receiveCall({ from: params.From, to: params.To, sid: params.CallSid }).twiml);
      }
      if (url.pathname === '/webhooks/voice/twiml') {
        const call = one('SELECT * FROM calls WHERE id = ?', Number(url.searchParams.get('call')));
        return xml(call ? twiml(call) : '<?xml version="1.0" encoding="UTF-8"?><Response><Hangup/></Response>');
      }
      if (url.pathname === '/webhooks/voice/status' || url.pathname === '/webhooks/voice/transcript') {
        const id = Number(url.searchParams.get('call'));
        const call = id ? one('SELECT direction, from_number, to_number FROM calls WHERE id = ?', id) : null;
        if (call) {
          // The carrier hands back what somebody said out loud and where the
          // audio of them saying it lives. Both are sealed here, before the
          // UPDATE — this is the write path, and there is no later point at
          // which the plaintext would not already be on the disk.
          const person = call.direction === 'in' ? call.from_number : call.to_number;
          const seal = (v) => (v ? sealPii(v, { kind: 'contact', identifier: person }) : null);
          exec(`UPDATE calls SET state = CASE WHEN ? IN ('completed','failed','busy','no-answer') THEN 'completed' ELSE state END,
                outcome = COALESCE(?, outcome), duration_s = COALESCE(?, duration_s),
                transcript = COALESCE(?, transcript), recording = COALESCE(?, recording),
                ended_at = COALESCE(ended_at, datetime('now')) WHERE id = ?`,
          params.CallStatus || null, params.CallStatus === 'completed' ? 'reached' : params.CallStatus || null,
          params.CallDuration ? Number(params.CallDuration) : null,
          seal(params.TranscriptionText), seal(params.RecordingUrl), id);
        }
        return xml('<?xml version="1.0" encoding="UTF-8"?><Response/>');
      }
      res.writeHead(404); res.end('no such webhook');
      return;
    }
    // The OAuth callback. It cannot carry a session token either — the identity
    // provider is redirecting a browser here — so it is authenticated by the
    // signed state parameter that this server issued minutes earlier.
    if (url.pathname === '/oauth/callback') {
      const state = url.searchParams.get('state');
      const code = url.searchParams.get('code');
      const connector = verifyState(state);
      const page = (msg, ok) => {
        res.writeHead(ok ? 200 : 400, { 'content-type': 'text/html; charset=utf-8' });
        res.end(`<!doctype html><meta charset="utf-8"><title>AlphaCore</title>
          <body style="font:15px system-ui;padding:40px;background:#0e0e11;color:#eee">
          <h2 style="color:${ok ? '#6fc487' : '#f0685a'}">${msg}</h2>
          <p>You can close this tab and go back to the Integrations page.</p>`);
      };
      if (!connector || !code) return page('That callback did not come from here.', false);
      const conn = one('SELECT config FROM connectors WHERE id = ?', connector);
      const cfg = conn?.config ? JSON.parse(conn.config) : {};
      const base = connector.toUpperCase().replace(/[^A-Z0-9]/g, '_');
      try {
        await exchangeCode({
          connector, provider: cfg.provider || 'google', code,
          clientId: getSecret(`${base}_CLIENT_ID`) || cfg.clientId,
          clientSecret: getSecret(`${base}_CLIENT_SECRET`),
          redirectUri: `${PUBLIC_BASE() || `http://localhost:${PORT}`}/oauth/callback`,
        });
        return page(`${connector} is connected — in dry-run until you arm it.`, true);
      } catch (err) {
        return page(`Could not finish the handshake: ${String(err.message).slice(0, 200)}`, false);
      }
    }

    // Prometheus. Conventionally unauthenticated, and that convention is wrong
    // here: this carries model spend, queue depth, incident counts and how long
    // the chain has gone unwitnessed. A scrape token is the smallest thing that
    // keeps it safe without making Prometheus a special case.
    if (url.pathname === '/metrics') {
      const want = getSetting('METRICS_TOKEN');
      const given = req.headers['x-metrics-token']
        || String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      if (want && given !== want) {
        res.writeHead(401, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'metrics token required' }));
        return;
      }
      if (!want && !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket?.remoteAddress)) {
        // With no token set, answer only this machine — so a scrape endpoint is
        // never accidentally open to a network somebody forgot about.
        res.writeHead(403, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ error: 'set METRICS_TOKEN to scrape this from anywhere but localhost' }));
        return;
      }
      res.writeHead(200, { 'content-type': 'text/plain; version=0.0.4; charset=utf-8' });
      res.end(metricsText());
      return;
    }

    // AlphaCore as an MCP server: an outside agent drives the company through
    // the same permissions a person would have, using that person's token.
    if (url.pathname === '/mcp') {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const raw = Buffer.concat(chunks).toString('utf8');
      const token = req.headers['x-auth-token'] || String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      const user = userForToken(token);
      const send = (obj) => {
        res.writeHead(obj ? 200 : 202, { 'content-type': 'application/json' });
        res.end(obj ? JSON.stringify(obj) : '');
      };
      if (!user) return send({ jsonrpc: '2.0', id: null, error: { code: -32001, message: 'authentication required — send a AlphaCore token' } });
      let body;
      try { body = JSON.parse(raw); } catch { return send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'that was not JSON' } }); }
      return send(await handleMcp(body, { user, tools: mcpTools }));
    }

    // A project preview from the software factory. Authenticated by a signed
    // link rather than the console header, because an iframe cannot send one.
    if (url.pathname.startsWith('/preview/')) { servePreview(req, res, url); return; }

    // Whoever holds a printed document can check it without an account: the
    // code is the credential, and the page shows the record, never the text.
    // The portal's own small API. A customer or supplier holds a link, not an
    // account: the token names one party, and the console's permissions never
    // see these requests.
    if (url.pathname.startsWith('/portal-api/')) {
      const send = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
      let account;
      try { account = portalAuth(String(req.headers['x-portal-token'] || '')); } catch (e) { return send(e.status || 429, { error: e.message }); }
      if (!account) return send(401, { error: 'this link has expired or was withdrawn — ask the company for a new one' });
      let body = {};
      if (req.method === 'POST') {
        const chunks = [];
        let size = 0;
        for await (const c of req) { size += c.length; if (size > 15_000_000) return send(413, { error: 'too large' }); chunks.push(c); }
        try { body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { return send(400, { error: 'that was not JSON' }); }
      }
      try { return send(200, portalHandle(account, req.method, url.pathname.slice('/portal-api'.length), body)); }
      catch (e) { return send(e.status || 500, { error: e.status ? e.message : 'something went wrong' }); }
    }

    // Somebody outside who was sent a link to one call. The link's key is the
    // credential; what it buys is a name in that call's waiting room.
    if (url.pathname.startsWith('/join-api/')) {
      const send = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
      if (!knock(callerIp(req))) return send(429, { error: 'too many tries — wait a minute' });
      try {
        if (url.pathname === '/join-api/knock' && req.method === 'POST') {
          let raw = '';
          for await (const c of req) { raw += c; if (raw.length > 4000) return send(413, { error: 'too large' }); }
          const b = JSON.parse(raw || '{}');
          const pass = guestPass({ room: b.room, key: b.key, name: b.name });
          return send(200, { ...pass, ...iceServers({ host: req.headers.host, who: 'guest' }) });
        }
        return send(404, { error: 'no such page' });
      } catch (e) { return send(e.status || 400, { error: e.status ? e.message : 'that was not understood' }); }
    }

    if (url.pathname.startsWith('/verify/') && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' });
      res.end(verifyPage(decodeURIComponent(url.pathname.slice('/verify/'.length))));
      return;
    }

    if (url.pathname.startsWith('/api/')) {
      let body = null;
      if (req.method === 'POST' || req.method === 'PUT') {
        // Read before anybody has been identified, so a stranger gets room to
        // sign in and no more: an unbounded read is this machine's memory,
        // offered to whoever asks. A person's ceiling is an hour's recording.
        const cap = userForToken(req.headers['x-auth-token'] || null) ? 90e6 : (req.headers['x-api-key'] || req.headers.authorization) ? 36e6 : 1e6;
        const chunks = [];
        let size = 0;
        for await (const c of req) {
          size += c.length;
          if (size > cap) { res.writeHead(413, { 'content-type': 'application/json', connection: 'close' }); res.end(JSON.stringify({ error: 'that is too large to send' })); return; }
          chunks.push(c);
        }
        const raw = Buffer.concat(chunks).toString('utf8');
        body = raw ? JSON.parse(raw) : {};
      }

      const json = (status, obj) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
      const token = req.headers['x-auth-token'] || null;

      // Liveness — the only other unauthenticated surface, and deliberately
      // the dullest endpoint in the system: it answers "is this process
      // alive and can it read its own database", and nothing about the
      // company. Load balancers, container healthchecks and CI need a probe
      // that does not carry a credential; /api/health does carry one.
      // The API description. Public on purpose: it lists paths and the
      // permission each needs, which is what a well-written manual would say
      // anyway, and requiring a token to read how to get a token is a joke
      // that costs somebody an afternoon.
      if (url.pathname === '/api/openapi.json') {
        const spec = path.join(publicDir, 'openapi.json');
        if (!fs.existsSync(spec)) return json(404, { error: 'not generated — run: npm run openapi' });
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
        res.end(fs.readFileSync(spec));
        return;
      }

      if (url.pathname === '/api/ping') {
        let dbOk = true;
        try { one('SELECT 1 AS ok'); } catch { dbOk = false; }
        return json(dbOk ? 200 : 503, {
          ok: dbOk,
          name: 'alphacore',
          version: VERSION,
          uptimeSeconds: Math.round(process.uptime()),
        });
      }

      // Auth endpoints — the only unauthenticated surface.
      if (url.pathname === '/api/auth/login' && req.method === 'POST') {
        try {
          return json(200, login(body?.username, body?.password, { code: body?.code, ip: callerIp(req) }));
        } catch (e) {
          // Three different answers, because they mean three different things
          // and the caller has to do something different about each.
          if (e instanceof SecondFactorRequired) {
            return json(200, { secondFactorRequired: true, methods: e.methods });
          }
          if (e instanceof TooManyAttempts) {
            res.setHeader?.('retry-after', String(e.retryAfterSeconds));
            return json(429, { error: e.message, retryAfterSeconds: e.retryAfterSeconds });
          }
          return json(401, { error: e.message });
        }
      }
      if (url.pathname === '/api/auth/logout' && req.method === 'POST') {
        if (token) { dropToken(token); logout(token); }
        return json(200, { ok: true });
      }

      // Two ways in. A session token belongs to a person at a keyboard; an API
      // key belongs to another piece of software and carries only the scopes it
      // was granted. Everything downstream treats them identically, which is
      // the point — a key cannot reach anything a person with the same
      // permissions could not.
      let user = userForToken(token);
      let keyId = null;
      if (!user) {
        const presented = req.headers['x-api-key'] || String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
        const asKey = authenticateKey(presented);
        if (asKey?.rateLimited) {
          return json(429, { error: `this key is limited to ${asKey.limit} calls a minute`, retryAfterSeconds: 60 });
        }
        if (asKey) { user = asKey; keyId = asKey.keyId; }
      }
      if (!user) return json(401, { error: 'authentication required' });
      if (url.pathname === '/api/auth/me') return json(200, { user });
      // A locked screen is locked here, not only drawn over there: until the
      // password comes, this session is answered nothing about the company.
      if (url.pathname === '/api/auth/lock' && req.method === 'POST' && !user.isKey) { dropToken(token); return json(200, lockSession(token)); }
      if (url.pathname === '/api/auth/unlock' && req.method === 'POST' && !user.isKey) {
        try { return json(200, unlockSession(token, body?.password, { ip: callerIp(req) })); } catch (e) { return json(e instanceof TooManyAttempts ? 429 : 401, { error: e.message }); }
      }
      if (user.locked) return json(423, { error: 'the screen is locked', locked: true });

      // An account still carrying its generated password can do exactly two
      // things: look at itself, and replace that password. Enforced here rather
      // than asked for in the interface, because a prompt the client can skip
      // is not a requirement.
      if (user.mustChangePassword && url.pathname !== '/api/auth/password') {
        return json(403, {
          error: 'this account is still using the password generated at first run — change it before anything else',
          mustChangePassword: true,
        });
      }
      // The same for a required one-time code: until it is set up, the account
      // can do what setting it up takes, and nothing else.
      if (user.mustEnrolTotp && !['/api/auth/password', '/api/account/security', '/api/account/totp/begin', '/api/account/totp/confirm'].includes(url.pathname)) {
        return json(403, {
          error: 'this company requires a one-time code for this account — set one up before anything else',
          mustEnrolTotp: true,
        });
      }
      if (url.pathname === '/api/auth/password' && req.method === 'POST') {
        try {
          return json(200, changeOwnPassword(user.id, {
            current: body?.current, next: body?.next, actor: `human:${user.username}`,
          }));
        } catch (e) { return json(400, { error: e.message }); }
      }

      const started = Date.now();
      const handled = await handleApi(req, res, url, body, user);
      if (!handled) json(404, { error: 'no such endpoint' });
      if (keyId) {
        recordApiCall({
          keyId, method: req.method, path: url.pathname,
          status: res.statusCode, ms: Date.now() - started,
          ip: req.socket?.remoteAddress || null,
        });
      }
      return;
    }
    serveStatic(req, res, url.pathname);
  } catch (err) {
    res.writeHead(500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: String(err.message) }));
  }
});

// Live presence: the chain is the event source, so the feed can never invent an
// event that did not happen.
server.on('upgrade', (req, socket, head) => {
  const at = new URL(req.url, 'http://localhost').pathname;
  if (at === '/live') handleUpgrade(req, socket, head);
  else if (at === '/surf') handleSurf(req, socket, head).catch(() => socket.destroy());
  else socket.destroy();
});
setInterval(() => { try { liveTick(); } catch { /* a dropped socket costs a nicety, never a fact */ } }, 1500).unref?.();

// Before anything listens. A machine that is telling us it is production gets
// held to it: the key comes from outside the disk, and something is terminating
// TLS in front. Either can be accepted deliberately, and accepting one is
// written to the chain rather than to nobody.
const boot = bootCheck();
if (boot.stop) {
  process.stderr.write(boot.message);
  audit({
    actorType: 'system',
    actorId: 'system:boot',
    action: 'boot.refused',
    subjectType: 'server',
    subjectId: 'startup',
    payload: { production: boot.production, refused: boot.refusals.map((r) => r.name) },
  });
  process.exit(1);
}
for (const a of boot.accepted) {
  audit({
    actorType: 'system',
    actorId: 'system:boot',
    action: 'boot.risk_accepted',
    subjectType: 'server',
    subjectId: 'startup',
    payload: { production: boot.production, risk: a.name, why: a.why, via: a.variable },
  });
  process.stderr.write(`\n  accepted in production: ${a.name} — ${a.why}\n  (recorded on the chain)\n\n`);
}

server.listen(PORT, () => {
  audit({
    actorType: 'system', actorId: 'server', action: 'server.started',
    payload: { port: PORT, mockMode: mockMode(), production: boot.production },
  });
  console.log(`AlphaCore running on http://localhost:${PORT} ${mockMode() ? '(mock mode — no provider keys configured)' : ''}${boot.production ? ' [PRODUCTION]' : ''}`);

  // The console is built for a phone as well as a desktop, and a phone cannot
  // reach "localhost" — it needs this machine's address on the network. The
  // server already listens on every interface; it just never said so.
  const lan = Object.values(os.networkInterfaces()).flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal)
    .map((a) => a.address);
  if (lan.length) {
    console.log(`  on this network:  ${lan.map((a) => `http://${a}:${PORT}`).join('   ')}`);
    console.log('  (adding it to a home screen needs HTTPS — over plain http only localhost counts as secure)');
  }
});
