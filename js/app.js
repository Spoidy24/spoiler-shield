/**
 * app.js — Spoiler Shield UI layer.
 *
 * Responsibilities: view routing, rendering, form handling.
 * All scoring/date logic lives in js/lib/* (unit-tested),
 * all persistence lives in js/store.js. This file only glues them to the DOM.
 */
(function () {
  'use strict';

  var Time = window.SpoilerShieldTime;
  var Scorer = window.SpoilerShieldScorer;
  var Store = window.SpoilerShieldStore;

  var state = Store.load();
  var watchFilter = 'all';

  /* ---------------- helpers ---------------- */

  function $(id) { return document.getElementById(id); }

  function esc(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function persist() { Store.save(state); }

  function avoidedTitles() {
    return state.releases.filter(function (r) { return r.avoid; })
      .map(function (r) { return r.title; });
  }

  function mutedTerms() {
    return Scorer.normaliseTerms(avoidedTitles().concat(state.mutedKeywords));
  }

  function sortedReleases() {
    return state.releases.slice().sort(function (a, b) {
      var da = Time.daysUntil(a.date), db = Time.daysUntil(b.date);
      if (da === null && db === null) return a.title.localeCompare(b.title);
      if (da === null) return 1;
      if (db === null) return -1;
      return da - db;
    });
  }

  function predictionStats() {
    var correct = 0, wrong = 0, pending = 0, locked = 0;
    state.predictions.forEach(function (p) {
      if (p.locked) locked += 1;
      if (p.result === 'correct') correct += 1;
      else if (p.result === 'wrong') wrong += 1;
      else pending += 1;
    });
    var decided = correct + wrong;
    return {
      correct: correct, wrong: wrong, pending: pending, locked: locked,
      total: state.predictions.length,
      accuracy: decided ? Math.round((correct / decided) * 100) : null
    };
  }

  /* ---------------- routing ---------------- */

  function showView(name) {
    document.querySelectorAll('.view').forEach(function (view) {
      view.classList.toggle('is-active', view.id === 'view-' + name);
    });
    document.querySelectorAll('.nav-link').forEach(function (link) {
      link.classList.toggle('is-active', link.dataset.view === name);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.querySelectorAll('.nav-link').forEach(function (link) {
    link.addEventListener('click', function () { showView(link.dataset.view); });
  });
  document.querySelectorAll('[data-goto]').forEach(function (btn) {
    btn.addEventListener('click', function () { showView(btn.dataset.goto); });
  });

  /* ---------------- dashboard ---------------- */

  function renderDashboard() {
    var upcoming = sortedReleases().filter(function (r) {
      var bucket = Time.releaseBucket(r.date);
      return bucket === 'today' || bucket === 'soon' || bucket === 'upcoming';
    });
    var stats = predictionStats();
    var next = upcoming[0];

    $('stat-grid').innerHTML = [
      { value: state.releases.length, label: 'Releases tracked' },
      { value: next ? Time.countdownLabel(next.date).replace('In ', '') : '—',
        label: next ? 'Until ' + next.title : 'Nothing upcoming' },
      { value: stats.total, label: 'Predictions made (' + stats.locked + ' locked)' },
      { value: stats.accuracy === null ? '—' : stats.accuracy + '%',
        label: 'Prediction accuracy' }
    ].map(function (s) {
      return '<div class="stat-card"><div class="stat-value">' + esc(s.value) +
        '</div><div class="stat-label">' + esc(s.label) + '</div></div>';
    }).join('');

    $('dashboard-upcoming').innerHTML = upcoming.length
      ? upcoming.slice(0, 3).map(releaseCard).join('')
      : '<div class="empty-state">Nothing upcoming. Add a release to start the countdown. 🧡</div>';

    $('dashboard-score').innerHTML = stats.total
      ? '<p><strong>' + stats.correct + ' correct</strong> · ' + stats.wrong + ' wrong · ' +
        stats.pending + ' still pending' +
        (stats.accuracy === null ? '' : ' — <span class="accent"><strong>' + stats.accuracy + '% accuracy</strong></span>') +
        '</p><p class="hint">Lock predictions before release day, then mark them after watching. No take-backs.</p>'
      : '<p>No predictions yet. Head to the Predictions tab and call your first one.</p>';

    bindReleaseCardButtons($('dashboard-upcoming'));
  }

  /* ---------------- releases ---------------- */

  function releaseCard(r) {
    var bucket = Time.releaseBucket(r.date);
    var badge = r.avoid
      ? '<span class="badge">🛡️ Avoiding spoilers</span>'
      : '<span class="badge grey">Not avoiding</span>';
    var releasedBadge = bucket === 'released' ? ' <span class="badge green">Released</span>' : '';
    return '<article class="card">' +
      '<div class="card-main">' +
        '<h3 class="card-title">' + esc(r.title) + '</h3>' +
        '<div class="card-meta">' + esc(r.type) + ' · ' + esc(Time.formatDate(r.date)) + '</div>' +
        (r.note ? '<p class="card-note">' + esc(r.note) + '</p>' : '') +
        '<p style="margin:0.6rem 0 0">' + badge + releasedBadge + '</p>' +
      '</div>' +
      '<div>' +
        '<div class="countdown">' + esc(Time.countdownLabel(r.date)) +
          '<small>' + esc(r.date ? Time.formatDate(r.date) : 'date to be announced') + '</small></div>' +
        '<div class="card-actions" style="margin-top:0.7rem">' +
          '<button class="btn btn-ghost btn-small" data-edit-release="' + r.id + '" type="button">Edit</button>' +
          '<button class="btn btn-ghost btn-small btn-danger" data-delete-release="' + r.id + '" type="button">Delete</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function bindReleaseCardButtons(container) {
    container.querySelectorAll('[data-edit-release]').forEach(function (btn) {
      btn.addEventListener('click', function () { startEditRelease(btn.dataset.editRelease); });
    });
    container.querySelectorAll('[data-delete-release]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.releases = state.releases.filter(function (r) { return r.id !== btn.dataset.deleteRelease; });
        persist(); renderAll();
      });
    });
  }

  function renderReleases() {
    var list = sortedReleases();
    $('release-list').innerHTML = list.length
      ? list.map(releaseCard).join('')
      : '<div class="empty-state">No releases tracked yet. Add the next big one. 🎬</div>';
    bindReleaseCardButtons($('release-list'));
    $('title-suggestions').innerHTML = state.releases.map(function (r) {
      return '<option value="' + esc(r.title) + '">';
    }).join('');
  }

  function startEditRelease(id) {
    var r = state.releases.find(function (item) { return item.id === id; });
    if (!r) return;
    showView('releases');
    $('release-form').hidden = false;
    $('release-form-title').textContent = 'Edit release';
    $('release-id').value = r.id;
    $('release-title').value = r.title;
    $('release-type').value = r.type;
    $('release-date').value = r.date || '';
    $('release-avoid').checked = !!r.avoid;
    $('release-note').value = r.note || '';
    $('release-title').focus();
  }

  $('release-add-btn').addEventListener('click', function () {
    $('release-form').hidden = false;
    $('release-form-title').textContent = 'Add a release';
    $('release-form').reset();
    $('release-id').value = '';
    $('release-avoid').checked = true;
    $('release-title').focus();
  });
  $('release-cancel-btn').addEventListener('click', function () { $('release-form').hidden = true; });

  $('release-form').addEventListener('submit', function (event) {
    event.preventDefault();
    var id = $('release-id').value;
    var data = {
      title: $('release-title').value.trim(),
      type: $('release-type').value,
      date: $('release-date').value,
      avoid: $('release-avoid').checked,
      note: $('release-note').value.trim()
    };
    if (!data.title) return;
    if (id) {
      var existing = state.releases.find(function (r) { return r.id === id; });
      if (existing) Object.assign(existing, data);
    } else {
      state.releases.push(Object.assign({ id: Store.uid() }, data));
    }
    persist();
    $('release-form').hidden = true;
    renderAll();
  });

  /* ---------------- scanner ---------------- */

  function verdictFor(score) {
    if (score <= 0) return 'Looks safe. No spoiler signals found — read away.';
    if (score < 25) return 'Probably fine, but keep your guard up.';
    if (score < 50) return 'Risky. Skim with one eye closed, or skip it entirely.';
    if (score < 75) return 'High chance this ruins something. Back away slowly.';
    return 'Do not read this. This is exactly what the Shield is for. 🛡️';
  }

  function highlightedHtml(text, matches) {
    if (!matches.length) return esc(text);
    var out = '';
    var cursor = 0;
    // Merge overlaps so nested matches don't break the markup.
    var merged = [];
    matches.forEach(function (m) {
      var last = merged[merged.length - 1];
      if (last && m.start < last.end) {
        last.end = Math.max(last.end, m.end);
      } else {
        merged.push({ start: m.start, end: m.end, kind: m.kind });
      }
    });
    merged.forEach(function (m) {
      out += esc(text.slice(cursor, m.start));
      out += '<mark class="kind-' + m.kind + '">' + esc(text.slice(m.start, m.end)) + '</mark>';
      cursor = m.end;
    });
    out += esc(text.slice(cursor));
    return out;
  }

  function runScan() {
    var text = $('scan-input').value.trim();
    if (!text) { $('scan-result').hidden = true; return; }
    var result = Scorer.scoreText(text, mutedTerms());
    $('scan-result').hidden = false;
    $('score-value').textContent = result.score;
    $('score-ring').style.setProperty('--pct', result.score);
    $('score-level').textContent = result.level;
    $('score-verdict').textContent = verdictFor(result.score);
    $('meter-fill').style.width = result.score + '%';
    $('scan-highlighted').innerHTML = highlightedHtml(text, result.matches);
    $('scan-reasons').innerHTML = result.reasons.length
      ? result.reasons.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('')
      : '<li>No spoiler phrases, muted titles or clickbait signals detected.</li>';
  }

  $('scan-btn').addEventListener('click', runScan);
  $('scan-clear-btn').addEventListener('click', function () {
    $('scan-input').value = '';
    $('scan-result').hidden = true;
    $('scan-input').focus();
  });
  $('scan-sample-btn').addEventListener('click', function () {
    $('scan-input').value = 'You won\'t believe that post-credits cameo — the ending explained, who dies and the secret villain revealed 😱';
    runScan();
  });

  function renderMutedChips() {
    $('muted-chips').innerHTML = state.mutedKeywords.length
      ? state.mutedKeywords.map(function (word) {
          return '<span class="chip">' + esc(word) +
            '<button class="chip-x" data-remove-muted="' + esc(word) + '" type="button" aria-label="Remove ' + esc(word) + '">×</button></span>';
        }).join('')
      : '<span class="hint">No extra keywords yet.</span>';
    $('muted-chips').querySelectorAll('[data-remove-muted]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.mutedKeywords = state.mutedKeywords.filter(function (w) { return w !== btn.dataset.removeMuted; });
        persist(); renderMutedChips();
      });
    });
  }

  $('muted-form').addEventListener('submit', function (event) {
    event.preventDefault();
    var word = $('muted-input').value.trim();
    if (!word) return;
    state.mutedKeywords = Scorer.normaliseTerms(state.mutedKeywords.concat([word]));
    $('muted-input').value = '';
    persist(); renderMutedChips();
  });

  /* ---------------- predictions ---------------- */

  function predictionCard(p) {
    var statusBadge = p.result === 'correct'
      ? '<span class="badge green">✓ Correct</span>'
      : p.result === 'wrong'
        ? '<span class="badge red">✗ Wrong</span>'
        : '<span class="badge grey">Pending</span>';
    var lockBadge = p.locked
      ? '<span class="badge">🔒 Locked</span>'
      : '<span class="badge grey">Not locked</span>';

    var actions = '';
    if (!p.locked) {
      actions += '<button class="btn btn-primary btn-small" data-lock-prediction="' + p.id + '" type="button">Lock it in</button>';
    }
    if (p.result === 'pending') {
      actions += '<button class="btn btn-ghost btn-small" data-result-prediction="' + p.id + ':correct" type="button">Mark correct</button>' +
                 '<button class="btn btn-ghost btn-small" data-result-prediction="' + p.id + ':wrong" type="button">Mark wrong</button>';
    } else {
      actions += '<button class="btn btn-ghost btn-small" data-result-prediction="' + p.id + ':pending" type="button">Undo result</button>';
    }
    actions += '<button class="btn btn-ghost btn-small btn-danger" data-delete-prediction="' + p.id + '" type="button">Delete</button>';

    return '<article class="card">' +
      '<div class="card-main">' +
        '<h3 class="card-title">' + esc(p.text) + '</h3>' +
        '<div class="card-meta">' + esc(p.title) + '</div>' +
        '<p style="margin:0.6rem 0 0;display:flex;gap:0.4rem;flex-wrap:wrap">' + lockBadge + statusBadge + '</p>' +
      '</div>' +
      '<div class="card-actions">' + actions + '</div>' +
    '</article>';
  }

  function renderPredictions() {
    var stats = predictionStats();
    $('prediction-score-panel').innerHTML =
      '<h2>Your score</h2><p><strong>' + stats.correct + ' / ' + (stats.correct + stats.wrong) +
      '</strong> decided predictions correct' +
      (stats.accuracy === null ? '' : ' (<span class="accent"><strong>' + stats.accuracy + '%</strong></span>)') +
      ' · ' + stats.pending + ' pending · ' + stats.locked + ' locked in.</p>';

    $('prediction-list').innerHTML = state.predictions.length
      ? state.predictions.map(predictionCard).join('')
      : '<div class="empty-state">No predictions yet. Be brave, call something. 🔮</div>';

    $('prediction-list').querySelectorAll('[data-lock-prediction]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = state.predictions.find(function (item) { return item.id === btn.dataset.lockPrediction; });
        if (p) { p.locked = true; persist(); renderAll(); }
      });
    });
    $('prediction-list').querySelectorAll('[data-result-prediction]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var parts = btn.dataset.resultPrediction.split(':');
        var p = state.predictions.find(function (item) { return item.id === parts[0]; });
        if (p) { p.result = parts[1]; persist(); renderAll(); }
      });
    });
    $('prediction-list').querySelectorAll('[data-delete-prediction]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.predictions = state.predictions.filter(function (p) { return p.id !== btn.dataset.deletePrediction; });
        persist(); renderAll();
      });
    });
  }

  $('prediction-form').addEventListener('submit', function (event) {
    event.preventDefault();
    var title = $('prediction-title').value.trim();
    var text = $('prediction-text').value.trim();
    if (!title || !text) return;
    state.predictions.unshift({ id: Store.uid(), title: title, text: text, locked: false, result: 'pending' });
    $('prediction-text').value = '';
    persist(); renderAll();
  });

  /* ---------------- watchlist ---------------- */

  var STATUS_LABELS = { want: 'Want to watch', watching: 'Watching', watched: 'Watched' };

  function stars(rating) {
    if (!rating) return '<span class="card-meta">Not rated</span>';
    return '<span class="stars" aria-label="Rated ' + rating + ' of 5">' +
      '★★★★★'.slice(0, rating) + '☆☆☆☆☆'.slice(0, 5 - rating) + '</span>';
  }

  function renderWatchlist() {
    var items = state.watchlist.filter(function (item) {
      return watchFilter === 'all' || item.status === watchFilter;
    });
    $('watchlist-list').innerHTML = items.length
      ? items.map(function (item) {
          return '<article class="card">' +
            '<div class="card-main">' +
              '<h3 class="card-title">' + esc(item.title) + '</h3>' +
              '<div class="card-meta">' + esc(item.type) + ' · ' + esc(STATUS_LABELS[item.status] || item.status) + '</div>' +
              '<p style="margin:0.5rem 0 0">' + stars(item.rating) + '</p>' +
              (item.review ? '<p class="card-note">“' + esc(item.review) + '”</p>' : '') +
            '</div>' +
            '<div class="card-actions">' +
              '<select data-status-watch="' + item.id + '" aria-label="Change status for ' + esc(item.title) + '">' +
                Object.keys(STATUS_LABELS).map(function (key) {
                  return '<option value="' + key + '"' + (item.status === key ? ' selected' : '') + '>' + STATUS_LABELS[key] + '</option>';
                }).join('') +
              '</select>' +
              '<button class="btn btn-ghost btn-small btn-danger" data-delete-watch="' + item.id + '" type="button">Delete</button>' +
            '</div>' +
          '</article>';
        }).join('')
      : '<div class="empty-state">Nothing here yet. Add a title above. 🍿</div>';

    $('watchlist-list').querySelectorAll('[data-status-watch]').forEach(function (select) {
      select.addEventListener('change', function () {
        var item = state.watchlist.find(function (w) { return w.id === select.dataset.statusWatch; });
        if (item) { item.status = select.value; persist(); renderAll(); }
      });
    });
    $('watchlist-list').querySelectorAll('[data-delete-watch]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.watchlist = state.watchlist.filter(function (w) { return w.id !== btn.dataset.deleteWatch; });
        persist(); renderAll();
      });
    });
  }

  document.querySelectorAll('[data-filter]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      watchFilter = chip.dataset.filter;
      document.querySelectorAll('[data-filter]').forEach(function (c) {
        c.classList.toggle('is-active', c === chip);
      });
      renderWatchlist();
    });
  });

  $('watchlist-form').addEventListener('submit', function (event) {
    event.preventDefault();
    var title = $('watch-title').value.trim();
    if (!title) return;
    state.watchlist.unshift({
      id: Store.uid(),
      title: title,
      type: $('watch-type').value,
      status: $('watch-status').value,
      rating: Number($('watch-rating').value),
      review: $('watch-review').value.trim()
    });
    event.target.reset();
    persist(); renderAll();
  });

  /* ---------------- mute list ---------------- */

  function renderMuteList() {
    var titles = avoidedTitles();
    $('mute-titles').innerHTML = titles.length
      ? titles.map(function (t) { return '<span class="chip is-active">' + esc(t) + '</span>'; }).join('')
      : '<span class="hint">No titles marked “avoiding spoilers” yet — tick that box on a release.</span>';
    var lines = Scorer.buildMuteList(titles);
    $('mute-output').value = lines.join('\n');
    $('mute-count').textContent = lines.length + ' terms';
  }

  $('mute-copy-btn').addEventListener('click', function () {
    var text = $('mute-output').value;
    function done() { $('mute-feedback').textContent = 'Copied! Paste it into your muted-words settings. 🧡'; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {
        $('mute-output').select();
        document.execCommand('copy');
        done();
      });
    } else {
      $('mute-output').select();
      document.execCommand('copy');
      done();
    }
  });

  $('mute-download-btn').addEventListener('click', function () {
    var blob = new Blob([$('mute-output').value], { type: 'text/plain' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'spoiler-shield-mute-list.txt';
    a.click();
    URL.revokeObjectURL(url);
    $('mute-feedback').textContent = 'Downloaded spoiler-shield-mute-list.txt';
  });

  /* ---------------- misc ---------------- */

  $('reset-data-btn').addEventListener('click', function () {
    if (!window.confirm('Reset Spoiler Shield back to the sample data? Your entries will be replaced.')) return;
    localStorage.removeItem('spoiler-shield:v1');
    state = Store.load();
    renderAll();
    showView('dashboard');
  });

  function renderAll() {
    renderDashboard();
    renderReleases();
    renderMutedChips();
    renderPredictions();
    renderWatchlist();
    renderMuteList();
  }

  renderAll();
})();
