#!/bin/sh
# Alle Tests: Screenshot-Auswertung (node) und Abläufe im Browser (pytest + Playwright)
cd "$(dirname "$0")/.." || exit 1
node tests/parser.test.mjs || exit 1
python3 -m pytest -q tests/e2e "$@"
