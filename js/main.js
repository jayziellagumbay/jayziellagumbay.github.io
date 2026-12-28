(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  /* Details from js/profile.js (only shown when filled in) */
  var profile = window.PROFILE || {};
  if (profile.tools && profile.tools.length) {
    var list = $('#tools-list');
    profile.tools.forEach(function (t) {
      var li = document.createElement('li');
      li.textContent = t;
      list.appendChild(li);
    });
    list.hidden = false;
    $('#tools-note').textContent = 'Software I have used:';
  }
  [['experience', '#experience-detail', ''], ['hours', '#hours-detail', 'Availability: ']].forEach(function (x) {
    if (profile[x[0]]) { var el = $(x[1]); el.textContent = x[2] + profile[x[0]]; el.hidden = false; }
  });

  /* Mobile menu */
  var menu = $('.menu-btn'), nav = $('#nav');
  function setMenu(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.textContent = open ? 'Close' : 'Menu';
  }
  menu.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); }
  });

  /* Sample filters and "show all" */
  var gallery = $('#gallery'), showAll = $('#show-all'), cards = $$('.sample');
  gallery.classList.add('collapsed');
  showAll.addEventListener('click', function () {
    gallery.classList.remove('collapsed');
    showAll.hidden = true;
    cards[8].querySelector('.links a').focus();
  });
  $$('[data-filter]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var f = btn.dataset.filter, n = 0;
      $$('[data-filter]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      gallery.classList.toggle('collapsed', f === 'all');
      showAll.hidden = f !== 'all';
      cards.forEach(function (c) {
        c.hidden = f !== 'all' && c.dataset.cat !== f;
        if (!c.hidden) n++;
      });
      $('#filter-status').textContent = n + ' samples shown';
    });
  });

  /* One open case-study stage at a time (for browsers without <details name>) */
  $$('.stage').forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (d.open) $$('.stage').forEach(function (o) { if (o !== d) o.open = false; });
    });
  });

  /* Document viewer. Without JavaScript the same links simply open the PDF. */
  var viewer = $('#viewer');
  if (viewer && typeof viewer.showModal === 'function') {
    var order = $$('.links a[data-preview]').map(function (a) { return { slug: a.dataset.preview, title: a.dataset.title }; });
    var img = $('#viewer-img'), body = $('.viewer-body'), zoom = $('#viewer-zoom'), index = 0, opener = null;
    var show = function (i) {
      index = (i + order.length) % order.length;
      var s = order[index];
      $('#viewer-title').textContent = s.title;
      img.src = 'assets/previews/' + s.slug + '-1.webp';
      img.alt = 'Preview of the ' + s.title + ' sample. The PDF and CSV contain the same content as text.';
      $('#viewer-pdf').href = 'assets/samples/' + s.slug + '.pdf';
      $('#viewer-csv').href = 'assets/samples/' + s.slug + '.csv';
      body.scrollTop = body.scrollLeft = 0;
    };
    document.addEventListener('click', function (e) {
      var link = e.target.closest('[data-preview]');
      if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
      var i = order.map(function (o) { return o.slug; }).indexOf(link.dataset.preview);
      if (i < 0) return;
      e.preventDefault();
      opener = link;
      show(i);
      viewer.showModal();
    });
    $('#viewer-close').addEventListener('click', function () { viewer.close(); });
    $('#viewer-prev').addEventListener('click', function () { show(index - 1); });
    $('#viewer-next').addEventListener('click', function () { show(index + 1); });
    zoom.addEventListener('click', function () {
      zoom.setAttribute('aria-pressed', String(body.classList.toggle('zoomed')));
    });
    viewer.addEventListener('click', function (e) { if (e.target === viewer) viewer.close(); });
    viewer.addEventListener('keydown', function (e) {
      if (body.classList.contains('zoomed')) return;
      if (e.key === 'ArrowLeft') show(index - 1);
      if (e.key === 'ArrowRight') show(index + 1);
    });
    viewer.addEventListener('close', function () {
      body.classList.remove('zoomed');
      zoom.setAttribute('aria-pressed', 'false');
      if (opener && opener.offsetParent) opener.focus();
    });
  }

  /* Copy email */
  var copy = $('#copy-email');
  copy.addEventListener('click', function () {
    var done = function (msg) { $('#copy-status').textContent = ' ' + msg; };
    if (!navigator.clipboard) return done('Select the address to copy it.');
    navigator.clipboard.writeText(copy.dataset.email).then(
      function () { done('Copied.'); },
      function () { done('Select the address to copy it.'); }
    );
  });

  /* Scroll progress and header shadow */
  var header = $('.site-header'), bar = $('.progress');
  function onScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.setProperty('--p', max > 0 ? Math.min(1, window.scrollY / max) : 0);
    header.classList.toggle('scrolled', window.scrollY > 8);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  var motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Reveal on scroll, staggered within each group */
  if (motion && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target;
        el.classList.add('seen');
        io.unobserve(el);
        /* afterwards, hand the element back to its hover styles */
        setTimeout(function () { el.classList.remove('reveal', 'seen'); }, 1200);
      });
    }, { threshold: 0.08 });
    $$('.id-card, .board, .pillars li, .section h2, .problems li, .flow, .service, .sample, .stage, .portrait, .facts li, .cap-grid > div, .contact .actions').forEach(function (el) {
      var i = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.style.setProperty('--d', (i % 4) * 0.08 + 's');
      el.classList.add('reveal');
      io.observe(el);
    });
  }

  /* Count up the dashboard figures */
  if (motion && window.requestAnimationFrame) {
    var count = function (el) {
      var end = parseInt(el.textContent, 10), suffix = el.textContent.replace(/[0-9]/g, ''), start = null;
      requestAnimationFrame(function step(t) {
        if (start === null) start = t;
        var k = Math.min(1, (t - start) / 1100);
        el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + suffix;
        if (k < 1) requestAnimationFrame(step);
      });
    };
    if ('IntersectionObserver' in window) {
      var counter = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { counter.unobserve(en.target); count(en.target); }
        });
      }, { threshold: 1 });
      $$('.board dd').forEach(function (el) { counter.observe(el); });
    }
  }
})();
