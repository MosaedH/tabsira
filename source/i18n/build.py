#!/usr/bin/env python3
"""إعادة حقن طبقة اللغتين في index.html.

الطبقة كلها في هذا المجلد:
  data.json   القاموس (dict) + نصوص المواد بالإنجليزية الرسمية (lawEn) + المصادر (sources)
  i18n.js     السكربت الذي يترجم الواجهة بعد رسمها ويضيف زر اللغة وقسم المصادر
  i18n.css    أنماط الطبقة (زر اللغة، ملاحظات المواد، قسم المصادر، مقاسات العناوين في الإنجليزية)

الاستخدام:  python3 source/i18n/build.py
يستبدل الكتل الثلاث داخل index.html في مكانها، ولا يمسّ باقي الحزمة.
"""
import json
import pathlib
import re

HERE = pathlib.Path(__file__).resolve().parent
APP = HERE.parent.parent / "index.html"

html = APP.read_text(encoding="utf-8")
data = json.loads((HERE / "data.json").read_text(encoding="utf-8"))
js = (HERE / "i18n.js").read_text(encoding="utf-8")
css = (HERE / "i18n.css").read_text(encoding="utf-8")


def swap(text, start_marker, end_marker, payload):
    i = text.find(start_marker)
    if i < 0:
        raise SystemExit("missing marker: " + start_marker)
    j = text.find(end_marker, i)
    if j < 0:
        raise SystemExit("missing end marker for: " + start_marker)
    return text[:i] + start_marker + payload + text[j:]


html = swap(
    html,
    '<script id="tabsira-i18n-data" type="application/json">',
    "</script>",
    json.dumps(data, ensure_ascii=False, separators=(",", ":")),
)
html = swap(html, '<script id="tabsira-i18n">', "</script>", js)
html = swap(html, '<style id="tabsira-i18n-css">', "</style>", css)

# checks.js: منطق التدقيق الخالص، يُحمَّل قبل طبقة اللغتين
checks = (HERE / "checks.js").read_text(encoding="utf-8")
tag = '<script id="tabsira-checks">'
if tag in html:
    html = swap(html, tag, "</script>", checks)
else:
    i = html.find('<script id="tabsira-i18n">')
    html = html[:i] + tag + checks + "</script>\n" + html[i:]

APP.write_text(html, encoding="utf-8")
print("rebuilt", APP, len(html), "bytes")

# صفحة اختبارات الانحدار: بيانات + منطق + حالات، في ملف واحد يعمل بلا خادم
tpl = (HERE / "selftest.template.html").read_text(encoding="utf-8")
tests = (HERE / "tests.js").read_text(encoding="utf-8")
tpl = tpl.replace(
    "/*__DATA__*/",
    "window.TABSIRA_DATA = " + json.dumps(
        {"articles": data.get("articles", []), "dict": data.get("dict", {})},
        ensure_ascii=False, separators=(",", ":"),
    ) + ";",
)
import re as _re

_fonts = "".join(
    m.group(0) for m in _re.finditer(r"@font-face\{[^}]*\}", html)
    if "Plex Arabic" in m.group(0)[:120]
)
tpl = tpl.replace("/*__FONTS__*/", _fonts)
tpl = tpl.replace("/*__CHECKS__*/", checks)
tpl = tpl.replace("/*__TESTS__*/", tests)
(HERE / "selftest.html").write_text(tpl, encoding="utf-8")
print("rebuilt", HERE / "selftest.html", len(tpl), "bytes")
