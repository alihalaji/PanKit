#!/usr/bin/env python3
"""Toolnest Phase 3 pilot — back-translation sample (condition 3).

For each of the 16 Argos-covered languages, back-translates 2 strings to EN:
  1. the ocr-text tool description (same tool for every language, so results
     are comparable), and
  2. the pdf category template step-set (3 steps joined with " | ").
2 of the 24 translation units per language = 8.3% sample.

Usage: python3 scripts/backtranslate-pilot.py [--json out.json]
Env: ARGOS_CHUNK_TYPE=MINISBD must be set.
Reads data/i18n/tm-pilot.json (read-only). Prints original EN, the stored
translation, and the back-translation per language. Scoring (PASS/FAIL) is
done by a human judge reading the output — this script does not score.
"""
import json
import os
import sys

os.environ.setdefault("ARGOS_CHUNK_TYPE", "MINISBD")

ROOT = os.path.expanduser("~/workspace/toolnest-split")
LANGS = ["ar", "bn", "de", "es", "fr", "hi", "id", "ja", "ko",
         "nl", "pl", "pt", "ru", "ur", "vi", "zh"]

tm = json.load(open(os.path.join(ROOT, "data/i18n/tm-pilot.json")))
tools = json.load(open(os.path.join(ROOT, "data/tools.json")))
templates = json.load(open(os.path.join(ROOT, "data/i18n/how-templates.json")))
tools_by_slug = {t["slug"]: t for t in tools["tools"]}

DESC_EN = tools_by_slug["ocr-text"]["desc"]
PDF_STEPS_EN = templates["categories"]["pdf"]["steps"]
PDF_STEPS_JOINED = " | ".join(PDF_STEPS_EN)

from argostranslate import translate as argos

out = {"sample": {"desc_en": DESC_EN, "pdf_steps_en": PDF_STEPS_EN},
       "results": {}}

for lang in LANGS:
    desc_tr = tm["ocr-text"][lang]["desc"]
    steps_tr = tm["templates"]["pdf"][lang]["steps"]
    steps_joined = " | ".join(steps_tr)
    try:
        desc_bt = argos.translate(desc_tr, lang, "en")
    except Exception as e:
        desc_bt = "BACK-TRANSLATION ERROR: %r" % e
    try:
        steps_bt = argos.translate(steps_joined, lang, "en")
    except Exception as e:
        steps_bt = "BACK-TRANSLATION ERROR: %r" % e
    out["results"][lang] = {
        "desc_tr": desc_tr, "desc_back": desc_bt,
        "steps_tr": steps_tr, "steps_back": steps_bt,
    }
    print("=" * 70)
    print("LANG", lang)
    print("  EN desc   :", DESC_EN)
    print("  TR desc   :", desc_tr)
    print("  BACK desc :", desc_bt)
    print("  EN steps  :", PDF_STEPS_JOINED)
    print("  TR steps  :", steps_joined)
    print("  BACK steps:", steps_bt)
    print(flush=True)

if "--json" in sys.argv:
    p = sys.argv[sys.argv.index("--json") + 1]
    json.dump(out, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print("JSON written to", p)
