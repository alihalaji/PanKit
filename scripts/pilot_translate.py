#!/usr/bin/env python3
"""Toolnest Phase 3 translation pilot — Argos Translate (local).

Reads sources verbatim from data/tools.json, data/i18n/how-templates.json,
data/i18n/glossary.json. Masks glossary terms with TERM<n> placeholders
before translation, restores afterwards, records raw output faithfully.
Writes data/i18n/tm-pilot.json.

Usage: python3 pilot_translate.py [lang ...]
  No args -> all Argos-covered languages (ar bn de es fr hi id ja ko nl pl pt ru ur vi zh).
  Env: ARGOS_CHUNK_TYPE=MINISBD must be set (default chunk type stalls).
"""
import hashlib
import json
import os
import re
import sys

os.environ.setdefault("ARGOS_CHUNK_TYPE", "MINISBD")

ROOT = os.path.expanduser("~/workspace/toolnest-split")
PILOT_SLUGS = [
    "pdf-merge", "image-compress", "ocr-text", "json-formatter", "qr-generator",
    "word-counter", "base64", "password-generator", "resume-builder",
    "palette-generator",
]
ARGOS_LANGS = ["ar", "bn", "de", "es", "fr", "hi", "id", "ja", "ko",
               "nl", "pl", "pt", "ru", "ur", "vi", "zh"]
# Languages Argos does not cover (MyMemory quota exhausted — pending).
PENDING_LANGS = ["bho", "kn", "mai", "ta", "te"]

glossary = json.load(open(os.path.join(ROOT, "data/i18n/glossary.json")))
templates = json.load(open(os.path.join(ROOT, "data/i18n/how-templates.json")))
tools_data = json.load(open(os.path.join(ROOT, "data/tools.json")))
directory = dict(tools_data["directory"])  # slug -> [categories]; first is primary
tools_by_slug = {t["slug"]: t for t in tools_data["tools"]}

NEVER = sorted(glossary["neverTranslate"], key=len, reverse=True)
# Approved multi-word / technical terms masked as a phrase and restored with
# the approved translation (only these appear in pilot sources).
APPROVED_MASK = ["searchable PDF", "minify", "beautify"]


def sha(s):
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def mask(text, lang):
    """Replace glossary terms with TERM<n> placeholders.

    Order: approved phrases first (longest first), then never-translate terms
    (longest first). Handles hyphen/space variants ('searchable-PDF') and
    plurals ('PDFs' -> token restoring 'PDFs').
    Returns (masked_text, {placeholder: restore_text}).
    """
    mapping = {}
    n = [0]

    def next_tok(restore):
        n[0] += 1
        tok = "TERM%d" % n[0]
        mapping[tok] = restore
        return tok

    # Approved phrases.
    for term in sorted(APPROVED_MASK, key=len, reverse=True):
        approved = glossary["approved"][term].get(lang, {})
        restore = approved.get("text", term)
        # 'searchable PDF' also matches 'searchable-PDF' in source text.
        pat = re.compile(re.escape(term).replace(r"\ ", r"[ \-]"), re.IGNORECASE)
        text = pat.sub(lambda m: next_tok(restore), text)
    # Never-translate terms, with optional plural 's'.
    for term in NEVER:
        pat = re.compile(r"\b" + re.escape(term) + r"s?\b")
        text = pat.sub(lambda m: next_tok(m.group(0)), text)
    return text, mapping


def restore(text, mapping):
    """Restore placeholders; return (restored, [placeholders that did not survive])."""
    issues = []
    for tok, val in mapping.items():
        if tok in text:
            text = text.replace(tok, val)
        else:
            # Case-folded survival (e.g. 'term1') — restore anyway, note it.
            m = re.search(re.escape(tok), text, re.IGNORECASE)
            if m:
                text = re.sub(re.escape(tok), val, text, flags=re.IGNORECASE)
                issues.append(tok + " (case-folded)")
            else:
                issues.append(tok + "->" + val + " (lost/mangled)")
    return text, issues


def translate_one(text, lang, service_translate):
    masked, mapping = mask(text, lang)
    out = service_translate(masked, lang)
    restored, issues = restore(out, mapping)
    return restored, issues, (restored == text)


