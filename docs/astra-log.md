# Ancient Siege review log

## Phase 0 · baseline and recovery

Minh approved immutable branch and SHA checkpoints in place of tags. Created and verified refs/heads/backup/pre-astra at 2eb8f0569a3ff815e0e519df441e1dca8512dca3, one commit after f2aef5c. Never update this branch. Main unchanged. Each PR body records the exact head SHA. To locate a log-bearing commit use git log -1 --format=%H -- docs/astra-log.md on that phase branch.

Change: record baseline in docs/astra-log.md and docs/reports/baseline.md for repeatable comparisons. No runtime changes. Node 24.24.0, npm ci --no-audit --no-fund, npm test (229/229, 11 suites), npm run typecheck (pass), npm run build (pass with all 139 art files). Initial build attempted before asset transfer failed on icon-flying.png. Rebuilt after Git blob verification. Vitest uses printed stats, simulations use patched stats. tsx CLI cannot bind its IPC pipe here, so use node --import tsx.

## Phase 1 · account loop

Previous checkpoint 662070cbfdb05ba6e9b8545abff1982f312db7a2 (PR #1). This change is the single commit on astra/phase-1 above that base. Get its SHA with git rev-parse origin/astra/phase-1 or see the PR body.

- cards/basic.ts, econ/packs.ts, econ/progress.ts, sim/matrix.ts, docs/reports/phase-1.md. Propose three 40+3 lists and measure progression. Repeat node --import tsx econ/progress.ts and see the report for seeds, actual lists and milestones. 300/300 players per scenario reached full playsets. Rates stay at RULES[1].
- server/accounts.ts, server/rewards.ts, server/main.ts, server/rooms.ts, .gitignore, docs/deploy.md. SQLite, scrypt, sessions, IP limits, server-owned bot and PvP actions, replay and transactional rewards. Authenticated online matches require owned decks. Guest practice remains local. Abuse assumptions and single-host limits are in the report.
- web/account.ts, web/main.ts, web/layout.css. Account, collection, crafting, one editable deck and practice entry points. No art changes. scripts/smoke.py verified the paths documented in the report with two isolated Chromium profiles. Tests used a disposable server, not an external deployment.
- tests/accounts.test.ts covers deck composition, rates, overflow, account lifecycle, device-independent cap, duplicate settlement, disconnection, pair limits and database reopen. Initial Vite 5 test loader did not resolve node:sqlite. Switched to Node createRequire and reran. 
Verified on Node 24 with npm run typecheck, npm run build and npm test (234/234 passed).
