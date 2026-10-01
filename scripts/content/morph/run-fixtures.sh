#!/usr/bin/env bash
# Runs check.py on every fixture under scripts/content/morph/fixtures/ and
# checks the exit code, the Summary line's status and that each finding is
# named under its own section heading. One PASS or FAIL line per case, exit 1
# on any FAIL. Run by hand (bash 3.2 is enough): CI has no Python and .venv/
# is gitignored, so without the venv it exits 2 instead of passing.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

dir=scripts/content/morph
py=$dir/.venv/bin/python
if [ ! -x "$py" ]; then
  echo "no .venv: set it up per README (the setup lines at the top of check.py)"
  exit 2
fi

unknown='unknown forms'
caps='unknown capitalised forms not in names.txt'
base='`words` entries Vabamorf does not know as a base form'
words='`words` entries no analysed form of the item can have'
forms='three-forms notes that differ from Vabamorf'
nouns='nouns without a "Forms:" triple in their first live item'
green='exit 0 (nothing failing)'

failed=0
name=""
out=""
why=""

# run <case> <exit code> <status the Summary line ends with> <fixture> [check.py arguments]
run() {
  name=$1
  local want=$2 status=$3 fixture=$4 code=0 summary
  shift 4
  why=""
  out=$("$py" "$dir/check.py" --content "$dir/fixtures/$fixture" "$@" 2>&1) || code=$?
  if [ "$code" -ne "$want" ]; then
    why="$why exit $code, expected $want;"
  fi
  summary=$(printf '%s\n' "$out" | grep '^Summary: ' || true)
  case $summary in
    *", $status") ;;
    *) why="$why Summary does not end with \"$status\";" ;;
  esac
}

# The lines of the report section with the heading $1, without the heading.
section() {
  printf '%s\n' "$out" | awk -v h="-- $1: " '
    index($0, h) == 1 { on = 1; next }
    /^(-- |== |Summary: |$)/ { on = 0 }
    on'
}

# names <heading> <text>: the section lists a line containing the text.
names() {
  if ! section "$1" | grep -qF -- "$2"; then
    why="$why \"$2\" not under \"$1\";"
  fi
}

# lists_nothing <heading>: the section is empty or not printed.
lists_nothing() {
  if [ -n "$(section "$1")" ]; then
    why="$why \"$1\" lists something;"
  fi
}

# Prints the case's PASS or FAIL line.
verdict() {
  if [ -z "$why" ]; then
    echo "PASS $name"
  else
    echo "FAIL $name:${why%;}"
    failed=1
  fi
}

run exit-unknown 1 "exit 1 ($unknown: 1)" exit-unknown
names "$unknown" f01-1-02
verdict

run exit-caps 1 "exit 1 ($caps: 1)" exit-caps
names "$caps" f01-1-02
verdict

run exit-base 1 'exit 1 (`words` entries not a known base form: 1)' exit-base
names "$base" f01-1-02
verdict

run exit-words 1 'exit 1 (`words` entries not matched by the item'"'"'s forms: 1)' exit-words
names "$words" f01-1-02
verdict

run forms-red 1 "exit 1 ($forms: 2)" forms-red
names "$forms" f01-1-01
names "$forms" f01-1-02
verdict

run forms-green 0 "$green" forms-green
lists_nothing "$nouns"
verdict

run "forms-green --forms-units 1-1" 0 "$green" forms-green --forms-units 1-1
lists_nothing "$nouns"
verdict

run forms-missing 0 "$green" forms-missing
lists_nothing "$nouns"
verdict

run "forms-missing --forms-units 01-01" 1 "exit 1 ($nouns: 2)" forms-missing --forms-units 01-01
names "$nouns" "f01-1-02: raamat"
names "$nouns" "f01-1-04: maja"
verdict

run "forms-missing --forms-units 1-1" 1 "exit 1 ($nouns: 2)" forms-missing --forms-units 1-1
names "$nouns" "f01-1-02: raamat"
names "$nouns" "f01-1-04: maja"
verdict

run "forms-missing --forms-units 2-2" 0 "$green" forms-missing --forms-units 2-2
lists_nothing "$nouns"
verdict

exit "$failed"
