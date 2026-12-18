# 🛡️ Spoiler Shield

**Watch it your way — not the timeline's way.**

Spoiler Shield is a spoiler-free entertainment companion for people who are tired of having movies and shows ruined by a random headline, thumbnail or group-chat message. Track upcoming releases with countdowns, scan suspicious posts *before* you read them, lock in your predictions, and generate a mute list for your social apps — all in one orange-themed web app that runs entirely in your browser.

> Built after one too many close calls dodging spoilers before a first-day show. 🧡

![Spoiler Shield dashboard](assets/screenshot-dashboard.png)
*Screenshot placeholder — drop a dashboard screenshot at `assets/screenshot-dashboard.png` and it will appear here.*

## ✨ Features

| Feature | What it does |
|---|---|
| 🎬 **Release tracker** | Add movies/shows/games with dates and notes. Live countdowns ("Tomorrow", "In 12 days"), sorted by what's next, with an "I'm avoiding spoilers" flag per title. |
| 🔍 **Spoiler risk scanner** | Paste any headline or post and get a 0–100 risk score with the risky words highlighted and every point explained. Checks spoiler phrases ("post-credits", "ending explained", "who dies"), your avoided titles, and your own muted keywords. |
| 🔮 **Prediction cards** | Call the plot before release, lock your predictions in, then mark them correct/wrong after watching. Accuracy score included. No take-backs. |
| 🍿 **Watchlist** | Want to watch / watching / watched, 1–5 star ratings and one-line spoiler-free reviews, with status filters. |
| 🔇 **Mute-list generator** | Turns the titles you're avoiding into a copy-paste blocklist (title + *spoilers, ending, post credits, cameo, leak, review*) for X, Instagram, Threads and friends. Copy or download as `.txt`. |
| 📊 **Dashboard** | Next release, tracked titles, prediction accuracy at a glance. |

Everything is stored in your browser's `localStorage` — no accounts, no servers, no tracking. Your data never leaves your device.

## 🚀 How to run

No build step, no dependencies, no API keys.

**Option 1 — just open it**

```bash
git clone https://github.com/Spoidy24/spoiler-shield.git
cd spoiler-shield
open index.html        # macOS — or double-click the file
```

**Option 2 — local server (recommended)**

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

**Option 3 — GitHub Pages**

Push this repo, then enable **Settings → Pages → Deploy from branch → `main` / root**. The app is fully static, so it works as-is.

## 🧪 Tests

The scoring and countdown logic is pure and unit-tested with Node's built-in assertions — no test framework needed:

```bash
node tests/run-tests.js
```

## 🏗️ Architecture

Vanilla HTML/CSS/JS, deliberately framework-free so it runs anywhere forever:

```
spoiler-shield/
├── index.html            # Single-page app: dashboard, releases, scanner,
│                         # predictions, watchlist, mute list
├── css/
│   └── styles.css        # Orange theme, dark-first, responsive
├── js/
│   ├── lib/
│   │   ├── spoiler.js    # Pure spoiler-risk scoring engine (tested)
│   │   └── time.js       # Pure countdown/date helpers (tested)
│   ├── store.js          # localStorage data layer + seed data
│   └── app.js            # UI layer: routing, rendering, forms
├── tests/
│   └── run-tests.js      # Node unit tests for js/lib/*
├── assets/               # Screenshots
├── LICENSE               # MIT
└── CONTRIBUTING.md
```

Design choices worth noting:

- **Transparent scoring, not fake AI.** The risk score is a weighted heuristic and the UI explains every point ("Mentions a post-credits scene (+30)"). You can read the whole model in `js/lib/spoiler.js` and tune the weights.
- **Pure logic, thin UI.** Anything that can be tested without a DOM lives in `js/lib/` and is covered by tests. `app.js` only glues logic to the page.
- **Offline-first.** No CDNs, no fonts, no external requests at all — it works on a plane, in a hostel with bad Wi-Fi, and on GitHub Pages.

## 🗺️ Roadmap

- [ ] Import/export your data as JSON (backup + move between devices)
- [ ] Per-title prediction scorecards you can share as an image
- [ ] Browser extension that blurs risky posts in-feed using the same scoring engine
- [ ] Optional release-date lookup so you don't type dates by hand
- [ ] Light theme (orange stays, obviously 🧡)

## 🤝 Contributing

Issues and pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md). Good first contributions: new spoiler patterns for the scanner, better sample data, accessibility fixes.

## 📚 About this project

Spoiler Shield is a learning project by **Rahul Jha ([@Spoidy24](https://github.com/Spoidy24))**, a CSE student at Silicon University, Sambalpur. It's part of a series of hands-on projects for practising clean architecture, testing and UI design with plain web technologies.

## 📄 License

[MIT](LICENSE) — use it, fork it, shield yourself.
