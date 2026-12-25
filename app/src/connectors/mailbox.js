// People's own mailboxes, over IMAP and SMTP. The conversations themselves are
// in src/mail/wire.js; this only gives them a name at the gate, so one switch
// closes every mailbox and one allowlist says who may be written to.
export default {
  id: 'mailbox', label: 'Mailboxes (IMAP & SMTP)', docs: 'https://www.rfc-editor.org/rfc/rfc9051',
  auth: { kind: 'none' }, capabilities: ['mail.fetch', 'mail.send'], quotaDay: 5000, ops: {},
};
