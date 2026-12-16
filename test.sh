#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
# Node 24 requires explicit test files for a directory.
if (( $(node -p "parseInt(process.versions.node)") >= 24 )); then
  node --test inquiries/test/*.mjs
else
  node --test inquiries/test/
fi
node --check inquiries/server.js
python3 - <<'PY'
from pathlib import Path
import re
import xml.etree.ElementTree as ET

root = Path('public')
html = (root / 'index.html').read_text()
services = html.split('<section id="services">')[1].split('</section>')[0]
for price in ('$300', '$150 deposit + $150 on approval', '$265',
              '$133 deposit + $132 on approval', '$189', '$75/month'):
    assert price in re.sub('<[^>]+>', '', services), price
assert re.search(r'<form\b[^>]* action="([^"]+)"', html)[1] == 'https://granite-inquiries-p2xj.onrender.com/api/inquiries'
sections = {'services', 'process', 'faq', 'about', 'contact'}
assert sections <= set(re.findall(r'<section id="([^"]+)"', html))
nav = re.search(r'<nav\b.*?</nav>', html, re.S)[0]
links = set(re.findall(r'href="([^"]+)"', nav))
assert {'#' + s for s in sections} <= links <= {'#' + i for i in re.findall(r'\bid="([^"]+)"', html)}
assert (root / '404.html').is_file()
assert ET.parse(root / 'sitemap.xml').findtext('.//{*}loc') == 'https://granite-state-automation.onrender.com/'
for page in root.rglob('*.html'):
    assert not re.search(r'LLC|<script\b[^>]*\bsrc\s*=', page.read_text(), re.I), page
PY
echo PASS
