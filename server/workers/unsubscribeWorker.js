const db = require('../utils/db');
const fetch = global.fetch || require('node-fetch');

let running = false;

function looksSuspicious(url) {
  if (!url) return true;
  try {
    const u = new URL(url);
    // heuristics: avoid IP-based hosts, known shorteners, or domains not matching sender domain
    const hostname = u.hostname.toLowerCase();
    const shorteners = ['bit.ly','tinyurl.com','t.co','lnkd.in','rb.gy'];
    if (shorteners.some(s => hostname.includes(s))) return true;
    // avoid non-https
    if (u.protocol !== 'https:') return true;
    return false;
  } catch (err) {
    return true;
  }
}

async function processItem(item) {
  const maxRetries = 3;
  try {
    if (!item.list_unsubscribe) {
      // No link: maybe requires sending an email. mark manual review
      await db.query('UPDATE unsubscribe_queue SET status=$1, updated_at=now() WHERE id=$2', ['manual_review', item.id]);
      await db.query('INSERT INTO logs (action, account_id, message_id, sender, subject, meta) VALUES ($1,$2,$3,$4,$5,$6)', ['unsubscribe_manual_review', item.account_id, item.message_id, item.sender, null, JSON.stringify({})]);
      return;
    }

    if (looksSuspicious(item.list_unsubscribe)) {
      await db.query('UPDATE unsubscribe_queue SET status=$1, updated_at=now() WHERE id=$2', ['manual_review', item.id]);
      await db.query('INSERT INTO logs (action, account_id, message_id, sender, subject, meta) VALUES ($1,$2,$3,$4,$5,$6)', ['unsubscribe_requires_manual', item.account_id, item.message_id, item.sender, null, JSON.stringify({ reason: 'suspicious_url' })]);
      return;
    }

    // try GET
    const res = await fetch(item.list_unsubscribe, { method: 'GET', redirect: 'follow', timeout: 10000 });
    if (res.status >= 200 && res.status < 400) {
      await db.query('UPDATE unsubscribe_queue SET status=$1, updated_at=now() WHERE id=$2', ['done', item.id]);
      await db.query('INSERT INTO logs (action, account_id, message_id, sender, subject, meta) VALUES ($1,$2,$3,$4,$5,$6)', ['unsubscribe_succeeded', item.account_id, item.message_id, item.sender, null, JSON.stringify({})]);
      return;
    } else {
      // retry
      const retries = item.retries + 1;
      if (retries >= maxRetries) {
        await db.query('UPDATE unsubscribe_queue SET status=$1, retries=$2, updated_at=now() WHERE id=$3', ['failed', retries, item.id]);
        await db.query('INSERT INTO blocked_senders (value,type,reason) VALUES ($1,$2,$3)', [item.sender, 'email', 'unsubscribe_failed']);
        await db.query('INSERT INTO logs (action, account_id, message_id, sender, subject, meta) VALUES ($1,$2,$3,$4,$5,$6)', ['unsubscribe_failed_blocked', item.account_id, item.message_id, item.sender, null, JSON.stringify({})]);
      } else {
        await db.query('UPDATE unsubscribe_queue SET retries=$1, updated_at=now() WHERE id=$2', [retries, item.id]);
      }
    }
  } catch (err) {
    console.error('Unsubscribe processing error', err);
    const retries = item.retries + 1;
    if (retries >= maxRetries) {
      await db.query('UPDATE unsubscribe_queue SET status=$1, retries=$2, updated_at=now() WHERE id=$3', ['failed', retries, item.id]);
      await db.query('INSERT INTO blocked_senders (value,type,reason) VALUES ($1,$2,$3)', [item.sender, 'email', 'unsubscribe_failed']);
      await db.query('INSERT INTO logs (action, account_id, message_id, sender, subject, meta) VALUES ($1,$2,$3,$4,$5,$6)', ['unsubscribe_failed_blocked', item.account_id, item.message_id, item.sender, null, JSON.stringify({ error: err.message })]);
    } else {
      await db.query('UPDATE unsubscribe_queue SET retries=$1, updated_at=now() WHERE id=$2', [retries, item.id]);
    }
  }
}

async function loop() {
  if (running) return;
  running = true;
  try {
    const { rows } = await db.query("SELECT * FROM unsubscribe_queue WHERE status='pending' ORDER BY created_at ASC LIMIT 10");
    for (const item of rows) {
      await db.query("UPDATE unsubscribe_queue SET status='processing' WHERE id=$1", [item.id]);
      await processItem(item);
    }
  } catch (err) {
    console.error('Unsubscribe worker loop error', err);
  }
  running = false;
}

function start() {
  // run every 5 minutes
  setInterval(loop, 5 * 60 * 1000);
}

module.exports = { start };
