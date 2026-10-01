"""Morphology check for content/unit-NN.json (plan C, stage C7).

Every Estonian word form goes through Vabamorf (EstNLTK) with guessing off,
so a form Vabamorf does not know shows up as unknown instead of being guessed
as a proper noun. Each item's `words` (base forms) are checked too. Prints a
plain-text report to stdout; it never edits content/.

Exits 1 when any unit has an unknown form, an unknown capitalised form that
is not in names.txt (next to this file, one form per line), a `words` entry
that is no base form, a `words` entry no form of its item can have, or a
three-forms note that differs from Vabamorf. Otherwise 0. Exits 2 when the
content directory has no unit files.

Three-forms notes: an item's `note` holds at most one "Forms:", followed by
one or more triples `base, genitive, partitive` separated by `;`, ending at
the first full stop or the end of the note, e.g.
"Forms: raamat, raamatu, raamatut; pood, poe, poodi." A plural-only noun gives
its three plural forms and "(plural only)" right after the triple, e.g.
"Forms: käärid, kääride, kääre (plural only)."

With `--forms-units A-B` (inclusive unit numbers, e.g. 1-8 or 01-01) it also
lists, for each unit in the range, the nouns introduced there whose first live
item has no triple for them, and exits 1 when there is one. A noun is a
lowercase one-word `words` entry that Vabamorf reads as a noun (S) with the
entry itself as lemma and that is not in not-nouns.txt (next to this file, one
entry per line, the reason after a `#`). It is introduced by its first live
item in course order, counted over all units in the content directory.

Setup, from scripts/content/morph/:
    uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements.txt
Run, from the repo root:
    scripts/content/morph/.venv/bin/python scripts/content/morph/check.py
    scripts/content/morph/.venv/bin/python scripts/content/morph/check.py --content <dir>
    scripts/content/morph/.venv/bin/python scripts/content/morph/check.py --forms-units 1-8
Fixtures, from anywhere in the repo:
    bash scripts/content/morph/run-fixtures.sh
"""

import argparse
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

from estnltk import Text
from estnltk.taggers import VabamorfTagger
from estnltk.vabamorf.morf import Vabamorf, synthesize

ROOT = Path(__file__).resolve().parents[3]
CONTENT = ROOT / "content"
NAMES_FILE = Path(__file__).resolve().parent / "names.txt"
NOT_NOUNS_FILE = Path(__file__).resolve().parent / "not-nouns.txt"

TAGGER = VabamorfTagger(guess=False, propername=False, disambiguate=False)
VM = Vabamorf.instance()

# Base forms the content uses that Vabamorf files under another lemma:
# plural pronouns under the singular, "pole" under "olema", "palun" under
# "paluma", "külla" (to visit) under "küla". Not errors, so they are not
# flagged.
LEMMA_ALIASES = {
    "meie": "mina",
    "teie": "sina",
    "nemad": "tema",
    "pole": "olema",
    "palun": "paluma",
    "külla": "küla",
}

# Lemmas Vabamorf gives a form that the content lists under another base
# form: the comparative under the adjective, "öösel" under "öö". The base
# form is added to the item's lemmas, the analysed lemma stays.
ANALYSED_ALIASES = {
    "aeglasem": "aeglane",
    "aeglasemalt": "aeglane",
    "öösel": "öö",
}

# Report sections that set exit code 1 when non-empty: (totals key, label).
FAILING = [
    ("unknown_forms", "unknown forms"),
    ("unknown_caps", "unknown capitalised forms not in names.txt"),
    ("bad_lemma", "`words` entries not a known base form"),
    ("missing", "`words` entries not matched by the item's forms"),
    ("bad_forms", "three-forms notes that differ from Vabamorf"),
    ("no_forms", 'nouns without a "Forms:" triple in their first live item'),
]

# One triple of a three-forms note, see the module docstring.
TRIPLE = re.compile(
    r"([^\s,;()]+),\s*([^\s,;()]+),\s*([^\s,;()]+)(\s*\(plural only\))?"
)
# (name in the report, Vabamorf form code) for the three written forms.
SINGULAR = [("base", "sg n"), ("genitive", "sg g"), ("partitive", "sg p")]
PLURAL = [("base", "pl n"), ("genitive plural", "pl g"), ("partitive plural", "pl p")]


