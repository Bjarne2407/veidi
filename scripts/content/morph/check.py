"""Morphology check for content/unit-NN.json (plan C, stage C7).

Every Estonian word form goes through Vabamorf (EstNLTK) with guessing off,
so a form Vabamorf does not know shows up as unknown instead of being guessed
as a proper noun. Each item's `words` (base forms) are checked too. Prints a
plain-text report to stdout; it never edits content/.

Setup, from scripts/content/morph/:
    uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements.txt
Run, from the repo root:
    scripts/content/morph/.venv/bin/python scripts/content/morph/check.py
"""

import json
import sys
from collections import defaultdict
from pathlib import Path

from estnltk import Text
from estnltk.taggers import VabamorfTagger
from estnltk.vabamorf.morf import Vabamorf

ROOT = Path(__file__).resolve().parents[3]
CONTENT = ROOT / "content"

TAGGER = VabamorfTagger(guess=False, propername=False, disambiguate=False)
VM = Vabamorf.instance()

# Base forms the content uses that Vabamorf files under another lemma:
# plural pronouns under the singular, "pole" under "olema", "palun" under
# "paluma". Not errors, so they are not flagged.
LEMMA_ALIASES = {
    "meie": "mina",
    "teie": "sina",
    "nemad": "tema",
    "pole": "olema",
    "palun": "paluma",
}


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


def check_unit(path, totals):
    unit = json.loads(path.read_text(encoding="utf-8"))
    unknown = defaultdict(list)  # form -> locations
    unknown_caps = defaultdict(list)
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
                (unknown_caps if form[:1].isupper() else unknown)[form].append(loc)
                continue
            if all(pos == "H" for _, pos, _ in anns):
                names[form].append(loc)
            if iid:
                for lemma, _, _ in anns:
                    item_lemmas[iid].add(lemma.lower())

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
    totals["bad_lemma"] += len(bad_lemma)
    totals["missing"] += len(missing)

    print(f"== Unit {unit['unit']:02d} ({path.name}) ==")

    def dump(title, table):
        print(f"-- {title}: {len(table)}")
        for form in sorted(table, key=str.lower):
            locs = table[form]
            print(f"   {form}  ×{len(locs)}  {', '.join(sorted(set(locs)))}")

    dump("unknown forms", unknown)
    dump("unknown capitalised forms (names, likely fine)", unknown_caps)
    dump("known proper names (names, likely fine)", names)
    print(f"-- `words` entries Vabamorf does not know as a base form: {len(bad_lemma)}")
    for iid, w in bad_lemma:
        print(f"   {iid}: {w}")
    print(f"-- `words` entries no analysed form of the item can have: {len(missing)}")
    for iid, w, have in missing:
        print(f"   {iid}: {w}   (item lemmas: {', '.join(have)})")
    print()


def main():
    paths = sorted(CONTENT.glob("unit-[0-9][0-9].json"))
    if not paths:
        sys.exit(f"no unit files in {CONTENT}")
    totals = defaultdict(int)
    for path in paths:
        check_unit(path, totals)
    print(
        f"Summary: {len(paths)} units, {totals['segments']} strings, "
        f"{totals['tokens']} word forms analysed, {totals['unknown']} unknown, "
        f"{totals['lemmas']} `words` entries, {totals['bad_lemma']} not a known base form, "
        f"{totals['missing']} not matched by the item's forms, "
        f"{totals['removed']} removed items skipped"
    )


if __name__ == "__main__":
    main()
