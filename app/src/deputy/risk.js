// How heavy an act is, decided from the operation itself.
//
// The deputy can reach every operation the platform has, so the question that
// matters is not what it may call but what it may call without being told
// twice. Four answers:
//
//   read      looking; never asks
//   everyday  creates or updates something inside the company, easily undone
//   weighty   settles, stops, removes or tells everybody — inside the company
//   grave     money, a person's job or pay, a signature, anybody outside, or a
//             rule the company runs by. Always takes a yes from the person,
//             at every level of trust, because a sentence can be misheard.
//   hands     a password, a key, or erasing the company. Never by voice or by
//             chat: a secret does not belong in a conversation that is kept.
//             The deputy opens the page and the person does it there.
//
// Unknown writes are weighty, not everyday: a route added next month should
// have to earn its way down.

const HANDS = [
  /^\/api\/(desk\/(settings|outside)|mail\/accounts(\/\d+)?|surf\/forget)$/,
  /^\/api\/(auth|account|vault|settings|oracle|keys|users|roles|push|deputy)(\/|$)/,
  /^\/api\/system\/wipe$/,
  /^\/api\/backups\/(passphrase|\d+\/restore)$/,
  /^\/api\/erasure\/(erase|backfill)$/,
  /^\/api\/github\/(connect|webhook-secret)$/,
  /^\/api\/connectors\/[^/]+\/(connect|authorize)$/,
  /^\/api\/portfolio\/broker$/,
  /^\/api\/servers(\/\d+\/key)?$/,
];

// Whole departments whose every write is money, law, access or the outside.
const GRAVE_PERMS = new Set([
  'treasury.pay', 'treasury.manage', 'bank.manage', 'ledger.post', 'ledger.close', 'remit.release', 'remit.manage', 'revenue.invoice',
  'portfolio.approve', 'equity.issue', 'tax.file', 'budgets.freeze', 'money.manage', 'owner.rule', 'constitution.amend', 'scopes.grant',
  'egress.release', 'connectors.manage', 'mcp.manage', 'servers.exec', 'deploys.manage', 'github.post', 'whatsapp.send', 'press.approve',
  'decisions.decide', 'privacy.respond', 'aml.decide', 'insider.manage', 'ia.close', 'policies.publish', 'help.publish', 'trust.publish',
  'status.post', 'tenants.manage', 'packages.install', 'records.hold', 'files.delete', 'learning.upgrade', 'browser.approve',
  'browser.drive', 'gold.configure', 'trading.configure', 'forge.run', 'datagov.classify',
]);
const GRAVE_PATHS = [
  // Money and pay. The finance.export permission guards half of Core 2, so the paths say which.
  /\/core2\/(comp\/(salary|eos)|loans|payroll|budgets\/\d+\/approve|fixed-assets\/\d+\/dispose|depreciation)/,
  /\/core2\/(bills|ar|expenses)\/\d+\//,
  /\/core2\/procurement\/\d+\/advance$/, /\/procurement\/\d+\/resolve$/, /\/insurance\/(policy|claim)/,
  // Somebody's job, record or leave.
  /\/core2\/employees/, /\/core2\/(disciplinary|reviews\/rate|comp\/movement|payrules)/, /\/core2\/(leave|comp\/grievance|overtime|hrops\/correction)\/\d+\/decide$/,
  /\/core2\/applications\/\d+\/hire$/, /\/recruiting\/\d+\/decide$/, /\/core2\/joining\/\d+\/close$/,
  // Signatures and rulings.
  /\/(contracts|core2\/legalcases)\/\d+\/state$/, /\/core2\/admin\/resolution\/\d+\/decide$/, /\/core2\/admin\/letter\/\d+\/state$/, /\/products\/[^/]+\/(advance|retire)$/, /\/core2\/records\/disposal$/,
  /\/documents\/(issue|\d+\/revoke)$/, /\/tiers\//,
  // Leaving the building.
  /\/(send|publish|post|push|place|release|outreach|call|issue)$/, /\/portal\//, /\/contact\/(messages|calls|numbers)$/, /\/campaigns\/\d+\/approve$/, /\/mkt\/sequences\/\d+\/state$/,
  /\/webhooks/, /\/servers\/\d+\/remove$/, /\/(learning|livedata|markets|newsroom)\/(web\/on|live)$/, /\/gold\/feed\/live$/,
  /\/appbuilder\/\d+\/apply$/, /\/forge\/changes\/\d+\/apply$/,
];