def read_names():
    """Unknown capitalised forms that are names, one exact form per line."""
    lines = NAMES_FILE.read_text(encoding="utf-8").splitlines()
    return {line.strip() for line in lines if line.strip()}


def read_not_nouns():
    """`words` entries Vabamorf also reads as a noun but the content uses otherwise."""
    lines = NOT_NOUNS_FILE.read_text(encoding="utf-8").splitlines()
    return {line.split("#")[0].strip() for line in lines} - {""}


def unit_range(text):
    """`A-B` as the inclusive range of unit numbers, e.g. 1-8 or 01-01."""
    m = re.fullmatch(r"(\d+)-(\d+)", text)
    if not m or int(m.group(1)) > int(m.group(2)):
        raise argparse.ArgumentTypeError("expected A-B with A <= B, e.g. 1-8")
    return range(int(m.group(1)), int(m.group(2)) + 1)


def segments(unit):
    """Yield (location, item_id or None, text) for every Estonian string."""
    for lesson in unit["lessons"]:
        for item in lesson["items"]:
            if item.get("removed"):
                continue
            iid = item["id"]
            yield iid, iid, item["et"]
            for i, alt in enumerate(item.get("alt", [])):
                yield f"{iid} alt[{i}]", iid, alt
            if "cloze" in item:
                yield f"{iid} cloze", iid, item["cloze"]
        for i, line in enumerate(lesson["shadow"]):
            yield f"{lesson['id']} shadow[{i}]", None, line
        for i, pair in enumerate(lesson.get("sound", {}).get("pairs", [])):
            for j, word in enumerate(pair["words"]):
                yield f"{lesson['id']} sound pair[{i}].{j}", None, word["et"]
    dialogue = unit.get("dialogue")
    if dialogue:
        for i, line in enumerate(dialogue["lines"]):
            yield f"{dialogue['id']} line[{i}] ({line['who']})", None, line["et"]


def analyse(text):
    """Return [(form, analyses)] for word tokens that contain a letter."""
    t = Text(text).tag_layer(["words", "sentences"])
    TAGGER.tag(t)
    out = []
    for span in t.morph_analysis:
        if not any(ch.isalpha() for ch in span.text):
            continue
        anns = [
            (a["lemma"], a["partofspeech"], a["form"])
            for a in span.annotations
            if a["lemma"] is not None
        ]
        out.append((span.text, anns))
    return out


_lemma_cache = {}


def known_lemma(word):
    """True if Vabamorf knows `word` (each part, if several) as a base form."""
    if word not in _lemma_cache:
        ok = True
        for part in word.split():
            part = LEMMA_ALIASES.get(part.lower(), part)
            res = VM.analyze([part], guess=False, propername=False, disambiguate=False)
            lemmas = {a["lemma"].lower() for a in res[0]["analysis"]}
            ok = ok and part.lower() in lemmas
        _lemma_cache[word] = ok
    return _lemma_cache[word]


def synth(base, code):
    """All parallel forms Vabamorf synthesizes for `base`, guessing off."""
    return sorted(set(synthesize(base, code, guess=False)))


def check_triple(chunk):
    """Return None if the triple matches Vabamorf, else the reason it differs."""
    m = TRIPLE.fullmatch(chunk)
    if not m:
        return "malformed, expected `base, genitive, partitive`"
    written = m.group(1, 2, 3)
    base = written[0]
    plural_only = m.group(4) is not None
    if not plural_only and not any(synth(base, code) for _, code in SINGULAR):
        if synth(base, "pl n"):
            return "Vabamorf has no singular and the note does not say (plural only)"
        return f"Vabamorf does not know {base}"
    wrong = []
    for form, (name, code) in zip(written, PLURAL if plural_only else SINGULAR):
        variants = synth(base, code)
        if form not in variants:
            wrong.append(f"{name} {form}, Vabamorf: {'/'.join(variants) or 'nothing'}")
    return "; ".join(wrong) or None


