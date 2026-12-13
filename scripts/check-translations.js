#!/usr/bin/env node
/**
 * Toolnest Phase 3 — automated translation checks (pilot).
 *
 * Usage: node scripts/check-translations.js [tm-file] [--json out.json]
 *   Without tm-file, the TM is assembled in memory from the
 *   data/i18n/tm/<lang>.json source slices. An explicit tm-file may
 *   still be supplied for a one-off comparison.
 *
 * Zero dependencies. Reads the TM plus the EN sources it must match:
 *   data/tools.json, data/i18n/how-templates.json, data/i18n/glossary.json
 * (resolved relative to the repo root = parent of this script's directory).
 *
 * Checks, per stored string (per language, per string):
 *   (a) numbers preserved          — every digit run in the source appears
 *                                    in the translation (Eastern Arabic /
 *                                    Devanagari / Bengali digits normalised).
 *   (b) placeholders preserved     — every glossary never-translate term
 *                                    present in the source appears verbatim
 *                                    in the translation. Verified from the
 *                                    translation text itself, NOT from the
 *                                    pilot file's own glossaryIssues flags
 *                                    (those include false alarms where Argos
 *                                    reconstructed the term).
 *   (c) links preserved            — every URL in the source appears in the
 *                                    translation (pilot sources have none).
 *   (d) no leftover English        — translation identical / near-identical
 *                                    to the EN source, or containing
 *                                    substantial untranslated English words
 *                                    (never-translate terms excluded, plus
 *                                    the LOANWORDS allowlist below: words
 *                                    that are legitimate loanwords /
 *                                    cognates in that language, e.g. German
 *                                    "Text", Dutch "download", Indonesian
 *                                    "audio"/"video").
 *   (e) length within a per-language band — char-length ratio vs source,
 *                                    band depends on the language (see
 *                                    LENGTH_BANDS). Calibrated on the
 *                                    round-2 pilot TM (1,848 strings,
 *                                    88/language) — see the calibration
 *                                    table above LENGTH_BANDS.
 *   (f) format names intact        — approved translations of "searchable
 *                                    PDF", "minify", "beautify" used where
 *                                    the source contains them. Matching is
 *                                    verbatim, else the approved term's
 *                                    first token, else an inflection stem
 *                                    (approvedStem) or a documented
 *                                    variant (APPROVED_VARIANTS) — because
 *                                    translators conjugate: es "minifica"
 *                                    for approved "minificar", ja
 *                                    "ミニファイします" for "ミニファイする".
 *                                    Matching stays case-sensitive on
 *                                    purpose: where the glossary approves
 *                                    the same word for "beautify" as for
 *                                    "Format" (de/pl/ru "formatieren" /
 *                                    "formatować" / "форматировать"),
 *                                    a case-insensitive match would pass a
 *                                    translation that folded "beautify"
 *                                    into "Format" — that folding is a
 *                                    REAL failure and must keep failing
 *                                    (see the round-2 report). The check
 *                                    cannot attribute one word to two
 *                                    source words when the glossary
 *                                    collides; that needs a glossary fix,
 *                                    not a check fix.
 *   (g) structural integrity       — no empty strings; srcHash recomputes
 *                                    correctly for every entry; the banned
 *                                    phrase "nothing is uploaded" appears
 *                                    nowhere; no leftover TERM<n> placeholders.
 *
 * Exit code 0 when every applicable check passes, 1 otherwise.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const tmPath = args.find(a => !a.startsWith('--')) || null;
const jsonOutIdx = args.indexOf('--json');
const jsonOut = jsonOutIdx >= 0 ? args[jsonOutIdx + 1] : null;

const BANNED_PHRASE = 'nothing is uploaded';
const APPROVED_TERMS = ['searchable PDF', 'minify', 'beautify'];

// ---- (e) per-language length bands ----
// Calibration: round-2 pilot TM, 88 strings/language. Observed char-length
// ratio (translation / English source) per language:
//   lang  min   p05   median  p95   max    | band chosen
//   ar    0.52  0.62  0.80    1.09  1.10   | default
//   bho   0.55  0.66  1.11    1.26  1.50   | default
//   bn    0.79  0.81  1.10    1.43  1.50   | default
//   de    0.99  1.06  1.46    1.89  1.93   | long
//   es    0.88  0.93  1.10    1.33  1.47   | default
//   fr    0.89  1.04  1.21    1.40  1.48   | default
//   hi    0.55  0.69  1.12    1.46  1.50   | default
//   id    0.70  0.79  1.07    1.51  1.51   | default
//   ja    0.42  0.43  0.63    0.80  0.80   | CJK
//   kn    0.94  1.07  1.36    1.52  1.58   | long
//   ko    0.42  0.44  0.62    0.74  0.77   | CJK
//   mai   0.50  0.62  1.02    1.43  1.43   | default
//   nl    0.86  0.91  1.15    1.38  1.53   | default
//   pl    0.70  0.73  1.04    1.49  1.49   | default
//   pt    0.69  0.75  1.12    1.34  1.45   | default
//   ru    0.78  0.85  1.13    1.48  1.59   | default
//   ta    1.05  1.09  1.50    1.82  1.93   | long
//   te    0.85  1.00  1.31    1.57  1.84   | long
//   ur    0.70  0.83  1.14    1.34  1.46   | default
//   vi    0.67  0.79  1.14    1.49  1.49   | default
//   zh    0.21  0.23  0.33    0.47  0.53   | CJK-tight
// Reasoning, per family:
//   * CJK-tight (zh): one hanzi ≈ one English word, so correct Chinese
//     runs at ~0.33× the English char count (observed median 0.33,
//     max 0.53). Band [0.15, 0.60]: the lower bound is 29% below the
//     observed minimum (0.21) and still catches a 1-word collapse
//     (ratio ≲ 0.10 on these sources); the upper bound sits 13% above
//     the observed maximum and catches a duplicated sentence (~0.66,
//     i.e. 2× the normal 0.33) and any 3× blow-up (~1.0).
//   * CJK (ja, ko): kana/hangul + particles make these longer than zh
//     (median ~0.62, max ~0.80) but still far shorter than English.
//     Band [0.30, 1.00]: lower bound 29% below the observed minimum
//     (0.42); upper bound is the round "as long as the English source",
//     25% above the observed maximum, catching duplication (~1.25).
//   * Long (de, ta, kn, te): German compounds + formal Sie-forms +
//     periphrasis (median 1.46, max 1.93), and Dravidian
//     agglutination (ta median 1.50, kn 1.36, te 1.31; maxima
//     1.58–1.93). Every baseline length failure in these languages
//     was inspected individually and is a correct, complete
//     translation — e.g. de "Adjust the settings and preview the
//     result." → "Passen Sie die Einstellungen an und sehen Sie sich
//     das Ergebnis in der Vorschau an." (1.93), ta privacy line at
//     1.74 (the same correct sentence, 10×). Band [0.50, 2.00]:
//     "twice the English source" is the next round number above the
//     observed cluster of maxima (1.84–1.93); it still catches a
//     duplicated sentence (~2.9, i.e. 2× the normal ~1.45) and a
//     3× blow-up, and the 0.50 lower bound still catches a collapse.
//   * Default (all others): medians 0.80–1.23, observed maxima
//     1.10–1.59 — the old single ±60% band's upper bound (1.60) sat
//     exactly on the observed maximum (ru 1.59, a correct string:
//     "Check the real-time totals and preview." → "Проверьте итоги
//     в реальном времени и предварительный просмотр."), so with ~7×
//     more strings in the full run it would false-positive by order
//     statistics alone. Band [0.40, 1.75]: 9% headroom above the
//     observed maximum, still catching duplication (~2.2) and 3×.
//   Short sources inflate ratios (the longest ratios all sit on
//   16–43-char sources, e.g. de "Copy the result." at 1.63), so the
//   bands are deliberately set off the observed maxima, not the
//   medians. The bands are NOT fitted to force a pass: each bound
//   sits above the observed maximum of known-good strings with
//   headroom, and still catches the real failure modes (collapse
//   to a word or two, duplicated/padded sentences, ≥2–3× blow-ups).
//   If the full run shows legitimate strings over a band, treat the
//   flag as review material — do not widen the band without the
//   same per-string inspection done here.
const LENGTH_BANDS = {
  zh: [0.15, 0.60],
  ja: [0.30, 1.00],
  ko: [0.30, 1.00],
  de: [0.50, 2.00],
  ta: [0.50, 2.00],
  kn: [0.50, 2.00],
  te: [0.50, 2.00],
};
const DEFAULT_LENGTH_BAND = [0.40, 1.75];
function lengthBandFor(lang) { return LENGTH_BANDS[lang] || DEFAULT_LENGTH_BAND; }

// ---- (d) allowed loanwords, per language ----
// Words the leftover-English check must NOT count, because in that
// language they are the normal word, not untranslated English. Each
// entry is attested in the round-2 pilot TM (or, where marked
// "prospective", a standard dictionary word the full run may use)
// and justified below. Deliberately per-language, not global:
// "download" is standard Dutch/German but would be a real failure
// in French (télécharger) or Spanish (descargar).
//   de: Text (der Text), Browser (der Browser), Export (der Export),
//     Link (der Link), Code (der Code, in "QR-Code"), Download
//     (der Download — prospective, unattested in pilot), Dokument
//     (das Dokument — "document" matches case-insensitively),
//     Format (das Format), Tool (das Tool).
//   nl: download (verb "downloaden", Van Dale; imperative "Download"),
//     document (het document — a Dutch word spelled like English),
//     link (de link, Van Dale), code (de code, in "QR-code"),
//     browser (de browser), export (de export), tool (de tool).
//   fr: document (le document), code (le code), format (le format)
//     — all French words spelled identically to English.
//   id: audio, video, file (all KBBI standard Indonesian; "file" is
//     the normal UI term alongside approved "berkas" — prospective,
//     unattested in pilot), format (KBBI), data (KBBI),
//     real-time (kept hyphenated in the pilot TM, 5×, e.g. "total
//     real-time", "secara real-time" — standard Indonesian IT usage).
//   pl: format (Polish "format"), link (Polish IT loanword, attested).
//   pt: link (Brazilian Portuguese IT usage, attested).
//   vi: video (standard Vietnamese loanword, attested).
//   CJK (ja/ko/zh): no entries needed — their loanwords are rendered
//     in katakana/hangul/hanzi (e.g. ミニファイ, 파일, 文件), i.e. not
//     Latin script, so the Latin-word check cannot see them. The same
//     holds for transliterated loanwords in ta/kn/te/bn/hi (e.g.
//     ta மினிஃபை, kn ಫಾರ್ಮ್ಯಾಟ್). If a future TM keeps a Latin
//     loanword in a CJK language, add it here with justification —
//     do not add speculative entries.
const LOANWORDS = {
  de: ['text', 'browser', 'export', 'link', 'code', 'download', 'document', 'format', 'tool'],
  nl: ['download', 'document', 'link', 'code', 'browser', 'export', 'tool'],
  fr: ['document', 'code', 'format'],
  id: ['audio', 'video', 'file', 'format', 'data', 'real-time'],
  pl: ['format', 'link'],
  pt: ['link'],
  vi: ['video'],
};
function isLoanword(lang, word) {
  const list = LOANWORDS[lang];
  return !!list && list.includes(word.toLowerCase());
}

// ---- (f) inflection stems + documented variants ----
// Infinitive/verb suffixes whose removal yields the stem a translator
// naturally conjugates to. Longest match wins; stems must stay
// distinctive (≥4 chars Latin/Cyrillic, ≥2 chars CJK — one kanji is
// a morpheme). Case-sensitive on purpose (see the (f) note above).
const APPROVED_STEM_SUFFIXES = ['ować', 'する', 'ть', 'ти', 'en', 'ar', 'er', 'ir', 're', 'ać', 'ić'];
function approvedStem(approved) {
  const first = approved.split(/\s+/)[0];
  const suf = APPROVED_STEM_SUFFIXES
    .filter(s => first.endsWith(s))
    .sort((a, b) => b.length - a.length)[0];
  if (!suf) return null;
  const stem = first.slice(0, first.length - suf.length);
  const cjk = /[㐀-鿿぀-ヿ가-힯]/.test(stem);
  if (cjk) return stem.length >= 2 ? stem : null;
  return stem.length >= 4 ? stem : null;
}
// Attested inflected / capitalised forms of an approved term, one per
// (term, language). Each was verified in the round-2 pilot to be the
// translator's correct form of the approved term — NOT a different
// word — so accepting it does not hide a real failure:
//   beautify/ar: "جمّله"/"صغّره" — the approved masdars (تجميل/تصغير)
//     conjugated as Form-II verbs; the check's first-token heuristic
//     cannot see the verb form.
//   beautify/ta: "அழகுபடுத்தவும்" — the approved "அழகுபடுத்து" in
//     its infinitive form (stem "அழகுபடுத்த" + -வும்).
//   beautify/vi: "Định dạng" — the approved term sentence-initial,
//     capitalised. NOTE: this only fixes the case artefact. The
//     glossary entry itself is still wrong — approved vi "beautify"
//     is "định dạng", which is the word for "Format" (the translator
//     correctly rendered beautify as "làm đẹp"); the glossary must
//     approve "làm đẹp" for the full run. See the round-2 report.
//   minify/nl: "minimaliseer" — Dutch conjugated stem of approved
//     "minimaliseren" (infinitive -en stripping gives "minimaliser",
//     which never occurs; -eer stems conjugate to -eer).
//   minify/pt: "minifique" — Portuguese subjunctive/imperative of
//     approved "minificar" (c→qu spelling change before -e).
const APPROVED_VARIANTS = {
  beautify: {
    ar: ['جمّل'],
    ta: ['அழகுபடுத்த'],
    vi: ['Định dạng'],
  },
  minify: {
    ar: ['صغّر'],
    nl: ['minimaliseer'],
    pt: ['minifique'],
  },
};

function sha(s) { return crypto.createHash('sha256').update(s, 'utf8').digest('hex'); }
function load(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }

const tm = tmPath ? load(tmPath) : require('./tm-assemble.js').assembleTM(ROOT);
const glossary = load(path.join(ROOT, 'data/i18n/glossary.json'));
const templates = load(path.join(ROOT, 'data/i18n/how-templates.json'));
const toolsData = load(path.join(ROOT, 'data/tools.json'));

const NEVER = [...glossary.neverTranslate].sort((a, b) => b.length - a.length);
const toolsBySlug = Object.fromEntries(toolsData.tools.map(t => [t.slug, t]));

// ---- digit normalisation (Eastern Arabic, Devanagari, Bengali, etc.) ----
const DIGIT_MAP = {};
for (let i = 0; i < 10; i++) {
  DIGIT_MAP[String.fromCodePoint(0x660 + i)] = String(i); // Arabic-Indic
  DIGIT_MAP[String.fromCodePoint(0x6F0 + i)] = String(i); // Extended Arabic-Indic
  DIGIT_MAP[String.fromCodePoint(0x966 + i)] = String(i); // Devanagari
  DIGIT_MAP[String.fromCodePoint(0x9E6 + i)] = String(i); // Bengali
  DIGIT_MAP[String.fromCodePoint(0xA66 + i)] = String(i); // Gurmukhi
  DIGIT_MAP[String.fromCodePoint(0xAE6 + i)] = String(i); // Gujarati
  DIGIT_MAP[String.fromCodePoint(0xB66 + i)] = String(i); // Oriya
  DIGIT_MAP[String.fromCodePoint(0xBE6 + i)] = String(i); // Tamil
  DIGIT_MAP[String.fromCodePoint(0xC66 + i)] = String(i); // Telugu
  DIGIT_MAP[String.fromCodePoint(0xCE6 + i)] = String(i); // Kannada
  DIGIT_MAP[String.fromCodePoint(0xD66 + i)] = String(i); // Malayalam
  DIGIT_MAP[String.fromCodePoint(0xFF10 + i)] = String(i); // Fullwidth
}
function normDigits(s) { return [...s].map(c => DIGIT_MAP[c] ?? c).join(''); }

// ---- helpers ----
function escapeRegExp(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

/** Never-translate terms present in the source text (case-insensitive match,
 *  longest first, so "SHA-256" wins over a substring and "PDFs" counts as PDF). */
