---
agent: artman-review
description: Review the relevant changes, prioritize high-risk files
---
Review the relevant changes, prioritize high-risk files. Focus: $ARGUMENTS. List unreviewed areas.

!`python3 -I .opencode/check.py changes || echo CHECK_INCOMPLETE`
