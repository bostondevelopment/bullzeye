#!/usr/bin/env bash
# Builds the four-way V6 comparison into OUT (default: compare/v6/out, ignored by git) and serves it on PORT.
#   1 V5 = the live game, built from the main branch   2 Claude V6, 3 ChatGPT V6 = this branch with ?skin=   4 reconciled = this branch
# Usage: compare/v6/build.sh [OUT] [PORT]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="${1:-$ROOT/compare/v6/out}"
PORT="${2:-4180}"
V5_REF="${V5_REF:-main}"
rm -rf "$OUT" && mkdir -p "$OUT/kits"
WT="$(mktemp -d)/v5"
git -C "$ROOT" worktree add --detach "$WT" "$V5_REF" >/dev/null
ln -s "$ROOT/node_modules" "$WT/node_modules"
(cd "$WT" && npx vite build --base=/v5/ --outDir "$OUT/v5" --logLevel warn)
git -C "$ROOT" worktree remove --force "$WT"
(cd "$ROOT" && VITE_COMPARE=1 npx vite build --base=/v6/ --outDir "$OUT/v6" --logLevel warn)
cp -R "$ROOT/compare/v6/skins" "$OUT/skins"
cp "$ROOT/compare/v6/index.html" "$OUT/index.html"
mkdir -p "$OUT/data" && cp "$ROOT/data/questions.json" "$ROOT/data/answers.json" "$OUT/data/"
cp -R "$ROOT/docs/bullzeye_art_kit_v6" "$OUT/kits/claude"
cp -R "$ROOT/docs/bullzeye_art_kit_v6_chatgpt" "$OUT/kits/gpt"
echo "Built $OUT. Serve with: python3 -m http.server $PORT --directory \"$OUT\""
