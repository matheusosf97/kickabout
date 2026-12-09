const test = require('node:test');
const assert = require('node:assert');
const { text, formatDate, formatMoney, shareOf, promotedAfterDrop, sameTeams, chunk, T } = require('./lib');

test('every language has every message', () => {
  for (const l of Object.keys(T)) assert.deepStrictEqual(Object.keys(T[l]).sort(), Object.keys(T.en).sort(), l);
});

test('text fills variables and falls back to English', () => {
  assert.match(text('paid', 'pt', { date: 'qua' }), /Pagamento confirmado para qua/);
  assert.match(text('paid', 'xx', { date: 'Wed' }), /Payment confirmed for Wed/);
});

test('formatDate uses the group time zone', () => {
  const when = Date.UTC(2026, 11, 9, 9, 0); // 20:00 in Sydney (AEDT, UTC+11)
  assert.match(formatDate(when, 'en', 'Australia/Sydney'), /8:00\s?pm|20:00/i);
  assert.match(formatDate(when, 'pt', 'Australia/Sydney'), /20:00/);
});

test('promotedAfterDrop picks the first on the waiting list', () => {
  const after = [1, 2, 3].map((at) => ({ uid: 'u' + at, at }));
  // 3 spots, someone from the list (at=0) drops: u3 was waiting and is now in
  assert.strictEqual(promotedAfterDrop({ uid: 'x', at: 0 }, after, 3), 'u3');
  // someone from the waiting list drops: nobody promoted
  assert.strictEqual(promotedAfterDrop({ uid: 'x', at: 9 }, after, 3), null);
  // list not full: nobody was waiting
  assert.strictEqual(promotedAfterDrop({ uid: 'x', at: 0 }, after, 4), null);
});

test('money and share', () => {
  assert.strictEqual(shareOf(60, 14), 4.29);
  assert.strictEqual(shareOf(30, 3), 10);
  assert.match(formatMoney(4.29, 'AUD', 'en'), /4\.29/);
  assert.match(formatMoney(10, 'BRL', 'pt'), /R\$\s?10,00/);
});

test('sameTeams and chunk', () => {
  assert.ok(sameTeams([{ players: ['a'] }], [{ players: ['a'] }]));
  assert.ok(!sameTeams([{ players: ['a'] }], [{ players: ['b'] }]));
  assert.deepStrictEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
});

test('no waiting list when the game has no spot limit', () => {
  const after = [1, 2, 3, 4].map((i) => ({ uid: 'u' + i, at: i }));
  assert.strictEqual(promotedAfterDrop({ uid: 'x', at: 0 }, after, Infinity), null);
});

test('club record counts only accepted friendlies with a score', () => {
  const { clubRecord } = require('./lib');
  const ch = [
    { fromId: 'a', toId: 'b', status: 'accepted', fromScore: 3, toScore: 1 },
    { fromId: 'b', toId: 'a', status: 'accepted', fromScore: 2, toScore: 2 },
    { fromId: 'b', toId: 'a', status: 'accepted', fromScore: 4, toScore: 0 },
    { fromId: 'a', toId: 'b', status: 'cancelled', fromScore: 9, toScore: 0 },
    { fromId: 'a', toId: 'b', status: 'accepted' },
  ];
  assert.deepStrictEqual(clubRecord('a', ch), { w: 1, d: 1, l: 1 });
  assert.deepStrictEqual(clubRecord('b', ch), { w: 1, d: 1, l: 1 });
});

test('summarize counts accounts by activity window and platform', () => {
  const { summarize } = require('./lib');
  const now = Date.UTC(2026, 11, 9, 2); // 13h em Sydney
  const h = 3600e3;
  const s = summarize(
    [
      { created: now - 30 * 864e5, active: now - h, platform: 'ios' },
      { created: now - 2 * 864e5, active: now - 3 * 864e5, platform: 'web' },
      { created: now - 60 * 864e5, active: now - 20 * 864e5, platform: 'android' },
      { created: now - 90 * 864e5, active: now - 90 * 864e5 },
      { created: now - 864e5, active: now - 14 * h, platform: 'web' }, // 23h de ontem em Sydney
    ],
    now,
    'Australia/Sydney',
  );
  assert.strictEqual(s.total, 5);
  assert.strictEqual(s.new7, 2);
  assert.strictEqual(s.today, 1);
  assert.strictEqual(s.d7, 3);
  assert.strictEqual(s.d30, 4);
  assert.deepStrictEqual(s.platforms.web, { total: 2, d7: 2 });
  assert.deepStrictEqual(s.platforms.other, { total: 1, d7: 0 });
  assert.strictEqual(s.day, '2026-12-09');
});
