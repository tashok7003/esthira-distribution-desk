#!/bin/sh
# Runs every prototype suite against prototype/dist/index.html (or $PROTO). Stops on the first failing suite.
cd "$(dirname "$0")"
for s in smoke regress edge ui edgeui whatif flows filt v40 v41 v43 v45 v46 v47 v48 formaudit; do
  echo "== $s"
  out=$(python3 $s.py 2>&1); echo "$out" | grep -E "^FAIL|passed|rendered|findings|errors" | tail -4
  echo "$out" | grep -q "^FAIL" && { echo "FAILED in $s"; exit 1; }
done
echo "== database (Phase 1)"; python3 ../db/test/test_phase1.py | tail -1 | grep -q "passed$" || { python3 ../db/test/test_phase1.py | grep FAIL; echo "FAILED in database"; exit 1; }
echo "== live1 (real app against the database)"; out=$(python3 live1.py 2>&1); echo "$out" | grep -E "^FAIL|passed" | tail -4; echo "$out" | grep -q "^FAIL" && { echo "FAILED in live1"; exit 1; }
echo "All suites passed."
