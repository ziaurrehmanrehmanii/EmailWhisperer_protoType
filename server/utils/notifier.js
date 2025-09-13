const fetch = global.fetch || require('node-fetch');
const OpenAI = require('openai');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

async function sendImportantAlert({ to, account, from, subject, summary }) {
  // Minimal WhatsApp Cloud API call
  if (!process.env.WHATSAPP_TOKEN || !process.env.WHATSAPP_PHONE_ID) {
    console.warn('WhatsApp not configured');
    return;
  }
  const url = `https://graph.facebook.com/v17.0/${process.env.WHATSAPP_PHONE_ID}/messages`;
  const body = {
    messaging_product: 'whatsapp',
    to,
    type: 'text',
    text: { preview_url: false, body: `📩 Important Email\nFrom: ${from}\nSubject: ${subject}\n${summary}` }
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const txt = await res.text();
    console.error('WhatsApp send failed', res.status, txt);
    throw new Error('WhatsApp send failed');
  }
}

async function generateSummary(fullMsg) {
  if (!process.env.OPENAI_API_KEY) {
    // Fallback to simple summary
    return (fullMsg.body || fullMsg.snippet || '').slice(0, 200).replace(/\n+/g, ' ');
  }
  try {
    const prompt = `Summarize this email in 1-2 lines: Subject: ${fullMsg.subject}\nBody: ${fullMsg.body || fullMsg.snippet}`;
    const response = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 100,
    });
    return response.choices[0].message.content.trim();
  } catch (err) {
    console.warn('OpenAI summary failed', err.message);
    return (fullMsg.body || fullMsg.snippet || '').slice(0, 200).replace(/\n+/g, ' ');
  }
}

module.exports = { sendImportantAlert, generateSummary };
