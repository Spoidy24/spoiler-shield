/**
 * store.js — tiny localStorage-backed data layer.
 *
 * All app state lives under one key as a single JSON document with a
 * version field, so future migrations have a hook. Everything is local:
 * no accounts, no network, works offline and on GitHub Pages.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'spoiler-shield:v1';

  function uid() {
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function seedData() {
    return {
      version: 1,
      releases: [
        { id: uid(), title: 'Avengers: Doomsday', type: 'Movie', date: '2026-12-18', note: 'Stay through the credits. No spoilers before the show!', avoid: true },
        { id: uid(), title: 'Spider-Man: Brand New Day', type: 'Movie', date: '2026-07-31', note: 'Mute the title on socials from release week.', avoid: true },
        { id: uid(), title: 'The Odyssey', type: 'Movie', date: '2026-07-17', note: 'IMAX if possible.', avoid: false },
        { id: uid(), title: 'Avengers: Secret Wars', type: 'Movie', date: '2027-12-17', note: 'The big one. Predictions locked early.', avoid: true },
        { id: uid(), title: 'Example Series — Season 2', type: 'Series', date: '', note: 'Date TBA — edit me when it is announced.', avoid: false }
      ],
      predictions: [
        { id: uid(), title: 'Avengers: Doomsday', text: 'A post-credits scene sets up Secret Wars', locked: true, result: 'pending' },
        { id: uid(), title: 'Avengers: Doomsday', text: 'At least one surprise cameo from another universe', locked: true, result: 'pending' },
        { id: uid(), title: 'Avengers: Doomsday', text: 'The heroes do not fully win in this one', locked: false, result: 'pending' }
      ],
      watchlist: [
        { id: uid(), title: 'How I Met Your Mother', type: 'Series', status: 'watching', rating: 5, review: 'Comfort show. Legendary.' },
        { id: uid(), title: 'Spider-Man: Into the Spider-Verse', type: 'Movie', status: 'watched', rating: 5, review: 'Sunflower on repeat.' },
        { id: uid(), title: 'Dune: Part Two', type: 'Movie', status: 'want', rating: 0, review: '' }
      ],
      mutedKeywords: ['post credits', 'ending explained']
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        var seeded = seedData();
        save(seeded);
        return seeded;
      }
      var data = JSON.parse(raw);
      if (!data || data.version !== 1) return seedData();
      // Defensive defaults so a partial/old document never crashes the UI.
      data.releases = data.releases || [];
      data.predictions = data.predictions || [];
      data.watchlist = data.watchlist || [];
      data.mutedKeywords = data.mutedKeywords || [];
      return data;
    } catch (err) {
      return seedData();
    }
  }

  function save(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      /* Storage full/unavailable: app still works for the session. */
    }
  }

  window.SpoilerShieldStore = { load: load, save: save, uid: uid };
})();
