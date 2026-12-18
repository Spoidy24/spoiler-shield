/**
 * spoiler.js — spoiler-risk scoring engine for Spoiler Shield.
 *
 * Pure logic, no DOM: given a chunk of text (a headline, a post, a comment)
 * plus the user's muted titles/keywords, it returns a 0–100 risk score,
 * the risky fragments it found, and plain-English reasons.
 *
 * Scoring model (deliberately transparent, not ML):
 *   - Strong spoiler phrases ("post-credits scene", "dies", "ending explained")
 *     carry the most weight.
 *   - Mentions of a title/keyword the user is actively avoiding add risk,
 *     because even a neutral post about it can contain plot details.
 *   - Clickbait framing ("you won't believe", "shocking twist") adds a little.
 *   - Scores are capped at 100; every point is explained in `reasons`.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SpoilerShieldScorer = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // [pattern, weight, reason]
  var STRONG_PATTERNS = [
    [/\bpost[-\s]?credits?\b/i, 30, 'Mentions a post-credits scene'],
    [/\bmid[-\s]?credits?\b/i, 30, 'Mentions a mid-credits scene'],
    [/\bending explained\b/i, 35, 'Promises to explain the ending'],
    [/\b(final|last) scene\b/i, 25, 'Talks about the final scene'],
    [/\bdies?\b|\bdeath of\b|\bkilled\b/i, 30, 'Reveals a character death'],
    [/\bsurvives?\b|\bstill alive\b/i, 22, 'Reveals who survives'],
    [/\bcameo\b|\bsecret appearance\b|\bsurprise return\b/i, 25, 'Reveals a cameo / surprise return'],
    [/\bplot twist\b|\bbig twist\b|\btwist ending\b/i, 25, 'Gives away that there is a twist'],
    [/\bvillain (is|revealed)\b|\bsecret villain\b/i, 28, 'Reveals the villain'],
    [/\bbetrays?\b|\bbetrayal\b/i, 22, 'Reveals a betrayal'],
    [/\bspoilers?\b/i, 18, 'Literally labelled as spoilers'],
    [/\bleaked\b|\bleak\b/i, 16, 'Mentions leaked material'],
    [/\bwho (wins|loses)\b|\bwinner is\b/i, 24, 'Reveals who wins'],
    [/\brecap\b|\bfull breakdown\b/i, 14, 'Recap / breakdown content'],
    [/\bafter watching\b|\bjust watched\b|\bjust saw\b/i, 10, 'Posted right after watching'],
    [/\bdo not (read|watch|click)\b/i, 12, 'Warns you not to read it — usually for a reason']
  ];

  var CLICKBAIT_PATTERNS = [
    [/\byou won'?t believe\b/i, 8, 'Clickbait framing'],
    [/\bshocking\b|\binsane\b|\bmind[-\s]?blowing\b/i, 6, 'Hype framing around a reveal'],
    [/\bnobody expected\b|\bno one saw (it|this) coming\b/i, 10, 'Hints at an unexpected reveal'],
    [/😱|🤯|👀/, 4, 'Shock-reaction emoji']
  ];

  function escapeRegExp(text) {
    return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /** Normalise a muted-terms list: trim, drop empties/dupes (case-insensitive). */
  function normaliseTerms(terms) {
    var seen = {};
    var out = [];
    (terms || []).forEach(function (term) {
      var clean = String(term || '').trim();
      var key = clean.toLowerCase();
      if (clean && !seen[key]) {
        seen[key] = true;
        out.push(clean);
      }
    });
    return out;
  }

  /**
   * Score a piece of text.
   * @param {string} text
   * @param {string[]} mutedTerms titles/keywords the user is avoiding
   * @returns {{score:number, level:string, matches:Array, reasons:string[]}}
   *   matches: [{text, start, end, kind}] for highlighting, sorted by position.
   */
  function scoreText(text, mutedTerms) {
    var input = String(text || '');
    var matches = [];
    var reasons = [];
    var score = 0;

    function applyPatterns(patterns, kind) {
      patterns.forEach(function (entry) {
        var pattern = entry[0], weight = entry[1], reason = entry[2];
        var global = new RegExp(pattern.source, pattern.flags.indexOf('g') === -1 ? pattern.flags + 'g' : pattern.flags);
        var m;
        var hit = false;
        while ((m = global.exec(input)) !== null) {
          hit = true;
          matches.push({ text: m[0], start: m.index, end: m.index + m[0].length, kind: kind });
          if (m[0].length === 0) global.lastIndex += 1;
        }
        if (hit) {
          score += weight;
          reasons.push(reason + ' (+' + weight + ')');
        }
      });
    }

    applyPatterns(STRONG_PATTERNS, 'spoiler');
    applyPatterns(CLICKBAIT_PATTERNS, 'clickbait');

    normaliseTerms(mutedTerms).forEach(function (term) {
      var re = new RegExp(escapeRegExp(term), 'gi');
      var m;
      var hit = false;
      while ((m = re.exec(input)) !== null) {
        hit = true;
        matches.push({ text: m[0], start: m.index, end: m.index + m[0].length, kind: 'muted' });
        if (m[0].length === 0) re.lastIndex += 1;
      }
      if (hit) {
        score += 20;
        reasons.push('Mentions "' + term + '", which you are avoiding (+20)');
      }
    });

    score = Math.min(100, score);
    matches.sort(function (a, b) { return a.start - b.start; });

    return {
      score: score,
      level: riskLevel(score),
      matches: matches,
      reasons: reasons
    };
  }

  /** Map a 0–100 score to a label. */
  function riskLevel(score) {
    if (score <= 0) return 'Safe';
    if (score < 25) return 'Low risk';
    if (score < 50) return 'Medium risk';
    if (score < 75) return 'High risk';
    return 'Spoiler alert';
  }

  /**
   * Build a copyable mute/block list from tracked titles.
   * Expands each title with common spoiler suffixes people actually post.
   */
  function buildMuteList(titles) {
    var suffixes = ['', ' spoilers', ' ending', ' post credits', ' cameo', ' leak', ' review'];
    var lines = [];
    normaliseTerms(titles).forEach(function (title) {
      suffixes.forEach(function (suffix) {
        lines.push(title + suffix);
      });
    });
    return lines;
  }

  return {
    scoreText: scoreText,
    riskLevel: riskLevel,
    buildMuteList: buildMuteList,
    normaliseTerms: normaliseTerms
  };
});
