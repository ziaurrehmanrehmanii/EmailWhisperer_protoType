const { google } = require('googleapis');
const db = require('../../utils/db');
const cryptoUtil = require('../../utils/crypto');

function makeOAuthClient(account) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirect = process.env.GOOGLE_REDIRECT_URI;
  const oAuth2Client = new google.auth.OAuth2(clientId, clientSecret, redirect);
  // Decrypt tokens from account
  try {
    const access = cryptoUtil.decrypt(account.access_token);
    const refresh = account.refresh_token ? cryptoUtil.decrypt(account.refresh_token) : null;
    oAuth2Client.setCredentials({ access_token: access, refresh_token: refresh });
  } catch (err) {
    console.warn('Failed to decrypt tokens for account', account.id, err.message);
  }
  return oAuth2Client;
}

async function ensureTokens(oAuth2Client, account) {
  try {
    const creds = oAuth2Client.credentials || {};
    const now = Date.now();
    const expiry = creds.expiry_date || 0;
    // if access token missing or expired and we have a refresh token, refresh
    if (( !creds.access_token || now > expiry - 60000 ) && creds.refresh_token) {
      try {
        const resp = await oAuth2Client.refreshToken(creds.refresh_token);
        const newCreds = resp.credentials || {};
        // persist new tokens
        if (newCreds.access_token) {
          const encAccess = cryptoUtil.encrypt(newCreds.access_token);
          const encRefresh = newCreds.refresh_token ? cryptoUtil.encrypt(newCreds.refresh_token) : account.refresh_token; // keep old if not provided
          const tokenExpiry = newCreds.expiry_date ? new Date(newCreds.expiry_date) : null;
          await db.query('UPDATE accounts SET access_token=$1, refresh_token=$2, token_expiry=$3 WHERE id=$4', [encAccess, encRefresh, tokenExpiry, account.id]);
          // update client credentials
          oAuth2Client.setCredentials(newCreds);
        }
      } catch (err) {
        console.warn('Gmail token refresh failed for account', account.id, err.message);
      }
    }
  } catch (err) {
    console.warn('Token refresh check failed', err.message);
  }
}

function extractHeader(headers, name) {
  const found = (headers || []).find(h => h.name && h.name.toLowerCase() === name.toLowerCase());
  return found ? found.value : null;
}

async function fetchRecent(account, { dryRun } = {}) {
  const oAuth2Client = makeOAuthClient(account);
  const gmail = google.gmail({ version: 'v1', auth: oAuth2Client });
  await ensureTokens(oAuth2Client, account);
  // Fetch recent unread messages since last 7 days as a safe default
  const res = await gmail.users.messages.list({ userId: 'me', q: 'is:unread newer_than:7d', maxResults: 100 }).catch(e => ({ data: { messages: [] } }));
  const messages = [];
  const items = (res && res.data && res.data.messages) || [];
  for (const it of items) {
    try {
      const m = await gmail.users.messages.get({ userId: 'me', id: it.id, format: 'metadata', metadataHeaders: ['From', 'Subject', 'List-Unsubscribe'] });
      const headers = m.data.payload.headers || [];
      const from = extractHeader(headers, 'From') || '';
      const subject = extractHeader(headers, 'Subject') || '';
      const listUnsub = extractHeader(headers, 'List-Unsubscribe') || null;
      const snippet = m.data.snippet || '';
      messages.push({ id: it.id, from, subject, snippet, list_unsubscribe: listUnsub });
    } catch (err) {
      console.warn('Failed to fetch message', it.id, err.message);
    }
  }
  return messages;
}

async function deleteMessage(account, messageId) {
  const oAuth2Client = makeOAuthClient(account);
  const gmail = google.gmail({ version: 'v1', auth: oAuth2Client });
  await gmail.users.messages.trash({ userId: 'me', id: messageId });
}

async function getMessageFull(account, messageId) {
  const oAuth2Client = makeOAuthClient(account);
  const gmail = google.gmail({ version: 'v1', auth: oAuth2Client });
  const m = await gmail.users.messages.get({ userId: 'me', id: messageId, format: 'full' });
  // extract body text (prefer text/plain)
  let body = '';
  function getParts(parts) {
    for (const p of parts || []) {
      if (p.mimeType === 'text/plain' && p.body && p.body.data) {
        return Buffer.from(p.body.data, 'base64').toString('utf8');
      }
      if (p.parts) {
        const r = getParts(p.parts);
        if (r) return r;
      }
    }
    return null;
  }
  const b = getParts(m.data.payload.parts) || (m.data.payload.body && m.data.payload.body.data ? Buffer.from(m.data.payload.body.data, 'base64').toString('utf8') : '');
  body = b || m.data.snippet || '';
  return { body, subject: (m.data.payload.headers || []).find(h => h.name === 'Subject')?.value || '', snippet: m.data.snippet || '' };
}

module.exports = { fetchRecent, deleteMessage, getMessageFull };

// Restore a trashed message back to inbox
module.exports.restoreMessage = async function(account, messageId) {
  const oAuth2Client = makeOAuthClient(account);
  const gmail = google.gmail({ version: 'v1', auth: oAuth2Client });
  try {
    await gmail.users.messages.untrash({ userId: 'me', id: messageId });
    return true;
  } catch (err) {
    console.warn('Gmail restore failed', err.message);
    return false;
  }
};
