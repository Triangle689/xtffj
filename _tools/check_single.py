# -*- coding: utf-8 -*-
"""Sanity check: does the built single-file HTML carry the new markup/styles?"""
import os
import sys

sys.stdout.reconfigure(encoding="utf-8")
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
path = os.path.join(BASE, "烯烃复分解.html")
s = open(path, encoding="utf-8").read()

KEYS = ['class="fab"', "data-ai-open", "ai-cta-inner", "rule-double",
        "phases-wrap", "sec-kicker", "drawer-head", "linear-gradient(135deg, var(--navy)",
        "takeaway"]
for k in KEYS:
    print(("OK  " if k in s else "MISS"), "%-42s" % k, s.count(k))
print("size MB", round(len(s.encode()) / 1e6, 2))
print("external src/href:", sorted({
    x for x in __import__("re").findall(r'(?:src|href)="(?!#|data:)([^"]*)"', s)
}))
