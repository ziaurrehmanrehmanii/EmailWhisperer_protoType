require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const cron = require('node-cron');
const cors = require('cors');
const app = express();
const port = process.env.PORT || 4000;
const db = require('./utils/db');

app.use(bodyParser.json());
app.use(cors());

// ... route imports
const accountsRouter = require('./routes/accounts');
const adminRouter = require('./routes/admin');

app.use('/api/accounts', accountsRouter);
app.use('/api/admin', adminRouter);

app.get('/', (req, res) => res.send('Email Whisperer Backend'));

// Only start scheduled jobs and workers when database is configured
if (process.env.DATABASE_URL) {
  // Schedule daily polling at 02:00 UTC by default (configurable via env)
  const schedule = process.env.DAILY_CRON || '0 2 * * *';
  cron.schedule(schedule, async () => {
    console.log('Running daily poll job...');
    const runner = require('./workers/dailyPoll');
    try {
      await runner.run({ dryRun: process.env.DRY_RUN === '1' });
      console.log('Daily poll completed');
    } catch (err) {
      console.error('Daily poll error', err);
    }
  });

  // Start unsubscribe worker (simple interval-based)
  const unsubscribeWorker = require('./workers/unsubscribeWorker');
  unsubscribeWorker.start();

  // Schedule purge quarantine daily
  cron.schedule('0 1 * * *', async () => { // 01:00 UTC
    console.log('Purging old quarantine items...');
    try {
      const { rowCount } = await db.query("DELETE FROM quarantine WHERE purge_at < now()");
      console.log(`Purged ${rowCount} quarantine items`);
    } catch (err) {
      console.error('Purge quarantine error', err);
    }
  });
} else {
  console.warn('DATABASE_URL not set; skipping scheduled jobs and workers');
}

app.listen(port, () => console.log(`Server listening on ${port}`));
