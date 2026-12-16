from pathlib import Path
import re
import xml.etree.ElementTree as ET

root = Path("public")
pages = ["request-a-quote", "it-and-ai-support", "business-resources", "shipping-and-delivery"]
errors = []
files = {}
for path in root.rglob("*"):
    if not path.is_file():
        continue
    name = path.relative_to(root).as_posix()
    text = path.read_text(errors="ignore")
    files[name] = text
    for phrase in ["draft", "find a contractor", "become a service provider", "contractor connect"]:
        if phrase in text.lower():
            errors.append(f"{name} contains {phrase}")
    if path.suffix == ".html":
        if 'href="tel:+16036330318">(603) 633-0318' not in text:
            errors.append(f"{name} missing phone link")
        if name != "404.html":
            nav = text.partition("<nav ")[2].partition("</nav>")[0]
            for slug in pages:
                if f'href="/{slug}"' not in nav:
                    errors.append(f"{name} missing nav link to {slug}")

for name in ["index.html", "sample/index.html", *(slug + ".html" for slug in pages)]:
    if name not in files:
        errors.append(f"Missing {name}")

quote = files.get("request-a-quote.html", "")
form = quote.partition("<form ")[2].partition("</form>")[0]
opening = form.partition(">")[0]
if 'method="post"' not in opening or 'action="https://granite-inquiries-p2xj.onrender.com/api/inquiries"' not in opening:
    errors.append("Incorrect quote submission method or endpoint")
for field in ["name", "email", "message", "company_website", "service", "phone", "town", "budget"]:
    if f'name="{field}"' not in form:
        errors.append(f"Missing quote field {field}")

try:
    sitemap = ET.parse(root / "sitemap.xml")
    urls = {loc.text for loc in sitemap.findall(".//{*}loc")}
    for slug in pages + ["sample/"]:
        if "https://granite-state-automation.onrender.com/" + slug not in urls:
            errors.append(f"Sitemap missing {slug}")
except (OSError, ET.ParseError) as exc:
    errors.append(str(exc))

sample = files.get("sample/index.html", "")
if "Sample site" not in sample or '<meta name="robots" content="noindex">' not in sample:
    errors.append("Missing sample disclosure or noindex")
for asset in re.findall(r'(?:href|src)="(assets/[^"]+)"', sample):
    if "sample/" + asset not in files:
        errors.append(f"Missing sample asset {asset}")
if "we do not ship goods" not in files.get("shipping-and-delivery.html", "").lower():
    errors.append("Missing shipping disclaimer")

if errors:
    print("FAIL", *errors, sep="\n")
    raise SystemExit(1)
print("PASS")