function termsInSource(src) {
  const found = [];
  for (const term of NEVER) {
    const re = new RegExp('\\b' + escapeRegExp(term) + 's?\\b', 'i');
    if (re.test(src)) found.push(term);
  }
  return found;
}

/** Does the translation contain the term verbatim (allowing a trailing 's'
 *  for plurals, e.g. source "PDFs" -> translation "PDFs")? */
function termPresent(tr, term) {
  if (tr.includes(term)) return 'verbatim';
  const re = new RegExp('\\b' + escapeRegExp(term) + 's?\\b');
  if (re.test(tr)) return 'verbatim';
  const reCI = new RegExp('\\b' + escapeRegExp(term) + 's?\\b', 'i');
  if (reCI.test(tr)) return 'case-variant';
  return 'missing';
}

function urlsIn(s) { return s.match(/https?:\/\/[^\s"')\]]+/gi) || []; }

function lengthRatio(src, tr) {
  if (!src.length) return tr.length === 0 ? 1 : Infinity;
  return tr.length / src.length;
}

/** True when the word is a never-translate term, its plural, or a
 *  hyphenated token containing one ("pdfs" -> PDF, "url-safe" ->
 *  URL, "ats-friendly" -> ATS). Such words are technical tokens, not
 *  leftover English. */
function isNeverWord(w) {
  const neverLower = new Set(NEVER.map(t => t.toLowerCase()));
  if (neverLower.has(w)) return true;
  if (w.endsWith('s') && neverLower.has(w.slice(0, -1))) return true;
  if (w.includes('-')) {
    return w.split('-').some(p => p && (neverLower.has(p) || (p.endsWith('s') && neverLower.has(p.slice(0, -1)))));
  }
  return false;
}

/** English words in the source that are not never-translate terms. */
function englishWords(src) {
  const words = (src.match(/[A-Za-z][A-Za-z'’-]+/g) || [])
    .map(w => w.toLowerCase().replace(/[’']/g, ''));
  const neverLower = new Set(NEVER.map(t => t.toLowerCase()));
  // Drop words that are part of a never-translate term (e.g. "base" in Base64 is covered by term check).
  const out = new Set();
  for (const w of words) {
    if (w.length < 3) continue;
    if (isNeverWord(w)) continue;
    if (neverLower.has(w)) continue;
    if ([...neverLower].some(t => t.includes(w) && t !== w && w.length >= 4 && t.startsWith(w))) continue;
    out.add(w);
  }
  return [...out];
}

function leftoverEnglish(src, tr, lang) {
  // Identical / near-identical: compare normalised strings.
  const norm = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const a = norm(src), b = norm(tr);
  if (a && a === b) return { kind: 'identical', detail: 'translation is byte-identical to the EN source' };
  // Word-level: count distinct EN source words still present as whole words.
  const words = englishWords(src);
  const present = words.filter(w => new RegExp('\\b' + escapeRegExp(w) + '\\b', 'i').test(tr));
  // Drop legitimate loanwords / cognates for this language (LOANWORDS).
  const untranslated = present.filter(w => !isLoanword(lang, w));
  if (untranslated.length >= 3) {
    return { kind: 'untranslated-words', detail: `${untranslated.length} untranslated English words: ${untranslated.join(', ')}` };
  }
  if (untranslated.length > 0 && words.length > 0 && untranslated.length / words.length >= 0.6) {
    return { kind: 'untranslated-words', detail: `${untranslated.length}/${words.length} English words untranslated: ${untranslated.join(', ')}` };
  }
  return null;
}

/** Approved-term check: source contains one of the approved phrases; the
 *  glossary's approved translation for this language must appear (verbatim,
 *  or at least its first token, since translators may inflect it), or its
 *  inflection stem, or a documented variant (APPROVED_VARIANTS). Matching
 *  is case-sensitive on purpose — see the (f) header note. */
function approvedCheck(src, tr, lang) {
  const fails = [];
  for (const term of APPROVED_TERMS) {
    const re = new RegExp(escapeRegExp(term).replace(/ /g, '[ \\-]'), 'i');
    if (!re.test(src)) continue;
    const entry = glossary.approved[term] && glossary.approved[term][lang];
    if (!entry) { fails.push({ term, detail: `no approved ${lang} translation in glossary` }); continue; }
    const approved = entry.text;
    if (tr.includes(approved)) continue;
    const firstToken = approved.split(/\s+/)[0];
    // First-token heuristic: inflected forms keep the head word (e.g. "PDF" in "PDF قابل للبحث").
    if (firstToken.length >= 2 && tr.includes(firstToken)) continue;
    // Inflection stem: conjugated forms keep the stem (e.g. es "minifica"
    // for approved "minificar", ja "ミニファイします" for "ミニファイする").
    const stem = approvedStem(approved);
    if (stem && tr.includes(stem)) continue;
    // Documented attested variant (see APPROVED_VARIANTS).
    const variants = (APPROVED_VARIANTS[term] && APPROVED_VARIANTS[term][lang]) || [];
    if (variants.some(v => tr.includes(v))) continue;
    fails.push({ term, detail: `approved "${approved}" not used` });
  }
  return fails;
}

// ---- collect all stored strings with their EN source ----
/** Each item: {id, lang, kind, src, tr, hashOk, hashDetail} */
const items = [];
const hashFailures = [];

function pushItem(id, lang, kind, src, tr, expectedHash, actualHash) {
  items.push({ id, lang, kind, src, tr });
  if (expectedHash !== undefined && actualHash !== expectedHash) {
    hashFailures.push({ id, lang, kind, expected: expectedHash, actual: actualHash || '(missing)' });
  }
}

// Per-tool entries carry desc + privacy only (2026-12-12 how-fix): the
// how-steps live in tm.templates, resolved per tool through
// data/i18n/how-mapping.json — there is no per-tool `how` /
// srcHashes.how to check any more (check-how-mapping.js fails if a
// leftover one reappears).
const toolSlugs = Object.keys(tm).filter(k => !k.startsWith('_') && k !== 'templates' && k !== 'privacyLines');
for (const slug of toolSlugs) {
  const tool = toolsBySlug[slug];
  if (!tool) { hashFailures.push({ id: slug, lang: '-', kind: 'tool', detail: `slug not found in data/tools.json` }); continue; }
  const privSrc = templates.shared.privacy;
  for (const [lang, e] of Object.entries(tm[slug])) {
    pushItem(`${slug}:desc`, lang, 'desc', tool.desc, e.desc, e.srcHashes ? e.srcHashes.desc : e.srcHash, e.srcHashes ? e.srcHashes.desc : e.srcHash);
    // hash check for desc uses srcHashes.desc vs recomputed hash of EN desc
    if (e.srcHashes && e.srcHashes.desc !== sha(tool.desc)) {
      hashFailures.push({ id: `${slug}:desc`, lang, kind: 'desc', expected: sha(tool.desc), actual: e.srcHashes.desc });
    }
    if (e.srcHash !== sha(tool.desc)) {
      hashFailures.push({ id: `${slug}:desc`, lang, kind: 'desc', expected: sha(tool.desc), actual: e.srcHash });
    }
    pushItem(`${slug}:privacy`, lang, 'privacy', privSrc, e.privacy);
    if (e.srcHashes && e.srcHashes.privacy !== sha(privSrc)) {
      hashFailures.push({ id: `${slug}:privacy`, lang, kind: 'privacy', expected: sha(privSrc), actual: e.srcHashes.privacy });
    }
  }
}

// Template items cover BOTH template families: the 12 category
// templates and the 12 input/output sub-templates (how-fix + refinement). The
// English source is looked up in categories first, then subTemplates;
// an unknown template ID in the TM is a structural failure, not a crash.
for (const [tpl, perLang] of Object.entries(tm.templates || {})) {
  const src = (templates.categories && templates.categories[tpl]) ||
    (templates.subTemplates && templates.subTemplates[tpl]);
  if (!src || !Array.isArray(src.steps)) {
    hashFailures.push({ id: `templates:${tpl}`, lang: '-', kind: 'template', detail: `template not found in data/i18n/how-templates.json (categories or subTemplates)` });
    continue;
  }
  const steps = src.steps;
  for (const [lang, e] of Object.entries(perLang)) {
    (e.steps || []).forEach((step, i) => {
      pushItem(`templates:${tpl}:step[${i}]`, lang, 'template-step', steps[i], step);
    });
    if (e.srcHash !== sha(steps.join('\n'))) {
      hashFailures.push({ id: `templates:${tpl}`, lang, kind: 'template', expected: sha(steps.join('\n')), actual: e.srcHash });
    }
  }
}

for (const [name, perLang] of Object.entries(tm.privacyLines || {})) {
  const src = name === 'standard' ? templates.shared.privacy : templates.shared.privacyHttpClient;
  for (const [lang, e] of Object.entries(perLang)) {
    pushItem(`privacyLines:${name}`, lang, 'privacy-line', src, e.text);
    if (e.srcHash !== sha(src)) {
      hashFailures.push({ id: `privacyLines:${name}`, lang, kind: 'privacy-line', expected: sha(src), actual: e.srcHash });
    }
  }
}

// ---- run checks ----
const CHECKS = ['numbers', 'placeholders', 'links', 'leftover-english', 'length', 'approved-terms', 'structural'];
const perLang = {}; // lang -> {total, checks: {check: {pass, fail, na}}, failures: []}
const allFailures = [];

function langStats(lang) {
  if (!perLang[lang]) {
    perLang[lang] = { total: 0, checks: {}, failures: [] };
    for (const c of CHECKS) perLang[lang].checks[c] = { pass: 0, fail: 0, na: 0 };
  }
  return perLang[lang];
}

function record(lang, check, ok, failure) {
  const st = langStats(lang);
  if (ok === null) { st.checks[check].na++; return; }
  if (ok) { st.checks[check].pass++; return; }
  st.checks[check].fail++;
  st.failures.push(failure);
  allFailures.push(failure);
}

for (const it of items) {
  const st = langStats(it.lang);
  st.total++;
  const tr = it.tr == null ? '' : String(it.tr);
  const src = it.src;

  // (g) structural: empty string
  if (tr.trim() === '') {
    record(it.lang, 'structural', false, { id: it.id, lang: it.lang, check: 'structural', detail: 'empty translation string', src, tr });
  } else {
    record(it.lang, 'structural', true);
  }
  // (g) leftover TERM<n> placeholder
  const leftover = tr.match(/TERM\d+/gi);
  if (leftover) {
    record(it.lang, 'structural', false, { id: it.id, lang: it.lang, check: 'structural', detail: `leftover placeholder(s): ${[...new Set(leftover)].join(', ')}`, src, tr });
  }
  // (g) banned phrase in the translation itself
  if (tr.toLowerCase().includes(BANNED_PHRASE)) {
    record(it.lang, 'structural', false, { id: it.id, lang: it.lang, check: 'structural', detail: `banned phrase "${BANNED_PHRASE}" present in translation`, src, tr });
  }

  // (a) numbers
  const srcDigits = (normDigits(src).match(/\d+/g) || []);
  if (srcDigits.length === 0) {
    record(it.lang, 'numbers', null);
  } else {
    const trDigits = (normDigits(tr).match(/\d+/g) || []);
    const missing = srcDigits.filter(d => !trDigits.includes(d));
    record(it.lang, 'numbers', missing.length === 0,
      missing.length ? { id: it.id, lang: it.lang, check: 'numbers', detail: `digits lost: ${missing.join(', ')} (source digits: ${srcDigits.join(', ')})`, src, tr } : null);
  }

  // (b) placeholders / never-translate terms
  const terms = termsInSource(src);
  if (terms.length === 0) {
    record(it.lang, 'placeholders', null);
  } else {
    const missing = [], caseVar = [];
    for (const t of terms) {
      const r = termPresent(tr, t);
      if (r === 'missing') missing.push(t);
      else if (r === 'case-variant') caseVar.push(t);
    }
    if (missing.length === 0 && caseVar.length === 0) {
      record(it.lang, 'placeholders', true);
    } else {
      const detail = [
        missing.length ? `missing: ${missing.join(', ')}` : '',
        caseVar.length ? `case-variant only: ${caseVar.join(', ')}` : '',
      ].filter(Boolean).join('; ');
      record(it.lang, 'placeholders', false, { id: it.id, lang: it.lang, check: 'placeholders', detail, src, tr });
    }
  }

  // (c) links
  const srcUrls = urlsIn(src);
  if (srcUrls.length === 0) {
    record(it.lang, 'links', null);
  } else {
    const missing = srcUrls.filter(u => !tr.includes(u));
    record(it.lang, 'links', missing.length === 0,
      missing.length ? { id: it.id, lang: it.lang, check: 'links', detail: `URLs lost: ${missing.join(', ')}`, src, tr } : null);
  }

  // (d) leftover English
  const le = leftoverEnglish(src, tr, it.lang);
  record(it.lang, 'leftover-english', !le,
    le ? { id: it.id, lang: it.lang, check: 'leftover-english', detail: le.detail, src, tr } : null);

  // (e) length — per-language band (see LENGTH_BANDS calibration above)
  const ratio = lengthRatio(src, tr);
  const [lo, hi] = lengthBandFor(it.lang);
  const okLen = ratio >= lo && ratio <= hi;
  record(it.lang, 'length', okLen,
    okLen ? null : { id: it.id, lang: it.lang, check: 'length', detail: `length ratio ${ratio.toFixed(2)} (src ${src.length} chars, tr ${tr.length} chars; allowed ${lo.toFixed(2)}–${hi.toFixed(2)} for ${it.lang})`, src, tr });

  // (f) approved terms
  const applies = APPROVED_TERMS.some(t => new RegExp(escapeRegExp(t).replace(/ /g, '[ \\-]'), 'i').test(src));
  if (!applies) {
    record(it.lang, 'approved-terms', null);
  } else {
    const af = approvedCheck(src, tr, it.lang);
    record(it.lang, 'approved-terms', af.length === 0,
      af.length ? { id: it.id, lang: it.lang, check: 'approved-terms', detail: af.map(x => `${x.term}: ${x.detail}`).join('; '), src, tr } : null);
  }
}

// (g) file-wide banned phrase (raw file text, any casing)
const rawFile = tmPath ? fs.readFileSync(tmPath, 'utf8') : JSON.stringify(tm);
const bannedInFile = rawFile.toLowerCase().includes(BANNED_PHRASE);
const langs = Object.keys(perLang).sort();
const totalStrings = items.length;

// ---- report ----
const lines = [];
lines.push('Toolnest Phase 3 — translation automated checks');
lines.push(`TM source: ${tmPath || 'data/i18n/tm/<lang>.json slices (assembled in memory)'}`);
lines.push(`Strings checked: ${totalStrings} (${langs.length} languages × ${totalStrings / langs.length} per language)`);
lines.push(`Languages: ${langs.join(', ')}`);
lines.push(`Length bands: zh 0.15–0.60; ja/ko 0.30–1.00; de/ta/kn/te 0.50–2.00; all others 0.40–1.75 (see script header for calibration)`);
lines.push(`Pending (no entries in file): ${(tm._meta.pendingLanguages || []).join(', ') || 'none listed'}`);
lines.push('');
lines.push('File-wide checks:');
lines.push(`  banned phrase "${BANNED_PHRASE}" anywhere in file: ${bannedInFile ? 'FOUND — FAIL' : 'absent — PASS'}`);
lines.push(`  srcHash mismatches: ${hashFailures.length === 0 ? 'none — PASS' : hashFailures.length + ' — FAIL'}`);
for (const h of hashFailures) {
  lines.push(h.detail
    ? `    ${h.id} [${h.lang}] ${h.detail}`
    : `    ${h.id} [${h.lang}] expected ${h.expected} got ${h.actual}`);
}
lines.push('');
lines.push('Per-language results (pass/fail per check; "n/a" = check does not apply to any string in that language):');
lines.push('');
const hdr = ['lang', 'strings', ...CHECKS, 'FAILURES'];
lines.push(hdr.map(h => h.padEnd(h === 'lang' ? 5 : 12)).join(' '));
for (const lang of langs) {
  const st = perLang[lang];
  const cells = [lang.padEnd(5), String(st.total).padEnd(12)];
  for (const c of CHECKS) {
    const r = st.checks[c];
    const tot = r.pass + r.fail;
    cells.push((tot === 0 ? 'n/a' : `${r.pass}/${tot}`).padEnd(12));
  }
  const fails = Object.values(st.checks).reduce((s, r) => s + r.fail, 0);
  cells.push(String(fails));
  lines.push(cells.join(' '));
}
lines.push('');
lines.push('Totals across all languages:');
for (const c of CHECKS) {
  let p = 0, f = 0, na = 0;
  for (const lang of langs) { p += perLang[lang].checks[c].pass; f += perLang[lang].checks[c].fail; na += perLang[lang].checks[c].na; }
  lines.push(`  ${c}: ${p} pass / ${f} fail / ${na} n/a`);
}
lines.push('');
lines.push(`Total failures: ${allFailures.length}`);
lines.push('');

// Worst failing entries — grouped by check, most severe first.
const severity = { structural: 0, 'leftover-english': 1, placeholders: 2, 'approved-terms': 3, numbers: 4, length: 5, links: 6 };
const sorted = [...allFailures].sort((a, b) =>
  (severity[a.check] - severity[b.check]) || a.lang.localeCompare(b.lang) || a.id.localeCompare(b.id));
lines.push('Failing entries (all, worst first):');
for (const f of sorted) {
  lines.push(`  [${f.check}] ${f.id} [${f.lang}] — ${f.detail}`);
  lines.push(`      src: ${f.src}`);
  lines.push(`      tr : ${f.tr}`);
}
if (sorted.length === 0) lines.push('  (none)');

const report = lines.join('\n');
console.log(report);

if (jsonOut) {
  fs.writeFileSync(jsonOut, JSON.stringify({
    tmFile: tmPath || 'data/i18n/tm/<lang>.json slices (assembled in memory)',
    totalStrings,
    languages: langs,
    pendingLanguages: tm._meta.pendingLanguages || [],
    bannedPhraseInFile: bannedInFile,
    hashFailures,
    perLanguage: perLang,
    failures: sorted,
  }, null, 2), 'utf8');
  console.log(`\nJSON written to ${jsonOut}`);
}

const anyFail = allFailures.length > 0 || hashFailures.length > 0 || bannedInFile;
process.exit(anyFail ? 1 : 0);
