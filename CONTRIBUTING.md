# Contributing to Spoiler Shield

Thanks for stopping by! 🧡 Spoiler Shield is a small, dependency-free
vanilla JS project, so contributing is simple:

1. Fork the repo and create a branch: `git checkout -b feature/my-idea`
2. Make your change. Keep logic that can be tested in `js/lib/` and UI
   code in `js/app.js`.
3. Run the tests: `node tests/run-tests.js`
4. Open the app (`python3 -m http.server 8000`) and check your change
   in the browser.
5. Open a pull request describing what you changed and why.

## Ground rules

- **No external dependencies, CDNs or API keys.** The app must keep
  working offline and on GitHub Pages with zero build steps.
- **No spoilers in sample data, issues or PRs.** Obviously. 🛡️
- New spoiler patterns for the scanner are very welcome — add them to
  `js/lib/spoiler.js` with a weight and a plain-English reason, plus a
  test in `tests/run-tests.js`.
- Keep the orange. 🧡
