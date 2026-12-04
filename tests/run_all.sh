#!/bin/sh
# Runs every prototype suite against prototype/dist/index.html (or $PROTO). Stops on the first failing suite.
cd "$(dirname "$0")"
for s in smoke regress edge ui edgeui whatif flows filt v40 v41 v43 v45 v46 v47 v48 formaudit; do
  echo "== $s"
  out=$(python3 $s.py 2>&1); echo "$out" | grep -E "^FAIL|passed|rendered|findings|errors" | tail -4
  echo "$out" | grep -q "^FAIL" && { echo "FAILED in $s"; exit 1; }
done
echo "All suites passed."
