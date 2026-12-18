/**
 * Unit tests for Spoiler Shield's pure logic (spoiler scoring + countdowns).
 * Run with:  node tests/run-tests.js
 * Exits non-zero if any test fails. No test framework required.
 */
'use strict';

const assert = require('node:assert');
const Scorer = require('../js/lib/spoiler.js');
const Time = require('../js/lib/time.js');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('  ✓ ' + name);
  } catch (err) {
    failed += 1;
    console.error('  ✗ ' + name);
    console.error('    ' + err.message);
  }
}

console.log('Spoiler scoring');

test('neutral text scores 0 and is Safe', () => {
  const r = Scorer.scoreText('Tickets are on sale for the new movie this Friday', []);
  assert.strictEqual(r.score, 0);
  assert.strictEqual(r.level, 'Safe');
  assert.strictEqual(r.matches.length, 0);
});

test('post-credits mention is flagged with a highlight match', () => {
  const r = Scorer.scoreText('That post-credits scene broke the internet', []);
  assert.ok(r.score >= 30, 'expected >= 30, got ' + r.score);
  assert.ok(r.matches.some((m) => /post-credits/i.test(m.text)));
});

test('muted title mention adds risk and is explained', () => {
  const r = Scorer.scoreText('New Avengers: Doomsday poster just dropped', ['Avengers: Doomsday']);
  assert.strictEqual(r.score, 20);
  assert.ok(r.reasons.some((reason) => reason.includes('Avengers: Doomsday')));
  assert.strictEqual(r.matches[0].kind, 'muted');
});

test('muted matching is case-insensitive', () => {
  const r = Scorer.scoreText('avengers: doomsday tickets when?', ['Avengers: Doomsday']);
  assert.strictEqual(r.score, 20);
});

test('stacked spoiler phrases reach Spoiler alert and cap at 100', () => {
  const r = Scorer.scoreText(
    'SPOILERS: ending explained, who dies, the secret villain revealed and the post-credits cameo',
    []
  );
  assert.strictEqual(r.score, 100);
  assert.strictEqual(r.level, 'Spoiler alert');
});

test('clickbait alone is low risk, not zero', () => {
  const r = Scorer.scoreText("You won't believe this shocking trailer moment", []);
  assert.ok(r.score > 0 && r.score < 25, 'got ' + r.score);
  assert.strictEqual(r.level, 'Low risk');
});

test('every score point is explained in reasons', () => {
  const r = Scorer.scoreText('Leaked final scene — nobody expected that twist ending', []);
  assert.ok(r.reasons.length >= 3);
  r.reasons.forEach((reason) => assert.ok(/\(\+\d+\)$/.test(reason), reason));
});

test('matches are sorted by position for highlighting', () => {
  const r = Scorer.scoreText('cameo first, then the post-credits scene', []);
  for (let i = 1; i < r.matches.length; i += 1) {
    assert.ok(r.matches[i].start >= r.matches[i - 1].start);
  }
});

test('empty / null input is safe', () => {
  assert.strictEqual(Scorer.scoreText('', []).score, 0);
  assert.strictEqual(Scorer.scoreText(null, null).score, 0);
});

test('riskLevel boundaries', () => {
  assert.strictEqual(Scorer.riskLevel(0), 'Safe');
  assert.strictEqual(Scorer.riskLevel(24), 'Low risk');
  assert.strictEqual(Scorer.riskLevel(25), 'Medium risk');
  assert.strictEqual(Scorer.riskLevel(50), 'High risk');
  assert.strictEqual(Scorer.riskLevel(75), 'Spoiler alert');
});

test('buildMuteList expands titles with spoiler suffixes and dedupes', () => {
  const list = Scorer.buildMuteList(['Dune: Part Three', 'dune: part three', '  ']);
  assert.strictEqual(list.length, 7);
  assert.ok(list.includes('Dune: Part Three'));
  assert.ok(list.includes('Dune: Part Three spoilers'));
  assert.ok(list.includes('Dune: Part Three post credits'));
});

console.log('Countdown logic');

const FROM = new Date(2026, 11, 18); // 18 Dec 2026 (local)

test('daysUntil counts whole days', () => {
  assert.strictEqual(Time.daysUntil('2026-12-19', FROM), 1);
  assert.strictEqual(Time.daysUntil('2026-12-18', FROM), 0);
  assert.strictEqual(Time.daysUntil('2026-12-17', FROM), -1);
  assert.strictEqual(Time.daysUntil('2027-01-18', FROM), 31);
});

test('countdownLabel wording', () => {
  assert.strictEqual(Time.countdownLabel('2026-12-18', FROM), 'Today!');
  assert.strictEqual(Time.countdownLabel('2026-12-19', FROM), 'Tomorrow');
  assert.strictEqual(Time.countdownLabel('2026-12-25', FROM), 'In 7 days');
  assert.strictEqual(Time.countdownLabel('2026-12-17', FROM), 'Yesterday');
  assert.strictEqual(Time.countdownLabel('2026-12-10', FROM), '8 days ago');
  assert.strictEqual(Time.countdownLabel('', FROM), 'Date TBA');
});

test('releaseBucket classification', () => {
  assert.strictEqual(Time.releaseBucket('2026-12-18', FROM), 'today');
  assert.strictEqual(Time.releaseBucket('2026-12-24', FROM), 'soon');
  assert.strictEqual(Time.releaseBucket('2027-06-01', FROM), 'upcoming');
  assert.strictEqual(Time.releaseBucket('2026-12-01', FROM), 'released');
  assert.strictEqual(Time.releaseBucket('', FROM), 'tba');
});

test('invalid dates are rejected, including overflow dates', () => {
  assert.strictEqual(Time.parseISODate('2026-02-31'), null);
  assert.strictEqual(Time.parseISODate('18-12-2026'), null);
  assert.strictEqual(Time.parseISODate(''), null);
  assert.strictEqual(Time.parseISODate(null), null);
  assert.ok(Time.parseISODate('2026-12-19') instanceof Date);
});

test('formatDate renders a friendly date', () => {
  assert.strictEqual(Time.formatDate('2026-12-19'), '19 Dec 2026');
  assert.strictEqual(Time.formatDate(''), 'TBA');
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
