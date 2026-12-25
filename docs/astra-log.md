# Ancient Siege review log

## Phase 0 · baseline and recovery

Minh approved immutable branch and SHA checkpoints in place of tags. Created and verified refs/heads/backup/pre-astra at 2eb8f0569a3ff815e0e519df441e1dca8512dca3, one commit after f2aef5c. Never update this branch. Main unchanged. Each PR body records the exact head SHA. To locate a log-bearing commit use git log -1 --format=%H -- docs/astra-log.md on that phase branch.

Change: record baseline in docs/astra-log.md and docs/reports/baseline.md for repeatable comparisons. No runtime changes. Node 24.24.0, npm ci --no-audit --no-fund, npm test (229/229, 11 suites), npm run typecheck (pass), npm run build (pass with all 139 art files). Initial build attempted before asset transfer failed on icon-flying.png. Rebuilt after Git blob verification. Vitest uses printed stats, simulations use patched stats. tsx CLI cannot bind its IPC pipe here, so use node --import tsx.
