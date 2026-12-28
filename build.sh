#!/usr/bin/env bash
# src/ 를 합쳐 dist/er-stats.html(인터넷 없이 열리는 단독 파일)을 만든다.
# 필요: node/npm (Chart.js 4.4.1, SheetJS 0.18.5 를 npm에서 받아 파일 안에 넣는다)
set -euo pipefail
cd "$(dirname "$0")"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
(cd "$T" && npm pack chart.js@4.4.1 xlsx@0.18.5 --silent >/dev/null && for f in *.tgz; do mkdir "${f%.tgz}"; tar -xzf "$f" -C "${f%.tgz}"; done)
mkdir -p dist
{
  cat src/head.html
  printf '<script type="text/plain" id="ps1">'; cat src/ocs.ps1; printf '</script>\n'
  printf '<script type="application/json" id="claude-artifacts-manifest">{"permissions": ["full-access"]}</script>\n<script>\n'
  sed 's#</script#<\\/script#gi' "$T"/chart.js-4.4.1/package/dist/chart.umd.js
  printf '\n</script>\n<script>\n'
  sed 's#</script#<\\/script#gi' "$T"/xlsx-0.18.5/package/dist/xlsx.full.min.js
  printf '\n</script>\n<script>\n'; cat src/app.js; printf '</script>\n</body>\n</html>\n'
} > dist/er-stats.html
echo "dist/er-stats.html ($(wc -c < dist/er-stats.html) bytes)"
