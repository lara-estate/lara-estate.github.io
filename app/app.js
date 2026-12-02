/* Mira Estate dashboard. Loaded as a file so the page can forbid inline scripts (CSP). */
/* Anti-framing: GitHub Pages cannot send X-Frame-Options / frame-ancestors, so refuse to run inside another page.
   The dashboard is drawn only by this script, so a framed copy stays empty and has nothing to click. */
if (window.top !== window.self) {
  document.documentElement.innerHTML = "<body style='background:#0b0b0c;color:#ece7dd;font:15px sans-serif;padding:40px'>For your security the Mira Estate dashboard only opens in its own tab.</body>";
  try { window.top.location.replace(window.location.href); } catch (e) { /* cross-origin parent: stay empty */ }
  throw new Error("framed");
}
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var el = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  var root = $("#root"), L = window.MIRA, sb = window.supabase.createClient(L.url, L.anon, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  var RID = 0, S = { session: null, me: null, tid: null, tab: "overview", info: null }, view, bannerEl;
  var fmt = function (d) { if (!d) return "—"; var x = new Date(d); return isNaN(x) ? "—" : x.toLocaleString([], { dateStyle: "medium", timeStyle: "short" }); };
  var mins = function (s) { return Math.round((s || 0) / 60); };
  try { var inv = new URL(location.href).searchParams.get("invite"); if (inv) sessionStorage.setItem("mira-invite", inv); } catch (e) { /* no storage */ }

  // ---------- API ----------
  async function api(path, opt) {
    opt = opt || {}; var ses = (await sb.auth.getSession()).data.session; if (!ses) { showAuth(); throw new Error("signed_out"); }
    var h = { Authorization: "Bearer " + ses.access_token, "content-type": "application/json" }; if (S.tid && !opt.noTenant) h["x-tenant"] = S.tid;
    var my = RID, r = await fetch(L.api + path, { method: opt.method || "GET", headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined });
    if (r.status === 401) { await sb.auth.signOut(); showAuth(); throw new Error("signed_out"); }
    var out = opt.raw ? r : await r.json();
    if (my !== RID) return new Promise(function () { });   // the user moved to another page meanwhile: this old page must not draw into the new one
    return out;
  }
  var canWrite = function () { var t = tenant(); return t && ["trialing", "active", "past_due"].indexOf(t.state) >= 0; };
  var tenant = function () { return S.me && S.me.tenants.filter(function (t) { return t.id === S.tid; })[0] || null; };
  var isOwner = function () { var t = tenant(); return t && t.role === "owner"; };

  // ---------- auth screens ----------
  function showAuth(msg, mode) {
    root.textContent = ""; var box = el("div", "auth"), c = el("div", "card"); var lg = el("div", "logo"); lg.append(el("i"), document.createTextNode("Mira Estate")); lg.style.marginBottom = "6px";
    c.append(lg, el("p", "sub", "AI sales assistant for real-estate websites. 48-hour free trial."));
    var tabs = el("div", "tabs"), bIn = el("button", "btn" + (mode !== "up" ? " f" : ""), "Sign in"), bUp = el("button", "btn" + (mode === "up" ? " f" : ""), "Create account"); tabs.append(bIn, bUp); c.appendChild(tabs);
    bIn.onclick = function () { showAuth("", "in"); }; bUp.onclick = function () { showAuth("", "up"); };
    var name = el("input"); name.placeholder = "Your company name"; name.autocomplete = "organization"; var email = el("input"); email.type = "email"; email.placeholder = "Email"; email.autocomplete = "email";
    var pw = el("input"); pw.type = "password"; pw.placeholder = mode === "up" ? "Password (10+ characters)" : "Password"; pw.autocomplete = mode === "up" ? "new-password" : "current-password";
    var go = el("button", "btn f", mode === "up" ? "Create my account" : "Sign in"), m = el("p", "note", msg || ""); m.style.minHeight = "20px";
    if (mode === "up") c.appendChild(name); c.append(email, pw, go, m);
    var fg = el("a", "", "Forgot password?"); fg.href = "#"; fg.style.cssText = "font-size:13px;display:block;text-align:center;margin-top:8px"; if (mode !== "up") c.appendChild(fg);
    fg.onclick = async function (e) { e.preventDefault(); if (!email.value) { m.className = "err"; m.textContent = "Type your email first."; return; } var r = await sb.auth.resetPasswordForEmail(email.value.trim(), { redirectTo: location.origin + location.pathname }); m.className = r.error ? "err" : "okc"; m.textContent = r.error ? r.error.message : "If that email has an account, a reset link is on its way."; };
    go.onclick = async function () {
      m.className = "note"; m.textContent = "Please wait…"; go.disabled = true;
      try {
        if (mode === "up") {
          if (name.value.trim().length < 2) throw new Error("Please enter your company name.");
          var r = await sb.auth.signUp({ email: email.value.trim(), password: pw.value, options: { data: { full_name: name.value.trim() }, emailRedirectTo: location.origin + location.pathname } });
          if (r.error) throw r.error; sessionStorage.setItem("mira-company", name.value.trim());
          if (!r.data.session) { m.className = "okc"; m.textContent = "Check your email and confirm your address, then sign in."; go.disabled = false; return; }
        } else { var r2 = await sb.auth.signInWithPassword({ email: email.value.trim(), password: pw.value }); if (r2.error) throw r2.error; }
        boot();
      } catch (e) { m.className = "err"; m.textContent = e.message || "Something went wrong."; go.disabled = false; }
    };
    pw.onkeydown = function (e) { if (e.key === "Enter") go.click(); };
    box.appendChild(c); root.appendChild(box); email.focus();
  }
  function showReset() {
    root.textContent = ""; var box = el("div", "auth"), c = el("div", "card"); c.append(el("h1", "", "Choose a new password")); var pw = el("input"); pw.type = "password"; pw.placeholder = "New password (10+ characters)"; var go = el("button", "btn f", "Save password"), m = el("p", "note", "");
    go.onclick = async function () { var r = await sb.auth.updateUser({ password: pw.value }); if (r.error) { m.className = "err"; m.textContent = r.error.message; } else { history.replaceState(null, "", location.pathname); boot(); } };
    c.append(pw, go, m); box.appendChild(c); root.appendChild(box);
  }
  function showOnboarding() {
    root.textContent = ""; var box = el("div", "auth"), c = el("div", "card"); c.append(el("h1", "", "Name your company"), el("p", "sub", "This creates your workspace and starts your 48-hour free trial. You get one website per subscription."));
    var name = el("input"); name.placeholder = "Company name"; name.value = sessionStorage.getItem("mira-company") || ""; var go = el("button", "btn f", "Start my free trial"), m = el("p", "note", "");
    go.onclick = async function () { go.disabled = true; m.textContent = ""; var r = await api("/signup", { method: "POST", body: { name: name.value }, noTenant: true }); if (r.error) { m.className = "err"; m.textContent = r.error === "trial_already_used" ? "This account already used its free trial." : "Please enter a valid company name."; go.disabled = false; return; } sessionStorage.removeItem("mira-company"); boot(); };
    c.append(name, go, m); box.appendChild(c); root.appendChild(box); name.focus();
  }

  // ---------- shell ----------
  var TABS = [["overview", "Overview"], ["analytics", "Analytics"], ["interactions", "Interactions"], ["leads", "Leads"], ["projects", "Projects"], ["knowledge", "Knowledge"], ["missed", "Missed questions"], ["security", "Security"], ["team", "Team"], ["voice", "Voice"], ["widget", "Widget"], ["usage", "Usage"]];
  function shell() {
    root.textContent = ""; var top = el("div", "top"); var lg = el("div", "logo"); lg.append(el("i"), document.createTextNode("Mira Estate")); top.appendChild(lg);
    var nav = el("nav"); var tabs = TABS.slice(); if (S.me.platformAdmin) tabs.push(["admin", "Admin"]);
    tabs.forEach(function (t) { var b = el("button", S.tab === t[0] ? "on" : "", t[1]); b.onclick = function () { S.tab = t[0]; Guide.onTab(t[0]); shell(); render(); }; nav.appendChild(b); });
    top.append(nav, el("div", "sp"));
    if (S.me.tenants.length > 1) { var sel = el("select"); S.me.tenants.forEach(function (t) { var o = el("option", "", t.name); o.value = t.id; if (t.id === S.tid) o.selected = true; sel.appendChild(o); }); sel.onchange = function () { S.tid = sel.value; localStorage.setItem("mira-tid", S.tid); shell(); render(); }; top.appendChild(sel); }
    else if (tenant()) top.appendChild(el("span", "tag", tenant().name));
    if (tenant()) top.appendChild(Guide.topButton(top));
    var acc = el("button", "btn", S.me.user.email); acc.onclick = function () { S.tab = "account"; shell(); render(); }; top.appendChild(acc);
    bannerEl = el("div"); view = el("main"); root.append(top, bannerEl, view); banner();
  }
  function banner() {
    var t = tenant(); bannerEl.textContent = ""; bannerEl.className = ""; if (!t) return;
    if (t.state === "trialing") { var ms = Date.parse(t.trial_ends_at) - Date.now(), h = Math.max(0, Math.floor(ms / 3600e3)), m = Math.max(0, Math.floor((ms % 3600e3) / 60e3)); bannerEl.className = "banner trial"; bannerEl.textContent = "Free trial: " + h + "h " + m + "m left. Everything is on. Subscription options are coming soon."; }
    else if (t.state === "expired") { bannerEl.className = "banner bad"; bannerEl.textContent = "Your free trial has ended. Mira is paused on your website and this dashboard is read-only. Your data is kept for 30 days."; }
    else if (t.state === "suspended") { bannerEl.className = "banner bad"; bannerEl.textContent = "This account is suspended. Please contact the Mira Estate team."; }
    else if (t.state === "past_due") { bannerEl.className = "banner bad"; bannerEl.textContent = "Payment is overdue. Please update it to keep Mira running."; }
  }
  function head(t, s) { view.append(el("h1", "", t), el("p", "sub", s || "")); }
  function pager(box, r, go) {
    var p = el("div", "pager"), pages = Math.max(1, Math.ceil(r.total / r.size)); var prev = el("button", "btn", "‹ Prev"), next = el("button", "btn", "Next ›"); prev.disabled = r.page <= 1; next.disabled = r.page >= pages;
    prev.onclick = function () { go(r.page - 1); }; next.onclick = function () { go(r.page + 1); }; var sz = el("select"); [10, 25, 50, 100].forEach(function (n) { var o = el("option", "", n + " / page"); o.value = n; if (n === r.size) o.selected = true; sz.appendChild(o); }); sz.onchange = function () { go(1, +sz.value); };
    p.append(el("span", "", r.total + " total · page " + r.page + " of " + pages), prev, next, sz); box.appendChild(p);
  }
  function table(cols, rows, onRow) {
    var t = el("table"), tr = el("tr"); cols.forEach(function (c) { tr.appendChild(el("th", "", c)); }); t.appendChild(tr);
    rows.forEach(function (r) { var x = el("tr", onRow ? "row" : ""); r.cells.forEach(function (c) { var td = el("td"); if (c instanceof Node) td.appendChild(c); else td.textContent = c == null || c === "" ? "—" : c; x.appendChild(td); }); if (onRow) x.onclick = function () { onRow(r.key); }; t.appendChild(x); });
    return t;
  }
  function field(label, input) { var d = el("div"); d.style.marginBottom = "12px"; d.append(el("div", "note", label), input); input.style.width = "100%"; return d; }
  function kpis(list) { var g = el("div", "grid"); list.forEach(function (k) { var d = el("div", "kpi"); d.append(el("b", "", k[1]), el("span", "", k[0])); g.appendChild(d); }); return g; }

  // ---------- views ----------
  // ---- small chart helpers (no libraries) ----
  function colChart(rows, keys, labelFn) {                                   // rows: [{...}], keys: [{k, cls, name}] drawn side by side per row
    var max = Math.max.apply(null, [1].concat(rows.map(function (r) { return Math.max.apply(null, keys.map(function (k) { return r[k.k] || 0; })); })));
    var box = el("div", "bars2"), every = Math.ceil(rows.length / 12);
    rows.forEach(function (r, i) { var g = el("div"); g.style.cssText = "background:none;opacity:1;display:flex;align-items:flex-end;gap:1px;position:relative;height:100%"; keys.forEach(function (k) { var b = el("div", k.cls || ""); b.style.cssText = "flex:1;height:" + Math.max(2, ((r[k.k] || 0) / max) * 100) + "%"; b.title = labelFn(r) + ": " + (r[k.k] || 0) + " " + k.name; g.appendChild(b); }); if (i % every === 0) g.appendChild(el("span", "", labelFn(r))); box.appendChild(g); });
    return box;
  }
  function hbars(items, fmtv) {                                               // items: [[label, value]]
    var wrap = el("div"), max = Math.max.apply(null, [1].concat(items.map(function (x) { return x[1]; })));
    if (!items.length || items.every(function (x) { return !x[1]; })) { wrap.appendChild(el("p", "note", "Nothing to show yet.")); return wrap; }
    items.forEach(function (x) { var r = el("div", "hb"), b = el("i"); b.style.width = Math.max(2, (x[1] / max) * 100) + "%"; var bw = el("div"); bw.appendChild(b); r.append(el("span", "", x[0]), bw, el("span", "", fmtv ? fmtv(x[1]) : x[1])); wrap.appendChild(r); }); return wrap;
  }
  var pairs = function (o) { return Object.keys(o || {}).map(function (k) { return [k, o[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); };
  var dd = function (r) { return r.day.slice(5); };
  async function analytics(days) {
    days = days || 30; view.textContent = ""; head("Analytics", "How visitors use Mira on your website. Numbers cover the last " + days + " days.");
    var bar = el("div", "bar"), sel = el("select"); [7, 30, 90].forEach(function (n) { var o = el("option", "", "Last " + n + " days"); o.value = n; if (n === days) o.selected = true; sel.appendChild(o); }); sel.onchange = function () { analytics(+sel.value); }; bar.appendChild(sel); view.appendChild(bar);
    var d = await api("/analytics?days=" + days); if (d.error) { view.appendChild(el("p", "err", "Could not load analytics.")); return; }
    var t = d.totals, pct = function (a, b) { return b ? Math.round((a / b) * 100) + "%" : "—"; };
    view.appendChild(kpis([["Conversations", t.conversations], ["Visitors (addresses)", t.visitors], ["Leads", t.leads], ["Lead rate", pct(t.leads, t.conversations)], ["Messages", t.messages], ["Messages per chat", t.conversations ? (t.messages / t.conversations).toFixed(1) : "—"], ["Voice calls", t.voice_conversations], ["Voice minutes", Math.round(t.voice_seconds / 60)], ["Questions missed", t.missed]]));
    var c1 = el("div", "card"); c1.appendChild(el("h3", "", "Conversations and leads per day")); var lg = el("div", "lg"); lg.innerHTML = ""; var l1 = el("span"), b1 = el("b"); b1.style.background = "var(--a)"; l1.append(b1, document.createTextNode("Conversations")); var l2 = el("span"), b2 = el("b"); b2.style.background = "var(--ok)"; l2.append(b2, document.createTextNode("Leads")); lg.append(l1, l2); c1.appendChild(lg); c1.appendChild(colChart(d.daily, [{ k: "conversations", name: "conversations" }, { k: "leads", cls: "b2", name: "leads" }], dd)); view.appendChild(c1);
    var sp = el("div", "split"), c2 = el("div", "card"); c2.appendChild(el("h3", "", "When visitors talk to Mira (your local time)")); var off = Math.round(-new Date().getTimezoneOffset() / 60), hrs = []; for (var h = 0; h < 24; h++) hrs.push({ day: String(h).padStart(2, "0"), n: 0 }); Object.keys(d.hours).forEach(function (h0) { hrs[(((+h0 + off) % 24) + 24) % 24].n = d.hours[h0]; }); c2.appendChild(colChart(hrs.map(function (x) { return { day: "0-" + x.day, n: x.n }; }), [{ k: "n", name: "conversations" }], function (r) { return r.day.slice(2) + ":00"; }));
    var c3 = el("div", "card"); c3.appendChild(el("h3", "", "Voice minutes per day")); c3.appendChild(colChart(d.daily.map(function (r) { return { day: r.day, m: Math.round(r.voice_seconds / 60) }; }), [{ k: "m", name: "minutes" }], dd)); sp.append(c2, c3); view.appendChild(sp);
    var sp2 = el("div", "split"), c4 = el("div", "card"); c4.appendChild(el("h3", "", "From first visit to lead")); c4.appendChild(hbars([["Opened a conversation", d.funnel.visitors], ["Really talked (4+ messages)", d.funnel.engaged], ["Left their details (lead)", d.funnel.leads]]));
    var c5 = el("div", "card"); c5.appendChild(el("h3", "", "Most asked about projects")); c5.appendChild(hbars(d.projects.map(function (p) { return [p.name, p.n]; }))); sp2.append(c4, c5); view.appendChild(sp2);
    var sp3 = el("div", "split"), c6 = el("div", "card"); c6.appendChild(el("h3", "", "Who your visitors are")); [["Device", d.device], ["Browser", d.browser], ["System", d.os], ["Language", d.lang]].forEach(function (x) { c6.appendChild(el("p", "note", x[0])); c6.appendChild(hbars(pairs(x[1]))); });
    var c7 = el("div", "card"); c7.appendChild(el("h3", "", "Pages where chats started")); c7.appendChild(hbars(d.pages.map(function (p) { return [p.path || "/", p.n]; }))); c7.appendChild(el("h3", "", "Questions your website could not answer")); c7.lastChild.style.marginTop = "18px"; c7.appendChild(hbars(d.questions.map(function (q) { return [q.q, q.n]; }))); sp3.append(c6, c7); view.appendChild(sp3);
  }
  async function overview() {
    head("Overview", "What Mira did on your website."); var s = await api("/stats"); view.appendChild(kpis([["Conversations", s.conversations], ["Messages", s.messages], ["Leads", s.leads], ["Lead rate", s.conversion + "%"], ["Open missed questions", s.missed]]));
    var sp = el("div", "split"), c1 = el("div", "card"); c1.appendChild(el("h3", "", "Last 14 days"));
    var days = Object.entries(s.days), max = Math.max.apply(null, [1].concat(days.map(function (d) { return d[1].conversations; }))), bars = el("div", "bars"); bars.style.marginBottom = "22px";
    days.forEach(function (d) { var b = el("div"); b.style.height = Math.max(2, (d[1].conversations / max) * 100) + "%"; b.title = d[0] + ": " + d[1].conversations + " conversations, " + d[1].leads + " leads"; b.appendChild(el("span", "", d[0].slice(8))); bars.appendChild(b); }); c1.appendChild(bars);
    var c2 = el("div", "card"); c2.appendChild(el("h3", "", "Most asked about projects")); c2.appendChild(s.byProject.length ? table(["Project", "Conversations"], s.byProject.map(function (p) { return { cells: [p.name, p.n] }; })) : el("p", "note", s.conversations ? "No conversation has mentioned a specific project yet." : "No conversations yet. Learn your website (Knowledge) and install the widget (Widget)."));
    sp.append(c1, c2); view.appendChild(sp);
    if (s.security && s.security.events24h) { var ac = el("div", "card"); ac.style.borderColor = "var(--warn)"; ac.appendChild(el("h3", "", "Security alert")); ac.appendChild(el("p", "", s.security.events24h + " suspicious event" + (s.security.events24h > 1 ? "s" : "") + " in the last 24 hours" + (s.security.autoBlocks24h ? ", " + s.security.autoBlocks24h + " address" + (s.security.autoBlocks24h > 1 ? "es" : "") + " blocked automatically" : "") + ".")); var ab = el("button", "btn", "Review in Security"); ab.onclick = function () { S.tab = "security"; shell(); render(); }; ac.appendChild(ab); view.insertBefore(ac, view.children[2] || null); }
  }
  var vis = function (v) { v = v || {}; var t = [v.browser, v.os, v.device].filter(function (x) { return x && x !== "Unknown" && x !== "unknown"; }).join(" · "); return (t || "—") + (v.country ? " · " + v.country : ""); };
  var KIND = { rate_limit: "Too many requests", flood: "Flood of requests", origin_denied: "Used from a website that is not yours", blocked_attempt: "Tried again while blocked", auto_block: "Blocked automatically", manual_block: "Blocked by you", unblock: "Unblocked by you", alert_email: "Alert email to the owner" };
  async function interactions(page, size, q) {
    page = page || 1; size = size || 25; q = q || ""; view.textContent = ""; head("Interactions", "Every chat and call with Mira. Open one to read it, and to listen to a call.");
    var bar = el("div", "bar"), qi = el("input"); qi.placeholder = "Search in messages…"; qi.value = q; var go = el("button", "btn", "Search"); go.onclick = function () { interactions(1, size, qi.value); }; qi.onkeydown = function (e) { if (e.key === "Enter") go.click(); }; bar.append(qi, go); view.appendChild(bar);
    var r = await api("/conversations?page=" + page + "&size=" + size + "&q=" + encodeURIComponent(q)), c = el("div", "card");
    c.appendChild(table(["Started", "First message", "Lang", "Visitor", "Address", "Call", "Projects", "Lead"], r.rows.map(function (x) { var ch = el("span"); (x.projects || []).forEach(function (p) { ch.appendChild(el("span", "chip", p)); }); return { key: x.id, cells: [fmt(x.startedAt), x.first, x.lang, vis(x.visitor), (x.visitor && x.visitor.ip) || "—", x.call ? "☎ " + (x.call.seconds != null ? Math.floor(x.call.seconds / 60) + ":" + String(x.call.seconds % 60).padStart(2, "0") : "voice") : "", ch, x.lead || ""] }; }), openConv));
    if (!r.rows.length) c.appendChild(el("p", "note", "No conversations yet.")); pager(c, r, function (p, s) { interactions(p, s || size, q); }); view.appendChild(c);
  }
  async function openConv(id) {
    var d = await api("/conversations/" + id); view.textContent = ""; head("Conversation", fmt(d.startedAt) + " · " + d.lang + " · " + d.messages.length + " messages" + (d.lead ? " · lead " + d.lead : ""));
    var back = el("button", "btn", "← Back"); back.onclick = function () { interactions(); }; view.appendChild(back);
    var vc = el("div", "card"); vc.style.marginTop = "14px"; var vv = d.visitor || {}; vc.appendChild(el("h3", "", "Visitor")); vc.appendChild(el("p", "", vis(vv) + " · address " + (vv.ip || "—"))); if (vv.ua) vc.appendChild(el("p", "note", vv.ua));
    if (vv.ip && isOwner()) { var bb = el("button", "btn d", "Block this address for 24 hours"), bm = el("span", "note"); bm.style.marginInlineStart = "12px"; bb.onclick = async function () { if (!confirm("Block " + vv.ip + " for 24 hours? That visitor will not be able to use Mira on your website.")) return; var r = await api("/security/block", { method: "POST", body: { ip: vv.ip, hours: 24, reason: "Blocked from a conversation" } }); bm.className = r.ok ? "okc" : "err"; bm.textContent = r.ok ? "Blocked. See the Security tab." : "Could not block."; }; vc.append(bb, bm); }
    view.appendChild(vc);
    if (d.call && d.call.files.length) {
      var rc = el("div", "card"); rc.style.marginTop = "14px"; rc.appendChild(el("h3", "", "Call recording · " + Math.floor(d.call.seconds / 60) + ":" + String(d.call.seconds % 60).padStart(2, "0")));
      d.call.files.forEach(function (f, i) { var row = el("div", "bar"), au = el("audio"); au.controls = true; au.preload = "none"; au.style.flex = "1"; var load = el("button", "btn", "Load part " + (i + 1) + " (" + f.seconds + "s)");
        load.onclick = async function () { load.disabled = true; var r = await api("/recordings/" + id + "?n=" + (i + 1)); if (!r.url) { load.textContent = "Not available"; return; } au.src = r.url; load.remove(); au.play().catch(function () {}); }; row.append(load, au); rc.appendChild(row); });
      rc.appendChild(el("p", "note", d.call.note)); view.appendChild(rc);
    }
    var c = el("div", "card"); c.style.marginTop = "14px"; var box = el("div", "msgs");
    d.messages.forEach(function (m) { var b = el("div", "m " + m.role, m.text); b.dir = "auto"; b.appendChild(el("small", "", (m.role === "mira" ? "Mira" : "Visitor") + (m.voice ? " ☎ voice" : "") + " · " + fmt(m.at))); box.appendChild(b); }); c.appendChild(box); view.appendChild(c);
  }
  async function leads(page, size, status, q) {
    page = page || 1; size = size || 25; status = status || ""; q = q || ""; view.textContent = ""; head("Leads", "People who asked your sales team to contact them.");
    var bar = el("div", "bar"), qi = el("input"); qi.placeholder = "Search name, phone, email…"; qi.value = q; var sel = el("select");
    [["", "All statuses"], ["new", "New"], ["contacted", "Contacted"], ["qualified", "Qualified"], ["closed", "Closed"]].forEach(function (o) { var x = el("option", "", o[1]); x.value = o[0]; if (o[0] === status) x.selected = true; sel.appendChild(x); });
    var go = el("button", "btn", "Filter"); go.onclick = function () { leads(1, size, sel.value, qi.value); }; qi.onkeydown = function (e) { if (e.key === "Enter") go.click(); };
    var exp = el("button", "btn f", "Export CSV"); exp.onclick = async function () { var r = await api("/leads?format=csv&status=" + encodeURIComponent(sel.value) + "&q=" + encodeURIComponent(qi.value), { raw: true }); var b = await r.blob(), a = el("a"); a.href = URL.createObjectURL(b); a.download = "leads.csv"; a.click(); };
    bar.append(qi, sel, go, el("div", "sp"), exp); view.appendChild(bar);
    var r = await api("/leads?page=" + page + "&size=" + size + "&status=" + status + "&q=" + encodeURIComponent(q)), c = el("div", "card"), t = el("table"), tr = el("tr");
    ["Created", "Name", "Phone", "Email", "Project", "Summary", "Status", "Note"].forEach(function (h) { tr.appendChild(el("th", "", h)); }); t.appendChild(tr);
    r.rows.forEach(function (l) {
      var x = el("tr"); [fmt(l.createdAt), l.name, l.phone, l.email || "—", l.project || "—", l.summary].forEach(function (v) { x.appendChild(el("td", "", v)); });
      var st = el("select"); ["new", "contacted", "qualified", "closed"].forEach(function (s) { var o = el("option", "", s); o.value = s; if (s === l.status) o.selected = true; st.appendChild(o); }); st.disabled = !canWrite(); st.onchange = function () { api("/leads/update", { method: "POST", body: { uuid: l.uuid, status: st.value } }); };
      var note = el("input"); note.value = l.note || ""; note.placeholder = "Add note"; note.disabled = !canWrite(); note.onchange = function () { api("/leads/update", { method: "POST", body: { uuid: l.uuid, note: note.value } }); };
      var a = el("td"); a.appendChild(st); var b = el("td"); b.appendChild(note); x.append(a, b); t.appendChild(x);
    });
    c.appendChild(t); if (!r.rows.length) c.appendChild(el("p", "note", "No leads yet.")); pager(c, r, function (p, s) { leads(p, s || size, status, q); }); view.appendChild(c);
  }
  async function projects() {
    head("Projects", "Project cards Mira built from your website. A fact your site does not state stays empty: Mira never invents it."); var list = await api("/projects"), g = el("div", "pc");
    list.forEach(function (p) { var c = el("div", "pj"); if (p.hero) { var i = el("img"); i.alt = ""; i.onerror = function () { var alt = (p.images || []).map(function (x) { return x.src || x.url || x; }).filter(function (u) { return typeof u === "string" && u !== p.hero; })[0]; if (alt && !i.dataset.tried) { i.dataset.tried = 1; i.src = alt; } else i.remove(); }; i.src = p.hero; c.appendChild(i); } var b = el("div"), en = p.loc.en || Object.values(p.loc)[0];
      b.append(el("b", "", en.name), el("div", "note", ((en.facts && en.facts.location) || p.cityKey || "—") + " · " + p.kinds.join(", ")), el("p", "", en.tagline || ""), el("div", "note", en.features.length + " features · " + en.units.length + " unit types · " + p.images.length + " photos · languages: " + Object.keys(p.loc).join(", "))); c.appendChild(b); g.appendChild(c); });
    view.appendChild(g); if (!list.length) view.appendChild(el("p", "note", "Nothing yet. Open Knowledge and learn your website."));
  }
  async function knowledge() {
    head("Knowledge", "Mira learns your website from its link: pages become a tree of titles, searchable passages, project cards and a media catalog."); var t = await api("/tenant"), c = el("div", "card"); c.appendChild(el("h3", "", "Your website"));
    var row = el("div", "bar"), u = el("input"); u.value = (t.site && t.site.url) || ""; u.placeholder = "https://www.your-company.com"; u.style.minWidth = "320px"; u.disabled = !canWrite(); var go = el("button", "btn f", "Save & learn my website"), msg = el("span", "note", t.knowledge ? "Last learned: " + fmt(t.knowledge.built_at) : "Not learned yet"); go.disabled = !canWrite();
    go.onclick = async function () {
      go.disabled = true; var s = await api("/tenant/update", { method: "POST", body: { siteUrl: u.value } }); if (s.error) { msg.textContent = s.error === "bad_url" ? "That address does not look right." : "Only the account owner can change this."; msg.className = "err"; go.disabled = false; return; }
      var j = await api("/ingest", { method: "POST" }); if (j.error) { msg.textContent = j.error === "already_running" ? "A scan is already running." : j.error === "subscription_inactive" ? "Your trial has ended." : "Could not start: " + j.error; msg.className = "err"; go.disabled = false; return; } msg.className = "note"; msg.textContent = "Starting…";
      var lc = el("div", "card live"), lh = el("h3", "", "Mira is reading your website"), lp = el("p", "note", "Starting…"), root = el("div", "gnode root"), ulg = el("ul", "grow"), seen = {}, nshown = 0;
      root.append(el("i", "dot"), el("b", "", hostOf(u.value)), el("span", "note", "  home of the tree")); lc.append(lh, lp, root, ulg); c.after(lc);
      function depthOf(p) { return Math.min(3, (p.split("?")[0].split("/").filter(Boolean).length)); }
      for (;;) { await new Promise(function (r) { setTimeout(r, 900); }); var st = await api("/jobs/" + j.job); var S = st.stats || {}, L = S.live || [];
        msg.textContent = st.status === "running" ? (S.phase === "rendering" ? "browser · " : "reading · ") + (st.pages || 0) + " pages" : st.status;
        var bi = 0, gap = Math.max(60, Math.min(200, 5000 / Math.max(1, L.length))); L.forEach(function (pg) { if (seen[pg.u]) return; seen[pg.u] = 1; var li = el("li", "gnode"), d = depthOf(pg.u); li.style.marginLeft = (d * 16) + "px"; li.style.animationDelay = Math.min(bi++ * gap, 6000) + "ms"; nshown++;
          li.append(el("i", "dot"), el("b", "", pg.t || pg.u), el("span", "path", "  " + (pg.u === "/" ? "home" : pg.u))); ulg.querySelectorAll(".fresh").forEach(function (x) { x.classList.remove("fresh"); }); li.classList.add("fresh"); ulg.appendChild(li); (function (dl) { setTimeout(function () { lc.scrollTop = lc.scrollHeight; }, dl + 60); })(parseInt(li.style.animationDelay, 10) || 0); });
        lp.textContent = S.phase === "rendering" ? "This website builds its pages with JavaScript, so Mira is opening it in a real browser. This can take a minute or two. " + (st.pages ? st.pages + " pages read so far." : "Starting the browser…") : S.phase === "building" ? "Read " + (st.pages || nshown) + " pages. Now building project cards and the search index…" : S.phase === "saving" && S.found ? "Found " + S.found.projects + " projects, " + S.found.passages + " passages and " + S.found.images + " photos. Saving…" : st.status === "running" ? "Reading pages: " + (st.pages || nshown) + " so far" : "Done.";
        if (st.status !== "running") { if (st.status === "failed") { msg.textContent = "Could not learn this website"; msg.className = "err"; lp.textContent = st.error; lp.className = "err"; } else { msg.className = "okc"; lh.textContent = "Mira has learned your website"; var ST = st.stats || {}; if (ST.pages && (ST.thinPages >= Math.max(3, ST.pages * 0.25) || (!ST.projects && ST.passages < 30))) { var wn = el("p", "err", "Mira could read only part of this website: " + (ST.thinPages || 0) + " of " + ST.pages + " pages are built with JavaScript, so their text is not in the page itself. Mira learned what she could. Full support for these sites is being added."); lc.appendChild(wn); } lp.textContent = "Done: " + (st.stats ? st.stats.pages + " pages, " + st.stats.projects + " projects, " + st.stats.passages + " passages, " + st.stats.images + " photos." : ""); } break; } }
      go.disabled = false; if (msg.className === "okc") setTimeout(function () { render(); }, 4500);
    };
    function hostOf(x) { try { return new URL(x).host; } catch (e) { return x; } }
    row.append(u, go, msg); c.appendChild(row); c.appendChild(el("p", "note", (t.state === "trialing" ? "Trial accounts scan up to 40 pages. " : "Your plan scans up to 200 pages. ") + "Mira only reads pages your robots.txt allows, on your own domain."));
    if (t.knowledge) c.appendChild(kpis([["Pages", t.knowledge.stats.pages], ["Projects", t.knowledge.stats.projects], ["Passages", t.knowledge.stats.passages], ["Photos", t.knowledge.stats.images], ["Brochures", t.knowledge.stats.brochures]]));
    view.appendChild(c); var k = await api("/knowledge"); if (!k.tree) return;
    var tc = el("div", "card"); tc.appendChild(el("h3", "", "Site tree (titles only: what Mira scans first)")); var ul = el("ul", "tree");
    k.tree.filter(function (p) { return p.lang === "en" || k.site.langs.length === 1; }).forEach(function (p) { var li = el("li"); li.append(el("b", "", p.title || p.url), el("span", "", "  [" + p.kind + (p.project ? " · " + p.project : "") + "]")); var u2 = el("ul", "tree"); p.headings.slice(0, 10).forEach(function (h) { u2.appendChild(el("li", "", "H" + h.level + " " + h.text)); }); li.appendChild(u2); ul.appendChild(li); });
    tc.appendChild(ul); view.appendChild(tc);
  }
  async function security() {
    head("Security", "Who used Mira on your website, and who was stopped. An address that sends too many requests is blocked automatically. You can also block or unblock any address."); var d = await api("/security");
    var autos = d.events.filter(function (e) { return e.kind === "auto_block" && Date.parse(e.at) > Date.now() - 86400e3; }).length;
    view.appendChild(kpis([["Events, last 24h", d.events24h], ["Addresses blocked now", d.blocked.length], ["Automatic blocks, 24h", autos]]));
    var how = el("div", "card"); how.appendChild(el("h3", "", "How Mira protects your website and your Gemini key")); var ul = el("ul", "tree");
    ["Only the websites you list in the Widget tab can use Mira.", "Each visitor address is limited: no more than 15 requests every 10 seconds, 40 messages per 10 minutes and 400 per day. Voice calls: 10 starts per 10 minutes and 15 per day.", "Eight limit violations in 10 minutes block the address: 1 hour the first time, 24 hours if it repeats.", "Your daily message cap and daily voice minutes (Widget and Voice tabs) stop any bill running away.", "The Gemini key lives only on the server. Visitors get a one-use voice pass that expires in minutes."].forEach(function (t) { ul.appendChild(el("li", "", t)); });
    how.appendChild(ul); view.appendChild(how);
    var tn = await api("/tenant"), sv = Object.assign({ chatPer10: 40, chatPerDay: 400, voicePerDay: 15, pow: true, emailAlerts: true }, (tn.keys.settings && tn.keys.settings.security) || {});
    var cs = el("div", "card"); cs.appendChild(el("h3", "", "Your limits")); var g2 = el("div", "split"), l2 = el("div"), r2 = el("div");
    var i1 = el("input"), i2 = el("input"), i3 = el("input"); [i1, i2, i3].forEach(function (x) { x.type = "number"; }); i1.value = sv.chatPer10; i2.value = sv.chatPerDay; i3.value = sv.voicePerDay;
    var k1 = el("input"), k2 = el("input"); k1.type = k2.type = "checkbox"; k1.checked = sv.emailAlerts; k2.checked = sv.pow; var w1 = el("label", "", " Email me when an address is blocked"), w2 = el("label", "", " Ask voice callers to solve a tiny puzzle first (stops scripts, invisible to people)"); w1.prepend(k1); w2.prepend(k2); w1.style.display = w2.style.display = "block"; w1.style.margin = w2.style.margin = "8px 0";
    l2.append(field("Messages per visitor address, per 10 minutes (10 to 200)", i1), field("Messages per visitor address, per day (50 to 5000)", i2)); r2.append(field("Voice calls per visitor address, per day (2 to 100)", i3), w1, w2); g2.append(l2, r2); cs.appendChild(g2);
    var sb = el("button", "btn f", "Save limits"), sm = el("span", "note"); sm.style.marginInlineStart = "12px"; [i1, i2, i3, k1, k2, sb].forEach(function (x) { x.disabled = !isOwner() || !canWrite(); });
    sb.onclick = async function () { var r = await api("/tenant/update", { method: "POST", body: { security: { chatPer10: +i1.value, chatPerDay: +i2.value, voicePerDay: +i3.value, emailAlerts: k1.checked, pow: k2.checked } } }); sm.className = r.ok ? "okc" : "err"; sm.textContent = r.ok ? "Saved." : "Could not save."; };
    cs.append(sb, sm); view.appendChild(cs);
    var cb = el("div", "card"); cb.appendChild(el("h3", "", "Blocked addresses"));
    cb.appendChild(d.blocked.length ? table(["Address", "Why", "Since", "Until", ""], d.blocked.map(function (b) { var u = el("button", "btn", "Unblock"); u.disabled = !isOwner(); u.onclick = async function () { u.disabled = true; await api("/security/unblock", { method: "POST", body: { id: b.id } }); render(); }; return { cells: [b.ip, b.reason, fmt(b.created_at), b.until ? fmt(b.until) : "until you remove it", u] }; })) : el("p", "note", "No blocked addresses."));
    var f = el("div", "bar"); f.style.marginTop = "14px"; var ip = el("input"); ip.placeholder = "Address to block, e.g. 41.45.10.20"; var dur = el("select"); [["1", "1 hour"], ["24", "24 hours"], ["168", "7 days"], ["0", "Until I remove it"]].forEach(function (o) { var x = el("option", "", o[1]); x.value = o[0]; dur.appendChild(x); }); dur.value = "24"; var go = el("button", "btn f", "Block"), m = el("span", "note"); [ip, dur, go].forEach(function (x) { x.disabled = !isOwner() || !canWrite(); });
    go.onclick = async function () { var r = await api("/security/block", { method: "POST", body: { ip: ip.value, hours: +dur.value } }); if (r.error) { m.className = "err"; m.textContent = r.error === "bad_ip" ? "That does not look like an address." : "Could not block: " + r.error; return; } render(); };
    f.append(ip, dur, go, m); cb.appendChild(f); view.appendChild(cb);
    var ce = el("div", "card"); ce.appendChild(el("h3", "", "Recent events (kept 30 days)"));
    ce.appendChild(d.events.length ? table(["When", "Address", "What happened", "Detail", ""], d.events.slice(0, 100).map(function (e) { var b = el("button", "btn", "Block 24h"); b.disabled = !isOwner() || e.kind === "unblock"; b.onclick = async function () { b.disabled = true; await api("/security/block", { method: "POST", body: { ip: e.ip, hours: 24 } }); render(); }; var dt = e.detail && Object.keys(e.detail).length ? Object.keys(e.detail).map(function (k) { return k + ": " + e.detail[k]; }).join(", ") : ""; return { cells: [fmt(e.at), e.ip, KIND[e.kind] || e.kind, dt, b] }; })) : el("p", "note", "Nothing suspicious so far."));
    view.appendChild(ce);
  }
  async function missed(page, size) {
    page = page || 1; size = size || 25; view.textContent = ""; head("Missed questions", "Questions your website could not answer. Add the answer to your website and Mira will find it next time."); var r = await api("/missed?page=" + page + "&size=" + size), c = el("div", "card");
    c.appendChild(table(["When", "Question", "Lang", "Project"], r.rows.map(function (m) { return { cells: [fmt(m.at), m.q, m.lang, m.project || ""] }; }))); if (!r.rows.length) c.appendChild(el("p", "note", "Nothing missed so far.")); pager(c, r, function (p, s) { missed(p, s || size); }); view.appendChild(c);
  }
  async function team() {
    head("Team", "Your account includes you and one invited user. More users need a paid seat."); var t = await api("/team"); view.appendChild(kpis([["Seats used", t.seats.used + " / " + t.seats.allowed]]));
    var c = el("div", "card"); c.appendChild(el("h3", "", "Members")); c.appendChild(table(["Email", "Name", "Role", "Since"], t.members.map(function (m) { return { cells: [m.email, m.name, m.role, fmt(m.since)] }; }))); view.appendChild(c);
    var ci = el("div", "card"); ci.appendChild(el("h3", "", "Invitations")); ci.appendChild(t.invitations.length ? table(["Email", "Expires", ""], t.invitations.map(function (i) { var b = el("button", "btn d", "Revoke"); b.disabled = !isOwner(); b.onclick = async function () { await api("/team/revoke", { method: "POST", body: { id: i.id } }); render(); }; return { cells: [i.email, fmt(i.expires_at), b] }; })) : el("p", "note", "No pending invitations."));
    var f = el("div", "bar"); f.style.marginTop = "14px"; var em = el("input"); em.type = "email"; em.placeholder = "teammate@company.com"; var inv = el("button", "btn f", "Send invitation"), m = el("span", "note"); inv.disabled = !isOwner() || !canWrite();
    inv.onclick = async function () { m.className = "note"; m.textContent = "Sending…"; var r = await api("/team/invite", { method: "POST", body: { email: em.value } }); if (r.error) { m.className = "err"; m.textContent = r.error === "seat_limit" ? "No free seat left. Extra users need a paid seat (coming soon)." : r.error === "owner_only" ? "Only the owner can invite." : "Could not invite: " + r.error; return; }
      m.className = "okc"; m.textContent = r.emailed ? "Invitation emailed." : "Invitation created. Email could not be sent: copy this link and send it yourself: " + r.link; em.value = ""; setTimeout(render, r.emailed ? 600 : 20000); };
    f.append(em, inv, m); ci.appendChild(f); view.appendChild(ci);
  }
  async function voice() {
    head("Voice", "Premium voice calls use YOUR Google Gemini key, so Google bills you directly and you control the cost. The key stays on the server and is never shown again."); var sc = await api("/secrets"), t = await api("/tenant");
    var c = el("div", "card"); c.appendChild(el("h3", "", "Get your Gemini API key"));
    var ol = el("ol", "steps"); var s1 = el("li"); s1.append(document.createTextNode("Open ")); var a = el("a", "", "Google AI Studio → API keys"); a.href = "https://aistudio.google.com/apikey"; a.target = "_blank"; a.rel = "noopener"; s1.appendChild(a); ol.appendChild(s1);
    ["Create an API key for a project (use a project that has billing enabled for voice).", "Set a budget or spending limit in your Google account so costs stay under control.", "Paste the key below, press Save, then Test."].forEach(function (x) { ol.appendChild(el("li", "", x)); }); c.appendChild(ol);
    var status = el("p", sc.gemini.set ? "okc" : "note", sc.gemini.set ? "A key is saved (ends with " + sc.gemini.last4 + ")." : "No key saved yet."); var inp = el("input"); inp.type = "password"; inp.autocomplete = "off"; inp.placeholder = "Paste your Gemini API key"; inp.style.cssText = "width:100%;max-width:520px;display:block;margin:10px 0"; inp.disabled = !isOwner() || !canWrite();
    var msg = el("p", "note"), row = el("div", "bar"), save = el("button", "btn f", "Save key"), test = el("button", "btn", "Test key"), rm = el("button", "btn d", "Remove key"); save.disabled = rm.disabled = inp.disabled;
    function refresh(s) { status.textContent = s.gemini.set ? "A key is saved (ends with " + s.gemini.last4 + ")." : "No key saved yet."; status.className = s.gemini.set ? "okc" : "note"; }
    save.onclick = async function () { if (!inp.value.trim()) return; var r = await api("/secret", { method: "POST", body: { name: "gemini_key", value: inp.value } }); inp.value = ""; if (r.error) { msg.className = "err"; msg.textContent = r.error === "bad_key_shape" ? "That does not look like an API key." : "Could not save: " + r.error; return; } msg.className = "okc"; msg.textContent = "Saved. Press Test key to check it."; refresh(await api("/secrets")); };
    test.onclick = async function () { msg.className = "note"; msg.textContent = "Asking Google…"; var r = await api("/secret/test", { method: "POST" }); if (r.ok) { msg.className = "okc"; msg.textContent = "Key works. " + (r.live.length ? "Live voice models available: " + r.live.join(", ") : "No live voice model is listed for this key yet.") ; } else { msg.className = "err"; msg.textContent = r.reason === "no_key" ? "Save a key first." : r.reason === "key_rejected" ? "Google rejected this key." : r.reason === "network" ? "Could not reach Google." : "Google answered with an error (" + r.status + ")."; } };
    rm.onclick = async function () { if (!confirm("Remove the saved key? Premium voice will stop until you add a key again.")) return; await api("/secret", { method: "POST", body: { name: "gemini_key", value: "" } }); msg.className = "note"; msg.textContent = "Key removed."; refresh(await api("/secrets")); };
    row.append(save, test, rm); c.append(status, inp, row, msg); view.appendChild(c);
    var vo = (t.keys.settings && t.keys.settings.voice) || {}, vm = el("div", "card"); vm.appendChild(el("h3", "", "Voice settings")); var mode = el("select"); [["auto", "Premium (Gemini Live) when a key is saved, otherwise browser voice"], ["browser", "Always browser voice (free, lower quality)"]].forEach(function (o) { var x = el("option", "", o[1]); x.value = o[0]; if ((vo.mode || "auto") === o[0]) x.selected = true; mode.appendChild(x); });
    var model = el("select"); [["", "Recommended (fastest, kept up to date by Mira Estate)"], ["gemini-2.5-flash-native-audio-preview-12-2025", "Older model (slower, needs more care)"]].forEach(function (o) { var x = el("option", "", o[1]); x.value = o[0]; if ((vo.model || "") === o[0]) x.selected = true; model.appendChild(x); }); var vc = el("select"); ["Aoede", "Kore", "Leda", "Zephyr", "Puck", "Charon", "Fenrir", "Orus"].forEach(function (n) { var x = el("option", "", n); x.value = n; if ((vo.voice || "Aoede") === n) x.selected = true; vc.appendChild(x); });
    var cap = el("input"); cap.type = "number"; cap.min = 1; cap.value = Math.round(t.keys.voice_seconds_cap / 60); var s3 = el("button", "btn f", "Save voice settings"), m3 = el("span", "note"); m3.style.marginInlineStart = "12px"; [mode, model, vc, cap, s3].forEach(function (x) { x.disabled = !isOwner() || !canWrite(); });
    s3.onclick = async function () { var r = await api("/tenant/update", { method: "POST", body: { voice: { mode: mode.value, model: model.value, voice: vc.value }, voiceSecondsCap: Math.max(1, +cap.value || 30) * 60 } }); m3.textContent = r.ok ? "Saved." : "Could not save."; m3.className = r.ok ? "okc" : "err"; };
    vm.append(field("Mode", mode), field("Live model", model), field("Mira's voice", vc), field("Daily voice minutes allowed (calls stop when reached)", cap), s3, m3, el("p", "note", "Used today: " + mins(t.usage.voice_seconds) + " min. These minutes are measured by Mira Estate; the real charge is on your Google account, so check usage there.")); view.appendChild(vm);
  }
  async function widget() {
    head("Widget", "Install Mira on your website with one line, and choose where she may appear."); var t = await api("/tenant"), c = el("div", "card"); c.appendChild(el("h3", "", "Install")); c.appendChild(el("p", "note", "Paste this line before the closing body tag on every page of your website:"));
    c.appendChild(el("pre", "", "<scr" + 'ipt src="' + L.widget + '" data-key="' + t.keys.public_key + '" data-api="' + L.pubApi + '" async></scr' + "ipt>")); view.appendChild(c);
    var pv = el("div", "card"); pv.appendChild(el("h3", "", "Live preview: your website with Mira on it")); var pnote = el("p", "note", "Checking your website…"); pv.appendChild(pnote); view.insertBefore(pv, c);
    api("/preview/check").then(function (pc) {
      if (pc.error) { pnote.className = "err"; pnote.textContent = "Could not prepare the preview."; return; }
      var tools = el("div", "bar"), bD = el("button", "btn f", "Desktop"), bM = el("button", "btn", "Phone"), bR = el("button", "btn", "Restart preview"), bV = el("button", "btn", pc.embeddable ? "Page looks wrong? Simplified view" : "Try the real website"), bO = el("a", "btn", "Open my website"); bO.href = pc.url || "#"; bO.target = "_blank"; bO.rel = "noopener"; if (!pc.url) bO.style.display = "none";
      tools.append(bD, bM, bR, bV, bO); var stage = el("div"); stage.style.cssText = "display:flex;justify-content:center;background:#0a0a0b;border:1px solid var(--ln);border-radius:10px;padding:10px;overflow:hidden";
      var fr = el("iframe"); fr.title = "Preview"; fr.style.cssText = "border:0;background:#fff;border-radius:6px;height:" + Math.max(520, Math.min(760, innerHeight - 250)) + "px;width:100%;transition:width .25s"; fr.setAttribute("allow", "microphone; autoplay");
      var mode = pc.embeddable ? "frame" : "mock";
      function load() { var h = new URLSearchParams({ k: pc.key, a: L.pubApi, s: L.widget, u: pc.url || "", m: mode, n: pc.name || "Your website", r: pc.reason, i: (pc.images || []).join("|") }); fr.src = "preview.html#" + h.toString(); }
      bV.onclick = function () { mode = mode === "frame" ? "mock" : "frame"; bV.textContent = mode === "frame" ? "Page looks wrong? Simplified view" : "Try the real website"; fr.src = "about:blank"; setTimeout(load, 80); };
      bR.onclick = function () { fr.src = "about:blank"; setTimeout(load, 80); };
      bD.onclick = function () { fr.style.width = "100%"; bD.className = "btn f"; bM.className = "btn"; }; bM.onclick = function () { fr.style.width = "390px"; bM.className = "btn f"; bD.className = "btn"; };
      stage.appendChild(fr); pnote.className = "note";
      pnote.textContent = pc.reason === "no_site" ? "Add your website in the Knowledge tab to see the preview." : pc.embeddable ? "This is your real website. Click Mira at the bottom corner and try her, by voice or chat. Calls here count in your usage like any other." : pc.reason === "blocked_by_site" ? "Your website does not allow being shown inside another page, so this is a simplified view. Mira works the same on the real site." : "Could not open your website for the preview (" + pc.reason + "), so this is a simplified view.";
      pv.append(tools, stage); load();
    }).catch(function () { });
    var s = el("div", "card"); s.appendChild(el("h3", "", "Settings")); var f = el("div", "split"), l = el("div"), r = el("div"); var acc = el("input"); acc.value = (t.keys.theme && t.keys.theme.accent) || "#c9a96a"; var cap = el("input"); cap.type = "number"; cap.value = t.keys.daily_message_cap;
    var org = el("textarea"); org.rows = 4; org.value = (t.keys.allowed_origins || []).join("\n"); var nm = el("input"); nm.value = t.name; [acc, cap, org, nm].forEach(function (x) { x.disabled = !isOwner() || !canWrite(); });
    l.append(field("Company name (shown in the chat header)", nm), field("Accent color", acc)); r.append(field("Daily message cap (protects you from bots)", cap), field("Websites where Mira may appear (one per line, e.g. https://www.your-company.com). Mira only answers on these. To test with an HTML file opened from your computer, add the word null on its own line (remove it before launch). On localhost add e.g. http://localhost:8000.", org)); f.append(l, r); s.appendChild(f);
    var save = el("button", "btn f", "Save"), msg = el("span", "note"); msg.style.marginInlineStart = "12px"; save.disabled = !isOwner() || !canWrite();
    save.onclick = async function () { var res = await api("/tenant/update", { method: "POST", body: { name: nm.value, theme: { accent: acc.value }, dailyCap: +cap.value, allowedOrigins: org.value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean) } }); msg.textContent = res.ok ? "Saved." : "Could not save (" + (res.error || "error") + ")."; msg.className = res.ok ? "okc" : "err"; };
    s.append(save, msg); view.appendChild(s);
  }
  async function usage() {
    head("Usage", "What your website used. Voice minutes are measured by Mira Estate; the real charge for voice is on your own Google account."); var s = await api("/stats"), t = await api("/tenant");
    view.appendChild(kpis([["Messages today", t.usage.messages], ["Voice minutes today", mins(t.usage.voice_seconds)], ["Pages learned today", t.usage.crawl_pages]]));
    var c = el("div", "card"); c.appendChild(el("h3", "", "Last 30 days")); c.appendChild(s.usage.length ? table(["Day", "Messages", "Voice minutes", "Pages learned"], s.usage.map(function (u) { return { cells: [u.day, u.messages, mins(u.voice_seconds), u.crawl_pages] }; })) : el("p", "note", "No usage yet.")); view.appendChild(c);
  }
  async function account() {
    head("Account", "Your login."); var c = el("div", "card"); c.append(el("p", "", "Signed in as " + S.me.user.email)); var out = el("button", "btn", "Sign out"); out.onclick = async function () { await sb.auth.signOut(); S.me = null; showAuth(); }; c.appendChild(out); view.appendChild(c);
    var p = el("div", "card"); p.appendChild(el("h3", "", "Change password")); var pw = el("input"); pw.type = "password"; pw.placeholder = "New password (10+ characters)"; var go = el("button", "btn f", "Change password"), m = el("span", "note"); m.style.marginInlineStart = "12px";
    go.onclick = async function () { var r = await sb.auth.updateUser({ password: pw.value }); m.className = r.error ? "err" : "okc"; m.textContent = r.error ? r.error.message : "Password changed."; pw.value = ""; }; p.append(pw, go, m); view.appendChild(p);
  }
  async function admin() {
    head("Admin", "All customers. Keys are never shown: only whether one is set."); var list = await api("/admin/tenants", { noTenant: true }); if (list.error) { view.appendChild(el("p", "err", "Not allowed.")); return; }
    var pa = await api("/admin/analytics?days=30", { noTenant: true });
    if (!pa.error) {
      var pt = pa.totals; var ph = el("h3", "", "Platform, last 30 days"); view.appendChild(ph);
      view.appendChild(kpis([["Customers", pt.tenants], ["New customers", pt.new_tenants], ["Customers with Gemini key", pt.with_key], ["Active customers", pt.active_tenants], ["Conversations", pt.conversations], ["Leads", pt.leads], ["Voice minutes", Math.round(pt.voice_seconds / 60)], ["Pages learned", pt.pages_learned], ["Security events", pt.blocked_events], ["Automatic blocks", pt.auto_blocks]]));
      var pc = el("div", "card"); pc.appendChild(el("h3", "", "Signups and conversations per day")); var pl = el("div", "lg"), a1 = el("span"), a1b = el("b"); a1b.style.background = "var(--a)"; a1.append(a1b, document.createTextNode("Conversations")); var a2 = el("span"), a2b = el("b"); a2b.style.background = "var(--ok)"; a2.append(a2b, document.createTextNode("Signups")); pl.append(a1, a2); pc.appendChild(pl); pc.appendChild(colChart(pa.daily, [{ k: "conversations", name: "conversations" }, { k: "signups", cls: "b2", name: "signups" }], dd)); view.appendChild(pc);
      var ps = el("div", "split"), pt1 = el("div", "card"); pt1.appendChild(el("h3", "", "Customers by state")); pt1.appendChild(hbars(pairs(pa.states))); var pt2 = el("div", "card"); pt2.appendChild(el("h3", "", "Busiest customers")); pt2.appendChild(table(["Customer", "Chats", "Leads", "Voice min"], pa.top.filter(function (x) { return x.conversations > 0; }).map(function (x) { return { cells: [x.name, x.conversations, x.leads, Math.round(x.voice_minutes)] }; }))); ps.append(pt1, pt2); view.appendChild(ps);
      view.appendChild(el("h3", "", "Customers"));
    }
    var active = list.filter(function (x) { return x.state === "active"; }).length, trial = list.filter(function (x) { return x.state === "trialing"; }).length;
    view.appendChild(kpis([["Customers", list.length], ["Active", active], ["In trial", trial], ["Expired", list.filter(function (x) { return x.state === "expired"; }).length]]));
    var c = el("div", "card"), t = el("table"), tr = el("tr"); ["Customer", "Owner", "State", "Trial ends", "Users", "Week usage", "Key", "Leads", "Actions"].forEach(function (h) { tr.appendChild(el("th", "", h)); }); t.appendChild(tr);
    list.forEach(function (x) {
      var r = el("tr"); [x.name, x.owner, x.state + (x.tenantStatus === "suspended" ? " (suspended)" : ""), x.state === "trialing" || x.state === "expired" ? fmt(x.trialEndsAt) : "—", x.members + "/" + x.seats, x.week.messages + " msg · " + mins(x.week.voiceSeconds) + " min · " + x.week.pages + " pages", x.keySet ? "set" : "—", x.leads].forEach(function (v) { r.appendChild(el("td", "", v)); });
      var a = el("td"); [["extend_trial", "+24h trial"], ["activate", "Activate"], [x.tenantStatus === "suspended" ? "unsuspend" : "suspend", x.tenantStatus === "suspended" ? "Unsuspend" : "Suspend"]].forEach(function (ac) { var b = el("button", "btn" + (ac[0] === "suspend" ? " d" : ""), ac[1]); b.style.margin = "0 4px 4px 0"; b.onclick = async function () { if (!confirm(ac[1] + " for " + x.name + "?")) return; await api("/admin/action", { method: "POST", noTenant: true, body: { tenant_id: x.id, action: ac[0] } }); render(); }; a.appendChild(b); }); r.appendChild(a); t.appendChild(r);
    }); c.appendChild(t); view.appendChild(c);
    var au = await api("/admin/audit", { noTenant: true }), ca = el("div", "card"); ca.appendChild(el("h3", "", "Audit log (latest 200)")); ca.appendChild(table(["When", "Customer", "Role", "Action", "Detail"], au.map(function (a) { return { cells: [fmt(a.at), a.customer || "—", a.actor_role, a.action, a.detail && Object.keys(a.detail).length ? JSON.stringify(a.detail) : ""] }; }))); view.appendChild(ca);
  }
  var VIEWS = { overview: overview, analytics: analytics, interactions: function () { return interactions(); }, leads: function () { return leads(); }, projects: projects, knowledge: knowledge, missed: function () { return missed(); }, security: security, team: team, voice: voice, widget: widget, usage: usage, account: account, admin: admin };
  function render() { if (!S.me) return; RID++; view.textContent = ""; var p = Promise.resolve(VIEWS[S.tab]()); p.then(function () { Guide.onRender(); }, function () { }); p.catch(function (e) { if (e.message !== "signed_out") view.appendChild(el("p", "err", "Something went wrong: " + e.message)); }); }

  // ---------- setup guide (first visit: learn -> review -> voice key -> widget). State per user+workspace in this browser. ----------
  var Guide = (function () {
    var STEPS = [
      { id: "welcome", tab: "overview", center: true, k: "Welcome", title: "Let's put Mira to work on your website", body: "Four short steps, about five minutes. I'll take you to each screen and show you exactly where to click. You can skip this guide at any time and open it again from the Setup guide button at the top." },
      { id: "learn", tab: "knowledge", k: "Step 1 of 4", title: "Let Mira learn your website", body: "Type your website address and press “Save & learn my website”. Mira reads your pages and builds your projects, photos and brochures. Wait until you see “Mira has learned your website”, then press Next.", target: 'input[placeholder="https://www.your-company.com"]', done: function (s) { return s.learned; }, okText: "Done: Mira has learned your website.", todo: "Not done yet: add your address and press the gold button." },
      { id: "review", tab: "projects", k: "Step 2 of 4", title: "Check what Mira learned", body: "These are the project cards Mira built from your site: names, locations, features, unit types and photos. If something is missing here, it is missing on your website too, and Mira will not invent it. The full page tree is in Knowledge.", target: ".pc", done: function (s) { return s.projects > 0; }, okText: "Mira found your projects.", todo: "No project cards yet. Finish step 1 first, or learn your website again." },
      { id: "voice", tab: "voice", k: "Step 3 of 4 · optional", title: "Add your Google AI Studio key", body: "For live voice calls, open Google AI Studio, create an API key, paste it here, then press “Save key” and “Test key”. Google bills you directly, so you control the cost. No key? Mira still chats, and you can add it later.", target: 'input[type="password"]', done: function (s) { return s.key; }, okText: "Your key is saved.", todo: "No key yet. You can skip this step and come back later.", optional: true },
      { id: "widget", tab: "widget", k: "Step 4 of 4", title: "Put Mira on your website", body: "Try Mira in the live preview. Then, under Settings, list the websites where Mira may appear (for example https://www.your-company.com) and press Save. Finally copy the install line into your website before </body>, or send it to whoever manages your site.", target: "textarea", done: function (s) { return s.origins; }, okText: "Your website is allowed. Paste the install line and Mira goes live.", todo: "Add your website under “Websites where Mira may appear” and press Save." },
      { id: "done", tab: "overview", center: true, k: "All set", title: "Mira is ready ✨", body: "New chats, calls and leads will appear in Overview, Interactions and Leads. You can open this guide again at any time from the Setup guide button at the top." }
    ];
    var st = { learned: false, projects: 0, key: false, origins: false }, lastStep = -1, pan = null, dim = null, spot = null, btn = null, open = false;
    function key() { return "mira-guide:" + (S.me && S.me.user && S.me.user.id) + ":" + S.tid; }
    function load() { try { return JSON.parse(localStorage.getItem(key())) || {}; } catch (e) { return {}; } }
    function save(o) { try { var c = load(); for (var k in o) c[k] = o[k]; localStorage.setItem(key(), JSON.stringify(c)); } catch (e) { } }
    var TASKS = STEPS.slice(1, 5);
    function doneCount() { return TASKS.filter(function (x) { return x.done(st); }).length; }
    async function refresh() {
      try { var t = await api("/tenant"); st.learned = !!t.knowledge; st.projects = (t.knowledge && t.knowledge.stats && t.knowledge.stats.projects) || 0; st.origins = !!(t.keys && (t.keys.allowed_origins || []).some(function (o) { return o && o !== "null" && !/localhost|127\.0\.0\.1/.test(o); })); } catch (e) { }
      try { var sc = await api("/secrets"); st.key = !!(sc && sc.gemini && sc.gemini.set); } catch (e) { }
      paintBtn(); if (open) paint();
    }
    function paintBtn() { if (!btn) return; var n = doneCount(); btn.innerHTML = ""; var i = el("i", "", n >= 4 ? "✓" : "✦"); btn.append(i, document.createTextNode(" Setup guide "), el("b", "", n + "/4")); btn.classList.toggle("pulse", !open && TASKS.some(function (x) { return !x.optional && !x.done(st); })); }
    function topButton(top) { btn = el("button", "g-btn"); btn.title = "Open the step-by-step setup guide"; btn.onclick = function () { start(true); }; paintBtn(); return btn; }
    function clearSpot() { if (spot) spot.classList.remove("g-spot"); spot = null; }
    function close() { open = false; lastStep = -1; clearSpot(); if (pan) pan.remove(); if (dim) dim.remove(); pan = dim = null; paintBtn(); }
    function go(i) {
      i = Math.max(0, Math.min(STEPS.length - 1, i)); save({ step: i }); var s = STEPS[i];
      if (S.tab !== s.tab) { S.tab = s.tab; shell(); render(); } else { paint(); after(); }
    }
    function cur() { var i = load().step; return typeof i === "number" ? i : 0; }
    function paint() {
      if (pan) pan.remove(); if (dim) dim.remove(); dim = null; var i = cur(), s = STEPS[i];
      if (s.center) { dim = el("div", "g-dim"); dim.onclick = function () { }; document.body.appendChild(dim); }
      pan = el("div", "g-pan" + (s.center ? " center" : "") + (lastStep === i ? " still" : "")); if (s.center && lastStep === i) dim.classList.add("still"); lastStep = i; pan.setAttribute("role", "dialog"); pan.setAttribute("aria-label", "Setup guide");
      var k = el("div", "g-k"), x = el("button", "g-x", "×"); x.title = "Close the guide (open it again from Setup guide)"; x.setAttribute("aria-label", "Close guide"); x.onclick = skip; k.append(el("span", "", s.k), x); pan.appendChild(k);
      var dots = el("div", "g-dots"); TASKS.forEach(function (t, j) { var d = el("span", (t.done(st) ? "ok" : "") + (j + 1 === i ? " cur" : "")); d.title = t.title; d.onclick = function () { go(j + 1); }; dots.appendChild(d); }); pan.appendChild(dots);
      pan.append(el("h2", "", s.title), el("p", "", s.body));
      if (s.id === "welcome" || s.id === "done") { var ul = el("ul", "g-list"); TASKS.forEach(function (t) { var li = el("li", t.done(st) ? "ok" : ""); li.append(el("i", "", t.done(st) ? "✓" : String(TASKS.indexOf(t) + 1)), el("span", "", t.title + (t.optional ? " (optional)" : ""))); ul.appendChild(li); }); pan.appendChild(ul); }
      else if (s.done) pan.appendChild(el("div", "g-st " + (s.done(st) ? "ok" : "todo"), (s.done(st) ? "✓ " : "") + (s.done(st) ? s.okText : s.todo)));
      var row = el("div", "g-row");
      if (s.id !== "done") { var sk = el("button", "g-skip", s.id === "welcome" ? "Skip, I'll explore myself" : "Skip guide"); sk.onclick = skip; row.appendChild(sk); }
      row.appendChild(el("div", "sp"));
      if (i > 0 && s.id !== "done") { var bk = el("button", "btn", "Back"); bk.onclick = function () { go(i - 1); }; row.appendChild(bk); }
      var nx = el("button", "btn f", s.id === "welcome" ? "Start" : s.id === "done" ? "Finish" : s.optional && !s.done(st) ? "Skip this step →" : "Next →");
      nx.onclick = function () { if (s.id === "done") { save({ off: true, finished: true }); close(); return; } go(i + 1); }; row.appendChild(nx); pan.appendChild(row);
      document.body.appendChild(pan); setTimeout(function () { try { nx.focus({ preventScroll: true }); } catch (e) { } }, 50);
    }
    function after() {
      if (!open) return; var s = STEPS[cur()]; clearSpot(); if (!s.target || S.tab !== s.tab) return; var my = RID, tries = 0;
      (function find() { if (!open || my !== RID) return; var t = view && view.querySelector(s.target); if (t) { spot = t; t.classList.add("g-spot"); t.scrollIntoView({ block: "center", behavior: "smooth" }); [900, 2200].forEach(function (ms) { setTimeout(function () { if (spot !== t || !open) return; var r = t.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 40) t.scrollIntoView({ block: "center", behavior: "smooth" }); }, ms); }); return; } if (tries++ < 30) setTimeout(find, 150); })();
    }
    function skip() { save({ off: true }); close(); }
    function start(manual) {
      var c = load(); if (manual) { var first = 1 + TASKS.findIndex(function (t) { return !t.done(st); }); save({ off: false, finished: false, step: c.finished || first < 1 ? 0 : (c.step && c.step < STEPS.length - 1 ? c.step : first) }); }
      open = true; var s = STEPS[cur()]; if (S.tab !== s.tab) { S.tab = s.tab; shell(); render(); } else { paint(); after(); } paintBtn();
    }
    async function boot() {
      await refresh(); var c = load();
      if (c.off || c.finished) return;
      if (doneCount() >= 4 && c.step === undefined) return; // existing customer already set up: do not interrupt
      start(false);
    }
    function onRender() { if (open) { paint(); after(); } if (open || doneCount() < 4) refresh(); }
    function onTab(tab) { if (!open) return; var i = cur(), s = STEPS[i]; if (s.tab !== tab) { var j = STEPS.findIndex(function (x, n) { return n > 0 && x.tab === tab; }); if (j > 0) save({ step: j }); else { close(); } } }
    return { topButton: topButton, boot: boot, onRender: onRender, onTab: onTab };
  })();

  // ---------- boot ----------
  async function boot() {
    var ses = (await sb.auth.getSession()).data.session; if (!ses) { showAuth(); return; }
    var me = await api("/me", { noTenant: true }); if (me.error) { showAuth("Could not load your account."); return; } S.me = me;
    var invTok = sessionStorage.getItem("mira-invite");
    if (invTok) { var ar = await api("/accept-invite", { method: "POST", noTenant: true, body: { token: invTok } }); sessionStorage.removeItem("mira-invite"); history.replaceState(null, "", location.pathname); if (!ar.error) { S.me = await api("/me", { noTenant: true }); S.tid = ar.tenant; } }
    if (!S.me.tenants.length) { showOnboarding(); return; }
    var saved = localStorage.getItem("mira-tid"); S.tid = (S.tid && S.me.tenants.some(function (t) { return t.id === S.tid; })) ? S.tid : (S.me.tenants.some(function (t) { return t.id === saved; }) ? saved : S.me.tenants[0].id);
    shell(); render(); setInterval(banner, 60000); Guide.boot();
  }
  sb.auth.onAuthStateChange(function (ev) { if (ev === "PASSWORD_RECOVERY") showReset(); });
  boot();
})();
