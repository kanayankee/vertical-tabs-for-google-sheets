#!/bin/sh
# Chrome ウェブストアに出す zip を dist/ に作る。
# 拡張機能に必要なファイルだけを入れる (tools/ や .git は入れない)。
set -eu
cd "$(dirname "$0")/.."
VERSION=$(python3 -c "import json; print(json.load(open('manifest.json'))['version'])")
OUT="dist/vertical-tabs-for-google-sheets-$VERSION.zip"
mkdir -p dist
rm -f "$OUT"
zip -r -X "$OUT" manifest.json content.js styles.css icons _locales -x '*.DS_Store'
echo "→ $OUT"