def forms_chunks(note):
    """The triples as written after the note's first "Forms:", [] without one."""
    parts = note.split("Forms:")
    if len(parts) < 2:
        return []
    return [chunk.strip() for chunk in parts[1].split(".")[0].split(";")]


def check_forms(iid, note, totals):
    """Return [(item id, triple as written, reason)] for the note's wrong triples."""
    bad = []
    if note.count("Forms:") > 1:
        bad.append((iid, "Forms:", 'more than one "Forms:" in the note'))
    for chunk in forms_chunks(note):
        totals["triples"] += 1
        reason = check_triple(chunk)
        if reason:
            bad.append((iid, chunk, reason))
    return bad


def base_readings(word):
    """Vabamorf's (lemma, part of speech) readings of `word`, guessing off."""
    res = VM.analyze([word], guess=False, propername=False, disambiguate=False)
    return {(a["lemma"], a["partofspeech"]) for a in res[0]["analysis"]}


def is_noun(word, not_nouns):
    """True for a lowercase one-word `words` entry Vabamorf reads as a noun (S)
    with the entry itself as lemma, unless not-nouns.txt lists it. An entry of
    several words is a phrase ("aru saama"), and no triple could name it."""
    if not word.islower() or len(word.split()) != 1 or word in not_nouns:
        return False
    return (word, "S") in base_readings(word)


def has_triple(noun, note):
    """True if the note has a triple for `noun`: its base is the noun, or it is
    a plural-only triple whose base Vabamorf files under the noun (püksid, püks)."""
    for chunk in forms_chunks(note):
        m = TRIPLE.fullmatch(chunk)
        if not m:
            continue
        base = m.group(1)
        if base == noun:
            return True
        if m.group(4) and noun in {lemma for lemma, _ in base_readings(base)}:
            return True
    return False


def nouns_without_forms(paths, units, not_nouns):
    """Return {unit number: [(item id, noun)]} for the units in `units`: the
    nouns introduced there whose first live item has no triple for them. The
    first live item is looked up in course order over all of `paths`."""
    seen = set()
    found = {}
    for path in paths:
        unit = json.loads(path.read_text(encoding="utf-8"))
        rows = []
        for lesson in unit["lessons"]:
            for item in lesson["items"]:
                if item.get("removed"):
                    continue
                for w in item["words"]:
                    if w in seen or not is_noun(w, not_nouns):
                        continue
                    seen.add(w)
                    if not has_triple(w, item.get("note", "")):
                        rows.append((item["id"], w))
        if unit["unit"] in units:
            found[unit["unit"]] = rows
    return found


