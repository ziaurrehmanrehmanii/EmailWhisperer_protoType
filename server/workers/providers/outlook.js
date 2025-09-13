const db = require('../../utils/db');
const cryptoUtil = require('../../utils/crypto');
const fetch = global.fetch || require('node-fetch');

async function getTokens(account) {
  try {
    const access = cryptoUtil.decrypt(account.access_token);
    const refresh = account.refresh_token ? cryptoUtil.decrypt(account.refresh_token) : null;
    return { access, refresh };
  } catch (err) {
    console.warn('Failed to decrypt tokens for outlook account', account.id, err.message);
    return {};
  }
}

async function refreshIfNeeded(account, tokens) {
  // Simple: we don't track expiry precisely here. If a call fails with 401, higher layers should implement refresh.
  return tokens;
}

async function fetchRecent(account, { dryRun } = {}) {
  const tokens = await getTokens(account);
  if (!tokens.access) return [];
  const url = 'https://graph.microsoft.com/v1.0/me/mailFolders/Inbox/messages?$filter=isRead ne true&$top=50';
  const res = await fetch(url, { headers: { Authorization: `Bearer ${tokens.access}` } });
  if (!res.ok) return [];
  const data = await res.json();
  const messages = [];
  for (const m of data.value || []) {
    const from = m.from && m.from.emailAddress ? m.from.emailAddress.address : '';
    const subject = m.subject || '';
    const snippet = m.bodyPreview || '';
    // List-Unsubscribe header not always available in Graph; look inside internetMessageHeaders
    let listUnsub = null;
    if (m.internetMessageHeaders) {
      const lu = m.internetMessageHeaders.find(h => h.name && h.name.toLowerCase() === 'list-unsubscribe');
      if (lu) listUnsub = lu.value;
    }
    messages.push({ id: m.id, from, subject, snippet, list_unsubscribe: listUnsub });
  }
  return messages;
}

async function deleteMessage(account, messageId) {
  const tokens = await getTokens(account);
  if (!tokens.access) throw new Error('No access token');
  const url = `https://graph.microsoft.com/v1.0/me/messages/${messageId}`;
  // Move to deleted items by deleting
  const res = await fetch(url, { method: 'DELETE', headers: { Authorization: `Bearer ${tokens.access}` } });
  if (!res.ok) throw new Error('Delete failed');
}

async function getMessageFull(account, messageId) {
  const tokens = await getTokens(account);
  if (!tokens.access) return { body: '', subject: '', snippet: '' };
  const url = `https://graph.microsoft.com/v1.0/me/messages/${messageId}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${tokens.access}` } });
  if (!res.ok) return { body: '', subject: '', snippet: '' };
  const m = await res.json();
  const body = (m.body && m.body.content) ? m.body.content.replace(/\n+/g, ' ') : '';
  return { body, subject: m.subject || '', snippet: m.bodyPreview || '' };
}

module.exports = { fetchRecent, deleteMessage, getMessageFull };

// Restore a message from Deleted Items back to Inbox
module.exports.restoreMessage = async function(account, messageId) {
  const tokens = await getTokens(account);
  if (!tokens.access) return false;
  // Use move endpoint to move from DeletedItems to Inbox
  const moveUrl = `https://graph.microsoft.com/v1.0/me/messages/${messageId}/move`;
  const body = { destinationId: 'Inbox' };
  const res = await fetch(moveUrl, { method: 'POST', headers: { Authorization: `Bearer ${tokens.access}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return res.ok;
};
