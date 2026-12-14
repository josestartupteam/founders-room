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
firestore.rules         Firestore security rules (deployed by hand in the Firebase console)
tests/smoke.py          end-to-end smoke test with Firebase replaced by in-memory stubs
tests/rules.test.mjs    security-rules tests, run against the Firestore emulator
tools/                  lint config and release script
```

## Accounts and access
- Every founder has a personal Firebase Auth account (email + password). Sign-up is disabled; accounts are added in the Firebase console.
- An account gets in only if `members/{uid}` exists with `{ name, role }`. That document is created by hand in the console and can never be written from the app.
  - `role: "founder"`, `name`: `Jose`, `Matan` or `Yonatan`. Full use of the app. Who added or rated something is taken from the account, never chosen by hand.
  - `role: "claude"`, `name: "Claude"`. Read problems, add problems marked `createdBy: "Claude"`, edit only those, and rate problems with its own score. No status moves, deletes, other screens, and never the founders' scores.
- A new account sets its own password from the sign-in screen ("קביעת סיסמה"), which emails a reset link. Nobody else ever knows it.
- `firestore.rules` checks identity, allowed fields, types and sizes on every write. Personal records (ratings, lesson progress, notes) can be written only by their owner.
- Ratings are sealed, and the rules enforce it (not only the screen):
  - `rated/{problemId}__{name}` says who rated, and everyone can see it. `scores/{problemId}__{name}` holds the score. The app writes both in one batch, and the rules require both.
  - A founder can read another founder's score only after rating that problem. Claude's score opens to founders only after all three rated it, and it is never part of the average or the top problems. Claude reads only its own score.
  - A score can be changed after the reveal; `createdAt` never changes, so the app marks a changed score with ✎. Ratings are deleted only together with their problem.
  - Because of this the app listens to its own scores with a query and to each other score it may read as a single document. A backup holds only the scores its downloader may read.
- The web API key is restricted in Google Cloud to `https://josestartupteam.github.io/*` and `https://founders-room-817fe.firebaseapp.com/*` (the second one serves the password-reset page).

## Code standard
- **Security first.** Every value from the database goes through `esc()` before it reaches HTML; links go through `safeUrl()` (http/https only); markdown is rendered by `md()`, which escapes first. No inline event handlers, no `eval`, no inline scripts (the CSP blocks them). Access control lives in the Firestore rules, never in the client.
- **Clear structure.** One responsibility per module, explicit imports, no dead code. Content files hold data only.
- **Correct before shipped.** Every change passes lint and the smoke test before it is pushed.

## Making a change
1. Edit the files.
2. `python3 tools/release.py` – stamps one version on every local import so a deploy is never a mix of old and new files.
3. Lint: `npx eslint -c tools/eslint.config.js js` (eslint 9 + `globals`).
4. Test: `python3 tests/smoke.py` (Python Playwright + Chrome).
   Rules change: in a folder outside the repo, `npm i firebase-tools @firebase/rules-unit-testing firebase`, then
   `npx firebase emulators:exec --only firestore --project founders-room-test "node <repo>/tests/rules.test.mjs <repo>/firestore.rules"` (needs Java). Must end with `0 failed`.
   Then paste `firestore.rules` into Firebase console → Firestore → Rules → Publish.
5. Commit and push to `main`; GitHub Pages deploys in about a minute. Hard-refresh (Ctrl+Shift+R).

## Data
Firestore collections: problems, scores, rated, research, talks, tasks, log, progress, libnotes, library, meta, gates.
The home screen has a "download backup" button that saves every collection as one JSON file.
