const crypto = require('crypto');

// Simple single-user auth using a configured ADMIN_PASSWORD in env.
// Stores a signed session token in a cookie. This is intentionally minimal for a local/private app.

const COOKIE_NAME = 'ew_session';
const SECRET = process.env.SESSION_SECRET || 'please_change_me';

function makeToken() {
  return crypto.randomBytes(24).toString('hex');
}

function sign(value) {
  return `${value}.${crypto.createHmac('sha256', SECRET).update(value).digest('hex')}`;
}

function verify(signed) {
  if (!signed) return false;
  const parts = signed.split('.');
  if (parts.length !== 2) return false;
  const value = parts[0];
  const sig = parts[1];
  const expected = crypto.createHmac('sha256', SECRET).update(value).digest('hex');
  return sig === expected ? value : false;
}

function authMiddleware(req, res, next) {
  try {
    const cookie = req.headers.cookie || '';
    const match = cookie.split(';').map(c => c.trim()).find(c => c.startsWith(COOKIE_NAME + '='));
    if (!match) return res.status(401).json({ error: 'unauthenticated' });
    const val = decodeURIComponent(match.split('=')[1] || '');
    const ok = verify(val);
    if (!ok) return res.status(401).json({ error: 'unauthenticated' });
    // attach user
    req.user = { id: 'admin' };
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'unauthenticated' });
  }
}

function loginHandler(req, res) {
  const { password } = req.body || {};
  if (!process.env.ADMIN_PASSWORD) return res.status(500).json({ error: 'admin password not configured' });
  if (password !== process.env.ADMIN_PASSWORD) return res.status(401).json({ error: 'invalid' });
  const token = makeToken();
  const signed = sign(token);
  // set cookie
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${encodeURIComponent(signed)}; HttpOnly; Path=/; SameSite=Strict`);
  res.json({ ok: true });
}

function logoutHandler(req, res) {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0`);
  res.json({ ok: true });
}

module.exports = { authMiddleware, loginHandler, logoutHandler };
