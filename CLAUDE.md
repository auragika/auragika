# CLAUDE.md

**Read STATUS.md at the start of every session; update it at the end of every task.**

auragika.com is a one-page Hugo site for Auragika, Ruchika and Anurag's studio. It shows the apps they've built (QuizClash featured), their channel (Inkwise), what's coming next (Auragika Prints and others) and the two of them. It installs as a PWA. Details: `README.md`. Branches, commits and PRs: `CONTRIBUTING.md`.

## Folder map

| Path | What |
|---|---|
| `data/*.yaml` | All content: `apps`, `channels`, `soon`, `people` |
| `layouts/` | `baseof.html`, `home.html`, `404.html`, `_partials/` |
| `static/claude-live/`, `static/{js,css}/claude-live*` | Claude Live demo at `/claude-live/`. **Generated**: edit it in `~/projects/claude-live`, then run `node site/build.mjs <this checkout>` there. Its card is in `data/tools.yaml` |
| `assets/css/` | `auragika.css` (shared theme, never edit) + `app.css` (site styles) |
| `assets/js/` | `theme-init.js` (pre-paint, blocking) + `app.js` |
| `assets/images/` | Photos, Prints samples (always through `resources.Get`) |
| `assets/videos/` | App demos (720p, about 2 MB each) for `demo:` in `apps.yaml`; covers in `assets/images/demos/`. Made in `content-info-channel/auragika_promos` |
| `static/` | `_headers` (CSP and cache), `sw.js`, `manifest.json`, icons |
| `static/drive/`, `static/js/drive.*.js`, `static/js/three-r128.*.js` | Auragika Drive game at `/drive/`. **Generated**: edit it in `~/projects/drive-trainer`, then run `node build.mjs --site ~/projects/auragika-universe` there |
| `data/play.yaml` | "Play" section cards (games), rendered by `soon-card.html` |
| `tools/check-build.mjs` | Build rules checker |
| `static/oncall/`, `static/{js,css}/oncall*` | oncall-agent page at `/oncall/`. **Generated**: edit it in `~/projects/oncall-agent`, then run `node web/tools/build-site.mjs ~/projects/auragika-universe` there |
| `tests/browser/` | Headless Chrome tests with the real headers |
| `scripts/` | Deploy helpers; `live-release.sh` prints the live release |
| `.github/workflows/` | `ci.yml` (+ release on main), `deploy.yml`, `rollback.yml`, `pr-title.yml` |
| `docs/articles/` | Brief for a separate article series (has its own CLAUDE.md) |

## Run, build, test, deploy

- **Run:** `hugo server` → http://localhost:1313 (doesn't send `_headers`).
- **Build and test** (what CI runs; Node 22+ and Chrome):
  `hugo --minify --panicOnWarning && node tools/check-build.mjs && node --test "tests/browser/*.test.mjs"`
- **Visual changes:** also screenshot at 375 px and 1280 px, dark and light (`headless-chrome-verify` skill) and look at them. New outbound links should return 200.
- **Deploy:** each green push to `main` becomes a GitHub Release (`vYYYY.MM.DD-N`, `site.zip`). Actions → Deploy ships one to Netlify unchanged (empty tag = latest); Actions → Rollback ships the one live before. Merging doesn't deploy, and Netlify never builds from git. **Never run Deploy or Rollback unless the user asks.**
- Hugo is pinned in `.github/workflows/ci.yml` (0.163.3).

## Hard rules

- **Content** goes in the YAML, not the templates. `soon.yaml`/`play.yaml` cards take `pill`, `cta`, `sametab` and `wide` (see the comment in `play.yaml`). Auragika Prints is the feature card in `soon.yaml`.
- **Assets:** CSS and JS go through `minify | fingerprint` with SRI. Never link anything under `/css/`, `/js/` or `/images/` without fingerprinting it, because the `immutable` cache headers and the service worker depend on the hash.
- **Live release:** keep the release first in `<meta name="auragika-build" content="<release> <commit>">`, because `live-release.sh` parses it.
- **Theme:** never edit `auragika.css` (replace the whole file to update it). `app.css` uses theme tokens only. The accent (violet) is the four `--accent*` tokens plus `--bg-glow`, set in both theme blocks. One `.btn-primary` per view, `.mono` for numbers, green and red only for meaning, small motion that honours `prefers-reduced-motion`.
- **Grid:** the featured app is 2×2 in a three-column grid, so one featured app plus five others fills it. With another count, check for a lone card in the last row.
- **App demos:** the "Watch demo" control stays outside the card link. Videos load only on tap, are fingerprinted under `/videos/`, and skip the service worker (range requests).
- **CSP** (`static/_headers`): `script-src 'self'`, so no inline `<script>` and no inline handlers. Inline `style` is allowed only for custom properties (`--d`). A new third-party host needs a CSP entry in the same PR. Add any new rule to `tools/check-build.mjs`.
- **Service worker:** network first for pages, cache first for fingerprinted assets. Bump `CACHE` when its rules change.
- **Install strip:** `app.js` shows Install on `beforeinstallprompt`, or Share → Add to Home Screen on iOS Safari. It hides when the app is installed, or for 30 days after it's dismissed (`au_install_hint`).

## Working rules

- Branch off `main` (`feat/…`, `fix/…` …). Use one commit per logical change, in Conventional Commits. Never push until the user says so.
- `main` is protected: PR only, squash merge, and `ci-passed` and `pr-title` must pass. CI runs on a PR only when the `run-ci` label is added, and again after a push only if it's re-added. Force-push is blocked, so update a branch by merging `main` into it, not by rebasing.
- Track work on the **Auragika Website** board (org project #2), not the QuizClash board.
