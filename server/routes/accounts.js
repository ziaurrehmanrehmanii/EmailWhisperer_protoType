const express = require('express');
const router = express.Router();
const { google } = require('googleapis');
const db = require('../utils/db');
const cryptoUtil = require('../utils/crypto');
const fetch = global.fetch || require('node-fetch');

// List accounts
router.get('/', async (req, res) => {
  try {
    const { rows } = await db.query('SELECT id, provider, account_email, created_at FROM accounts ORDER BY created_at DESC');
    return res.json(rows);
  } catch (err) {
    console.warn('Failed to query accounts (DB may be missing):', err.message);
    return res.json([]);
  }
});

// Return Google OAuth URL
router.post('/connect/google', async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirect = process.env.GOOGLE_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirect) return res.status(500).json({ error: 'Google OAuth not configured' });
  const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret, redirect);
  const scopes = [
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/gmail.modify',
    'https://www.googleapis.com/auth/userinfo.email',
  ];
  const url = oAuth2Client.generateAuthUrl({ access_type: 'offline', scope: scopes, prompt: 'consent' });
  res.json({ url });
});

// Return Outlook OAuth URL
router.post('/connect/outlook', async (req, res) => {
  const clientId = process.env.OUTLOOK_CLIENT_ID;
  const redirect = process.env.OUTLOOK_REDIRECT_URI;
  if (!clientId || !redirect) return res.status(500).json({ error: 'Outlook OAuth not configured' });
  const scopes = ['offline_access', 'Mail.ReadWrite', 'User.Read'];
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: process.env.OUTLOOK_REDIRECT_URI,
    response_mode: 'query',
    scope: scopes.join(' ')
  });
  const url = `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params.toString()}`;
  res.json({ url });
});

// Outlook OAuth callback
router.get('/oauth2callback/outlook', async (req, res) => {
  const code = req.query.code;
  if (!code) return res.status(400).send('Missing code');
  if (!process.env.OUTLOOK_CLIENT_ID || !process.env.OUTLOOK_CLIENT_SECRET || !process.env.OUTLOOK_REDIRECT_URI) return res.status(500).send('Outlook not configured');
  try {
    const tokenRes = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.OUTLOOK_CLIENT_ID,
        client_secret: process.env.OUTLOOK_CLIENT_SECRET,
        code,
        redirect_uri: process.env.OUTLOOK_REDIRECT_URI,
        grant_type: 'authorization_code'
      })
    });
    const tokens = await tokenRes.json();
    if (!tokens.access_token) throw new Error('No access token');

    // fetch user info
    const meRes = await fetch('https://graph.microsoft.com/v1.0/me', { headers: { Authorization: `Bearer ${tokens.access_token}` } });
    const me = await meRes.json();
    const accountEmail = me.userPrincipalName || me.mail || '';

    const encAccess = cryptoUtil.encrypt(tokens.access_token || '');
    const encRefresh = cryptoUtil.encrypt(tokens.refresh_token || '');

    try {
      await db.query('INSERT INTO accounts (provider, account_email, access_token, refresh_token, token_expiry, encrypted_meta) VALUES ($1,$2,$3,$4,$5,$6)', [
        'outlook', accountEmail, encAccess, encRefresh, tokens.expires_in ? new Date(Date.now() + (tokens.expires_in * 1000)) : null, JSON.stringify({ scope: tokens.scope || '' })
      ]);
      return res.send('Outlook account connected. You can close this window.');
    } catch (dbErr) {
      console.error('Database error during Outlook account creation:', dbErr);
      return res.status(500).send('Database error. Please ensure DATABASE_URL is configured.');
    }
  } catch (err) {
    console.error('Outlook OAuth callback error', err);
    return res.status(500).send('OAuth error');
  }
});

// OAuth2 callback endpoint for Google (frontend should redirect user here)
router.get('/oauth2callback/google', async (req, res) => {
  const code = req.query.code;
  if (!code) return res.status(400).send('Missing code');
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirect = process.env.GOOGLE_REDIRECT_URI;
  const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret, redirect);
  try {
    const { tokens } = await oAuth2Client.getToken(code);
    // tokens: { access_token, refresh_token, expiry_date, scope }
    // get user email
    oAuth2Client.setCredentials(tokens);
    const oauth2 = google.oauth2({ auth: oAuth2Client, version: 'v2' });
    const { data } = await oauth2.userinfo.get();
    const accountEmail = data.email;

    // encrypt tokens before storing
    const encAccess = cryptoUtil.encrypt(tokens.access_token || '');
    const encRefresh = cryptoUtil.encrypt(tokens.refresh_token || '');

    try {
      await db.query('INSERT INTO accounts (provider, account_email, access_token, refresh_token, token_expiry, encrypted_meta) VALUES ($1,$2,$3,$4,$5,$6)', [
        'gmail', accountEmail, encAccess, encRefresh, tokens.expiry_date ? new Date(tokens.expiry_date) : null, JSON.stringify({ scope: tokens.scope || '' })
      ]);

      return res.send('Google account connected. You can close this window.');
    } catch (dbErr) {
      console.error('Database error during Google account creation:', dbErr);
      return res.status(500).send('Database error. Please ensure DATABASE_URL is configured.');
    }
  } catch (err) {
    console.error('Google OAuth callback error', err);
    return res.status(500).send('OAuth error');
  }
});

router.post('/disconnect/:id', async (req, res) => {
  try {
    const id = req.params.id;
    await db.query('DELETE FROM accounts WHERE id=$1', [id]);
    res.json({ ok: true });
  } catch (err) {
    console.warn('Database not configured:', err.message);
    res.status(503).json({ error: 'Database not configured. Please set up DATABASE_URL in .env file.' });
  }
});

module.exports = router;