def main():
    langs = sys.argv[1:] or ARGOS_LANGS
    from argostranslate import translate as argos

    # ---- Collect unique source strings ----
    # Each item: key -> EN text. Translated once per language, reused.
    sources = {}
    for slug in PILOT_SLUGS:
        sources["desc:" + slug] = tools_by_slug[slug]["desc"]
    for cat, cdata in templates["categories"].items():
        for i, step in enumerate(cdata["steps"]):
            sources["how:%s:%d" % (cat, i)] = step
    sources["privacy:standard"] = templates["shared"]["privacy"]
    sources["privacy:httpClient"] = templates["shared"]["privacyHttpClient"]

    out_path = os.path.join(ROOT, "data/i18n/tm-pilot.json")
    if os.path.exists(out_path):
        tm = json.load(open(out_path))
    else:
        tm = {
            "_meta": {
                "version": 1,
                "purpose": "Toolnest Phase 3 translation pilot TM (10 tools x 21 languages). "
                           "Argos Translate (local) for 16 languages; bho/kn/mai/ta/te pending "
                           "(MyMemory email quota exhausted on shared IP).",
                "engine": "argos-translate (local, offline models)",
                "glossaryMethod": "pre-mask never-translate terms + approved phrases "
                                  "('searchable PDF', 'minify', 'beautify') with TERM<n> "
                                  "placeholders, restore after translation; placeholders that "
                                  "do not survive verbatim are listed in glossaryIssues and the "
                                  "raw output is kept as-is (no hand fixes).",
                "bannedPhrase": "nothing is uploaded — must appear nowhere in any output",
                "pendingLanguages": PENDING_LANGS,
                "pendingReason": "MyMemory API: anonymous quota exhausted AND email quota "
                                 "(toolnest-pilot@example.org) also exhausted on this shared IP; "
                                 "responseStatus 429 / 'YOU USED ALL AVAILABLE FREE TRANSLATIONS "
                                 "FOR TODAY. NEXT AVAILABLE IN 24 HOURS'. Retry after reset.",
            },
            "templates": {},
            "privacyLines": {"standard": {}, "httpClient": {}},
        }

    for lang in langs:
        print("=== %s ===" % lang, flush=True)
        results = {}
        for key, en in sources.items():
            try:
                tr, issues, untranslated = translate_one(
                    en, lang, lambda t, l=lang: argos.translate(t, "en", l))
            except Exception as e:
                print("  ERROR %s: %r" % (key, e), flush=True)
                tr, issues, untranslated = "", ["ENGINE ERROR: %r" % e], False
            results[key] = {"text": tr, "issues": issues,
                            "untranslated": untranslated}
            flag = ""
            if issues:
                flag += " GLOSSARY-ISSUE %s" % issues
            if untranslated:
                flag += " UNTRANSLATED"
            print("  %-22s %s%s" % (key, tr[:80], flag), flush=True)

        # ---- Assemble per-tool entries ----
        for slug in PILOT_SLUGS:
            cat = directory[slug][0]
            desc_en = tools_by_slug[slug]["desc"]
            how_en = templates["categories"][cat]["steps"]
            how = [results["how:%s:%d" % (cat, i)]["text"] for i in range(3)]
            how_issues = [i for j in range(3)
                          for i in results["how:%s:%d" % (cat, j)]["issues"]]
            desc_r = results["desc:" + slug]
            priv_r = results["privacy:standard"]
            entry = {
                "desc": desc_r["text"],
                "how": how,
                "privacy": priv_r["text"],
                "category": cat,
                "srcHash": sha(desc_en),
                "srcHashes": {
                    "desc": sha(desc_en),
                    "how": sha("\n".join(how_en)),
                    "privacy": sha(templates["shared"]["privacy"]),
                },
                "service": "argos",
            }
            all_issues = list(desc_r["issues"]) + how_issues + list(priv_r["issues"])
            if all_issues:
                entry["glossaryIssues"] = all_issues
            if desc_r["untranslated"] or priv_r["untranslated"] or any(
                    results["how:%s:%d" % (cat, j)]["untranslated"] for j in range(3)):
                entry["untranslatedFlags"] = {
                    "desc": desc_r["untranslated"],
                    "how": [results["how:%s:%d" % (cat, j)]["untranslated"]
                            for j in range(3)],
                    "privacy": priv_r["untranslated"],
                }
            tm.setdefault(slug, {})[lang] = entry

        # ---- Top-level template entries (all 12 categories) ----
        for cat, cdata in templates["categories"].items():
            steps = [results["how:%s:%d" % (cat, i)]["text"] for i in range(3)]
            issues = [i for j in range(3)
                      for i in results["how:%s:%d" % (cat, j)]["issues"]]
            e = {"steps": steps,
                 "srcHash": sha("\n".join(cdata["steps"])),
                 "service": "argos"}
            if issues:
                e["glossaryIssues"] = issues
            tm["templates"].setdefault(cat, {})[lang] = e

        # ---- Top-level privacy lines ----
        for name, key in (("standard", "privacy:standard"),
                          ("httpClient", "privacy:httpClient")):
            r = results[key]
            e = {"text": r["text"],
                 "srcHash": sha(sources[key]),
                 "service": "argos"}
            if r["issues"]:
                e["glossaryIssues"] = r["issues"]
            if r["untranslated"]:
                e["untranslatedFlags"] = True
            tm["privacyLines"][name][lang] = e

        json.dump(tm, open(out_path, "w", encoding="utf-8"),
                  ensure_ascii=False, indent=2)
        print("  wrote %s (%s done)" % (out_path, lang), flush=True)

    print("PILOT DONE for: %s" % ", ".join(langs), flush=True)


if __name__ == "__main__":
    main()
