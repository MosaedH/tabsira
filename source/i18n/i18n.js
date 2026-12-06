/* تبصرة — طبقة اللغتين (عربي/English) — النسخة ٢
 * تُحقن في index.html كسكربت مضمّن.
 * لا تغيّر منطق التطبيق: تترجم نصوص الواجهة بعد رسمها (MutationObserver)،
 * وتعيد النص العربي الأصلي عند الرجوع للعربية.
 * مواد نظام العمل: تُعرض بالترجمة الإنجليزية الرسمية لهيئة الخبراء،
 * ومعها النص العربي النافذ إذا كانت المادة قد عُدّلت بعد تلك الترجمة.
 */
(function () {
  "use strict";
  var dataEl = document.getElementById("tabsira-i18n-data");
  if (!dataEl) return;
  var D = JSON.parse(dataEl.textContent);
  /* تدقيق نتيجة الفحص: المنطق في checks.js (يُحمَّل قبله)، وهنا نهيّئه بالمرجع والقاموس. */
  var CHECKS = window.TabsiraChecks || null;
  if (CHECKS) CHECKS.init({ articles: D.articles || [], dict: D.dict || {} });
  var KEY = "tabsira-lang";
  var AR = /[\u0600-\u06FF]/;
  var norm = function (s) { return s.replace(/\s+/g, " ").trim(); };
  var dict = new Map(Object.entries(D.dict));
  var arOv = new Map(Object.entries(D.ar || {}));
  var tpls = D.tpl.map(function (t) { return [new RegExp("^" + t[0] + "$"), t[1]]; });
  var lawMap = D.lawEn || {};
  var hide = new Map((D.hide || []).map(function (h) { return [h[0], h[1]]; }));
  var EN_LAW_URL = (D.sources && D.sources.englishLaw && D.sources.englishLaw.url) || "";
  var lang = "ar";
  try { lang = localStorage.getItem(KEY) === "en" ? "en" : "ar"; } catch (e) {}

  var DIG = "٠١٢٣٤٥٦٧٨٩";
  function digits(s) {
    return s.replace(/[٠-٩]/g, function (d) { return String(DIG.indexOf(d)); })
      .replace(/٪/g, "%").replace(/٫/g, ".").replace(/٬/g, ",").replace(/،/g, ",").replace(/؛/g, ";").replace(/؟/g, "?");
  }
  function tr(s) {
    if (dict.has(s)) return dict.get(s);
    for (var i = 0; i < tpls.length; i++) {
      var m = s.match(tpls[i][0]);
      if (m) return tpls[i][1].replace(/\{(\d)\}/g, function (_, k) { return part(m[+k + 1] || ""); });
    }
    if (s.indexOf(" و ") > 0) {
      var out = s.split(" و ").map(tr);
      if (out.every(function (x) { return x != null; })) return out.join(", ");
    }
    return null;
  }
  function part(g) { g = g.trim(); var t = tr(g); return digits(t != null ? t : g); }

  var missingSeen = new Set();
  function missing(k) {
    if (missingSeen.has(k) || k.length > 400) return;
    missingSeen.add(k);
    if (window.console) console.debug("[tabsira-i18n] missing:", k);
  }

  var orig = new WeakMap(), mine = new WeakMap();
  function skip(el) {
    for (var e = el; e && e !== document.body; e = e.parentElement) {
      var t = e.tagName;
      if (t === "SCRIPT" || t === "STYLE" || t === "TEXTAREA" || t === "INPUT" || t === "NOSCRIPT") return true;
      if (e.hasAttribute && e.hasAttribute("data-tb-noi18n")) return true;
      if (e.matches && e.matches('img[src="tabsira-mark.png"] + .leading-none, img[src="tabsira-mark.png"] + .leading-none *')) return true;
    }
    return false;
  }

  /* ── مواد نظام العمل: الترجمة الإنجليزية الرسمية + النص العربي النافذ ── */
  function lawExtra(p, L, arText) {
    var card = p.parentElement;
    if (!card) return;
    var note = card.querySelector(":scope > .tb-law-note");
    var box = card.querySelector(":scope > details.tb-law-ar");
    var noteText = "";
    if (L) {
      if (!L.en) noteText = "No published English translation of this text. The official Arabic text is shown.";
      else if (L.amended) noteText = "Official English translation (Bureau of Experts, Translation of Saudi Laws), published before the latest amendment. The Arabic text in force is below and prevails.";
      else noteText = "Official English translation — Bureau of Experts, Translation of Saudi Laws. The Arabic text prevails.";
    }
    if (noteText) {
      if (!note) {
        note = document.createElement("div");
        note.className = "tb-law-note";
        note.setAttribute("data-tb-noi18n", "");
        p.insertAdjacentElement("afterend", note);
      }
      if (note.textContent !== noteText) note.textContent = noteText;
    } else if (note) { note.parentNode.removeChild(note); }

    var need = !!(L && L.en && L.amended);
    if (!need) { if (box) box.parentNode.removeChild(box); return; }
    if (!box) {
      box = document.createElement("details");
      box.className = "tb-law-ar";
      box.setAttribute("data-tb-noi18n", "");
      box.innerHTML = '<summary></summary><p dir="rtl" lang="ar"></p>';
      if (note && note.parentNode === card) note.insertAdjacentElement("afterend", box);
      else p.insertAdjacentElement("afterend", box);
    }
    var s = box.querySelector("summary"), q = box.querySelector("p");
    var label = "Show the official Arabic text in force";
    if (s.textContent !== label) s.textContent = label;
    if (q.textContent !== arText) q.textContent = arText;
  }

  function apply(n) {
    var o = orig.get(n);
    if (o == null) return;
    var k = norm(o);
    if (!k) return;
    var lead = o.match(/^\s*/)[0], trail = o.match(/\s*$/)[0];
    var L = (lang === "en" && lawMap[k]) ? lawMap[k] : null;
    var out;

    if (lang === "ar") out = arOv.has(k) ? lead + arOv.get(k) + trail : o;
    else if (L) out = L.en ? lead + L.en + trail : null;
    else if (!AR.test(k)) out = digits(o);
    else { var t = tr(k); out = (t == null) ? null : lead + digits(t) + trail; }

    var p = n.parentElement;
    if (p) {
      p.removeAttribute("data-tb-law"); p.removeAttribute("data-tb-law-ar"); p.removeAttribute("data-tb-law-am");
      if (L) {
        if (!L.en) { p.setAttribute("data-tb-ar", ""); p.setAttribute("data-tb-law-ar", ""); }
        else {
          if (p.hasAttribute("data-tb-ar")) p.removeAttribute("data-tb-ar");
          p.setAttribute("data-tb-law", "");
          if (L.amended) p.setAttribute("data-tb-law-am", "");
        }
      } else if (out == null) {
        out = o;
        if (lang === "en") p.setAttribute("data-tb-ar", "");
      } else if (p.hasAttribute("data-tb-ar")) p.removeAttribute("data-tb-ar");
      if (L) { p.setAttribute("data-tb-lawp", ""); lawExtra(p, L, o); }
      else if (p.hasAttribute("data-tb-lawp")) { lawExtra(p, null, o); p.removeAttribute("data-tb-lawp"); }

      /* رابط المصدر: في الإنجليزية يشير إلى الترجمة الإنجليزية الرسمية */
      if (k === "المصدر الرسمي") {
        var a = p.closest ? p.closest("a") : null;
        if (a) {
          if (lang === "en" && EN_LAW_URL) {
            if (!a.hasAttribute("data-tb-href")) a.setAttribute("data-tb-href", a.getAttribute("href") || "");
            a.setAttribute("href", EN_LAW_URL);
            a.setAttribute("target", "_blank");
          } else if (a.hasAttribute("data-tb-href")) {
            a.setAttribute("href", a.getAttribute("data-tb-href"));
            a.removeAttribute("data-tb-href");
          }
        }
      }

      var hk = hide.get(k);
      if (hk != null) { var h = p; for (var i = 0; i < hk && h.parentElement; i++) h = h.parentElement; h.setAttribute("data-tb-hide", ""); }
    }
    mine.set(n, out);
    if (n.nodeValue !== out) n.nodeValue = out;
  }
  function text(n) {
    if (!n.parentElement || skip(n.parentElement)) return;
    if (mine.get(n) !== n.nodeValue) orig.set(n, n.nodeValue);
    apply(n);
  }
  var ATTRS = ["placeholder", "aria-label", "title", "alt"];
  var aorig = new WeakMap();
  function attrs(el) {
    if (!el.getAttribute || (el.closest && el.closest("[data-tb-noi18n]"))) return;
    var rec = aorig.get(el) || {};
    ATTRS.forEach(function (a) {
      var v = el.getAttribute(a);
      if (v == null) return;
      if (!rec[a] || rec[a].mine !== v) rec[a] = { o: v };
      var out = render(rec[a].o);
      if (out == null) out = rec[a].o;
      rec[a].mine = out;
      if (v !== out) el.setAttribute(a, out);
    });
    aorig.set(el, rec);
  }
  function render(o) {
    var k = norm(o);
    if (!k) return o;
    var lead = o.match(/^\s*/)[0], trail = o.match(/\s*$/)[0];
    if (lang === "ar") return arOv.has(k) ? lead + arOv.get(k) + trail : o;
    if (!AR.test(k)) return digits(o);
    var t = tr(k);
    if (t == null) { missing(k); return null; }
    return lead + digits(t) + trail;
  }
  function walk(root) {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1) return;
    attrs(root);
    var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (var n = tw.nextNode(); n; n = tw.nextNode()) n.nodeType === 3 ? text(n) : attrs(n);
  }

  /* زر اللغة + قسم المصادر الرسمية (عناصر خارج تحكم React) */
  function ensureToggle() {
    var hdr = document.querySelector("#root header");
    if (!hdr || hdr.querySelector(".tb-lang")) return;
    var btns = hdr.querySelectorAll("button"), cta = null;
    for (var i = 0; i < btns.length; i++) if (/ابدأ الآن|Get started/.test(btns[i].textContent)) cta = btns[i];
    if (!cta) return;
    var b = document.createElement("button");
    b.type = "button"; b.className = "tb-lang"; b.setAttribute("data-tb-noi18n", "");
    b.addEventListener("click", function () { setLang(lang === "ar" ? "en" : "ar"); });
    cta.parentNode.insertBefore(b, cta);
    paintToggle();
  }
  function paintToggle() {
    var b = document.querySelector(".tb-lang");
    if (!b) return;
    b.textContent = lang === "ar" ? "EN" : "عربي";
    b.setAttribute("lang", lang === "ar" ? "en" : "ar");
    b.setAttribute("aria-label", lang === "ar" ? "Switch to English" : "التبديل إلى العربية");
  }
  function ensureSources() {
    var f = document.querySelector("#root footer");
    if (!f) return;
    var s = f.querySelector(".tb-sources");
    if (!s) {
      s = document.createElement("section");
      s.className = "tb-sources"; s.setAttribute("data-tb-noi18n", "");
      f.insertBefore(s, f.firstChild);
    }
    if (s.getAttribute("data-lang") === lang) return;
    var S = D.sources, L = lang;
    var h = '<div class="tb-sources-in"><div class="tb-sources-head"><h2>' + esc(S.title[L]) + "</h2><p>" + esc(S.lead[L]) + '</p></div><ol class="tb-sources-list">';
    S.items.forEach(function (it, i) {
      var url = (L === "en" && it.urlEn) ? it.urlEn : it.url;
      var badge = (L === "en" && it.lang && it.lang.en) ? '<span class="tb-src-lang">' + esc(it.lang.en) + "</span>" : "";
      var shown = (it.short && it.short[L]) ? it.short[L] : url.replace(/^https?:\/\//, "");
      h += '<li><span class="tb-src-n">' + (i + 1) + '</span><a href="' + esc(url) + '" target="_blank" rel="noreferrer"><strong>' + esc(it.name[L]) + "</strong><span>" + esc(it.desc[L]) + '</span><em dir="ltr">' + esc(shown) + " ↗</em>" + badge + "</a></li>";
    });
    h += "</ol>";
    if (S.englishLaw) {
      h += '<p class="tb-src-en">' + esc(S.englishLaw[L]) + ' <a href="' + esc(S.englishLaw.url) + '" target="_blank" rel="noreferrer">' + esc(S.englishLaw.link[L]) + "</a></p>";
    }
    s.innerHTML = h + "</div>";
    s.setAttribute("data-lang", lang);
  }
  function esc(x) { return String(x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function setDoc() {
    var h = document.documentElement;
    h.lang = lang; h.dir = lang === "ar" ? "rtl" : "ltr";
    document.title = lang === "ar" ? D.title.ar : D.title.en;
  }
  function setLang(l) {
    lang = l;
    try { localStorage.setItem(KEY, l); } catch (e) {}
    setDoc();
    document.querySelectorAll("[data-tb-ar]").forEach(function (e) { e.removeAttribute("data-tb-ar"); });
    walk(document.body);
    paintToggle(); ensureSources(); ensureSample();
  }

  /* المساعد والفاحص: نخبر الخادم بلغة الواجهة (uiLang) دون تعديل الحزمة */
  var of = window.fetch;
  if (of) window.fetch = function (url, init) {
    var scanText = null;
    try {
      var u = typeof url === "string" ? url : (url && url.url) || "";
      if (/(functions|api)\/(assistant|scan)/.test(u) && init && typeof init.body === "string") {
        var b = JSON.parse(init.body); b.uiLang = lang;
        if (/scan/.test(u) && typeof b.text === "string") {
          scanText = b.text;
          /* فهرس المواد يُرسل مع الطلب حتى لا يبني المحلل على «مواد غير متاحة» */
          if (D.articleIndex) b.articleIndex = D.articleIndex;
        }
        init = Object.assign({}, init, { body: JSON.stringify(b) });
      }
    } catch (e) {}
    var pr = of.call(this, url, init);
    if (scanText && pr && typeof pr.then === "function") {
      return pr.then(function (res) {
        if (!res || !res.ok) return res;
        return res.clone().json().then(function (data) {
          var fixed = CHECKS ? CHECKS.refineScan(data, scanText) : data;
          return new Response(JSON.stringify(fixed), {
            status: res.status, statusText: res.statusText,
            headers: { "Content-Type": "application/json" }
          });
        }).catch(function () { return res; });
      });
    }
    return pr;
  };



  /* ── تدقيق نتيجة الفحص ─────────────────────────────────────────────
   * ١) حذف الملاحظات التي تبني على «مواد غير متاحة» وهي موجودة فعلًا.
   * ٢) إضافة فحص بيانات المادة (٥٢) الإلزامية على نص العقد نفسه.
   * ٣) إعادة احتساب التصنيفات والمؤشر بما يطابق المحرك المحلي.
   */
  /* ── نماذج العقود: ترجمة إنجليزية تُعرض تحت حقل النص ── */
  var SAMPLES = D.samples || {};
  function sampleId(text) {
    for (var id in SAMPLES) {
      try { if (new RegExp(SAMPLES[id].re).test(text)) return id; } catch (e) {}
    }
    return null;
  }
  function ensureSample() {
    var ta = document.querySelector("#root textarea");
    if (lang !== "en" || !ta) {
      document.querySelectorAll("details.tb-sample").forEach(function (b) { if (b.parentNode) b.parentNode.removeChild(b); });
      return;
    }
    var host = ta.parentElement;
    if (!host) return;
    var sec = host.parentElement;
    var box = sec.querySelector(":scope > details.tb-sample");
    var id = (lang === "en" && ta.value) ? sampleId(ta.value) : null;
    if (!id) { if (box) box.parentNode.removeChild(box); return; }
    if (!box) {
      box = document.createElement("details");
      box.className = "tb-sample";
      box.setAttribute("data-tb-noi18n", "");
      box.open = true;
      box.innerHTML = '<summary></summary><div class="tb-sample-body"></div>';
      host.insertAdjacentElement("afterend", box);
    }
    var sum = box.querySelector("summary"), body = box.querySelector(".tb-sample-body");
    var label = "English translation of this sample contract";
    if (sum.textContent !== label) sum.textContent = label;
    if (body.getAttribute("data-id") !== id) {
      body.setAttribute("data-id", id);
      var note = '<p class="tb-sample-note">The checker analyses the Arabic original: its rules are built on the Arabic wording of Saudi contracts, and Article (9) of the Labor Law requires contracts to be in Arabic.</p>';
      body.innerHTML = note + SAMPLES[id].en.split("\n").map(function (x) { return "<p>" + esc(x) + "</p>"; }).join("");
    }
  }

  /* ── التقرير وبيان المستحقات: ترجمة الملف المُصدَّر ── */
  var REPORT_CSS = 'html[dir="ltr"] body{direction:ltr}'
    + 'html[dir="ltr"] th,html[dir="ltr"] td{text-align:left}'
    + 'html[dir="ltr"] .meta{text-align:right}'
    + 'html[dir="ltr"] .quote{border-right:0;border-left:3px solid #C69A45}'
    + 'html[dir="ltr"] .head>div:first-child{display:flex;flex-direction:column;align-items:flex-start}'
    + 'html[dir="ltr"] .brand{direction:rtl}'
    + 'html[dir="ltr"] [data-ar]{direction:rtl;text-align:right;unicode-bidi:isolate}'
    + '@media screen{html[dir="ltr"] body{padding:18mm 16mm}}';
  var RT = [
    [/^مصدر النص: (.+) — بعد تجهيل البيانات الشخصية \((\d+) عنصرًا مُجهَّلًا\)\.$/, function (m) { return "Source text: " + part(m[1]) + " — after anonymising personal data (" + m[2] + " items)."; }],
    [/^المادة \((\d+)\) من نظام العمل — (.+)$/, function (m) { return "Article (" + m[1] + ") of the Labor Law — " + part(m[2]); }],
    [/^المادة \((\d+)\) — (.+)$/, function (m) { return "Article (" + m[1] + ") — " + part(m[2]); }],
    [/^المادة \((\d+)\)$/, function (m) { return "Article (" + m[1] + ")"; }],
    [/^الإجمالي التقديري: (.+)$/, function (m) { return "Estimated total: " + digits(m[1]); }],
    [/^([\d٠-٩]{1,2}\/[\d٠-٩]{1,2}\/[\d٠-٩]{4})\s*هـ(\s*هـ)?$/, function (m) { return digits(m[1]) + " AH"; }],
    [/^(\d+) يوم$/, function (m) { return m[1] + " days"; }],
    [/^(\d+) ريال$/, function (m) { return "SAR " + m[1]; }],
    [/^(.+?) — ([\d.,]+) ريال$/, function (m) { return part(m[1]) + " — SAR " + m[2]; }]
  ];
  function durationEn(k) {
    var tail = "", m = k.match(/^(.+?)\s*\((\d+(?:\.\d+)?)\s*سنة\)$/);
    if (m) { k = m[1]; tail = " (" + m[2] + " years)"; }
    var parts = k.split(/[،,]\s*|\s+و\s+/), out = [];
    for (var i = 0; i < parts.length; i++) {
      var mm = parts[i].trim().match(/^(\d+)\s*(سنة|سنوات|شهر|أشهر|شهور|يوم|أيام)$/);
      if (!mm) return null;
      var unit = /سن/.test(mm[2]) ? "years" : /شهر|أشهر|شهور/.test(mm[2]) ? "months" : "days";
      out.push(mm[1] + " " + unit);
    }
    return out.join(", ") + tail;
  }
  function reportTr(k) {
    if (dict.has(k)) return dict.get(k);
    var kd = digits(k);
    for (var i = 0; i < RT.length; i++) { var m = kd.match(RT[i][0]); if (m) return RT[i][1](m); }
    var d = durationEn(kd);
    if (d != null) return d;
    var t = tr(k);
    if (t == null && kd !== k) t = tr(kd);
    return t;
  }
  function translateReport(html) {
    try {
      var doc = new DOMParser().parseFromString(html, "text/html");
      doc.documentElement.lang = "en";
      doc.documentElement.dir = "ltr";
      if (doc.title) {
        doc.title = doc.title.replace(/^تقرير فحص عقد عمل/, "Contract review report")
          .replace(/^بيان المستحقات العمالية/, "Statement of employment entitlements")
          .replace("تبصرة", "Tabsira");
      }
      var st = doc.createElement("style");
      st.textContent = REPORT_CSS;
      doc.head.appendChild(st);
      var tw = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT), nodes = [];
      while (tw.nextNode()) nodes.push(tw.currentNode);
      nodes.forEach(function (n) {
        var raw = n.nodeValue;
        if (!raw) return;
        var k = norm(raw.replace(/[\u200e\u200f]/g, ""));
        if (!k) return;
        if (!/[\u0621-\u064A]/.test(k)) { n.nodeValue = digits(raw.replace(/[\u200e\u200f]/g, "")); return; }
        var t = reportTr(k);
        if (t == null) {
          var p = n.parentElement;
          if (p && p.tagName !== "BODY") p.setAttribute("data-ar", "");
          return;
        }
        n.nodeValue = raw.match(/^\s*/)[0] + digits(t) + raw.match(/\s*$/)[0];
      });
      return "<!doctype html>\n" + doc.documentElement.outerHTML;
    } catch (e) { return html; }
  }
  function isReport(x) { return typeof x === "string" && /<html[\s>]/i.test(x) && /<body[\s>]/i.test(x); }
  function reportName(n) {
    return String(n).replace("تبصرة-تقرير-فحص-عقد-", "tabsira-contract-report-")
      .replace("تبصرة-بيان-المستحقات-", "tabsira-entitlements-");
  }
  /* المضيف: cycls.save */
  function patchSave() {
    var c = window.cycls;
    if (!c || typeof c.save !== "function" || c.__tbSave) return;
    var orig = c.save;
    c.save = function () {
      var a = [].slice.call(arguments);
      if (lang === "en" && isReport(a[1])) { a[1] = translateReport(a[1]); a[0] = reportName(a[0]); }
      return orig.apply(c, a);
    };
    c.__tbSave = true;
  }
  /* التحميل المباشر: Blob */
  var OB = window.Blob;
  if (OB) {
    window.Blob = function (parts, opts) {
      try {
        if (lang === "en" && opts && /text\/html/.test(opts.type || "") && parts && isReport(parts[0])) {
          parts = [translateReport(parts[0])];
        }
      } catch (e) {}
      return new OB(parts, opts);
    };
    window.Blob.prototype = OB.prototype;
  }

  setDoc();
  var mo = new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i];
      if (m.type === "characterData") text(m.target);
      else if (m.type === "attributes") attrs(m.target);
      else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
    }
    ensureToggle(); ensureSources(); ensureSample(); patchSave();
  });
  function start() {
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    new MutationObserver(function () {
      var h = document.documentElement, d = lang === "ar" ? "rtl" : "ltr";
      if (h.lang !== lang || h.dir !== d) setDoc();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang", "dir"] });
    setDoc();
    walk(document.body); ensureToggle(); ensureSources(); ensureSample(); patchSave();
    document.documentElement.removeAttribute("data-tb-pending");
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
  setTimeout(function () { document.documentElement.removeAttribute("data-tb-pending"); }, 1500);
})();
