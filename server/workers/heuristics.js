const db = require('../utils/db');

async function isSafelist(msg) {
  // msg.from maybe 'Name <email@domain.com>'
  const email = extractEmail(msg.from);
  const domain = email.split('@')[1];
  const { rows: byEmail } = await db.query('SELECT * FROM safelist WHERE type=$1 AND value=$2', ['email', email]);
  if (byEmail.length) return true;
  const { rows: byDomain } = await db.query('SELECT * FROM safelist WHERE type=$1 AND value=$2', ['domain', domain]);
  if (byDomain.length) return true;
  return false;
}

async function isBlocked(msg) {
  const email = extractEmail(msg.from);
  const domain = email.split('@')[1];
  const { rows: byEmail } = await db.query('SELECT * FROM blocked_senders WHERE type=$1 AND value=$2', ['email', email]);
  if (byEmail.length) return true;
  const { rows: byDomain } = await db.query('SELECT * FROM blocked_senders WHERE type=$1 AND value=$2', ['domain', domain]);
  if (byDomain.length) return true;
  return false;
}

function isNewsletter(msg) {
  // Minimal heuristics: presence of List-Unsubscribe header, or common keywords in subject/snippet
  if (msg.list_unsubscribe) return true;
  const s = (msg.subject || '') + ' ' + (msg.snippet || '');
  const patterns = ['unsubscribe', 'newsletter', 'digest', 'update', 'promo', 'sale', 'offers', 'advert'];
  const lower = s.toLowerCase();
  let score = 0;
  for (const p of patterns) if (lower.includes(p)) score++;
  return score >= 2; // require 2 matches
}

async function isVIP(msg) {
  // Check VIP rules table
  const { rows: rules } = await db.query('SELECT * FROM vip_rules');
  const email = extractEmail(msg.from);
  const domain = email.split('@')[1];
  for (const r of rules) {
    if (r.type === 'email' && r.value.toLowerCase() === email.toLowerCase()) return true;
    if (r.type === 'domain' && r.value.toLowerCase() === domain.toLowerCase()) return true;
    if (r.type === 'keyword') {
      const s = (msg.subject || '') + ' ' + (msg.snippet || '');
      if (s.toLowerCase().includes(r.value.toLowerCase())) return true;
    }
  }
  return false;
}

async function summarize(fullMsg) {
  // Minimal summarizer: return first 200 chars of body or snippet
  if (fullMsg && fullMsg.body) return fullMsg.body.slice(0, 200).replace(/\n+/g, ' ');
  return (fullMsg.snippet || '').slice(0, 200);
}

function extractEmail(from) {
  if (!from) return '';
  const m = from.match(/[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}/);
  return m ? m[0] : from;
}

module.exports = { isSafelist, isBlocked, isNewsletter, isVIP, summarize, extractEmail };
