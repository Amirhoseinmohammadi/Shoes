---
agent: artman-manager
description: Implement this request and verify it
---
Implement this request and verify it: $ARGUMENTS

!`python3 -I .opencode/check.py changes || echo CHECK_INCOMPLETE`
