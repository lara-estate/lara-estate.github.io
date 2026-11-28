/* Lara Estate landing page: scroll progress, reveals, parallax artifacts, drawing blueprint, sticky story, animated chat, calculator, particles. No libraries, no tracking. */
(function () {
  "use strict";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  // --- headline: split into words that rise
  $$("[data-split]").forEach(function (h) {
    var words = h.textContent.trim().split(/\s+/); h.textContent = "";
    words.forEach(function (w, i) { var s = document.createElement("span"); s.className = "w"; var n = document.createElement("i"); n.textContent = w; n.style.transitionDelay = (0.08 * i) + "s"; s.appendChild(n); h.appendChild(s); h.appendChild(document.createTextNode(" ")); });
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
    [["u", "I need a villa in New Cairo, 4 bedrooms"], ["t", 900], ["l", "Aurelia Hills has villas set around a private central park. Would you like to see photos?"], ["card", "aurelia-hills-0-m.webp", "Aurelia Hills", "Villas · New Cairo"], ["u", "Yes please"], ["t", 800], ["l", "Here they are. Shall I arrange a call from our sales team?"], ["u", "Yes, my number is 0100…"], ["ok", "✓ Lead saved for the sales team"]],
    [["u", "عايز شقة قريبة من البحر"], ["t", 900], ["l", "أهلاً بحضرتك! مارينا باي على الساحل الشمالي فيها بحيرة كريستالية وشاطئ خاص. تحب أوريك الصور؟", "rtl"], ["card", "marina-bay-0-m.webp", "Marina Bay", "الساحل الشمالي"], ["u", "ورّيني", "rtl"], ["ok", "✓ الصور على الشاشة"]]
  ];
  function add(el) { body.appendChild(el); while (body.children.length > 7) body.removeChild(body.firstChild); }
  function bubble(kind, text, dir) { var d = document.createElement("div"); d.className = "bub " + (kind === "u" ? "u" : kind === "ok" ? "ok" : "l"); d.textContent = text; if (dir) d.setAttribute("dir", dir); add(d); }
  function runScript(n) {
    if (!body) return; body.textContent = ""; var s = SCRIPTS[n % SCRIPTS.length], i = 0;
    (function next() {
      if (i >= s.length) { chatTimer = setTimeout(function () { runScript(n + 1); }, 3200); return; }
      var st = s[i++], delay = 1500;
      if (st[0] === "t") { var d = document.createElement("div"); d.className = "dots bub l"; d.innerHTML = "<i></i><i></i><i></i>"; add(d); delay = st[1]; chatTimer = setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); next(); }, delay); return; }
      if (st[0] === "card") { var c = document.createElement("div"); c.className = "bub l card"; c.innerHTML = '<img alt="" src="demo/assets/img/' + st[1] + '"><div><b>' + st[2] + "</b>" + st[3] + "</div>"; add(c); }
      else bubble(st[0], st[1], st[2]);
      chatTimer = setTimeout(next, st[0] === "u" ? 900 : 1800);
    })();
  }
  if (body) { if (reduce) { bubble("u", "I need a villa in New Cairo"); bubble("l", "Aurelia Hills has villas set around a private park."); } else runScript(0); }

  // --- sticky story: the active step decides what the device shows
  var steps = $$(".step"), scrs = $$(".scr"), dots = $$(".stage-dots i"), tree = $("#storyTree"), photoTimer = 0;
  var TREE = [["lara-estate.com", "home", 0], ["Projects", "6 pages", 1], ["Aurelia Hills", "villas · 6 photos", 2], ["Marina Bay", "seaside · 6 photos", 2], ["Units & prices", "unit tables", 1], ["Brochures", "4 PDF files", 1], ["Contact", "form", 1]];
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
