/* Mira Estate landing page: scroll progress, reveals, parallax artifacts, drawing blueprint, sticky story, animated chat, calculator, particles. No libraries, no tracking. */
(function () {
  "use strict";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  // --- headline: split into words that rise
  $$("[data-split]").forEach(function (h) {
    var words = h.textContent.trim().split(/\s+/); h.textContent = "";
    var gold = +h.getAttribute("data-gold") || 0;
    words.forEach(function (w, i) { var s = document.createElement("span"); s.className = "w"; var n = document.createElement("i"); n.textContent = w; if (i >= words.length - gold) n.className = "gold"; n.style.transitionDelay = (0.08 * i) + "s"; s.appendChild(n); h.appendChild(s); h.appendChild(document.createTextNode(" ")); });
    setTimeout(function () { h.classList.add("in"); }, 150);
  });

  // --- reveal on scroll
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { threshold: .15, rootMargin: "0px 0px -6% 0px" }) : null;
  $$(".reveal, .ticks2 li").forEach(function (el) { if (io) io.observe(el); else el.classList.add("in"); });

  // --- header + progress + parallax artifacts + blueprint drawing (one rAF loop on scroll)
  var header = $("header"), bar = $("#progress"), arts = $$(".art"), bp = $$("#blueprint .bp-draw path, #blueprint .bp-draw circle"), bpEl = $("#blueprint"), rows = $$(".gal-row"), ticking = false, mx = 0, my = 0;
  function frame() {
    ticking = false; var y = window.scrollY, h = document.documentElement.scrollHeight - innerHeight;
    if (bar) bar.style.transform = "scaleX(" + (h > 0 ? y / h : 0) + ")"; if (header) header.classList.toggle("scrolled", y > 30);
    if (!reduce) {
      arts.forEach(function (a) { var sp = parseFloat(a.getAttribute("data-speed")) || .2, rot = parseFloat(a.getAttribute("data-rot")) || 0; a.style.transform = "translate3d(" + (mx * sp * 30) + "px," + (-y * sp + my * sp * 30) + "px,0) rotate(" + (y * rot) + "deg)"; });
      rows.forEach(function (r) { var rect = r.getBoundingClientRect(), p = (innerHeight - rect.top) / (innerHeight + rect.height), dir = +r.getAttribute("data-dir") || 1; r.style.transform = "translateX(" + (dir * (p - .5) * 420 - (dir > 0 ? 200 : 0)) + "px)"; });
    }
    if (bpEl) { var r = bpEl.getBoundingClientRect(), p = clamp((innerHeight * .85 - r.top) / (innerHeight * .7), 0, 1); bp.forEach(function (el, i) { var s = clamp(p * (bp.length + 1) - i, 0, 1); el.style.strokeDashoffset = reduce ? 0 : 1 - s; }); }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  addEventListener("scroll", onScroll, { passive: true }); addEventListener("resize", onScroll); frame();
  addEventListener("mousemove", function (e) { mx = (e.clientX / innerWidth - .5); my = (e.clientY / innerHeight - .5); onScroll(); });

  // --- tilt + glow on cards, magnetic buttons
  $$(".tilt").forEach(function (el) {
    el.addEventListener("mousemove", function (e) { if (reduce) return; var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; el.style.setProperty("--mx", (x * 100) + "%"); el.style.setProperty("--my", (y * 100) + "%"); if (el.id === "heroDevice" || el.classList.contains("bcard")) el.style.transform = "perspective(900px) rotateY(" + ((x - .5) * 8) + "deg) rotateX(" + ((.5 - y) * 8) + "deg)"; });
    el.addEventListener("mouseleave", function () { el.style.transform = ""; });
  });
  $$(".magnetic").forEach(function (b) {
    b.addEventListener("mousemove", function (e) { if (reduce) return; var r = b.getBoundingClientRect(); b.style.transform = "translate(" + ((e.clientX - r.left - r.width / 2) * .18) + "px," + ((e.clientY - r.top - r.height / 2) * .28) + "px)"; });
    b.addEventListener("mouseleave", function () { b.style.transform = ""; });
  });

  // --- hero chat: a looping example conversation (English, then Arabic)
  var body = $("#heroChatBody"), chatTimer;
  var SCRIPTS = [
    [["a", "Concierge", "reading the request"], ["u", "I need a villa in New Cairo, 4 bedrooms"], ["a", "Concierge", "find_projects(villa, New Cairo)"], ["t", 900], ["l", "Aurelia Hills has villas set around a private central park. Would you like to see photos?"], ["a", "Curator", "show(photos, Aurelia Hills)"], ["card", "aurelia-hills-0-m.webp", "Aurelia Hills", "Villas · New Cairo"], ["u", "Yes please"], ["t", 800], ["l", "Here they are. Shall I arrange a call from our sales team?"], ["u", "Yes, my number is 0100…"], ["a", "Closer", "capture_lead(name, phone)"], ["a", "Closer", "✓ lead saved", 1], ["ok", "✓ Lead saved for the sales team"]],
    [["a", "Guardian", "origin allowed ✓", 1], ["u", "عايز شقة قريبة من البحر"], ["a", "Concierge", "language: Egyptian Arabic"], ["a", "Concierge", "find_projects(seaside)"], ["t", 900], ["l", "أهلاً بحضرتك! مارينا باي على الساحل الشمالي فيها بحيرة كريستالية وشاطئ خاص. تحب أوريك الصور؟", "rtl"], ["card", "marina-bay-0-m.webp", "Marina Bay", "الساحل الشمالي"], ["u", "ورّيني", "rtl"], ["a", "Curator", "show(photos, Marina Bay)"], ["ok", "✓ الصور على الشاشة"], ["a", "Analyst", "logged: seaside interest"]]
  ];
  var trace = $("#heroTrace");
  function traceLine(who, what, ok) { if (!trace) return; var d = document.createElement("div"); d.className = "tr-l" + (ok ? " ok" : ""); d.innerHTML = "<b></b><span></span>"; d.firstChild.textContent = who; d.lastChild.textContent = what; trace.appendChild(d); while (trace.children.length > 5) trace.removeChild(trace.firstChild); }
  function add(el) { body.appendChild(el); while (body.children.length > 7) body.removeChild(body.firstChild); }
  function bubble(kind, text, dir) { var d = document.createElement("div"); d.className = "bub " + (kind === "u" ? "u" : kind === "ok" ? "ok" : "l"); d.textContent = text; if (dir) d.setAttribute("dir", dir); add(d); }
  function runScript(n) {
    if (!body) return; body.textContent = ""; var s = SCRIPTS[n % SCRIPTS.length], i = 0;
    (function next() {
      if (i >= s.length) { chatTimer = setTimeout(function () { runScript(n + 1); }, 3200); return; }
      var st = s[i++], delay = 1500;
      if (st[0] === "a") { traceLine(st[1], st[2], st[3]); chatTimer = setTimeout(next, 450); return; }
      if (st[0] === "t") { var d = document.createElement("div"); d.className = "dots bub l"; d.innerHTML = "<i></i><i></i><i></i>"; add(d); delay = st[1]; chatTimer = setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); next(); }, delay); return; }
      if (st[0] === "card") { var c = document.createElement("div"); c.className = "bub l card"; c.innerHTML = '<img alt="" src="demo/assets/img/' + st[1] + '"><div><b>' + st[2] + "</b>" + st[3] + "</div>"; add(c); }
      else bubble(st[0], st[1], st[2]);
      chatTimer = setTimeout(next, st[0] === "u" ? 900 : 1800);
    })();
  }
  if (body) { if (reduce) { bubble("u", "I need a villa in New Cairo"); bubble("l", "Aurelia Hills has villas set around a private park."); } else runScript(0); }

  // --- sticky story: the active step decides what the device shows
  var steps = $$(".step"), scrs = $$(".scr"), dots = $$(".stage-dots i"), tree = $("#storyTree"), photoTimer = 0;
  var TREE = [["mira-estate.com", "home", 0], ["Projects", "6 pages", 1], ["Aurelia Hills", "villas · 6 photos", 2], ["Marina Bay", "seaside · 6 photos", 2], ["Units & prices", "unit tables", 1], ["Brochures", "4 PDF files", 1], ["Contact", "form", 1]];
  if (tree) TREE.forEach(function (t, i) { var d = document.createElement("div"); d.className = "tn"; d.style.marginLeft = (t[2] * 22) + "px"; d.style.animationDelay = (i * .45) + "s"; d.innerHTML = "<span>" + t[0] + " <small>" + t[1] + "</small></span>"; tree.appendChild(d); });
  function showStep(n) {
    steps.forEach(function (s, i) { s.classList.toggle("on", i === n); }); scrs.forEach(function (s, i) { s.classList.toggle("on", i === n); }); dots.forEach(function (d, i) { d.classList.toggle("on", i === n); });
    clearInterval(photoTimer); if (n === 2) { var imgs = $$("#storyPhotos img"), k = 0, cap = $(".ph-cap i"), names = ["Crystal lagoon at sunset", "Resort from above", "Beach club", "Chalet terrace"]; var t = $(".ph-cap"); imgs.forEach(function (im, i) { im.classList.toggle("on", i === 0); }); photoTimer = setInterval(function () { k = (k + 1) % imgs.length; imgs.forEach(function (im, i) { im.classList.toggle("on", i === k); }); t.firstChild.textContent = names[k] + " "; cap.textContent = (k + 1) + "/" + imgs.length; }, 2200); if (!reduce) {} }
    if (n === 0 && tree) { $$(".tn", tree).forEach(function (el) { el.style.animation = "none"; void el.offsetWidth; el.style.animation = ""; }); }
  }
  if (steps.length && "IntersectionObserver" in window) {
    var so = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) showStep(+e.target.getAttribute("data-step")); }); }, { threshold: .55, rootMargin: "-10% 0px -10% 0px" });
    steps.forEach(function (s) { so.observe(s); });
  } else showStep(0);
  showStep(0);

  // --- who tabs
  $$(".who-tabs button").forEach(function (b) { b.addEventListener("click", function () { var n = b.getAttribute("data-who"); $$(".who-tabs button").forEach(function (x) { x.classList.toggle("on", x === b); }); $$(".who-body p").forEach(function (p) { p.classList.toggle("on", p.getAttribute("data-who") === n); }); }); });

  // --- calculator (plain arithmetic on the visitor's own assumptions)
  var rV = $("#rV"), rC = $("#rC"), rL = $("#rL");
  function fmt(n) { return Math.round(n).toLocaleString("en-US"); }
  function paint(r) { r.style.setProperty("--p", ((r.value - r.min) / (r.max - r.min) * 100) + "%"); }
  function calc() { var v = +rV.value, c = +rC.value / 100, l = +rL.value / 100, chats = v * c, leads = chats * l; $("#vV").textContent = fmt(v); $("#vC").textContent = rC.value + "%"; $("#vL").textContent = rL.value + "%"; countTo($("#oChats"), chats); countTo($("#oLeads"), leads); [rV, rC, rL].forEach(paint); }
  var cnt = new WeakMap();
  function countTo(el, to) { var from = cnt.get(el) || 0; cnt.set(el, to); if (reduce) { el.textContent = fmt(to); return; } var t0 = performance.now(); (function step(t) { var p = clamp((t - t0) / 500, 0, 1), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(from + (to - from) * e); if (p < 1) requestAnimationFrame(step); })(t0); }
  if (rV) { [rV, rC, rL].forEach(function (r) { r.addEventListener("input", calc); }); calc(); }

  // --- gold dust: slow particles that drift with the scroll
  var cv = $("#dust"); if (cv && !reduce) {
    var cx = cv.getContext("2d"), W, H, P = [], N = innerWidth < 700 ? 28 : 60, lastY = scrollY, vel = 0;
    function size() { W = cv.width = innerWidth * devicePixelRatio; H = cv.height = innerHeight * devicePixelRatio; }
    size(); addEventListener("resize", size);
    for (var i = 0; i < N; i++) P.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.8 + .4, s: Math.random() * .0003 + .00008, a: Math.random() * .5 + .15, ph: Math.random() * 6 });
    (function loop(t) {
      var dy = scrollY - lastY; lastY = scrollY; vel = vel * .9 + dy * .002; cx.clearRect(0, 0, W, H);
      P.forEach(function (p) { p.y -= p.s * 16 + vel * p.r * .5; p.x += Math.sin(t * .0004 + p.ph) * .0004; if (p.y < -.05) p.y = 1.05; if (p.y > 1.05) p.y = -.05; var g = cx.createRadialGradient(p.x * W, p.y * H, 0, p.x * W, p.y * H, p.r * 5 * devicePixelRatio); g.addColorStop(0, "rgba(244,228,184," + p.a + ")"); g.addColorStop(1, "rgba(244,228,184,0)"); cx.fillStyle = g; cx.beginPath(); cx.arc(p.x * W, p.y * H, p.r * 5 * devicePixelRatio, 0, 6.3); cx.fill(); });
      requestAnimationFrame(loop);
    })(0);
  }
})();

