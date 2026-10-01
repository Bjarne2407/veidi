"""Morphology check for content/unit-NN.json (plan C, stage C7).

Every Estonian word form goes through Vabamorf (EstNLTK) with guessing off,
so a form Vabamorf does not know shows up as unknown instead of being guessed
as a proper noun. Each item's `words` (base forms) are checked too. Prints a
plain-text report to stdout; it never edits content/.

Exits 1 when any unit has an unknown form, an unknown capitalised form that
is not in names.txt (next to this file, one form per line), a `words` entry
that is no base form, or a `words` entry no form of its item can have.
Otherwise 0.

Setup, from scripts/content/morph/:
    uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements.txt
Run, from the repo root:
    scripts/content/morph/.venv/bin/python scripts/content/morph/check.py
    scripts/content/morph/.venv/bin/python scripts/content/morph/check.py --content <dir>
"""

import argparse
import json
import sys
from collections import defaultdict
from pathlib import Path

from estnltk import Text
from estnltk.taggers import VabamorfTagger
from estnltk.vabamorf.morf import Vabamorf

ROOT = Path(__file__).resolve().parents[3]
CONTENT = ROOT / "content"
NAMES_FILE = Path(__file__).resolve().parent / "names.txt"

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
]


def read_names():
    """Unknown capitalised forms that are names, one exact form per line."""
    lines = NAMES_FILE.read_text(encoding="utf-8").splitlines()
    return {line.strip() for line in lines if line.strip()}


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


def check_unit(path, totals, listed_names):
    unit = json.loads(path.read_text(encoding="utf-8"))
    unknown = defaultdict(list)  # form -> locations
    unknown_caps = defaultdict(list)
    listed = defaultdict(list)
    names = defaultdict(list)
    item_lemmas = defaultdict(set)
    item_words = {}

    for lesson in unit["lessons"]:
        for item in lesson["items"]:
            if item.get("removed"):
                totals["removed"] += 1
                continue
            item_words[item["id"]] = item["words"]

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
    print()


def main():
    parser = argparse.ArgumentParser(description="Morphology check for unit JSON.")
    parser.add_argument(
        "--content",
        type=Path,
        default=CONTENT,
        help="directory with unit-NN.json (default: the repo's content/)",
    )
    args = parser.parse_args()

    paths = sorted(args.content.glob("unit-[0-9][0-9].json"))
    if not paths:
        sys.exit(f"no unit files in {args.content}")
    listed_names = read_names()
    totals = defaultdict(int)
    for path in paths:
        check_unit(path, totals, listed_names)

    failing = [f"{label}: {totals[key]}" for key, label in FAILING if totals[key]]
    status = f"exit 1 ({'; '.join(failing)})" if failing else "exit 0 (nothing failing)"
    print(
        f"Summary: {len(paths)} units, {totals['segments']} strings, "
        f"{totals['tokens']} word forms analysed, {totals['unknown']} unknown "
        f"({totals['listed']} of them names in names.txt), "
        f"{totals['lemmas']} `words` entries, {totals['bad_lemma']} not a known base form, "
        f"{totals['missing']} not matched by the item's forms, "
        f"{totals['removed']} removed items skipped, {status}"
    )
    sys.exit(1 if failing else 0)


if __name__ == "__main__":
    main()
