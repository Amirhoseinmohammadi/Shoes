---
agent: artman-qa
description: Assess local build and E2E readiness
---
Assess local build and E2E readiness. Distinguish skips, mocks and unverified production. No deployment.

!`python3 -I .opencode/check.py full || echo CHECK_INCOMPLETE`
