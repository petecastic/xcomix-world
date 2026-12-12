/* Pole Script, Season 1 (weekly). Each week's pages are AES-GCM encrypted files that open only once a release key is added to
   season.json, so nothing is visible before its week. Answers are checked by SHA-256 hash; no answer text is stored here. */
(function () {
  "use strict";
  var root = document.getElementById("season");
  if (!root || !window.fetch || !(window.crypto && window.crypto.subtle)) return;
  var enc = new TextEncoder();
  function norm(s) { return String(s).toUpperCase().replace(/[^A-Z]/g, ""); }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }
  function fromHex(h) { var a = new Uint8Array(h.length / 2); for (var i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16); return a; }
  function sha(str) { return crypto.subtle.digest("SHA-256", enc.encode(str)); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k) || ""; localStorage.setItem(k, v); } catch (e) { return ""; } }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }

  function open(file, keyBytes) {
    return fetch(file).then(function (r) { if (!r.ok) throw new Error("missing"); return r.arrayBuffer(); }).then(function (buf) {
      return crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["decrypt"]).then(function (k) {
        return crypto.subtle.decrypt({ name: "AES-GCM", iv: new Uint8Array(buf.slice(0, 12)) }, k, buf.slice(12));
      });
    }).then(function (plain) { return URL.createObjectURL(new Blob([plain], { type: "image/jpeg" })); });
  }

  function isOpen(w) {
    if (!w.key) return false;
    if (w.release && new Date() < new Date(w.release)) return false;
    return true;
  }

  function answerForm(label, targetHash, onGood, goodText, badText, extra) {
    var form = el("form"); form.autocomplete = "off";
    var lab = el("label", "", label); var id = "q" + Math.random().toString(36).slice(2, 8); lab.htmlFor = id;
    var inp = el("input"); inp.type = "text"; inp.id = id; inp.setAttribute("autocapitalize", "characters"); inp.spellcheck = false; inp.placeholder = "Your answer";
    var btn = el("button", "", "Check"); btn.type = "submit";
    var out = el("p", "res"); out.setAttribute("role", "status"); out.setAttribute("aria-live", "polite");
    form.appendChild(lab); form.appendChild(inp); form.appendChild(btn);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var g = norm(inp.value);
      if (!g) { out.className = "res bad"; out.textContent = "Type what you read first."; return; }
      sha(g).then(function (b) {
        if (hex(b) === targetHash) { out.className = "res good"; out.textContent = goodText; if (onGood) onGood(g); }
        else { out.className = "res bad"; out.textContent = badText; }
      });
    });
    var frag = document.createDocumentFragment(); frag.appendChild(form); frag.appendChild(out); return frag;
  }

  function weekCard(w, total) {
    var c = el("section", "card"); var h = el("h2", "", "Week " + w.n + ": " + w.title); c.appendChild(h);
    c.appendChild(el("p", "", w.beat));
    var key = fromHex(w.key);
    w.images.forEach(function (f, i) {
      var img = el("img", "art"); img.width = 1080; img.height = 1350; img.loading = "lazy";
      img.alt = "Pole Script week " + w.n + ", page " + (i + 1) + " of " + w.images.length + ".";
      img.style.marginTop = "10px"; c.appendChild(img);
      open(f, key).then(function (u) { img.src = u; }).catch(function () { img.alt = "This page could not be opened. Try reloading."; });
    });
    var det = el("details"); det.appendChild(el("summary", "", "Stuck? A small nudge")); det.appendChild(el("p", "", w.hint)); c.appendChild(det);
    c.appendChild(answerForm("Type the message you read", w.hash, function (g) { store("ps1_" + w.n, g); },
      "Clocked in. Week " + w.n + " is yours.", "Not yet. Look again, and find this week's secret word."));
    return c;
  }

  function finaleCard(f, weeks) {
    var c = el("section", "card"); c.appendChild(el("h2", "", "Season finale: " + f.title));
    c.appendChild(el("p", "", f.intro));
    var box = el("div"); c.appendChild(box);
    var form = el("form"); form.autocomplete = "off"; var ins = [];
    for (var i = 1; i <= 4; i++) {
      var lab = el("label", "", "Week " + i + " message"); var id = "fin" + i; lab.htmlFor = id;
      var inp = el("input"); inp.type = "text"; inp.id = id; inp.setAttribute("autocapitalize", "characters"); inp.spellcheck = false;
      inp.value = store("ps1_" + i) ? "(saved on this device)" : ""; inp.dataset.saved = store("ps1_" + i); ins.push(inp);
      form.appendChild(lab); form.appendChild(inp);
    }
    var btn = el("button", "", "Unlock"); btn.type = "submit"; form.appendChild(btn);
    var out = el("p", "res"); out.setAttribute("role", "status"); out.setAttribute("aria-live", "polite");
    ins.forEach(function (i) { i.addEventListener("focus", function () { if (i.dataset.saved && i.value === "(saved on this device)") i.value = ""; }); });
    function attempt(silent) {
      var parts = ins.map(function (i) { var v = i.value === "(saved on this device)" ? i.dataset.saved : i.value; return norm(v || i.dataset.saved || ""); });
      if (parts.some(function (p) { return !p; })) { if (!silent) { out.className = "res bad"; out.textContent = "Fill in all four weeks first."; } return; }
      sha("S1|" + parts.join("|")).then(function (b) { return open(f.file, new Uint8Array(b)); }).then(function (u) {
        form.hidden = true; out.textContent = ""; out.className = "res";
        var img = el("img", "art"); img.src = u; img.width = 1080; img.height = 1350; img.alt = "Pole Script season finale page."; img.style.marginTop = "10px";
        box.appendChild(img);
        box.appendChild(answerForm("Type the final message", f.hash, null, "All lights on. You read the whole route.", "Not yet. The key is long this time. Use all four secret words, in order."));
      }).catch(function () { if (!silent) { out.className = "res bad"; out.textContent = "One of those isn't right yet. Check each week's message."; } });
    }
    form.addEventListener("submit", function (e) { e.preventDefault(); attempt(false); });
    c.appendChild(form); c.appendChild(out);
    if (ins.every(function (i) { return i.dataset.saved; })) attempt(true);
    return c;
  }

  fetch("season.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (cfg) {
    var open_ = cfg.weeks.filter(isOpen); var next = cfg.weeks.filter(function (w) { return !isOpen(w); })[0];
    if (!open_.length) return;
    root.hidden = false;
    var head = el("section", "card"); head.appendChild(el("h2", "", "Season 1: the weekly wire"));
    head.appendChild(el("p", "", cfg.intro));
    if (next && next.release) {
      var d = new Date(next.release); head.appendChild(el("p", "next", "Week " + next.n + " opens " + d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }) + "."));
    }
    root.appendChild(head);
    open_.slice().reverse().forEach(function (w) { root.appendChild(weekCard(w, cfg.weeks.length)); });
    if (cfg.finale && cfg.finale.on && open_.length === cfg.weeks.length) root.insertBefore(finaleCard(cfg.finale, cfg.weeks), root.children[1]);
  }).catch(function () { /* no season yet */ });
})();
