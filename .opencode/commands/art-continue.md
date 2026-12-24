---
agent: artman-manager
description: Continue the latest unfinished work from PLAN and current edits
---
Continue the latest unfinished work from PLAN and current edits. Focus: $ARGUMENTS. Check what already works first; do not redo completed changes. If ambiguous report the specific missing objective.

!`python3 -I .opencode/check.py changes || echo CHECK_INCOMPLETE`
