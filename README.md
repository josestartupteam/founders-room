# Founders Room · חדר המייסדים

Shared workspace for three co-founders: idea discovery, customer interviews, team rhythm and a built-in learning program.
Live at https://josestartupteam.github.io/founders-room/ (GitHub Pages, no build step).

## Architecture
Plain ES modules, no framework and no bundler. Firebase (Auth + Firestore) is loaded from the official gstatic CDN, pinned to one version.

```
index.html              page shell + Content-Security-Policy
css/app.css             all styles (light and dark)
js/main.js              entry point: boot and sign-in state
js/firebase.js          the only module that touches the Firebase SDK
js/store.js             Firestore reads/writes, live listeners, seed data, JSON backup
js/state.js             the single shared state object (+ screen-only state)
js/config.js            static configuration: people, statuses, criteria, navigation, icons
js/helpers.js           pure helpers: escaping, dates, scoring, markdown, error messages
js/forms.js             modal forms and field specs
js/views-work.js        work screens (home, ideas, problem page, talks, team)
js/views-learn.js       learning screens (map, lessons, quizzes, glossary, library)
js/app.js               render() and hash routing
js/events.js            delegated event handlers
js/content/             learning content (data only, no logic)
tests/smoke.py          end-to-end smoke test with Firebase replaced by in-memory stubs
tools/                  lint config and release script
```

## Code standard
- **Security first.** Every value from the database goes through `esc()` before it reaches HTML; links go through `safeUrl()` (http/https only); markdown is rendered by `md()`, which escapes first. No inline event handlers, no `eval`, no inline scripts (the CSP blocks them). Access control lives in the Firestore rules, never in the client.
- **Clear structure.** One responsibility per module, explicit imports, no dead code. Content files hold data only.
- **Correct before shipped.** Every change passes lint and the smoke test before it is pushed.

## Making a change
1. Edit the files.
2. `python3 tools/release.py` – stamps one version on every local import so a deploy is never a mix of old and new files.
3. Lint: `npx eslint -c tools/eslint.config.js js` (eslint 9 + `globals`).
4. Test: `python3 tests/smoke.py` (Python Playwright + Chrome).
5. Commit and push to `main`; GitHub Pages deploys in about a minute. Hard-refresh (Ctrl+Shift+R).

## Data
Firestore collections: problems, scores, research, talks, tasks, log, progress, libnotes, library, meta, gates.
The home screen has a "download backup" button that saves every collection as one JSON file.
