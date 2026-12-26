#!/bin/sh
# Checks, builds and puts one part on staging: scripts/ship.sh square
cd "$(dirname "$0")/.." && for f in square/site/*.js core/*.js; do node --check "$f" || exit 1; done; node scripts/build.mjs "${1:-square}" && node scripts/deploy.mjs "${1:-square}"
