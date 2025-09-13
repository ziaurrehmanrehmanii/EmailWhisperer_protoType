const heuristics = require('../workers/heuristics');

test('extractEmail works', () => {
  expect(heuristics.extractEmail('Alice <alice@example.com>')).toBe('alice@example.com');
  expect(heuristics.extractEmail('bob@example.org')).toBe('bob@example.org');
});

test('isNewsletter heuristics', () => {
  const msg1 = { subject: 'Weekly Newsletter', snippet: 'This week updates and promo', list_unsubscribe: null };
  const msg2 = { subject: 'Your invoice', snippet: 'Payment details', list_unsubscribe: null };
  const msg3 = { subject: 'Promo: big sale', snippet: 'unsubscribe if you want', list_unsubscribe: null };
  expect(heuristics.isNewsletter(msg1)).toBe(true);
  expect(heuristics.isNewsletter(msg2)).toBe(false);
  expect(heuristics.isNewsletter(msg3)).toBe(true);
});

test('summarize returns snippet', async () => {
  const full = { body: 'Hello\nThis is a long body.\nRegards', snippet: 'Hello summary' };
  const s = await heuristics.summarize(full);
  expect(s.length).toBeGreaterThan(0);
});
