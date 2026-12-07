/* Portfolio interactions. Everything here is progressive enhancement:
   without JS, all content (menus, tab panels, videos with controls) stays visible and usable. */
(function () {
  'use strict';

  document.documentElement.classList.add('js');

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var COLORS = ['var(--green)', 'var(--red)', 'var(--yellow)', 'var(--blue)'];

  /* ---------- Mobile navigation ---------- */
  var toggle = document.querySelector('.nav__toggle');
  var menu = document.getElementById('nav-menu');
  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      var open = menu.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    menu.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        menu.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------- Brick corners (3-5 bricks, random moodboard colours) ----------
     x / y / w / h are in brick units, measured from the corner. */
  var LAYOUTS = [
    [{ x: 0, y: 0, w: 4, h: 1 }, { x: 4, y: 0, w: 2, h: 1 }, { x: 0, y: 1, w: 2, h: 1 }, { x: 2, y: 1, w: 1, h: 1 }, { x: 0, y: 2, w: 1, h: 2 }],
    [{ x: 0, y: 0, w: 2, h: 2 }, { x: 2, y: 0, w: 3, h: 1 }, { x: 0, y: 2, w: 1, h: 2 }, { x: 2, y: 1, w: 1, h: 1 }, { x: 5, y: 0, w: 1, h: 1 }],
    [{ x: 0, y: 0, w: 3, h: 1 }, { x: 0, y: 1, w: 1, h: 2 }, { x: 1, y: 1, w: 2, h: 1 }, { x: 3, y: 0, w: 2, h: 1 }, { x: 0, y: 3, w: 1, h: 1 }]
  ];

  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* Two bricks touch when they share part of an edge. */
  function touches(a, b) {
    var overlapX = a.x < b.x + b.w && b.x < a.x + a.w;
    var overlapY = a.y < b.y + b.h && b.y < a.y + a.h;
    var sideBySide = (a.x + a.w === b.x || b.x + b.w === a.x) && overlapY;
    var stacked = (a.y + a.h === b.y || b.y + b.h === a.y) && overlapX;
    return sideBySide || stacked;
  }

  /* Colour the bricks of one section (both corners together):
     - bricks that touch never share a colour;
     - colours not used yet in the section are preferred, so all 4 colours appear. */
  function colorSection(corners) {
    var all = [];
    corners.forEach(function (bricks) {
      bricks.forEach(function (b, i) {
        var banned = [];
        for (var j = 0; j < i; j++) if (touches(b, bricks[j])) banned.push(bricks[j].c);
        var allowed = COLORS.filter(function (c) { return banned.indexOf(c) < 0; });
        if (!allowed.length) allowed = COLORS.slice();
        var used = all.map(function (x) { return x.c; });
        var fresh = allowed.filter(function (c) { return used.indexOf(c) < 0; });
        b.c = pick(fresh.length ? fresh : allowed);
        b.corner = bricks;
        all.push(b);
      });
    });

    // Safety net: if a colour is still missing, recolour a brick whose colour appears twice
    // and whose touching neighbours do not use the missing colour.
    COLORS.forEach(function (missing) {
      if (all.some(function (b) { return b.c === missing; })) return;
      shuffle(all).some(function (b) {
        var twice = all.filter(function (x) { return x.c === b.c; }).length > 1;
        var clash = b.corner.some(function (n) { return n !== b && n.c === missing && touches(b, n); });
        if (twice && !clash) { b.c = missing; return true; }
        return false;
      });
    });
  }

  function buildCorner(section, pos, bricks) {
    var wrap = document.createElement('div');
    wrap.className = 'bricks bricks--' + pos;
    wrap.setAttribute('aria-hidden', 'true');
    bricks.forEach(function (b) {
      var el = document.createElement('span');
      el.className = 'brick';
      el.style.cssText = '--x:' + b.x + ';--y:' + b.y + ';--w:' + b.w + ';--h:' + b.h + ';--c:' + b.c;
      wrap.appendChild(el);
    });
    section.insertBefore(wrap, section.firstChild);
  }

  function takeBricks() {
    var count = 3 + Math.floor(Math.random() * 3); // 3..5 per corner
    return pick(LAYOUTS).slice(0, count).map(function (b) {
      return { x: b.x, y: b.y, w: b.w, h: b.h };
    });
  }

  document.querySelectorAll('.section--bricks').forEach(function (section) {
    var tr = takeBricks();
    var bl = takeBricks();
    colorSection([tr, bl]);
    buildCorner(section, 'tr', tr);
    buildCorner(section, 'bl', bl);
  });

  /* ---------- Brick rows between the sections after Work ----------
     One row of bricks (1-4 studs long, random moodboard colours, neighbours never the same)
     filling the row's width exactly. Rebuilt when the number of studs that fit changes. */
  var rows = [];
  document.querySelectorAll('#work ~ section').forEach(function (section) {
    var row = document.createElement('div');
    row.className = 'brick-row';
    row.setAttribute('aria-hidden', 'true');
    section.parentNode.insertBefore(row, section);
    rows.push(row);
  });

  function fillRow(row) {
    var unit = parseFloat(getComputedStyle(row).getPropertyValue('--unit')) || 18;
    var studs = Math.floor(row.clientWidth / unit);
    if (studs === row._studs) return;
    row._studs = studs;
    row.textContent = '';
    var left = studs, prev = null, recent = [];
    while (left > 0) {
      var w = Math.min(left, pick([1, 2, 2, 3, 3, 4]));
      if (left - w === 1 && w > 1 && Math.random() < 0.5) w--;   // avoid always ending on a 1-stud brick
      // prefer a colour not used in the last two bricks, never the same as the one before
      var choices = COLORS.filter(function (c) { return c !== prev && recent.indexOf(c) < 0; });
      if (!choices.length) choices = COLORS.filter(function (c) { return c !== prev; });
      var c = pick(choices);
      var el = document.createElement('span');
      el.className = 'brick';
      el.style.cssText = '--w:' + w + ';--h:1;--c:' + c;
      row.appendChild(el);
      recent = [prev, c]; prev = c; left -= w;
    }
  }

  if (rows.length) {
    rows.forEach(fillRow);
    var rowTimer;
    window.addEventListener('resize', function () {
      clearTimeout(rowTimer);
      rowTimer = setTimeout(function () { rows.forEach(fillRow); }, 150);
    });
  }

  /* ---------- Hero: typing greeting (type, pause, delete, next word, loop) ---------- */
  var typed = document.querySelector('[data-typing]');
  /* Evening on the visitor's own clock (any time zone): 18:00-05:59 → "Bonsoir" instead of "Bonjour" */
  if (typed) {
    var hour = new Date().getHours();
    if (hour >= 18 || hour < 6) {
      var toSoir = function (s) { return s.replace(/Bonjour/g, 'Bonsoir'); };
      typed.setAttribute('data-typing', toSoir(typed.getAttribute('data-typing')));
      typed.textContent = toSoir(typed.textContent);
      var greeting = typed.closest('[aria-label]');
      if (greeting) greeting.setAttribute('aria-label', toSoir(greeting.getAttribute('aria-label')));
    }
  }
  if (typed && !reduceMotion) {
    var words = typed.getAttribute('data-typing').split('|');
    var w = 0, chars = words[0].length, deleting = true;
    var tick = function () {
      if (deleting) {
        chars--;
        if (chars <= 0) { deleting = false; w = (w + 1) % words.length; chars = 0; }
      } else {
        chars++;
      }
      typed.textContent = words[w].slice(0, Math.max(0, chars));
      var delay = deleting ? 70 : 120;
      if (!deleting && chars >= words[w].length) { deleting = true; delay = 1600; }
      if (deleting && chars <= 0) delay = 300;
      window.setTimeout(tick, delay);
    };
    window.setTimeout(tick, 1600);
  }

  /* ---------- Highlighter: draw left to right ----------
     Hero: shortly after load. Everything else: only once the visitor scrolls it into view. */
  var pendingHl = Array.prototype.slice.call(document.querySelectorAll('[data-highlight]'));
  var hlTimer = null;
  function drawVisibleHighlights(heroOnly) {
    hlTimer = null;
    pendingHl = pendingHl.filter(function (el) {
      if (heroOnly === true && !el.closest('.section--hero')) return true;
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.85 && r.bottom > 0) {
        el.classList.add('is-drawn');
        return false;
      }
      return true;
    });
    if (!pendingHl.length) {
      window.removeEventListener('scroll', queueHighlights);
      window.removeEventListener('resize', queueHighlights);
    }
  }
  function queueHighlights() {
    if (!hlTimer) hlTimer = window.setTimeout(drawVisibleHighlights, 100);
  }
  if (pendingHl.length) {
    window.addEventListener('scroll', queueHighlights, { passive: true });
    window.addEventListener('resize', queueHighlights);
    window.setTimeout(function () { drawVisibleHighlights(true); }, reduceMotion ? 0 : 500);
  }

  /* ---------- Floating mini tower: visible from Social Media (first work area) down,
     not on the Work section itself, which already shows the big tower ---------- */
  var mini = document.getElementById('mini-tower');
  var firstWorkArea = document.getElementById('social-media');
  if (mini && firstWorkArea) {
    var miniToggle = mini.querySelector('.mini-tower__toggle');
    var miniLinks = Array.prototype.slice.call(mini.querySelectorAll('.mt'));
    var targets = miniLinks.map(function (a) { return document.querySelector(a.getAttribute('href')); });

    miniToggle.addEventListener('click', function () {
      var open = mini.classList.toggle('is-open');
      miniToggle.setAttribute('aria-expanded', String(open));
    });
    mini.addEventListener('click', function (e) {
      if (e.target.closest('.mt')) {
        mini.classList.remove('is-open');
        miniToggle.setAttribute('aria-expanded', 'false');
      }
    });

    var miniPending = false;
    var updateMini = function () {
      miniPending = false;
      var vh = window.innerHeight;
      var show = firstWorkArea.getBoundingClientRect().top < vh * 0.5;
      mini.classList.toggle('is-visible', show);
      if (!show) { mini.classList.remove('is-open'); miniToggle.setAttribute('aria-expanded', 'false'); }
      // mark the work area currently on screen
      var current = -1;
      targets.forEach(function (t, i) {
        if (t && t.getBoundingClientRect().top < vh * 0.4) current = i;
      });
      var lastWork = targets[targets.length - 1];
      if (lastWork && lastWork.getBoundingClientRect().bottom < vh * 0.4) current = -1;
      miniLinks.forEach(function (a, i) {
        if (i === current) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    };
    var requestMini = function () {
      if (!miniPending) { miniPending = true; window.setTimeout(updateMini, 100); }
    };
    window.addEventListener('scroll', requestMini, { passive: true });
    window.addEventListener('resize', requestMini);
    updateMini();
  }

  /* ---------- Click-to-open tabs: first open on load, one at a time, click again to hide ---------- */
  document.querySelectorAll('[data-tabs]').forEach(function (group) {
    var buttons = Array.prototype.slice.call(group.querySelectorAll('.tabs__btn'));

    function setOpen(target) {
      buttons.forEach(function (btn) {
        var panel = document.getElementById(btn.getAttribute('aria-controls'));
        var open = btn === target;
        btn.setAttribute('aria-expanded', String(open));
        if (panel) panel.hidden = !open;
        if (!open && panel) pauseVideosIn(panel);
      });
    }

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var isOpen = btn.getAttribute('aria-expanded') === 'true';
        setOpen(isOpen ? null : btn);
        // let auto-playing previews inside a newly opened panel start
        window.dispatchEvent(new Event('scroll'));
      });
    });

    setOpen(buttons[0] || null);
  });

  function pauseVideosIn(root) {
    root.querySelectorAll('video').forEach(function (v) { v.pause(); });
  }

  /* ---------- Click-to-play videos (thumbnail = first frame) ---------- */
  document.querySelectorAll('[data-video]').forEach(function (frame) {
    var video = frame.querySelector('video');
    if (!video) return;
    video.removeAttribute('controls');

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'frame__play';
    btn.setAttribute('aria-label', 'Play video');
    frame.appendChild(btn);

    btn.addEventListener('click', function () {
      document.querySelectorAll('[data-video] video').forEach(function (other) {
        if (other !== video) other.pause();
      });
      btn.remove();
      video.controls = true;
      video.muted = false;
      video.play();
    });
  });

  /* ---------- Auto-playing previews (landing pages): play while visible ---------- */
  /* A light scroll check (instead of IntersectionObserver) so it also works in embedded previews. */
  var autoVideos = Array.prototype.slice.call(document.querySelectorAll('video[data-autoplay]'));
  if (autoVideos.length && !reduceMotion) {
    autoVideos.forEach(function (v) {
      v.removeAttribute('controls');
      v.muted = true;
    });

    var ticking = false;
    var checkAutoplay = function () {
      ticking = false;
      var vh = window.innerHeight || document.documentElement.clientHeight;
      autoVideos.forEach(function (v) {
        var r = v.getBoundingClientRect();
        var visible = r.height > 0 && Math.min(r.bottom, vh) - Math.max(r.top, 0) > r.height * 0.35;
        if (visible && v.paused) {
          var p = v.play();
          if (p && p.catch) p.catch(function () { v.controls = true; /* autoplay blocked: let the visitor press play */ });
        } else if (!visible && !v.paused) {
          v.pause();
        }
      });
    };
    var requestCheck = function () {
      if (!ticking) { ticking = true; window.setTimeout(checkAutoplay, 120); }
    };
    window.addEventListener('scroll', requestCheck, { passive: true });
    window.addEventListener('resize', requestCheck);
    window.addEventListener('load', requestCheck);
    requestCheck();
  }

  /* ---------- Tall screenshots that scroll inside their frame: hide the hint once used ---------- */
  document.querySelectorAll('.frame__scroller').forEach(function (s) {
    s.addEventListener('scroll', function () {
      if (s.scrollTop > 10) s.parentNode.classList.add('is-scrolled');
    }, { passive: true });
  });

  /* ---------- Click to enlarge (dense report images) ----------
     Opens the image over the page, fitted to the screen; clicking the image toggles full size. */
  var zoomTargets = document.querySelectorAll('[data-zoom]');
  if (zoomTargets.length) {
    var zoom = document.createElement('div');
    zoom.className = 'zoom';
    zoom.setAttribute('role', 'dialog');
    zoom.setAttribute('aria-modal', 'true');
    zoom.setAttribute('aria-label', 'Enlarged image');
    zoom.innerHTML = '<button type="button" class="zoom__close" aria-label="Close">&times;</button>' +
      '<p class="zoom__tip">Click the image to switch between fit-to-screen and full size. Press Esc to close.</p>' +
      '<img class="zoom__img" alt="">';
    document.body.appendChild(zoom);
    var zoomImg = zoom.querySelector('.zoom__img');
    var zoomClose = zoom.querySelector('.zoom__close');
    var zoomReturn = null;

    var openZoom = function (img) {
      zoomReturn = document.activeElement;
      zoomImg.src = img.currentSrc || img.src;
      zoomImg.alt = img.alt;
      zoom.style.setProperty('--w', (img.naturalWidth || img.getAttribute('width')) + 'px');
      zoom.classList.remove('is-full');
      zoom.classList.add('is-open');
      zoom.scrollTop = 0;
      document.body.classList.add('zoom-open');
      zoomClose.focus();
    };
    var closeZoom = function () {
      zoom.classList.remove('is-open');
      document.body.classList.remove('zoom-open');
      if (zoomReturn) zoomReturn.focus();
    };

    zoomTargets.forEach(function (fig) {
      var img = fig.querySelector('img');
      if (!img) return;
      fig.setAttribute('tabindex', '0');
      fig.setAttribute('role', 'button');
      fig.setAttribute('aria-label', 'Enlarge image: ' + img.alt);
      fig.addEventListener('click', function () { openZoom(img); });
      fig.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openZoom(img); }
      });
    });
    zoomClose.addEventListener('click', closeZoom);
    zoom.addEventListener('click', function (e) { if (e.target === zoom) closeZoom(); });
    zoomImg.addEventListener('click', function () { zoom.classList.toggle('is-full'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && zoom.classList.contains('is-open')) closeZoom();
    });
  }

  /* ---------- Reading progress strip under the navigation bar ---------- */
  var progressBar = document.querySelector('.scroll-progress__bar');
  if (progressBar) {
    var progressQueued = false;
    var updateProgress = function () {
      progressQueued = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      progressBar.style.setProperty('--progress', (p * 100).toFixed(2) + '%');
    };
    var queueProgress = function () {
      if (!progressQueued) { progressQueued = true; requestAnimationFrame(updateProgress); }
    };
    window.addEventListener('scroll', queueProgress, { passive: true });
    window.addEventListener('resize', queueProgress);
    window.addEventListener('load', queueProgress);
    updateProgress();
  }
})();
