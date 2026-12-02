/* Mira live preview (shown inside the dashboard's Widget tab).
   Security: the widget address and API come ONLY from config.js (never from the link), the key must look like pk_<hex>,
   and the script is added with createElement (no document.write), so a crafted link cannot load other code here. */
(function () {
  "use strict";
  var L = window.MIRA || {};
  var q = new URLSearchParams(location.hash.slice(1)), key = q.get("k") || "", site = q.get("u") || "", mode = q.get("m") || "mock", name = (q.get("n") || "Your website").slice(0, 80), imgs = (q.get("i") || "").split("|").filter(Boolean).slice(0, 8);
  var st = document.getElementById("stage");
  function note(t) { var n = document.createElement("div"); n.className = "note"; n.textContent = t; document.body.appendChild(n); setTimeout(function () { n.style.transition = "opacity 1s"; n.style.opacity = 0; }, 9000); }
  if (mode === "frame" && /^https:\/\//.test(site)) {
    var f = document.createElement("iframe"); f.id = "site"; f.src = site; f.referrerPolicy = "no-referrer"; f.setAttribute("allow", "autoplay");
    f.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups"); st.appendChild(f);
  } else {
    var m = document.createElement("div"); m.className = "mock";
    var h = document.createElement("header"), b = document.createElement("b"); b.textContent = name; h.appendChild(b); for (var i = 0; i < 4; i++) h.appendChild(document.createElement("i")); m.appendChild(h);
    var hero = document.createElement("div"); hero.className = "hero"; var h1 = document.createElement("h1"); h1.textContent = name; var p = document.createElement("p"); p.textContent = "A simplified picture of your homepage. Mira appears on your real pages in exactly the same place."; hero.append(h1, p); m.appendChild(hero);
    var g = document.createElement("div"); g.className = "gal"; (imgs.length ? imgs : ["", "", "", ""]).forEach(function (u) { var d = document.createElement("div"); if (/^https:\/\/[^\s"'()\\]+$/.test(u)) d.style.backgroundImage = 'url("' + u + '")'; g.appendChild(d); }); m.appendChild(g); st.appendChild(m);
    note(q.get("r") === "blocked_by_site" ? "Your website does not allow being shown inside another page, so this is a simplified view. Mira works the same on the real site." : "Simplified view of your website. Mira works the same on the real site.");
  }
  if (L.widget && L.pubApi && /^pk_[0-9a-f]{8,64}$/.test(key)) {
    var s = document.createElement("script"); s.src = L.widget; s.async = true; s.setAttribute("data-key", key); s.setAttribute("data-api", L.pubApi); document.body.appendChild(s);
  } else note("Preview needs a saved website and key. Open the Knowledge tab first.");
})();
