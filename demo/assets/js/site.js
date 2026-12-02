// Real Estate Demo — small enhancements only. The pages are plain HTML (readable by search engines and by Mira's crawler).
(function () {
  var h = document.querySelector('header.top');
  function sc() { if (h) h.classList.toggle('solid', window.scrollY > 40); }
  sc(); window.addEventListener('scroll', sc, { passive: true });

  // project finder (index): filters the cards already in the page
  var city = document.getElementById('f-city'), kind = document.getElementById('f-kind'), go = document.getElementById('f-go');
  function filter() {
    var cards = document.querySelectorAll('#projects .card'), shown = 0;
    cards.forEach(function (c) {
      var okC = !city || !city.value || c.dataset.city === city.value;
      var okK = !kind || !kind.value || (' ' + c.dataset.kinds + ' ').indexOf(' ' + kind.value + ' ') > -1;
      c.classList.toggle('hide', !(okC && okK)); if (okC && okK) shown++;
    });
    var e = document.getElementById('empty'); if (e) e.style.display = shown ? 'none' : 'block';
  }
  if (city) city.addEventListener('change', filter);
  if (kind) kind.addEventListener('change', filter);
  if (go) go.addEventListener('click', function (ev) { ev.preventDefault(); filter(); document.getElementById('projects').scrollIntoView({ behavior: 'smooth' }); });

  // gallery viewer + lightbox. Exposed as window.SiteGallery so an assistant (Mira) can drive it: open(i), next(), prev(), zoom(), close()
  var v = document.getElementById('gallery');
  if (v) {
    var thumbs = [].slice.call(v.querySelectorAll('.th')), main = document.getElementById('v-main'), cap = document.getElementById('v-cap'), num = document.getElementById('v-n');
    var lb = document.getElementById('lb'), lbi = lb.querySelector('img'), cur = 0, touchX = null;
    function show(i) {
      cur = (i + thumbs.length) % thumbs.length; var t = thumbs[cur];
      main.classList.add('fade');
      setTimeout(function () { main.src = t.dataset.src; main.alt = t.dataset.alt; main.classList.remove('fade'); }, 160);
      cap.textContent = t.dataset.cap; num.textContent = cur + 1;
      thumbs.forEach(function (x, k) { x.classList.toggle('on', k === cur); });
      if (lb.classList.contains('on')) { lbi.src = t.dataset.src; lbi.alt = t.dataset.alt; }
    }
    function zoom() { lbi.src = thumbs[cur].dataset.src; lbi.alt = thumbs[cur].dataset.alt; lb.classList.add('on'); }
    function close() { lb.classList.remove('on'); }
    thumbs.forEach(function (t, k) { t.addEventListener('click', function () { show(k); }); });
    v.querySelector('.prev').addEventListener('click', function () { show(cur - 1); });
    v.querySelector('.next').addEventListener('click', function () { show(cur + 1); });
    v.querySelector('.fs').addEventListener('click', zoom);
    main.addEventListener('click', zoom);
    lb.querySelector('.prev').addEventListener('click', function (e) { e.stopPropagation(); show(cur - 1); });
    lb.querySelector('.next').addEventListener('click', function (e) { e.stopPropagation(); show(cur + 1); });
    lb.querySelector('.x').addEventListener('click', close);
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    document.addEventListener('keydown', function (e) {
      var rtl = document.documentElement.dir === 'rtl';
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') show(cur + (rtl ? -1 : 1));
      if (e.key === 'ArrowLeft') show(cur - (rtl ? -1 : 1));
    });
    v.addEventListener('touchstart', function (e) { touchX = e.touches[0].clientX; }, { passive: true });
    v.addEventListener('touchend', function (e) { if (touchX === null) return; var d = e.changedTouches[0].clientX - touchX; if (Math.abs(d) > 40) show(cur + (d < 0 ? 1 : -1)); touchX = null; });
    window.SiteGallery = { open: show, next: function () { show(cur + 1); }, prev: function () { show(cur - 1); }, zoom: zoom, close: close, count: thumbs.length, index: function () { return cur; } };
  }

  // demo enquiry form: nothing is sent anywhere
  var f = document.getElementById('lead-form');
  if (f) f.addEventListener('submit', function (ev) { ev.preventDefault(); f.querySelector('.ok').style.display = 'block'; f.reset(); });
})();