/* ===== V2 layer: loader, cursor, WebGL silk, scramble text, agents orbit + console, facts, voice orb. No libraries. ===== */
(function () {
  "use strict";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia && matchMedia("(hover:hover) and (pointer:fine)").matches;
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  function visible(el, cb) { if (!("IntersectionObserver" in window)) { cb(true); return; } new IntersectionObserver(function (es) { cb(es[0].isIntersecting); }, { rootMargin: "120px" }).observe(el); }

  // ---- loader: real progress = images of the first screen; once per browser session
  var ld = $("#loader");
  if (ld) {
    var seen = false; try { seen = sessionStorage.getItem("le-intro") === "1"; sessionStorage.setItem("le-intro", "1"); } catch (e) {}
    if (seen || reduce) ld.classList.add("skip");
    else {
      var imgs = $$(".hero2 img"), done = 0, total = imgs.length + 1, shown = 0, t0 = performance.now(), msgs = ["waking up the agents", "loading knowledge", "warming up the voice", "ready"];
      var bump = function () { done++; };
      imgs.forEach(function (im) { if (im.complete) bump(); else { im.addEventListener("load", bump); im.addEventListener("error", bump); } });
      if (document.readyState === "complete") bump(); else addEventListener("load", bump);
      var tick = function () {
        var target = Math.min(done / total, (performance.now() - t0) / 1400 + .15); shown += (Math.min(target, 1) - shown) * .12;
        var pct = Math.round(shown * 100); ld.style.setProperty("--p", shown); $("#ldN").textContent = pct; $("#ldMsg").textContent = msgs[Math.min(3, Math.floor(shown * 3.6))];
        if (pct >= 99 || performance.now() - t0 > 2600) { $("#ldN").textContent = "100"; ld.style.setProperty("--p", 1); setTimeout(function () { ld.classList.add("out"); }, 180); setTimeout(function () { ld.classList.add("skip"); }, 1400); return; }
        requestAnimationFrame(tick);
      };
      ld.querySelector(".ld-bar i").style.transform = ""; ld.style.setProperty("--p", 0); requestAnimationFrame(tick);
    }
  }

  // ---- cursor follower
  var cur = $("#cursor"), dot = $("#cursorDot");
  if (cur && fine && !reduce) {
    var x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y;
    addEventListener("mousemove", function (e) { x = e.clientX; y = e.clientY; document.body.classList.add("cur-on"); dot.style.transform = "translate(" + x + "px," + y + "px)"; }, { passive: true });
    document.addEventListener("mouseleave", function () { document.body.classList.remove("cur-on"); });
    addEventListener("mousedown", function () { document.body.classList.add("cur-down"); }); addEventListener("mouseup", function () { document.body.classList.remove("cur-down"); });
    document.addEventListener("mouseover", function (e) { document.body.classList.toggle("cur-hover", !!(e.target.closest && e.target.closest("a,button,summary,input,.ag-node,.bcard,.gal-row img"))); });
    (function loop() { cx += (x - cx) * .16; cy += (y - cy) * .16; cur.style.transform = "translate(" + cx + "px," + cy + "px)"; requestAnimationFrame(loop); })();
  }

  // ---- text scramble (eyebrows when they appear, and the hero rotator)
  var GL = "ABCDEFGHIJKLMNOPQRSTUVWXYZ<>/_#*+=01";
  function scramble(el, text, dur) {
    if (reduce) { el.textContent = text; return; }
    var from = el.textContent, len = Math.max(from.length, text.length), q = [], f = 0, n = dur || 26;
    for (var i = 0; i < len; i++) { var s = Math.floor(Math.random() * n * .5), e = s + Math.floor(Math.random() * n * .6) + 4; q.push([from[i] || "", text[i] || "", s, e]); }
    cancelAnimationFrame(el._sr);
    (function up() { var out = "", fin = 0; for (var i = 0; i < q.length; i++) { var a = q[i]; if (f >= a[3]) { fin++; out += a[1]; } else if (f >= a[2]) out += "<i style=\"color:var(--a);font-style:normal;opacity:.7\">" + GL[Math.floor(Math.random() * GL.length)] + "</i>"; else out += a[0].replace(/</g, "&lt;"); } el.innerHTML = out; if (fin < q.length) { f++; el._sr = requestAnimationFrame(up); } else el.textContent = text; })();
  }
  if ("IntersectionObserver" in window) {
    var so = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { var el = e.target; so.unobserve(el); var t = el.textContent; el.textContent = ""; setTimeout(function () { scramble(el, t, 34); }, 200); } }); }, { threshold: .6 });
    $$(".eyebrow").forEach(function (el) { if (!el.closest(".hero2")) so.observe(el); });
  }
  var rot = $("#rotV");
  if (rot) { var RW = ["learns your website", "speaks Egyptian Arabic", "answers calls by voice", "shows photos on screen", "books the call back", "guards your budget"], ri = 0; setInterval(function () { ri = (ri + 1) % RW.length; scramble(rot, RW[ri], 30); }, 2800); }

  // ---- WebGL silk in the hero (fallback: the CSS aurora stays)
  var silk = $("#silk"), hero = $(".hero2");
  if (silk && !reduce) (function () {
    var gl = silk.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" }); if (!gl) return;
    var vs = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
    var fs = "precision mediump float;uniform vec2 r;uniform float t;uniform vec2 m;" +
      "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}" +
      "float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}" +
      "float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}" +
      "void main(){vec2 uv=gl_FragCoord.xy/r;vec2 p=(gl_FragCoord.xy-.5*r)/r.y;p+=(m-.5)*.12;float T=t*.045;" +
      "vec2 q=vec2(fbm(p*1.5+T),fbm(p*1.5-T+5.2));vec2 w=vec2(fbm(p*1.5+3.*q+vec2(1.7,9.2)+T*1.4),fbm(p*1.5+3.*q+vec2(8.3,2.8)-T));float f=fbm(p*1.5+3.*w);" +
      "float band=pow(sin(p.x*2.2+p.y*3.1+f*7.+t*.22)*.5+.5,7.);float band2=pow(sin(p.x*-1.4+p.y*2.+f*5.-t*.15)*.5+.5,12.);" +
      "vec3 ink=vec3(.027,.027,.04),gold=vec3(.86,.70,.43),deep=vec3(.09,.13,.2);" +
      "vec3 c=mix(ink,deep,smoothstep(.3,.95,q.x)*.6);c+=gold*band*f*.75+vec3(1.,.93,.78)*band2*f*.25;c+=gold*pow(f,3.)*.28;" +
      "float md=length(uv-m);c+=gold*.10*smoothstep(.35,0.,md);" +
      "c*=smoothstep(1.35,.15,length(p*vec2(.75,1.)));c*=mix(.5,1.,smoothstep(.12,.7,uv.x));c*=smoothstep(0.,.4,uv.y);gl_FragColor=vec4(c,1.);}";
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
    var v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs); if (!v || !f) return;
    var pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return; gl.useProgram(pr);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var uR = gl.getUniformLocation(pr, "r"), uT = gl.getUniformLocation(pr, "t"), uM = gl.getUniformLocation(pr, "m");
    var S = innerWidth < 700 ? .45 : .6, mx = .5, my = .6, tmx = .5, tmy = .6, on = true, raf = 0;
    function size() { silk.width = Math.round(silk.clientWidth * S); silk.height = Math.round(silk.clientHeight * S); gl.viewport(0, 0, silk.width, silk.height); }
    size(); addEventListener("resize", size);
    hero.addEventListener("mousemove", function (e) { var r = silk.getBoundingClientRect(); tmx = (e.clientX - r.left) / r.width; tmy = 1 - (e.clientY - r.top) / r.height; });
    var t0 = performance.now();
    function draw(now) { mx += (tmx - mx) * .05; my += (tmy - my) * .05; gl.uniform2f(uR, silk.width, silk.height); gl.uniform1f(uT, (now - t0) / 1000); gl.uniform2f(uM, mx, my); gl.drawArrays(gl.TRIANGLES, 0, 3); if (on) raf = requestAnimationFrame(draw); }
    hero.classList.add("gl-on"); raf = requestAnimationFrame(draw);
    visible(hero, function (v) { if (v && !on) { on = true; raf = requestAnimationFrame(draw); } else if (!v) { on = false; cancelAnimationFrame(raf); } });
    document.addEventListener("visibilitychange", function () { if (document.hidden) { on = false; cancelAnimationFrame(raf); } else if (!on) { on = true; raf = requestAnimationFrame(draw); } });
  })();

  // ---- AGENTS: orbit network + live console
  var AG = [
    { k: "Agent 01 · learns", n: "Scout", d: "Reads your website from its link: pages, sitemaps, project pages, photos and brochures. Sites built only with JavaScript are opened in a real browser. It respects robots.txt and builds the knowledge every other agent uses.", tools: ["read_site", "render_page", "build_projects"],
      log: [["robots.txt", "allowed ✓"], ["sitemap.xml", "reading the page list"], ["project", "Aurelia Hills · villas · 6 photos"], ["project", "Marina Bay · seaside · 6 photos"], ["brochure", "found · PDF linked"], ["knowledge", "5 projects · 95 passages ready", 1]] },
    { k: "Agent 02 · talks", n: "Concierge", d: "Chats with every visitor in natural Egyptian Arabic or English. It asks what they need, narrows down your projects and answers only from your own website, so nothing is invented.", tools: ["find_projects", "get_project", "ask_site"],
      log: [["visitor", "“عايز فيلا في التجمع”"], ["language", "Egyptian Arabic"], ["find_projects", "type: villa · area: New Cairo"], ["match", "Aurelia Hills"], ["ask_site", "checking facts on your site"], ["reply", "sent · facts from your website only", 1]] },
    { k: "Agent 03 · speaks", n: "Voice", d: "Takes live voice calls on your website. The visitor picks the language first and the call stays in it. Numbers and phone digits are read back one by one before anything is saved.", tools: ["live_call", "language_lock", "read_back"],
      log: [["call", "started · consent shown"], ["language", "locked: Arabic"], ["listening", "visitor speaking…"], ["get_project", "Aurelia Hills"], ["speaking", "natural Egyptian voice"], ["recording", "saved to your dashboard", 1]] },
    { k: "Agent 04 · shows", n: "Curator", d: "Puts the project on screen while Mira talks: big photos that flip on their own, unit tables, brochures, and a live tour that opens the right page of your site.", tools: ["show(photos)", "show(brochure)", "show(tour)"],
      log: [["show", "photos · Marina Bay"], ["stage", "photo 1/6 · lagoon at sunset"], ["slideshow", "next photo every 3 s"], ["show", "brochure · opened"], ["show", "tour · project page opened"], ["visitor", "still watching ✓", 1]] },
    { k: "Agent 05 · sells", n: "Closer", d: "Spots when a visitor is ready, asks for name and phone at the right moment, reads the number back, and saves a lead with the project and a summary of the conversation.", tools: ["capture_lead", "summarise", "notify_team"],
      log: [["intent", "wants a call back"], ["ask", "name and phone"], ["read back", "zero one zero, zero zero…"], ["capture_lead", "name · phone · project"], ["summary", "4-bed villa, New Cairo"], ["lead", "saved for your sales team ✓", 1]] },
    { k: "Agent 06 · learns from demand", n: "Analyst", d: "Turns every chat and call into insight: popular projects, busy hours, devices, languages, and the questions your website could not answer, which becomes your content to-do list.", tools: ["analytics", "missed_questions", "export_csv"],
      log: [["today", "conversations by hour"], ["top project", "Aurelia Hills"], ["languages", "Arabic and English split"], ["missed", "“instalments over 10 years?”"], ["suggest", "add this answer to your website"], ["export", "leads.csv ready", 1]] },
    { k: "Agent 07 · protects", n: "Guardian", d: "Keeps Mira on your websites only and protects your budget: per-visitor and daily limits, a proof-of-work puzzle before voice calls, automatic blocking of abusive addresses, and email alerts.", tools: ["allow_origin", "rate_limit", "auto_block"],
      log: [["origin", "your-company.com allowed ✓"], ["puzzle", "proof-of-work solved ✓"], ["limits", "visitor within daily limit"], ["strike", "burst from one address"], ["block", "address blocked for 1 hour"], ["alert", "owner emailed", 1]] }
  ];
  var orbit = $("#agOrbit"), net = $("#agNet"), nodes = $$(".ag-node"), logEl = $("#agLog"), prog = $("#agProg");
  if (orbit && net && nodes.length) (function () {
    var ctx = net.getContext("2d"), W = 0, H = 0, R = 0, act = 0, angle = -Math.PI / 2, pulses = [], sats = [], on = false, raf = 0, auto = true, cycleT = 0, CYCLE = 6200, last = performance.now(), logTimer = 0, hoverPause = false;
    for (var i = 0; i < 46; i++) sats.push({ a: Math.random() * 6.28, r: .25 + Math.random() * .75, s: (Math.random() - .5) * .0003, z: Math.random() });
    function size() { var r = orbit.getBoundingClientRect(); W = r.width; H = r.height; R = Math.min(W, H) * .39; net.width = W * DPR; net.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
    size(); addEventListener("resize", size);
    function pos(i) { var a = angle + i * Math.PI * 2 / nodes.length; return [W / 2 + Math.cos(a) * R, H / 2 + Math.sin(a) * R]; }
    function pick(n, user) {
      act = n; cycleT = 0; if (user) { auto = false; setTimeout(function () { auto = true; }, 14000); }
      nodes.forEach(function (b, i) { b.classList.toggle("on", i === n); b.setAttribute("aria-pressed", i === n); });
      var a = AG[n], info = $("#agInfo"); info.classList.remove("sw"); void info.offsetWidth; info.classList.add("sw");
      $("#agK").textContent = a.k; $("#agName").textContent = a.n; $("#agDesc").textContent = a.d;
      $("#agTools").innerHTML = ""; a.tools.forEach(function (t) { var c = document.createElement("code"); c.textContent = t; $("#agTools").appendChild(c); });
      for (var k = 0; k < 4; k++) pulses.push({ i: n, t: -k * .22, out: true });
      runLog(a);
    }
    function runLog(a) {
      clearTimeout(logTimer); logEl.innerHTML = ""; var j = 0, start = Date.now();
      (function nx() {
        if (j >= a.log.length) return; var L = a.log[j++], d = document.createElement("div"), t = ((Date.now() - start) / 1000).toFixed(2);
        d.className = "cl" + (L[2] ? " ok" : ""); d.innerHTML = '<span class="t"></span><span class="k"></span><span class="v"></span>'; d.children[0].textContent = "+" + t + "s"; d.children[1].textContent = L[0]; d.children[2].textContent = L[1];
        $$(".cl.cur", logEl).forEach(function (c) { c.classList.remove("cur"); }); d.classList.add("cur"); logEl.appendChild(d); while (logEl.children.length > 7) logEl.removeChild(logEl.firstChild);
        pulses.push({ i: AG.indexOf(a), t: 0, out: j % 2 === 0 });
        logTimer = setTimeout(nx, reduce ? 0 : 640 + Math.random() * 380);
      })();
    }
    nodes.forEach(function (b, i) { b.addEventListener("click", function () { pick(i, true); }); b.addEventListener("mouseenter", function () { hoverPause = true; }); b.addEventListener("mouseleave", function () { hoverPause = false; }); });
    function draw(now) {
      var dt = Math.min(now - last, 50); last = now; if (!reduce) angle += dt * .00004;
      if (auto && !hoverPause && !reduce) { cycleT += dt; if (cycleT > CYCLE) pick((act + 1) % nodes.length); }
      if (prog) prog.style.transform = "scaleX(" + Math.min(cycleT / CYCLE, 1) + ")";
      ctx.clearRect(0, 0, W, H); var c = [W / 2, H / 2];
      // orbit rings
      ctx.strokeStyle = "rgba(201,169,106,.16)"; ctx.lineWidth = 1; ctx.setLineDash([2, 6]); ctx.beginPath(); ctx.arc(c[0], c[1], R, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(201,169,106,.07)"; ctx.beginPath(); ctx.arc(c[0], c[1], R * .62, 0, 6.283); ctx.stroke(); ctx.beginPath(); ctx.arc(c[0], c[1], R * 1.22, 0, 6.283); ctx.stroke();
      // satellites (data particles)
      sats.forEach(function (s) { s.a += s.s * dt; var rr = R * (.45 + s.r * .85), x = c[0] + Math.cos(s.a) * rr, y = c[1] + Math.sin(s.a) * rr; ctx.fillStyle = "rgba(244,228,184," + (.12 + s.z * .35) + ")"; ctx.beginPath(); ctx.arc(x, y, .6 + s.z * 1.3, 0, 6.283); ctx.fill(); });
      // links: neighbours + core
      var P = nodes.map(function (_, i) { return pos(i); });
      P.forEach(function (p, i) {
        var q = P[(i + 1) % P.length]; ctx.strokeStyle = "rgba(201,169,106,.12)"; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
        var g = ctx.createLinearGradient(c[0], c[1], p[0], p[1]), A = i === act ? .75 : .14; g.addColorStop(0, "rgba(244,228,184," + A + ")"); g.addColorStop(1, "rgba(201,169,106," + A * .5 + ")");
        ctx.strokeStyle = g; ctx.lineWidth = i === act ? 2 : 1; ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); ctx.lineWidth = 1;
      });
      // pulses travelling core <-> agent
      pulses = pulses.filter(function (u) { u.t += dt / 900; return u.t < 1; });
      pulses.forEach(function (u) { if (u.t < 0) return; var p = P[u.i], k = u.out ? u.t : 1 - u.t, x = c[0] + (p[0] - c[0]) * k, y = c[1] + (p[1] - c[1]) * k, rg = ctx.createRadialGradient(x, y, 0, x, y, 10); rg.addColorStop(0, "rgba(255,246,220,.95)"); rg.addColorStop(1, "rgba(244,228,184,0)"); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, 10, 0, 6.283); ctx.fill(); });
      // position DOM nodes on the same orbit
      nodes.forEach(function (b, i) { b.style.transform = "translate(" + P[i][0] + "px," + P[i][1] + "px)"; });
      if (on) raf = requestAnimationFrame(draw);
    }
    pick(0); visible(orbit, function (v) { if (v && !on) { on = true; last = performance.now(); raf = requestAnimationFrame(draw); } else if (!v) { on = false; cancelAnimationFrame(raf); } });
    draw(performance.now());
  })();

  // ---- facts count-up
  if ("IntersectionObserver" in window) {
    var fo = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) return; fo.unobserve(e.target); var el = e.target, to = +el.getAttribute("data-count"), suf = el.getAttribute("data-suf") || "", t0 = performance.now(); (function st(t) { var p = Math.min((t - t0) / 1400, 1), v = Math.round(to * (1 - Math.pow(1 - p, 4))); el.textContent = v + suf; if (p < 1 && !reduce) requestAnimationFrame(st); else el.textContent = to + suf; })(t0); }); }, { threshold: .6 });
    $$("[data-count]").forEach(function (el) { fo.observe(el); });
  } else $$("[data-count]").forEach(function (el) { el.textContent = el.getAttribute("data-count") + (el.getAttribute("data-suf") || ""); });

  // ---- voice orb: a ring of bars that "speaks" (simulated waveform, decorative)
  var vo = $("#vorb");
  if (vo) (function () {
    var c = vo.getContext("2d"), S = 0, on = false, raf = 0, N = 96;
    function size() { S = vo.clientWidth; vo.width = vo.height = S * DPR; c.setTransform(DPR, 0, 0, DPR, 0, 0); } size(); addEventListener("resize", size);
    function draw(t) {
      c.clearRect(0, 0, S, S); var m = S / 2, talk = (Math.sin(t * .0011) * .5 + .5) * (Math.sin(t * .0047) * .3 + .7);
      for (var i = 0; i < N; i++) { var a = i / N * 6.283 - 1.5708, amp = (Math.sin(i * .5 + t * .006) * .5 + .5) * (Math.sin(i * .17 - t * .003) * .5 + .5), l = 6 + amp * 38 * talk, r0 = 54; c.strokeStyle = "rgba(244,228,184," + (.25 + amp * .7) + ")"; c.lineWidth = 2; c.lineCap = "round"; c.beginPath(); c.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0); c.lineTo(m + Math.cos(a) * (r0 + l), m + Math.sin(a) * (r0 + l)); c.stroke(); }
      if (on) raf = requestAnimationFrame(draw);
    }
    if (reduce) draw(0); else visible(vo, function (v) { if (v && !on) { on = true; raf = requestAnimationFrame(draw); } else if (!v) { on = false; cancelAnimationFrame(raf); } });
  })();

  // ---- dust: pause when the tab is hidden is handled by the browser; nothing else to do
})();
