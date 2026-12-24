---
agent: artman-manager
description: Diagnose and fix failures in these checks within scope, then verify
---
Diagnose and fix failures in these checks within scope, then verify. $ARGUMENTS

!`python3 -I .opencode/check.py quick || echo CHECK_INCOMPLETE`
