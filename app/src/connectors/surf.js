// The browser people use. Its traffic goes through src/surf/proxy.js; this is
// the switch, the allowlist and the day's limit for it.
export default {
  id: 'surf', label: 'The web, for people', docs: null,
  auth: { kind: 'none' }, capabilities: ['web.read'], quotaDay: 20000, ops: {},
};