def check_unit(path, totals, listed_names, no_forms):
    unit = json.loads(path.read_text(encoding="utf-8"))
    unknown = defaultdict(list)  # form -> locations
    unknown_caps = defaultdict(list)
    listed = defaultdict(list)
    names = defaultdict(list)
    item_lemmas = defaultdict(set)
    item_words = {}
    bad_forms = []

    for lesson in unit["lessons"]:
        for item in lesson["items"]:
            if item.get("removed"):
                totals["removed"] += 1
                continue
            item_words[item["id"]] = item["words"]
            bad_forms += check_forms(item["id"], item.get("note", ""), totals)

    for loc, iid, text in segments(unit):
        totals["segments"] += 1
        for form, anns in analyse(text):
            totals["tokens"] += 1
            if not anns:
                totals["unknown"] += 1
                if not form[:1].isupper():
                    unknown[form].append(loc)
                elif form in listed_names:
                    totals["listed"] += 1
                    listed[form].append(loc)
                else:
                    unknown_caps[form].append(loc)
                continue
            if all(pos == "H" for _, pos, _ in anns):
                names[form].append(loc)
            if iid:
                for lemma, _, _ in anns:
                    lemma = lemma.lower()
                    item_lemmas[iid].add(lemma)
                    if lemma in ANALYSED_ALIASES:
                        item_lemmas[iid].add(ANALYSED_ALIASES[lemma])

    bad_lemma = []
    missing = []
    for iid, words in item_words.items():
        for w in words:
            totals["lemmas"] += 1
            if not known_lemma(w):
                bad_lemma.append((iid, w))
            parts = [LEMMA_ALIASES.get(p.lower(), p.lower()) for p in w.split()]
            if not all(p in item_lemmas[iid] for p in parts):
                missing.append((iid, w, sorted(item_lemmas[iid])))
    totals["unknown_forms"] += len(unknown)
    totals["unknown_caps"] += len(unknown_caps)
    totals["bad_lemma"] += len(bad_lemma)
    totals["missing"] += len(missing)
    totals["bad_forms"] += len(bad_forms)
    nouns = no_forms.get(unit["unit"])  # None: not asked for this unit
    totals["no_forms"] += len(nouns or [])

    print(f"== Unit {unit['unit']:02d} ({path.name}) ==")

    def dump(title, table):
        print(f"-- {title}: {len(table)}")
        for form in sorted(table, key=str.lower):
            locs = table[form]
            print(f"   {form}  ×{len(locs)}  {', '.join(sorted(set(locs)))}")

    dump("unknown forms", unknown)
    dump("unknown capitalised forms not in names.txt", unknown_caps)
    dump("unknown capitalised forms listed in names.txt (names, fine)", listed)
    dump("known proper names (names, likely fine)", names)
    print(f"-- `words` entries Vabamorf does not know as a base form: {len(bad_lemma)}")
    for iid, w in bad_lemma:
        print(f"   {iid}: {w}")
    print(f"-- `words` entries no analysed form of the item can have: {len(missing)}")
    for iid, w, have in missing:
        print(f"   {iid}: {w}   (item lemmas: {', '.join(have)})")
    print(f"-- three-forms notes that differ from Vabamorf: {len(bad_forms)}")
    for iid, triple, reason in bad_forms:
        print(f"   {iid}: {triple}   ({reason})")
    if nouns is not None:
        print(f'-- nouns without a "Forms:" triple in their first live item: {len(nouns)}')
        for iid, noun in nouns:
            print(f"   {iid}: {noun}")
    print()


def main():
    parser = argparse.ArgumentParser(description="Morphology check for unit JSON.")
    parser.add_argument(
        "--content",
        type=Path,
        default=CONTENT,
        help="directory with unit-NN.json (default: the repo's content/)",
    )
    parser.add_argument(
        "--forms-units",
        type=unit_range,
        metavar="A-B",
        help="also list the nouns introduced in units A to B without a triple",
    )
    args = parser.parse_args()

    paths = sorted(args.content.glob("unit-[0-9][0-9].json"))
    if not paths:
        print(f"no unit files in {args.content}", file=sys.stderr)
        sys.exit(2)
    listed_names = read_names()
    units = args.forms_units
    no_forms = nouns_without_forms(paths, units, read_not_nouns()) if units else {}
    totals = defaultdict(int)
    for path in paths:
        check_unit(path, totals, listed_names, no_forms)

    failing = [f"{label}: {totals[key]}" for key, label in FAILING if totals[key]]
    nouns = ""
    if units:
        asked = f"{units[0]}-{units[-1]}"
        nouns = f"{totals['no_forms']} nouns without a triple in units {asked}, "
    status = f"exit 1 ({'; '.join(failing)})" if failing else "exit 0 (nothing failing)"
    print(
        f"Summary: {len(paths)} units, {totals['segments']} strings, "
        f"{totals['tokens']} word forms analysed, {totals['unknown']} unknown "
        f"({totals['listed']} of them names in names.txt), "
        f"{totals['lemmas']} `words` entries, {totals['bad_lemma']} not a known base form, "
        f"{totals['missing']} not matched by the item's forms, "
        f"{totals['triples']} three-forms triples checked, "
        f"{totals['bad_forms']} differ from Vabamorf, {nouns}"
        f"{totals['removed']} removed items skipped, {status}"
    )
    sys.exit(1 if failing else 0)


if __name__ == "__main__":
    main()