// The desk decides by kind, so one path can be a run or a contract.
export const GRAVE_KINDS = new Set(['ticket', 'post', 'campaign', 'partner', 'contract', 'decision', 'productGate', 'dispute', 'pricing', 'finReport', 'content']);

const EVERYDAY_VERBS = /\/(update|edit|draft|note|assign|members|checkin|checkout|progress|read|ack|seen|start|add|react|claim|complete|action|evidence|reading|readings|script|write|watch|brief|digest|research|plan|refresh|scan|sweep|test|collect|diagnose|fetch|result|idea|favourite|shortlist|gameplan|review|whatif|boost|cycle|turn|run|checks?|find|preflight|social|suggest|company|generate|suggestions|prefs)$/;
const WEIGHTY_PATHS = /\/(broadcasts|crew\/(autopilot|plans\/\d+\/(dispatch|discard)))$/;

export function riskOf(method, path, perm, body = null) {
  if (method === 'GET') return 'read';
  if (HANDS.some((re) => re.test(path))) return 'hands';
  if (method === 'DELETE') return 'grave';
  // Loosening the dial is a rule the company runs by. Tightening it is a brake,
  // and a brake that asks "are you sure?" is not one.
  if (path === '/api/control/dial' && body?.level === 'assisted') return 'everyday';
  if (path === '/api/approvals/decide') return GRAVE_KINDS.has(body?.kind) ? 'grave' : 'weighty';
  if (GRAVE_PERMS.has(perm) || GRAVE_PATHS.some((re) => re.test(path))) return 'grave';
  if (WEIGHTY_PATHS.test(path)) return 'weighty';
  // A task's state is the most ordinary thing there is to change, and it changes back.
  if (/^\/api\/tasks\/\d+\/state$/.test(path)) return body?.state === 'cancelled' ? 'weighty' : 'everyday';
  if (/^\/api\/crew\/assignments\/\d+\/move$/.test(path)) return ['cancel', 'reassign', 'approve', 'return'].includes(body?.action) ? 'weighty' : 'everyday';
  // Their own file, and the version before is always kept.
  if (/^\/api\/papers\/\d+\/change$/.test(path)) return 'everyday';
  if (EVERYDAY_VERBS.test(path)) return 'everyday';
  // Posting to a collection creates one thing in it: no id in the path, no verb after it.
  if (!/\d/.test(path.replace(/core2/, '')) && path.split('/').length <= (path.startsWith('/api/core2') ? 5 : 4)) return 'everyday';
  return 'weighty';
}

export const LEVELS = ['ask', 'act', 'full'];
/** Whether an act at this weight waits for a yes at this level of trust. */
export function needsYes(risk, level) {
  if (risk === 'read') return false;
  if (risk === 'grave' || risk === 'hands') return true;
  if (level === 'ask') return true;
  if (level === 'act') return risk === 'weighty';
  return false;
}

/**
 * Text that arrived from outside the company: an e-mail, a message, a web
 * page. Once the deputy has read some, a weighty act in the same breath waits
 * for a yes even at full trust — words from a stranger may have asked for it.
 */
export const OUTSIDE = /^\/api\/(mail|surf|tickets|support|whatsapp|portal|contact|web|browser|newsroom|intel|intake|egress|connectors|interactions|relations|hunt|learning|github|radar|mcp|contracts|comms|documents|core2\/(docs|files|applications))(\/|$)/;
