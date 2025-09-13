const db = require('../utils/db');
const gmail = require('../workers/providers/gmail');
const outlook = require('../workers/providers/outlook');
const heuristics = require('../workers/heuristics');
const { logger } = require('../utils/logger');

async function run({ dryRun } = { dryRun: false }) {
  console.log('Daily poll runner started. dryRun=', dryRun);
  // Fetch accounts
  const { rows: accounts } = await db.query('SELECT * FROM accounts');
  for (const acc of accounts) {
    try {
      let providerModule = acc.provider === 'gmail' ? gmail : outlook;
      const messages = await providerModule.fetchRecent(acc, { dryRun });
      console.log(`Fetched ${messages.length} messages for ${acc.account_email}`);
      for (const msg of messages) {
        // Check safelist
        const isSafe = await heuristics.isSafelist(msg);
        if (isSafe) {
          if (!dryRun) {
            await providerModule.deleteMessage(acc, msg.id);
            await db.query('INSERT INTO logs (action, account_id, message_id, sender, subject, meta) VALUES ($1,$2,$3,$4,$5,$6)', ['safelist_deleted', acc.id, msg.id, msg.from, msg.subject, JSON.stringify({})]);
            await db.query('INSERT INTO quarantine (account_id, message_id, sender, subject, snippet) VALUES ($1,$2,$3,$4,$5)', [acc.id, msg.id, msg.from, msg.subject, msg.snippet || '']);
          } else {
            console.log('Dry run: would delete safelist message', msg.id);
          }
          continue;
        }

        // Check blocked
        const isBlocked = await heuristics.isBlocked(msg);
        if (isBlocked) {
          if (!dryRun) {
            await providerModule.deleteMessage(acc, msg.id);
            await db.query('INSERT INTO logs (action, account_id, message_id, sender, subject, meta) VALUES ($1,$2,$3,$4,$5,$6)', ['blocked_deleted', acc.id, msg.id, msg.from, msg.subject, JSON.stringify({})]);
            await db.query('INSERT INTO quarantine (account_id, message_id, sender, subject, snippet) VALUES ($1,$2,$3,$4,$5)', [acc.id, msg.id, msg.from, msg.subject, msg.snippet || '']);
          } else {
            console.log('Dry run: would delete blocked message', msg.id);
          }
          continue;
        }

        // Check newsletter/marketing
        const isNewsletter = heuristics.isNewsletter(msg);
        if (isNewsletter) {
          // queue unsubscribe
          if (!dryRun) {
            await db.query('INSERT INTO unsubscribe_queue (account_id, message_id, sender, list_unsubscribe) VALUES ($1,$2,$3,$4)', [acc.id, msg.id, msg.from, msg.list_unsubscribe || null]);
            await db.query('INSERT INTO logs (action, account_id, message_id, sender, subject, meta) VALUES ($1,$2,$3,$4,$5,$6)', ['queued_unsubscribe', acc.id, msg.id, msg.from, msg.subject, JSON.stringify({})]);
            await providerModule.deleteMessage(acc, msg.id);
            await db.query('INSERT INTO quarantine (account_id, message_id, sender, subject, snippet) VALUES ($1,$2,$3,$4,$5)', [acc.id, msg.id, msg.from, msg.subject, msg.snippet || '']);
          } else {
            console.log('Dry run: would queue unsubscribe for', msg.id);
          }
          continue;
        }

        // VIP check
        const isVIP = await heuristics.isVIP(msg);
        if (isVIP) {
          // important flow (read and notify)
          if (!dryRun) {
            const full = await providerModule.getMessageFull(acc, msg.id);
            // Generate summary using AI
            const notifier = require('../utils/notifier');
            const summary = await notifier.generateSummary(full);
            // send alert
            await notifier.sendImportantAlert({ to: process.env.WHATSAPP_TO, account: acc, from: msg.from, subject: msg.subject, summary });
            await db.query('INSERT INTO logs (action, account_id, message_id, sender, subject, meta) VALUES ($1,$2,$3,$4,$5,$6)', ['alert_sent', acc.id, msg.id, msg.from, msg.subject, JSON.stringify({})]);
          } else {
            console.log('Dry run: would alert for VIP', msg.id);
          }
          continue;
        }

        // Otherwise leave in inbox
        await db.query('INSERT INTO logs (action, account_id, message_id, sender, subject, meta) VALUES ($1,$2,$3,$4,$5,$6)', ['left_inbox', acc.id, msg.id, msg.from, msg.subject, JSON.stringify({})]);
      }
    } catch (err) {
      console.error('Account processing error', acc.account_email, err);
    }
  }
}

module.exports = { run };
