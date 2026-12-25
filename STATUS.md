# STATUS

**Last updated:** 2026-12-25

## Setup

- **Local tools:** Hugo 0.163.3 extended (Homebrew, same as CI) and Node 26. Chrome is needed for the browser tests.
- **Commands:** `hugo server` to run locally. Before a PR: `hugo --minify --panicOnWarning && node tools/check-build.mjs && node --test "tests/browser/*.test.mjs"`.
- **Live release:** `scripts/live-release.sh`.
- **Quirks:**
  - `hugo server` doesn't apply `static/_headers`, so CSP problems only show in the tests.
  - Run `git pull --ff-only` before starting work, because local `main` can lag behind `origin`.
  - Deploy secrets (`NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID`) are in GitHub Actions and aren't needed locally.

## Current state

| Item | State | Next |
|---|---|---|
| Live site | `v2026.11.21-35` (= `main` @ `97d4725`, #22) | None; nothing on `main` is undeployed |
| PR #23 (Dependabot: actions group bump) | Open since 2026-12-01 | Add `run-ci`, merge if green |
| Session handoff (this file, CLAUDE.md, SessionStart hook) | PR open from `docs/session-handoff` | Add `run-ci`, merge if green |

## App demo videos (branch `feat/app-demos`, local only)

- "Watch demo" on QuizClash, Pebble and Cadence, in a pop-up player; Grove's description corrected. Worktree: `~/projects/auragika-universe-app-demos`.
- Waiting on Anurag: say push, then open the PR, `run-ci`, merge, Deploy.
- Later: Grove's demo once its 2026-11-10 security findings are fixed; Drive's once #25 is live. Both videos are ready.

## Open items / waiting on me

From the Auragika Website board (all Todo):

- [ ] Redirect the old `auragika.netlify.app` (old account) to auragika.com
- [ ] Netlify starter template (`auragika/starter`)
- [ ] Real bios for Ruchika and Anurag. Waiting on the text (not drafted yet).
- [ ] Social preview image (`og:image`)
- [ ] Optional: contact form (Netlify Forms)
