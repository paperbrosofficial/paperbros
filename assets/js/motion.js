/* Paper Bros — motion. Everything here is decoration: the shop works the same without it,
   and it stays still for visitors whose device asks for reduced motion. */
(function () {
  'use strict';
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ---------- hero: print dots that swell around the pointer ----------
  function dots() {
    var c = $('#heroDots');
    if (!c) return;
    var hero = c.parentNode, ctx = c.getContext('2d'), w, h, step;
    var px = -999, py = -999, tx = -999, ty = -999, pull = 0, visible = true, last = 0;
    function size() {
      var r = Math.min(window.devicePixelRatio || 1, 1.5);
      w = hero.clientWidth; h = hero.clientHeight; step = w < 700 ? 13 : 15;
      c.width = w * r; c.height = h * r;
      ctx.setTransform(r, 0, 0, r, 0, 0);
      draw(0);
    }
    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#4aa5d4';
      ctx.beginPath();
      for (var row = 0, y = 0; y < h + step; y += step * 0.86, row++) {
        for (var x = row % 2 ? step / 2 : 0; x < w + step; x += step) {
          // bigger towards the bottom, like the printed covers, with a slow swell passing through
          var r = 0.7 + 2.5 * Math.pow(y / h, 1.3) + 0.55 * Math.sin(x * 0.006 + y * 0.01 - t * 0.0009);
          if (pull > 0.01) {
            var d = Math.hypot(x - px, y - py);
            if (d < 170) r += 3.6 * pull * Math.pow(1 - d / 170, 2);
          }
          if (r > 0.3) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.283); }
        }
      }
      ctx.fill();
    }
    function frame(t) {
      if (!visible) return;
      if (t - last > 32) {
        last = t;
        px += (tx - px) * 0.2; py += (ty - py) * 0.2;
        draw(t);
      }
      requestAnimationFrame(frame);
    }
    size();
    window.addEventListener('resize', size);
    if (calm) return;
    if (finePointer) {
      hero.addEventListener('pointermove', function (e) {
        var b = hero.getBoundingClientRect();
        tx = e.clientX - b.left; ty = e.clientY - b.top;
        if (!pull) { px = tx; py = ty; }
        pull = 1;
      });
      hero.addEventListener('pointerleave', function () { pull = 0; });
    }
    new IntersectionObserver(function (en) {
      var now = en[0].isIntersecting;
      if (now && !visible) { visible = true; requestAnimationFrame(frame); }
      visible = now;
    }).observe(hero);
    requestAnimationFrame(frame);
  }

  // ---------- opening: the wall can be paused ----------
  function wall() {
    var b = $('#wallPause'), box = $('.wall-hero');
    if (!b) return;
    if (calm) { b.hidden = true; return; }
    b.addEventListener('click', function () { b.textContent = box.classList.toggle('still') ? 'Play' : 'Pause'; });
  }

  // ---------- opening: the letters of "sorted by topic" sort themselves ----------
  function sortWords() {
    var box = $('#sortWords');
    if (!box) return;
    box.innerHTML = box.textContent.split(' ').map(function (w) {
      return '<span class="w">' + w.split('').map(function (l) { return '<span class="l">' + l + '</span>'; }).join('') + '</span>';
    }).join(' ');
    var letters = $$('.l', box), busy = false;
    // Each letter starts in another letter's place, tilted, then they swap until the words read correctly.
    var order = [7, 3, 11, 0, 9, 1, 12, 5, 2, 10, 4, 8, 6], tilt = [-24, 18, 30, -16, 22, -30, 14, -20, 26, -14, 20, -26, 16];
    function play(hold) {
      if (busy || calm || !box.animate) return;
      busy = true;
      var x = letters.map(function (el) { return el.offsetLeft + el.offsetWidth / 2; });
      // Whatever happens (a paused tab, a slow phone), the words are readable again within 3 seconds.
      setTimeout(function () { letters.forEach(function (el) { el.getAnimations().forEach(function (an) { an.cancel(); }); }); busy = false; }, 3000);
      Promise.all(letters.map(function (el, i) {
        var dx = x[order[i]] - x[i], up = i % 2 ? 1 : -1;
        var from = 'translate(' + dx + 'px,' + up * 0.1 + 'em) rotate(' + tilt[i] + 'deg)';
        var half = 'translate(' + dx * 0.45 + 'px,' + up * 0.42 + 'em) rotate(' + tilt[i] * -0.4 + 'deg)';
        return el.animate([
          { transform: from, easing: 'linear' },
          { transform: from, offset: hold, easing: 'ease-in' },
          { transform: half, offset: hold + (1 - hold) * 0.45, easing: 'cubic-bezier(.2, 1.3, .5, 1)' },
          { transform: 'none' }
        ], { duration: 1500, delay: i * 45, fill: 'backwards' }).finished;
      })).then(function () { busy = false; }, function () { busy = false; });
    }
    var ready = document.fonts && document.fonts.load ? document.fonts.load('40px Shrikhand') : Promise.resolve();
    ready.then(function () { play(0.35); }, function () { play(0.35); });
    // Pointing at the words plays it again.
    box.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') play(0.12); });
  }

  // ---------- things that play once when they scroll into view ----------
  function reveals() {
    var list = $$('.depts, .folders, .product-grid, .steps, .fb-cover, .why-list');
    if (calm || !window.IntersectionObserver) { list.forEach(function (el) { el.classList.add('seen'); }); return; }
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('seen');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    list.forEach(function (el) {
      // Never hide something the visitor can already see.
      if (el.getBoundingClientRect().top < window.innerHeight) { el.classList.add('seen'); return; }
      el.classList.add('will-play');
      io.observe(el);
    });
  }

  // ---------- product page: the book turns with the pointer ----------
  function tilt() {
    var stage = $('#pdStage'), book = stage && $('.bk', stage);
    if (!book || calm || !finePointer) return;
    stage.addEventListener('pointermove', function (e) {
      var b = stage.getBoundingClientRect();
      book.style.setProperty('--ry', ((e.clientX - b.left) / b.width - 0.5) * 34 - 14 + 'deg');
      book.style.setProperty('--rx', (0.5 - (e.clientY - b.top) / b.height) * 12 + 'deg');
    });
    stage.addEventListener('pointerleave', function () { book.style.removeProperty('--ry'); book.style.removeProperty('--rx'); });
  }

  // ---------- add to cart: the book flies into the cart ----------
  document.addEventListener('pb:added', function (e) {
    var from = e.detail.from, img = null;
    if (calm || !from) return;
    var box = from.closest('.product, .feature-book, .pd-set, .pd-grid, .pd-page');
    if (box) img = $('#pdImg', box) || $('.bk img', box) || $('img', box);
    if (!img || !img.animate) return;
    var a = img.getBoundingClientRect(), z = $('#cartBtn').getBoundingClientRect();
    if (a.bottom < 0 || a.top > window.innerHeight) return;
    var fly = img.cloneNode();
    fly.removeAttribute('id');
    fly.className = 'fly';
    fly.style.cssText = 'left:' + a.left + 'px;top:' + a.top + 'px;width:' + a.width + 'px;height:' + a.height + 'px';
    document.body.appendChild(fly);
    var dx = z.left + z.width / 2 - (a.left + a.width / 2), dy = z.top + z.height / 2 - (a.top + a.height / 2), s = 26 / a.width;
    fly.animate([
      { transform: 'none', opacity: 1 },
      { transform: 'translate(' + dx * 0.35 + 'px,' + (dy * 0.35 - 50) + 'px) scale(' + (0.55 + s * 0.45) + ') rotate(-8deg)', opacity: 1, offset: 0.45 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ') rotate(6deg)', opacity: 0.3 }
    ], { duration: 620, easing: 'cubic-bezier(.4, 0, .3, 1)' }).finished.then(function () { fly.remove(); }, function () { fly.remove(); });
  });

  // ---------- page changes: the cover you click becomes the cover on its page ----------
  function idOf(url) { try { return new URL(url, location.href).searchParams.get('id'); } catch (x) { return null; } }
  function name(img) {
    $$('.vt-book').forEach(function (el) { el.classList.remove('vt-book'); });
    if (img) img.classList.add('vt-book');
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href*="product.html?id="]');
    if (!a || calm) return;
    var box = a.closest('.product, .feature-book, .pd-set li, .search-list a');
    var img = box && $('img', box);
    if (img) name(img);
  });
  window.addEventListener('pagereveal', function (e) {
    if (!e.viewTransition || document.body.getAttribute('data-page') !== 'home') return;
    var from = window.navigation && navigation.activation && navigation.activation.from;
    var id = from && idOf(from.url), img = null;
    if (id) $$('img[data-cover]').forEach(function (el) { if (!img && el.getAttribute('data-cover') === id) img = el; });
    var r = img && img.getBoundingClientRect();
    name(r && r.bottom > 0 && r.top < window.innerHeight ? img : null);
  });

  dots(); wall(); sortWords(); reveals(); tilt();
})();
