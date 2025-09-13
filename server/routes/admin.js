const express = require('express');
const router = express.Router();
const db = require('../utils/db');
const { authMiddleware, loginHandler, logoutHandler } = require('../utils/auth');
const notifier = require('../utils/notifier');

// Safelist CRUD
router.get('/safelist', async (req, res) => {
  try {
    const { rows } = await db.query('SELECT * FROM safelist ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    console.warn('Database not configured:', err.message);
    res.status(503).json({ error: 'Database not configured. Please set up DATABASE_URL in .env file.' });
  }
});

router.post('/safelist', async (req, res) => {
  // protect write actions
  try {
    const cookie = req.headers.cookie || '';
  } catch (e) {}
  // basic auth using cookie
  const auth = require('../utils/auth');
  return auth.authMiddleware(req, res, async () => {
    try {
      const { value, type } = req.body;
      await db.query('INSERT INTO safelist (value,type) VALUES ($1,$2)', [value, type]);
      res.json({ ok: true });
    } catch (err) {
      console.warn('Database not configured:', err.message);
      res.status(503).json({ error: 'Database not configured. Please set up DATABASE_URL in .env file.' });
    }
  });
});

// Blocked senders
router.get('/blocked', async (req, res) => {
  try {
    const { rows } = await db.query('SELECT * FROM blocked_senders ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    console.warn('Database not configured:', err.message);
    res.status(503).json({ error: 'Database not configured. Please set up DATABASE_URL in .env file.' });
  }
});

router.post('/blocked', async (req, res) => {
  return authMiddleware(req, res, async () => {
    try {
      const { value, type, reason } = req.body;
      await db.query('INSERT INTO blocked_senders (value,type,reason) VALUES ($1,$2,$3)', [value, type, reason]);
      res.json({ ok: true });
    } catch (err) {
      console.warn('Database not configured:', err.message);
      res.status(503).json({ error: 'Database not configured. Please set up DATABASE_URL in .env file.' });
    }
  });
});

// Quarantine listing and restore
router.get('/quarantine', async (req, res) => {
  try {
    const { rows } = await db.query('SELECT * FROM quarantine ORDER BY deleted_at DESC');
    res.json(rows);
  } catch (err) {
    console.warn('Database not configured:', err.message);
    res.status(503).json({ error: 'Database not configured. Please set up DATABASE_URL in .env file.' });
  }
});

router.post('/quarantine/restore/:id', async (req, res) => {
    try {
    const id = req.params.id;
    // Attempt provider restore: fetch quarantine row and call provider restore
    const { rows } = await db.query('SELECT * FROM quarantine WHERE id=$1', [id]);
    if (!rows.length) return res.status(404).json({ error: 'not found' });
    const q = rows[0];
    // Find account to determine provider
    const { rows: accRows } = await db.query('SELECT * FROM accounts WHERE id=$1', [q.account_id]);
    if (!accRows.length) return res.status(404).json({ error: 'account not found' });
    const acc = accRows[0];
    let restored = false;
    try {
      if (acc.provider === 'gmail') {
        const gmail = require('../workers/providers/gmail');
        restored = await gmail.restoreMessage(acc, q.message_id);
      } else if (acc.provider === 'outlook') {
        const outlook = require('../workers/providers/outlook');
        restored = await outlook.restoreMessage(acc, q.message_id);
      }
      if (restored) {
        await db.query('DELETE FROM quarantine WHERE id=$1', [id]);
        await db.query('INSERT INTO logs (action, account_id, message_id, sender, subject, meta) VALUES ($1,$2,$3,$4,$5,$6)', ['restored', q.account_id, q.message_id, q.sender, q.subject, JSON.stringify({})]);
        return res.json({ ok: true, restored: id });
      } else {
        return res.status(500).json({ ok: false, error: 'restore_failed' });
      }
    } catch (err) {
      console.error('Restore error', err);
      return res.status(500).json({ ok: false, error: 'exception' });
    }
  } catch (err) {
    console.warn('Database not configured:', err.message);
    res.status(503).json({ error: 'Database not configured. Please set up DATABASE_URL in .env file.' });
  }
});

// Login/logout/whoami
router.post('/login', loginHandler);
router.post('/logout', logoutHandler);
router.get('/whoami', (req, res) => {
  // check cookie
  const auth = require('../utils/auth');
  try {
    auth.authMiddleware(req, res, () => res.json({ user: 'admin' }));
  } catch (err) {
    res.status(401).json({ error: 'unauthenticated' });
  }
});

// WhatsApp test endpoint (protected)
router.post('/whatsapp/test', authMiddleware, async (req, res) => {
  try {
    const { to, from, subject, summary } = req.body || {};
    await notifier.sendImportantAlert({ to: to || process.env.WHATSAPP_TO, account: {}, from: from || 'test@example.com', subject: subject || 'Test', summary: summary || 'This is a test' });
    res.json({ ok: true });
  } catch (err) {
    console.error('WhatsApp test failed', err.message);
    res.status(500).json({ error: 'failed' });
  }
});

// Logs
router.get('/logs', async (req, res) => {
  try {
    const { rows } = await db.query("SELECT * FROM logs WHERE created_at > now() - interval '30 days' ORDER BY created_at DESC LIMIT 500");
    res.json(rows);
  } catch (err) {
    console.warn('Database not configured:', err.message);
    res.status(503).json({ error: 'Database not configured. Please set up DATABASE_URL in .env file.' });
  }
});

// VIP rules CRUD
router.get('/vip-rules', async (req, res) => {
  try {
    const { rows } = await db.query('SELECT * FROM vip_rules ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    console.warn('Database not configured:', err.message);
    res.status(503).json({ error: 'Database not configured. Please set up DATABASE_URL in .env file.' });
  }
});

router.post('/vip-rules', async (req, res) => {
  try {
    const { value, type } = req.body;
    await db.query('INSERT INTO vip_rules (value,type) VALUES ($1,$2)', [value, type]);
    res.json({ ok: true });
  } catch (err) {
    console.warn('Database not configured:', err.message);
    res.status(503).json({ error: 'Database not configured. Please set up DATABASE_URL in .env file.' });
  }
});

router.delete('/vip-rules/:id', async (req, res) => {
  try {
    const id = req.params.id;
    await db.query('DELETE FROM vip_rules WHERE id=$1', [id]);
    res.json({ ok: true });
  } catch (err) {
    console.warn('Database not configured:', err.message);
    res.status(503).json({ error: 'Database not configured. Please set up DATABASE_URL in .env file.' });
  }
});

// Unsubscribe queue
router.get('/unsubscribe-queue', async (req, res) => {
  try {
    const { rows } = await db.query('SELECT * FROM unsubscribe_queue ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    console.warn('Database not configured:', err.message);
    res.status(503).json({ error: 'Database not configured. Please set up DATABASE_URL in .env file.' });
  }
});

router.post('/unsubscribe-queue/retry/:id', async (req, res) => {
  try {
    const id = req.params.id;
    await db.query('UPDATE unsubscribe_queue SET status=$1, retries=0 WHERE id=$2', ['pending', id]);
    res.json({ ok: true });
  } catch (err) {
    console.warn('Database not configured:', err.message);
    res.status(503).json({ error: 'Database not configured. Please set up DATABASE_URL in .env file.' });
  }
});

router.post('/unsubscribe-queue/mark-failed/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const { rows } = await db.query('SELECT * FROM unsubscribe_queue WHERE id=$1', [id]);
    if (rows.length) {
      const item = rows[0];
      await db.query('INSERT INTO blocked_senders (value,type,reason) VALUES ($1,$2,$3)', [item.sender, 'email', 'manual_block']);
      await db.query('DELETE FROM unsubscribe_queue WHERE id=$1', [id]);
    }
    res.json({ ok: true });
  } catch (err) {
    console.warn('Database not configured:', err.message);
    res.status(503).json({ error: 'Database not configured. Please set up DATABASE_URL in .env file.' });
  }
});

// "I don't want this" action for a message (simulate from quarantine or logs)
router.post('/dont-want/:messageId', async (req, res) => {
  try {
    const messageId = req.params.messageId;
    // Find in quarantine or logs
    const { rows: qRows } = await db.query('SELECT * FROM quarantine WHERE message_id=$1', [messageId]);
    if (qRows.length) {
      const q = qRows[0];
      await db.query('INSERT INTO unsubscribe_queue (account_id, message_id, sender) VALUES ($1,$2,$3)', [q.account_id, q.message_id, q.sender]);
      await db.query('DELETE FROM quarantine WHERE id=$1', [q.id]);
      res.json({ ok: true, action: 'queued_unsubscribe' });
    } else {
      res.status(404).json({ error: 'message not found in quarantine' });
    }
  } catch (err) {
    console.warn('Database not configured:', err.message);
    res.status(503).json({ error: 'Database not configured. Please set up DATABASE_URL in .env file.' });
  }
});

module.exports = router;
