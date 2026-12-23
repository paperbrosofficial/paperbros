/* Paper Bros — storefront logic */
(function () {
  'use strict';

  var PAGE = document.body.getAttribute('data-page'); // 'home' or 'product'
  var CART_KEY = 'pb_cart_v1';
  var CITY_KEY = 'pb_city';
  var BKASH_WA = 'bKash (via WhatsApp)';
  var DRAFT_KEY = 'pb_admin_draft';
  var FORM_ENDPOINT = 'https://formsubmit.co/ajax/';

  var PREVIEW = new URLSearchParams(location.search).has('preview');
  var DATA = (function () {
    if (PREVIEW) {
      try {
        var d = JSON.parse(localStorage.getItem(DRAFT_KEY));
        if (d && d.products && d.settings) return d;
      } catch (e) { /* ignore */ }
    }
    return window.PB_DEFAULT_DATA;
  })();
  var S = DATA.settings;
  var CATS = window.PB_CATEGORIES;
  var TYPES = window.PB_TYPES;
  var SUBJ = {};
  DATA.subjects.forEach(function (s) { SUBJ[s.id] = s; });
  var PRODUCTS = DATA.products.filter(function (p) { return SUBJ[p.subject]; });
  function isALevel(p) { return (SUBJ[p.subject] || {}).level === 'A'; }
  function isTeacher(p) { return p.type === 'teacher'; }
  // Teacher's Resources have their own section, so they stay out of the student catalogs.
  var T_PRODUCTS = PRODUCTS.filter(isTeacher);
  var O_PRODUCTS = PRODUCTS.filter(function (p) { return !isTeacher(p) && !isALevel(p); });
  var A_PRODUCTS = PRODUCTS.filter(function (p) { return !isTeacher(p) && isALevel(p); });
  var BY_ID = {};
  PRODUCTS.forEach(function (p) { BY_ID[p.id] = p; });

  // ---------- helpers ----------
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) { return '৳' + Number(n || 0).toLocaleString('en-US'); }
  function store(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ } }
  function read(key, fallback) { try { var v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch (e) { return fallback; } }
  function waNumber() { return String(S.whatsapp || S.hotline || '').replace(/\D/g, ''); }
  function telHref(n) { return 'tel:' + String(n || '').replace(/[^\d+]/g, ''); }
  function isPhone(v) { return /^(?:\+?88)?01[3-9]\d{8}$/.test(String(v).replace(/[\s-]/g, '')); }
  function isEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }

  // ---------- links ----------
  function link(page, params, hash) {
    var q = Object.keys(params || {}).map(function (k) { return k + '=' + encodeURIComponent(params[k]); });
    if (PREVIEW) q.push('preview=1');
    return page + (q.length ? '?' + q.join('&') : '') + (hash ? '#' + hash : '');
  }
  function productUrl(p, hash) { return link('product.html', { id: p.id }, hash); }
  function homeUrl(hash, params) { return PAGE === 'home' && !params ? '#' + hash : link('index.html', params, hash); }

  var toastTimer;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }

  // ---------- static content from settings ----------
  function fillSettings() {
    if (PREVIEW) $('#previewBar').hidden = false;
    var ann = $('#announce');
    ann.innerHTML = S.announcement ? esc(S.announcement).replace(/(Free shipping[^·]*|Free preview[^·]*|Cash on Delivery|bKash)/gi, '<b>$1</b>') : '';

    if (PAGE === 'home') fillHomeText();

    $('#footerContact').innerHTML =
      '<li><a href="' + esc(telHref(S.hotline)) + '">' + esc(S.hotline) + '</a></li>' +
      '<li><a href="mailto:' + esc(S.orderEmail) + '">' + esc(S.orderEmail) + '</a></li>' +
      '<li>' + esc(S.location) + '</li>';
    var cats = Object.keys(CATS).filter(function (k) { return O_PRODUCTS.some(function (p) { return matchesCat(p, k); }); });
    function catLink(k, label) { return '<li><a href="' + esc(homeUrl('catalog', PAGE === 'home' ? null : { cat: k })) + '" data-cat="' + k + '">' + esc(label) + '</a></li>'; }
    $('#footerCats').innerHTML = cats.map(function (k) { return catLink(k, CATS[k]); }).join('') + catLink('notes', 'Revision Notes') +
      (A_PRODUCTS.length ? '<li><a href="' + esc(homeUrl('alevel')) + '">A Level Past Papers</a></li>' : '') +
      (T_PRODUCTS.length ? '<li><a href="' + esc(homeUrl('teachers')) + '">Teacher\'s Resources</a></li>' : '');
    if (!T_PRODUCTS.length) $$('.nav a[href$="#teachers"]').forEach(function (a) { a.hidden = true; });

    var soc = [];
    if (S.instagram) soc.push('<a href="' + esc(S.instagram) + '" target="_blank" rel="noopener" aria-label="Instagram"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor"/></svg></a>');
    if (S.facebook) soc.push('<a href="' + esc(S.facebook) + '" target="_blank" rel="noopener" aria-label="Facebook"><svg viewBox="0 0 24 24"><path d="M14 8h3V4h-3a4 4 0 0 0-4 4v2H7v4h3v7h4v-7h3l1-4h-4V8z" fill="currentColor"/></svg></a>');
    if (waNumber()) soc.push('<a href="https://wa.me/' + waNumber() + '" target="_blank" rel="noopener" aria-label="WhatsApp"><svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg></a>');
    $('#socials').innerHTML = soc.join('');
    $('#year').textContent = new Date().getFullYear();
  }

  function fillHomeText() {
    var free = Number(S.freeShippingThreshold) || 0;
    $('#stepDelivery').textContent = 'Your books are delivered to your door in ' + S.deliveryTime + '.';
    $('#faqTime').textContent = 'Usually ' + S.deliveryTime + ' after we confirm your order.';
    $('#faqDelivery').textContent =
      'Inside Dhaka: ' + money(S.deliveryInsideDhaka) + '. Outside Dhaka: ' + money(S.deliveryOutsideDhaka) + '.' +
      (free > 0 ? ' Orders of ' + money(free) + ' or more ship free.' : '');
    var pay = [];
    if (S.payment.bkashWhatsapp && waNumber()) pay.push('Pay with bKash: choose "bKash (pay on WhatsApp)" at checkout, then message us on WhatsApp (' + S.hotline + ') and we\'ll send you our bKash number.');
    if (S.payment.cod) pay.push('Cash on delivery is also available: pay the rider when your order arrives.');
    if (S.payment.bkash) pay.push('bKash: send money to ' + S.payment.bkash + ' and enter the transaction ID at checkout.');
    if (S.payment.nagad) pay.push('Nagad: send money to ' + S.payment.nagad + ' and enter the transaction ID at checkout.');
    $('#faqPayment').textContent = pay.join(' ');

    var h = $('#cHotline'); h.textContent = S.hotline; h.href = telHref(S.hotline);
    var e = $('#cEmail'); e.textContent = S.orderEmail; e.href = 'mailto:' + S.orderEmail;
    $('#cLocation').textContent = S.location;
    var wa = $('#cWhatsapp');
    if (waNumber()) wa.href = 'https://wa.me/' + waNumber(); else wa.hidden = true;
  }

  // Department tiles under the hero
  function renderDepts() {
    var papers = O_PRODUCTS.filter(function (p) { return p.type === 'topical' || p.type === 'model'; });
    var notes = O_PRODUCTS.filter(function (p) { return matchesCat(p, 'notes'); });
    var tiles = [
      { list: papers, t: 'O Level papers', d: 'Topical books and model papers', hash: 'catalog', cat: 'all' },
      { list: notes, t: 'Revision notes', d: 'Notes and formula sheets', hash: 'catalog', cat: 'notes' },
      { list: A_PRODUCTS, t: 'A Level papers', d: 'Topical and yearly, all variants', hash: 'alevel' },
      { list: T_PRODUCTS, t: 'Teacher\'s Resources', d: 'Solutions with examiner-style comments', hash: 'teachers' }
    ];
    $('#depts').innerHTML = tiles.filter(function (x) { return x.list.length; }).map(function (x) {
      var img = x.list.filter(function (p) { return p.image; })[0];
      return '<a class="dept" href="#' + x.hash + '"' + (x.cat ? ' data-cat="' + x.cat + '"' : '') + '>' +
        '<span><strong>' + esc(x.t) + '</strong><small>' + esc(x.d) + '</small></span>' +
        (img ? '<span class="bk"><img src="' + esc(img.image) + '" alt=""></span>' : '') + '</a>';
    }).join('');
  }

  var ICON_PDF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 10v6m-3-3 3 3 3-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function byline(p) {
    return (p.titleAlt ? '<p class="title-alt" lang="bn">' + esc(p.titleAlt) + '</p>' : '') +
      (p.author ? '<p class="byline">by <b>' + esc(p.author) + '</b></p>' : '');
  }
  function hasPreview(p) { return !!(p.previews && p.previews.length); }
  function slugName(s) { return String(s).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

  // If a cover image is missing, fall back to the coloured text cover.
  document.addEventListener('error', function (e) {
    var img = e.target;
    if (!img || img.tagName !== 'IMG') return;
    var id = img.getAttribute('data-cover');
    if (id && BY_ID[id]) {
      var cover = img.closest('.cover');
      if (cover) { cover.classList.remove('has-img'); cover.innerHTML = (cover.querySelector('.badge') ? cover.querySelector('.badge').outerHTML : '') + textCover(BY_ID[id]); }
    } else if (img.classList.contains('cart-thumb-img')) {
      img.style.visibility = 'hidden';
    }
  }, true);

  // ---------- subjects ----------
  // Each subject is a folder with its own covers sticking out.
  var FIRST_IN_FOLDER = { topical: 0, model: 0, teacher: 0, notes: 1, yearly: 2, formulas: 3 };
  function renderSubjects() {
    function folder(s) {
      var list = PRODUCTS.filter(function (p) { return p.subject === s.id; });
      var low = Math.min.apply(null, list.map(function (p) { return p.price; }));
      var pics = list.filter(function (p) { return p.image; }).sort(function (x, y) { return FIRST_IN_FOLDER[x.type] - FIRST_IN_FOLDER[y.type]; }).slice(0, 3);
      return '<button class="folder" data-subject="' + esc(s.id) + '" style="--c:' + esc(s.color) + '">' +
        '<span class="f-books">' + pics.map(function (p) { return '<img src="' + esc(p.image) + '" alt="" loading="lazy">'; }).join('') + '</span>' +
        '<span class="f-front"><strong>' + esc(s.name) + '</strong><i>' + esc(s.code) + '</i>' +
        '<small>' + (list.length === 1 ? '1 item, ' : list.length + ' items from ') + money(low) + '</small></span></button>';
    }
    var used = DATA.subjects.filter(function (s) { return PRODUCTS.some(function (p) { return p.subject === s.id; }); });
    function group(title, subs) {
      return subs.length ? '<h3 class="folder-group">' + title + '</h3><div class="folders">' + subs.map(folder).join('') + '</div>' : '';
    }
    $('#subjectGrid').innerHTML = group('O Level', used.filter(function (s) { return s.level !== 'A'; })) + group('A Level', used.filter(function (s) { return s.level === 'A'; }));
  }

  // ---------- opening: the wall of covers ----------
  var WALL = [
    ['eng-mp1', 'phy-p2', 'chem-notes', 'a-math-p1-y', 'bus-p1'],
    ['ben-p1-solutions', 'bio-notes', 'mathd-p1', 'a-chem-p1', 'cs-p1'],
    ['phy-notes', 'addm-p1', 'a-bio-p1-y', 'eco-notes', 'acc-p1'],
    ['chem-p1', 'a-phy-p1', 'eng-mp2', 'bio-p1', 'a-math-p3']
  ];
  function renderWall() {
    if (!$('#wall')) return;
    $('#wall').innerHTML = WALL.map(function (ids) {
      var one = ids.map(function (id) { return BY_ID[id]; }).filter(function (p) { return p && p.image; }).map(function (p) {
        return '<a href="' + esc(productUrl(p)) + '" tabindex="-1"><img src="' + esc(p.image) + '" alt=""></a>';
      }).join('');
      return '<div class="wall-col">' + one + one + '</div>'; // twice, so the scroll loops without a gap
    }).join('');
  }

  // Long lists show the first 8 until the visitor asks for the rest.
  var FIRST = 8, expanded = { o: false, a: false };
  function firstOf(list, key, wrap) {
    var cut = !expanded[key] && list.length > FIRST + 1;
    $(wrap).hidden = !cut;
    $('button', $(wrap)).textContent = 'Show all ' + list.length + ' products';
    return cut ? list.slice(0, FIRST) : list;
  }
  // Deal the cards out again after a filter changes.
  function deal(grid) {
    grid = $(grid);
    grid.classList.remove('deal'); void grid.offsetWidth; grid.classList.add('deal');
  }

  // ---------- A Level section ----------
  var alState = { type: 'all', subject: '' };
  function renderALevel() {
    if (!$('#alGrid')) return;
    var types = [['all', 'All papers'], ['topical', 'Topical'], ['yearly', 'Yearly']];
    $('#alTypes').innerHTML = types.map(function (t) {
      var n = A_PRODUCTS.filter(function (p) { return t[0] === 'all' || p.type === t[0]; }).length;
      var on = alState.type === t[0];
      return '<button class="seg' + (on ? ' active' : '') + '" data-al-type="' + t[0] + '" aria-pressed="' + on + '">' + t[1] + '<span class="n">' + n + '</span></button>';
    }).join('');
    var subs = DATA.subjects.filter(function (s) { return s.level === 'A'; });
    $('#alChips').innerHTML = [['', 'All subjects']].concat(subs.map(function (s) { return [s.id, s.name + ' ' + s.code]; })).map(function (d) {
      var on = alState.subject === d[0];
      return '<button class="chip' + (on ? ' active' : '') + '" data-al-subject="' + esc(d[0]) + '" aria-pressed="' + on + '">' + esc(d[1]) + '</button>';
    }).join('');
    var list = A_PRODUCTS.filter(function (p) {
      return (alState.type === 'all' || p.type === alState.type) && (!alState.subject || p.subject === alState.subject);
    });
    $('#alGrid').innerHTML = firstOf(list, 'a', '#alMoreWrap').map(productCard).join('');
    $('#alCount').textContent = list.length + ' product' + (list.length === 1 ? '' : 's') +
      (alState.subject ? ' in A Level ' + SUBJ[alState.subject].name : ' across all A Level subjects');
  }

  // Filter the right section to one subject; returns that section's id.
  function showSubject(id) {
    var list = PRODUCTS.filter(function (p) { return p.subject === id; });
    if (!list.length) return 'subjects';
    if (list.every(isTeacher)) return 'teachers';
    if (SUBJ[id].level === 'A') { alState = { type: 'all', subject: id }; renderALevel(); return 'alevel'; }
    state.cat = 'all'; state.q = ''; $('#search').value = '';
    state.subject = id;
    renderChips(); renderProducts();
    return 'catalog';
  }

  // ---------- catalog ----------
  var state = { cat: 'all', q: '', sort: 'default', subject: '' };

  function renderChips() {
    var defs = [['all', 'All items']].concat(Object.keys(CATS).map(function (k) { return [k, CATS[k]]; })).concat([['notes', 'Revision Notes']]);
    $('#chips').innerHTML = defs.map(function (d) {
      var n = O_PRODUCTS.filter(function (p) { return matchesCat(p, d[0]); }).length;
      if (!n && d[0] !== 'all') return '';
      return '<button class="chip' + (state.cat === d[0] ? ' active' : '') + '" role="tab" aria-selected="' + (state.cat === d[0]) + '" data-cat="' + d[0] + '">' +
        esc(d[1]) + '<span class="n">' + n + '</span></button>';
    }).join('');
  }

  function matchesCat(p, cat) {
    if (cat === 'all') return true;
    if (cat === 'notes') return p.type === 'notes' || p.type === 'formulas';
    return SUBJ[p.subject].category === cat;
  }

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var list = O_PRODUCTS.filter(function (p) {
      if (!matchesCat(p, state.cat)) return false;
      if (state.subject && p.subject !== state.subject) return false;
      if (!q) return true;
      var s = SUBJ[p.subject];
      return [p.title, p.paper, p.desc, s.name, s.code, TYPES[p.type]].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    var order = {};
    DATA.subjects.forEach(function (s, i) { order[s.id] = i; });
    var sorters = {
      'default': function (a, b) { return order[a.subject] - order[b.subject]; },
      'price-asc': function (a, b) { return a.price - b.price; },
      'price-desc': function (a, b) { return b.price - a.price; },
      'name': function (a, b) { return a.title.localeCompare(b.title); }
    };
    return list.slice().sort(sorters[state.sort] || sorters['default']);
  }

  function textCover(p) {
    var s = SUBJ[p.subject];
    var typeLabel = (p.type === 'topical' ? 'Topical' : TYPES[p.type] || '') + (p.paper ? ' · ' + p.paper : '');
    return '<span class="book"><span class="cover-code">' + esc(s.code) + '</span>' +
      '<span class="cover-subject">' + esc(s.name) + '</span>' +
      '<span class="cover-type">' + esc(typeLabel) + '</span></span>';
  }

  function productCard(p) {
    var s = SUBJ[p.subject];
    var inCart = cart[p.id];
    var badge = !p.inStock ? '<span class="badge out">Out of stock</span>' : (p.badge ? '<span class="badge">' + esc(p.badge) + '</span>' : '');
    var old = p.oldPrice && p.oldPrice > p.price ? '<s>' + money(p.oldPrice) + '</s>' : '';
    var btn = !p.inStock
      ? '<button class="btn btn-ghost add-btn" disabled>Sold out</button>'
      : '<button class="btn btn-primary add-btn' + (inCart ? ' added' : '') + '" data-add="' + esc(p.id) + '">' + (inCart ? 'In cart (' + inCart + ')' : 'Add to cart') + '</button>';
    var url = esc(productUrl(p));
    var cover = '<div class="cover' + (p.image ? ' has-img' : '') + '" style="--c:' + esc(s.color) + '">' + badge +
      '<a class="cover-btn" href="' + url + '" tabindex="-1" aria-hidden="true">' +
      (p.image ? '<span class="bk"><img src="' + esc(p.image) + '" alt="" loading="lazy" data-cover="' + esc(p.id) + '"></span>' : textCover(p)) + '</a></div>';
    var preview = hasPreview(p)
      ? '<a class="preview-link" href="' + esc(productUrl(p, 'preview')) + '">' + ICON_PDF + 'Free preview</a>'
      : '';
    return '<article class="product' + (p.inStock ? '' : ' is-out') + '">' + cover +
      '<div class="product-body">' +
        '<p class="product-meta">' + esc(TYPES[p.type] || '') + '</p>' +
        '<h3><a href="' + url + '">' + esc(p.title) + '</a></h3>' +
        '<p class="desc">' + esc(p.desc) + '</p>' + preview +
        '<div class="product-foot"><span class="price">' + money(p.price) + old + '</span>' + btn + '</div>' +
      '</div></article>';
  }

  // ---------- Teacher's Resources ----------
  // One book gets a wide feature card; two or more use the normal grid.
  function renderTeachers() {
    if (!T_PRODUCTS.length) { $('#teachers').hidden = true; return; }
    if (T_PRODUCTS.length > 1) {
      $('#teacherGrid').innerHTML = '<div class="product-grid">' + T_PRODUCTS.map(productCard).join('') + '</div>';
      return;
    }
    var p = T_PRODUCTS[0], s = SUBJ[p.subject], url = esc(productUrl(p));
    $('#teacherGrid').innerHTML = '<article class="feature-book" style="--c:' + esc(s.color) + '">' +
      '<a class="fb-cover" href="' + url + '" tabindex="-1" aria-hidden="true">' + (p.image ? '<span class="bk"><img src="' + esc(p.image) + '" alt="" data-cover="' + esc(p.id) + '"></span>' : textCover(p)) + '</a>' +
      '<div class="fb-info">' +
        '<p class="product-meta">' + (s.level === 'A' ? 'A Level ' : 'O Level ') + esc(s.name + ' ' + s.code) + '</p>' +
        '<h3><a href="' + url + '">' + esc(p.title) + '</a></h3>' + byline(p) +
        '<ul class="ticks">' + highlights(p).slice(0, 4).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
        '<div class="fb-foot"><span class="price">' + money(p.price) + '</span>' +
          (p.inStock ? '<button class="btn btn-accent add-btn" data-add="' + esc(p.id) + '">Add to cart</button>' : '<button class="btn btn-ghost" disabled>Sold out</button>') +
          '<a class="btn btn-ghost" href="' + url + '">View details</a></div>' +
      '</div></article>';
  }

  function renderProducts() {
    var list = filtered();
    $('#productGrid').innerHTML = firstOf(list, 'o', '#moreWrap').map(productCard).join('');
    $('#emptyState').hidden = list.length > 0;
    var label = list.length + ' product' + (list.length === 1 ? '' : 's');
    if (state.subject) label += ' in ' + SUBJ[state.subject].name + ' · <a href="#" id="clearSubject">show all subjects</a>';
    $('#resultCount').innerHTML = label;
    var cs = $('#clearSubject');
    if (cs) cs.addEventListener('click', function (e) { e.preventDefault(); state.subject = ''; renderProducts(); });
    renderALevel();
  }

  function setCategory(cat) {
    state.cat = cat; state.subject = '';
    renderChips(); renderProducts(); deal('#productGrid');
  }

  // ---------- cart ----------
  var MAX_QTY = 20;
  var CALM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function loadCart() {
    var c = read(CART_KEY, {});
    Object.keys(c).forEach(function (id) { if (!BY_ID[id] || !BY_ID[id].inStock) delete c[id]; });
    return c;
  }
  var cart = loadCart();

  function cartLines() {
    return Object.keys(cart).map(function (id) { return { p: BY_ID[id], qty: cart[id] }; }).filter(function (l) { return l.p; });
  }
  function subtotal() { return cartLines().reduce(function (sum, l) { return sum + l.p.price * l.qty; }, 0); }
  function itemCount() { return cartLines().reduce(function (n, l) { return n + l.qty; }, 0); }

  function deliveryFee(city, sub) {
    if (!city) return null;
    var free = Number(S.freeShippingThreshold) || 0;
    if (free > 0 && sub >= free) return 0;
    return city === 'Dhaka' ? Number(S.deliveryInsideDhaka) || 0 : Number(S.deliveryOutsideDhaka) || 0;
  }

  function saveCart() { store(CART_KEY, cart); refreshCart(); }
  function refreshCart() {
    renderCart();
    $$('.add-btn[data-add]').forEach(function (b) {
      var n = cart[b.getAttribute('data-add')];
      b.classList.toggle('added', !!n);
      b.textContent = n ? 'In cart (' + n + ')' : 'Add to cart';
    });
    if (PAGE === 'product') updateBuyBox();
  }

  function addToCart(id, qty, from) {
    var p = BY_ID[id];
    if (!p || !p.inStock) return;
    cart[id] = Math.min((cart[id] || 0) + (qty || 1), MAX_QTY);
    saveCart();
    var btn = $('#cartBtn');
    btn.classList.remove('bump'); void btn.offsetWidth; btn.classList.add('bump');
    toast(p.title + ' added to cart');
    document.dispatchEvent(new CustomEvent('pb:added', { detail: { from: from } }));
  }

  function renderCart() {
    var lines = cartLines();
    var count = itemCount();
    $('#cartCount').textContent = count;
    if (!lines.length) {
      $('#cartItems').innerHTML = '<div class="cart-empty"><svg viewBox="0 0 24 24"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><p>Your cart is empty.</p><a href="' + esc(homeUrl('catalog')) + '" class="btn btn-ghost" data-close-drawer>Browse catalog</a></div>';
      $('#cartFoot').hidden = true;
      return;
    }
    $('#cartFoot').hidden = false;
    $('#cartItems').innerHTML = lines.map(function (l) {
      var s = SUBJ[l.p.subject];
      var thumb = l.p.image
        ? '<img class="cart-thumb cart-thumb-img" src="' + esc(l.p.image) + '" alt="">'
        : '<span class="cart-thumb" style="--c:' + esc(s.color) + '">' + esc(s.code) + '</span>';
      return '<div class="cart-item">' + thumb +
        '<div><a href="' + esc(productUrl(l.p)) + '"><strong>' + esc(l.p.title) + '</strong></a><small>' + money(l.p.price) + ' each</small></div>' +
        '<div class="cart-right"><strong>' + money(l.p.price * l.qty) + '</strong>' +
          '<div class="qty"><button data-dec="' + esc(l.p.id) + '" aria-label="Decrease">−</button><span>' + l.qty + '</span><button data-inc="' + esc(l.p.id) + '" aria-label="Increase">+</button></div>' +
          '<button class="remove" data-remove="' + esc(l.p.id) + '">Remove</button></div>' +
        '</div>';
    }).join('');
    var sub = subtotal();
    $('#cartSubtotal').textContent = money(sub);
    var free = Number(S.freeShippingThreshold) || 0;
    var meter = $('#freeMeter');
    if (free > 0) {
      var pct = Math.min(100, Math.round(sub / free * 100));
      meter.innerHTML = (sub >= free ? 'You\'ve unlocked <b>free shipping</b>!' : 'Add <b>' + money(free - sub) + '</b> more for free shipping') +
        '<div class="bar"><i style="width:' + pct + '%"></i></div>';
      meter.hidden = false;
    } else meter.hidden = true;
  }

  function openDrawer() {
    $('#drawer').classList.add('open');
    $('#drawer').setAttribute('aria-hidden', 'false');
    $('#overlay').hidden = false;
    document.body.classList.add('no-scroll');
  }
  function closeDrawer() {
    $('#drawer').classList.remove('open');
    $('#drawer').setAttribute('aria-hidden', 'true');
    $('#overlay').hidden = true;
    document.body.classList.remove('no-scroll');
  }

  // ---------- checkout ----------
  function renderPayOptions() {
    var opts = [];
    if (S.payment.bkashWhatsapp && waNumber()) opts.push({ v: BKASH_WA, t: 'bKash (pay on WhatsApp)', d: 'Place your order, then pay by bKash through WhatsApp', wa: true });
    if (S.payment.cod) opts.push({ v: 'Cash on Delivery', t: 'Cash on delivery', d: 'Pay the rider when your order arrives' });
    if (S.payment.bkash) opts.push({ v: 'bKash', t: 'bKash', d: 'Send money first, then enter the transaction ID', num: S.payment.bkash });
    if (S.payment.nagad) opts.push({ v: 'Nagad', t: 'Nagad', d: 'Send money first, then enter the transaction ID', num: S.payment.nagad });
    if (!opts.length) opts.push({ v: 'Cash on Delivery', t: 'Cash on delivery', d: 'Pay the rider when your order arrives' });
    $('#payOptions').innerHTML = opts.map(function (o, i) {
      return '<label class="pay-opt' + (o.wa ? ' pay-bkash' : '') + '"><input type="radio" name="payment" value="' + esc(o.v) + '"' + (o.num ? ' data-num="' + esc(o.num) + '"' : '') + (o.wa ? ' data-wa="1"' : '') + (i === 0 ? ' checked' : '') + '>' +
        '<span><strong>' + esc(o.t) + '</strong><small>' + esc(o.d) + '</small></span></label>';
    }).join('');
    updatePayNote();
  }

  function updatePayNote() {
    var sel = $('input[name="payment"]:checked');
    var num = sel && sel.getAttribute('data-num');
    var note = $('#payNote');
    if (sel && sel.hasAttribute('data-wa')) {
      var fee2 = deliveryFee($('#oCity').value, subtotal());
      note.innerHTML = 'After you place the order, tap <b>Pay with bKash on WhatsApp</b>. We\'ll send you our bKash number on WhatsApp (' + esc(S.hotline) + ') to pay <b>' + money(subtotal() + (fee2 || 0)) + '</b>' + (fee2 == null ? ' plus delivery' : '') + '. Your order is confirmed once we receive the payment.';
      note.hidden = false;
      $('#trxField').hidden = true;
      return;
    }
    if (num) {
      var city = $('#oCity').value;
      var fee = deliveryFee(city, subtotal());
      var total = subtotal() + (fee || 0);
      note.innerHTML = 'Send <b>' + money(total) + '</b>' + (fee == null ? ' (plus delivery)' : '') + ' to <b>' + esc(num) + '</b> via ' + esc(sel.value) + ' (Send Money), then enter the transaction ID below.';
      note.hidden = false;
      $('#trxField').hidden = false;
    } else {
      note.hidden = true;
      $('#trxField').hidden = true;
    }
  }

  function renderSummary() {
    var lines = cartLines();
    $('#summaryItems').innerHTML = lines.map(function (l) {
      return '<li><span>' + esc(l.p.title) + ' × ' + l.qty + '</span><span>' + money(l.p.price * l.qty) + '</span></li>';
    }).join('');
    var sub = subtotal();
    var fee = deliveryFee($('#oCity').value, sub);
    $('#sumSubtotal').textContent = money(sub);
    $('#sumDelivery').textContent = fee == null ? 'Select city' : (fee === 0 ? 'Free' : money(fee));
    $('#sumTotal').textContent = money(sub + (fee || 0));
    $('#sumEta').textContent = 'Estimated delivery: ' + S.deliveryTime + '.';
    updatePayNote();
  }

  function openCheckout() {
    if (!itemCount()) { toast('Your cart is empty'); return; }
    closeDrawer();
    $('#checkoutView').hidden = false;
    $('#successView').hidden = true;
    $('#orderStatus').textContent = '';
    $('#orderStatus').className = 'form-status';
    var city = read(CITY_KEY, '');
    if (city && !$('#oCity').value) $('#oCity').value = city;
    renderPayOptions();
    renderSummary();
    $('#checkoutModal').hidden = false;
    document.body.classList.add('no-scroll');
    setTimeout(function () { $('#oName').focus(); }, 50);
  }
  function closeModal() {
    $('#checkoutModal').hidden = true;
    document.body.classList.remove('no-scroll');
  }

  function setError(input, msg) {
    var f = input.closest('.field');
    if (!f) return;
    var e = f.querySelector('.err');
    if (msg) {
      f.classList.add('invalid');
      if (!e) { e = document.createElement('span'); e.className = 'err'; f.appendChild(e); }
      e.textContent = msg;
    } else {
      f.classList.remove('invalid');
      if (e) e.remove();
    }
  }

  function validate(form, rules) {
    var first = null;
    rules.forEach(function (r) {
      var el = form.elements[r.name];
      if (!el || el.closest('[hidden]')) return;
      var v = el.value.trim();
      var msg = '';
      if (r.required && !v) msg = r.label + ' is required';
      else if (v && r.check && !r.check(v)) msg = r.msg;
      setError(el, msg);
      if (msg && !first) first = el;
    });
    if (first) first.focus();
    return !first;
  }

  function makeOrderId() {
    var d = new Date();
    var p = function (n) { return String(n).padStart(2, '0'); };
    return 'PB-' + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  }

  // POST JSON with a hard time limit so the customer is never left waiting forever.
  var SEND_TIMEOUT_MS = 15000;
  function postJSON(url, body) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer;
    var timeout = new Promise(function (_, reject) {
      timer = setTimeout(function () {
        if (ctrl) ctrl.abort();
        reject(new Error('the email service took too long to respond'));
      }, SEND_TIMEOUT_MS);
    });
    var req = fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (j) {
        if (!res.ok || String(j.success) !== 'true') throw new Error(j.message || 'the email service returned an error (' + res.status + ')');
        return j;
      });
    }, function (err) {
      throw new Error(err && err.name === 'AbortError' ? 'the email service took too long to respond' : 'could not reach the email service');
    });
    return Promise.race([req, timeout]).then(function (v) { clearTimeout(timer); return v; }, function (e) { clearTimeout(timer); throw e; });
  }

  // Web3Forms (if an access key is set in admin Settings) — reliable, free up to 250 emails/month.
  function viaWeb3Forms(payload) {
    var body = { access_key: S.web3formsKey, subject: payload._subject, from_name: 'Paper Bros Website', botcheck: !!payload._honey };
    Object.keys(payload).forEach(function (k) { if (k.charAt(0) !== '_') body[k] = payload[k]; });
    return postJSON('https://api.web3forms.com/submit', body);
  }
  // FormSubmit — no account needed, but needs a one-time activation and is sometimes down.
  function viaFormSubmit(payload) {
    return postJSON(FORM_ENDPOINT + S.orderEmail, payload);
  }

  // Try each configured service in turn; succeed as soon as one delivers.
  function sendToEmail(payload) {
    var senders = [];
    if (S.web3formsKey) senders.push(viaWeb3Forms);
    senders.push(viaFormSubmit);
    var errors = [];
    return senders.reduce(function (chain, send) {
      return chain.catch(function (err) {
        if (err) errors.push(err.message);
        return send(payload);
      });
    }, Promise.reject(null)).catch(function (err) {
      errors.push(err.message);
      throw new Error(errors[errors.length - 1]);
    });
  }

  function waOrderText(o) {
    var bkash = o.payment === BKASH_WA;
    return 'Hi Paper Bros! I placed order ' + o.id + '.\n' +
      o.items.map(function (i) { return '• ' + i.title + ' × ' + i.qty; }).join('\n') +
      '\nTotal: ' + money(o.total) + '\nName: ' + o.name + '\nPhone: ' + o.phone + '\nAddress: ' + o.address + ', ' + o.area + ', ' + o.city +
      (bkash ? '\n\nI want to pay ' + money(o.total) + ' by bKash. Please send me your bKash number.' : '');
  }

  function submitOrder(e) {
    e.preventDefault();
    var form = $('#orderForm');
    var ok = validate(form, [
      { name: 'name', label: 'Full name', required: true },
      { name: 'phone', label: 'Phone number', required: true, check: isPhone, msg: 'Enter a valid Bangladeshi mobile number (01XXXXXXXXX)' },
      { name: 'altPhone', check: isPhone, msg: 'Enter a valid mobile number or leave it blank' },
      { name: 'email', check: isEmail, msg: 'Enter a valid email or leave it blank' },
      { name: 'city', label: 'City / region', required: true },
      { name: 'area', label: 'Area / thana', required: true },
      { name: 'address', label: 'Full address', required: true },
      { name: 'trx', label: 'Transaction ID', required: true }
    ]);
    if (!ok) return;
    if (!itemCount()) { toast('Your cart is empty'); return; }

    var f = form.elements;
    var sub = subtotal();
    var fee = deliveryFee(f.city.value, sub) || 0;
    var payment = (form.querySelector('input[name="payment"]:checked') || {}).value || 'Cash on Delivery';
    var order = {
      id: makeOrderId(),
      date: new Date().toISOString(),
      name: f.name.value.trim(),
      phone: f.phone.value.trim(),
      altPhone: f.altPhone.value.trim(),
      email: f.email.value.trim(),
      school: f.school.value.trim(),
      session: f.session.value,
      city: f.city.value,
      area: f.area.value.trim(),
      address: f.address.value.trim(),
      payment: payment,
      trx: $('#trxField').hidden ? '' : f.trx.value.trim(),
      notes: f.notes.value.trim(),
      items: cartLines().map(function (l) { return { id: l.p.id, title: l.p.title, qty: l.qty, price: l.p.price }; }),
      subtotal: sub,
      delivery: fee,
      total: sub + fee
    };

    var payload = {
      _subject: 'New order ' + order.id + ' – ' + order.name + ' – ' + money(order.total),
      _template: 'table',
      _captcha: 'false',
      _honey: form.elements._honey.value,
      'Order ID': order.id,
      'Order date': new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }),
      'Student name': order.name,
      'Phone': order.phone,
      'WhatsApp / alternate': order.altPhone || '—',
      'School / college': order.school || '—',
      'Exam session': order.session || '—',
      'City / region': order.city,
      'Area / thana': order.area,
      'Full address': order.address,
      'Items': order.items.map(function (i) { return i.title + ' × ' + i.qty + ' = ' + money(i.price * i.qty); }).join(' | '),
      'Subtotal': money(order.subtotal),
      'Delivery charge': order.delivery ? money(order.delivery) : 'Free',
      'TOTAL PAYABLE': money(order.total),
      'Payment method': order.payment,
      'Transaction ID': order.trx || '—',
      'Order notes': order.notes || '—',
      'Admin import code': JSON.stringify(order)
    };
    if (order.email) payload.email = order.email;

    var btn = $('#placeOrder');
    var status = $('#orderStatus');
    btn.disabled = true;
    btn.textContent = 'Placing order…';
    status.className = 'form-status';
    status.textContent = '';
    var slowTimer = setTimeout(function () { status.textContent = 'Still sending, please wait a few more seconds…'; }, 7000);

    sendToEmail(payload).then(function () {
      cart = {};
      saveCart();
      form.reset();
      $('#successId').textContent = order.id;
      var wa = $('#successWa');
      var payBkash = order.payment === BKASH_WA;
      if (waNumber()) { wa.href = 'https://wa.me/' + waNumber() + '?text=' + encodeURIComponent(waOrderText(order)); wa.hidden = false; }
      else wa.hidden = true;
      wa.textContent = payBkash ? 'Pay with bKash on WhatsApp' : 'Confirm on WhatsApp';
      $('#successNote').innerHTML = payBkash
        ? '<b>One more step:</b> tap the green button to message us on WhatsApp. We\'ll send you our bKash number so you can pay <b>' + money(order.total) + '</b>. Your order is confirmed once we receive the payment.'
        : 'We\'ve received your order and will call you on <strong>' + esc(order.phone) + '</strong> to confirm it. Keep this ID handy if you contact us.';
      $('#successNote').classList.toggle('pay-step', payBkash);
      $('#checkoutView').hidden = true;
      $('#successView').hidden = false;
      $('#checkoutModal').scrollTop = 0;
    }).catch(function (err) {
      status.className = 'form-status bad';
      var wa = waNumber()
        ? '<a class="btn btn-whatsapp btn-block" href="https://wa.me/' + waNumber() + '?text=' + encodeURIComponent(waOrderText(order)) + '" target="_blank" rel="noopener">Send this order on WhatsApp</a>'
        : '';
      status.innerHTML = '<span class="fail-box"><strong>We couldn\'t send your order online right now.</strong>' +
        'Your cart is saved. ' + (wa ? 'Send the order to us on WhatsApp (it\'s already written for you), or call ' : 'Please call ') +
        '<a href="' + esc(telHref(S.hotline)) + '">' + esc(S.hotline) + '</a>.' + wa +
        '<small>Details: ' + esc(err.message) + '</small></span>';
    }).then(function () {
      clearTimeout(slowTimer);
      btn.disabled = false;
      btn.textContent = 'Place order';
    });
  }

  // ---------- search across everything (header) ----------
  function searchAll(q) {
    var words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return PRODUCTS.map(function (p) {
      var s = SUBJ[p.subject], title = p.title.toLowerCase();
      var hay = [p.title, p.titleAlt, p.author, p.paper, s.name, s.code, (s.level === 'A' ? 'a' : 'o') + ' level', TYPES[p.type], p.desc,
        (p.details || []).map(function (d) { return d.value; }).join(' ')].join(' ').toLowerCase();
      if (!words.every(function (w) { return hay.indexOf(w) !== -1; })) return null;
      var inTitle = words.filter(function (w) { return title.indexOf(w) !== -1; }).length;
      return { p: p, score: inTitle * 2 + (title.indexOf(words[0]) === 0 ? 1 : 0) };
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score; }).map(function (r) { return r.p; });
  }

  function bindSiteSearch() {
    var form = $('#siteSearch'), input = $('#siteSearchInput'), box = $('#siteSearchList');
    var active = -1;
    function options() { return $$('a', box); }
    function close() { box.hidden = true; active = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
    function show() {
      var q = input.value.trim();
      if (!q) { close(); return; }
      var all = searchAll(q), list = all.slice(0, 6);
      active = -1;
      input.removeAttribute('aria-activedescendant');
      box.innerHTML = list.map(function (p, i) {
        return '<a role="option" id="ss' + i + '" aria-selected="false" tabindex="-1" href="' + esc(productUrl(p)) + '">' +
          (p.image ? '<img src="' + esc(p.image) + '" alt="">' : '<i></i>') +
          '<span><strong>' + esc(p.title) + '</strong><small>' + esc(TYPES[p.type] || '') + '</small></span><b>' + money(p.price) + '</b></a>';
      }).join('') + (all.length > list.length
        ? '<a role="option" id="ss' + list.length + '" aria-selected="false" tabindex="-1" class="ss-all" href="' + esc(link('product.html', { q: q })) + '">See all ' + all.length + ' results</a>'
        : (list.length ? '' : '<p>No products match “' + esc(q) + '”.</p>'));
      box.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    }
    input.addEventListener('input', show);
    input.addEventListener('focus', show);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { close(); return; }
      if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || box.hidden) return;
      var opts = options();
      if (!opts.length) return;
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length;
      opts.forEach(function (o, i) { o.setAttribute('aria-selected', String(i === active)); });
      input.setAttribute('aria-activedescendant', opts[active].id);
      opts[active].scrollIntoView({ block: 'nearest' });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = input.value.trim(), opts = options();
      if (active >= 0 && opts[active]) location.href = opts[active].href;
      else if (q) location.href = link('product.html', { q: q });
    });
    document.addEventListener('click', function (e) { if (!form.contains(e.target)) close(); });
  }

  // ---------- product page ----------
  // Key points: written in data.js when a product has them, otherwise taken from its type and description.
  function highlights(p) {
    if (p.highlights && p.highlights.length) return p.highlights;
    var s = SUBJ[p.subject], desc = p.desc || '', out = [];
    var years = examYears(p);
    var answers = desc.match(/with ((?:worked |model )?(?:solutions|answers))/i);
    if (p.type === 'topical') {
      if (years) out.push('Questions from ' + years);
      out.push('Sorted by topic, so you can finish one chapter before starting the next');
      if (answers) out.push('Includes ' + answers[1].toLowerCase());
    } else if (p.type === 'yearly') {
      if (years) out.push('Papers from ' + years);
      out.push('Complete papers in exam order, ideal for timed practice');
    } else if (p.type === 'model') {
      out.push('Full-length practice papers in the Cambridge ' + s.code + ' format');
    } else if (p.type === 'notes') {
      out.push('Follows the Cambridge ' + s.code + ' syllabus');
      if (answers) out.push('Includes practice with answers');
    } else if (p.type === 'formulas') {
      out.push('Quick-reference sheet for Cambridge ' + s.code);
    }
    if (hasPreview(p)) out.push('Free preview PDF, so you can check it before you buy');
    return out;
  }
  function examYears(p) {
    var m = (p.desc || '').match(/20\d\d\s*–\s*20\d\d/);
    return m ? m[0] + (/all variants/i.test(p.desc) ? ', all variants' : '') : '';
  }
  function specs(p) {
    var s = SUBJ[p.subject];
    var rows = [['Level', s.level === 'A' ? 'Cambridge A Level' : 'Cambridge O Level'], ['Subject', s.name], ['Syllabus code', s.code],
      [/^version/i.test(p.paper) ? 'Version' : 'Paper', String(p.paper || '').replace(/^version\s*/i, '')], ['Type', TYPES[p.type]], ['Author', p.author]];
    if (p.type === 'topical' || p.type === 'yearly') rows.push(['Exam years', examYears(p)]);
    (p.details || []).forEach(function (d) { rows.push([d.label, d.value]); });
    return rows.filter(function (r) { return r[1]; });
  }

  // Choices shown as tiles, e.g. Paper 1 / Paper 2, Topical / Yearly, Version 1 / Version 2.
  function choices(p) {
    var same = PRODUCTS.filter(function (q) { return q.subject === p.subject && isTeacher(q) === isTeacher(p); });
    var groups = [];
    function add(label, list, name) { if (list.length > 1) groups.push({ label: label, items: list.map(function (q) { return { p: q, name: name(q) }; }) }); }
    if (p.type === 'notes') {
      add('Version', same.filter(function (q) { return q.type === 'notes'; }), function (q) { return q.badge || q.paper || q.title; });
    } else if (p.paper) {
      if (isALevel(p)) add('Arranged', same.filter(function (q) { return q.paper === p.paper; }), function (q) { return q.type === 'yearly' ? 'Yearly' : 'Topical'; });
      add('Paper', same.filter(function (q) { return q.type === p.type && q.paper; }), function (q) { return q.paper; });
    }
    return groups;
  }

  // The books a student needs for the whole subject: every paper of this kind plus one set of notes.
  function fullSet(p) {
    if (isTeacher(p) || p.type === 'formulas') return [];
    var same = PRODUCTS.filter(function (q) { return q.subject === p.subject && q.inStock && !isTeacher(q); });
    var kind = p.type === 'notes' ? 'topical' : p.type;
    var set = same.filter(function (q) { return q.type === kind; });
    var notes = p.type === 'notes' ? p : same.filter(function (q) { return q.type === 'notes'; })[0];
    if (notes) set.push(notes);
    return set.length > 1 && set.length <= 4 && set.indexOf(p) !== -1 ? set : [];
  }

  function related(p) {
    var same = PRODUCTS.filter(function (q) { return q !== p && q.subject === p.subject; });
    if (same.length >= 2) return { title: 'More for ' + (isALevel(p) ? 'A Level ' : 'O Level ') + SUBJ[p.subject].name, list: same.slice(0, 8) };
    var seen = {};
    seen[p.subject] = 1;
    var others = PRODUCTS.filter(function (q) {
      if (seen[q.subject] || isALevel(q) !== isALevel(p)) return false;
      seen[q.subject] = 1;
      return true;
    });
    return { title: 'More from Paper Bros', list: same.concat(others).slice(0, 4) };
  }

  var current = null, qty = 1;

  function renderProductPage() {
    var params = new URLSearchParams(location.search);
    var root = $('#productPage');
    if (!params.get('id') && params.get('q')) { renderResults(root, params.get('q')); return; }
    var p = current = BY_ID[params.get('id')] || null;
    if (!p) {
      document.title = 'Product not found | Paper Bros';
      root.innerHTML = '<div class="container pd-missing"><h1>We couldn\'t find that product</h1>' +
        '<p class="muted">It may have been renamed or removed. Try the search box above, or look through the catalog.</p>' +
        '<a class="btn btn-primary btn-lg" href="' + esc(homeUrl('catalog')) + '">Browse catalog</a></div>';
      return;
    }
    var s = SUBJ[p.subject], a = isALevel(p);
    var dept = isTeacher(p) ? ['Teacher\'s Resources', homeUrl('teachers')] : a ? ['A Level', homeUrl('alevel')] : ['O Level', homeUrl('catalog')];
    var crumbs = '<nav class="crumbs container" aria-label="Breadcrumb"><a href="' + esc(homeUrl('top')) + '">Home</a><a href="' + esc(dept[1]) + '">' + esc(dept[0]) + '</a>' +
      (isTeacher(p) ? '' : '<a href="' + esc(homeUrl(a ? 'alevel' : 'catalog', { subject: s.id })) + '">' + esc(s.name + ' ' + s.code) + '</a>') +
      '<span aria-current="page">' + esc(p.title) + '</span></nav>';

    var pics = [p.image].concat(p.images || []).filter(Boolean);
    var gallery = '<div class="pd-gallery" style="--c:' + esc(s.color) + '">' +
      (pics.length
        ? '<button class="pd-stage" id="pdStage" aria-label="Enlarge picture"><span class="bk"><img id="pdImg" class="vt-book" src="' + esc(pics[0]) + '" alt="' + esc(p.title) + ' front cover"></span></button>'
        : '<div class="pd-stage">' + textCover(p) + '</div>') +
      (pics.length > 1 ? '<div class="pd-thumbs">' + pics.map(function (src, i) {
        return '<button data-pic="' + esc(src) + '" aria-label="Picture ' + (i + 1) + ' of ' + pics.length + '" aria-pressed="' + (i === 0) + '"><img src="' + esc(src) + '" alt=""></button>';
      }).join('') + '</div>' : '') + '</div>';

    var head = '<div class="pd-head">' +
      '<p class="product-meta">' + (a ? 'A Level ' : 'O Level ') + esc(s.name + ' ' + s.code) + ' · ' + esc(TYPES[p.type] || '') + '</p>' +
      '<h1>' + esc(p.title).replace(/\b(Paper|Notes) (V?\d)/, '$1&nbsp;$2') + '</h1>' + byline(p) +
      '<p class="pd-price">' + money(p.price) + (p.oldPrice > p.price ? ' <s>' + money(p.oldPrice) + '</s> <em>Save ' + money(p.oldPrice - p.price) + '</em>' : '') + '</p>' +
      choices(p).map(function (g) {
        return '<div class="pd-choice"><h2>' + esc(g.label) + '</h2><div>' + g.items.map(function (o) {
          var on = o.p === p;
          return '<a class="' + (on ? 'on' : '') + '" href="' + esc(productUrl(o.p)) + '"' + (on ? ' aria-current="true"' : '') + '><strong>' + esc(o.name) + '</strong><small>' + (o.p.inStock ? money(o.p.price) : 'Sold out') + '</small></a>';
        }).join('') + '</div></div>';
      }).join('') + '</div>';

    var body = '<div class="pd-body">' +
      '<h2>About this ' + (p.type === 'formulas' ? 'sheet' : 'book') + '</h2><p>' + esc(p.desc) + '</p>' +
      '<ul class="ticks">' + highlights(p).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
      (hasPreview(p) ? '<section id="preview" class="pd-downloads"><h2>Free preview</h2><p class="muted">Sample pages as a PDF. No sign-up needed.</p>' +
        p.previews.map(function (f) {
          var name = 'PaperBros-' + slugName(p.title) + (p.previews.length > 1 ? '-' + slugName(f.label) : '') + '-Preview.pdf';
          return '<a class="pv-file" href="' + esc(f.file) + '" download="' + esc(name) + '" target="_blank" rel="noopener">' + ICON_PDF +
            '<span><strong>' + esc(f.label || 'Preview') + '</strong><small>PDF' + (f.size ? ' · ' + esc(f.size) : '') + '</small></span><em>Download</em></a>';
        }).join('') + '</section>' : '') +
      '<h2>Details</h2><dl class="pd-specs">' + specs(p).map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl></div>';

    root.innerHTML = crumbs + '<div class="container pd-grid">' + gallery + head + buyBox(p) + body + '</div>' + setHtml(p) + relatedHtml(p) +
      (p.inStock ? '<div class="pd-bar" id="pdBar"><span><small>Total</small><strong data-total></strong></span><button class="btn btn-accent" data-buy="cart">Add to cart</button><button class="btn btn-primary" data-buy="now">Buy now</button></div>' : '') +
      '<div class="zoom" id="zoom" role="dialog" aria-modal="true" aria-label="Enlarged picture" hidden><button class="icon-btn" aria-label="Close">&times;</button><img id="zoomImg" alt=""></div>';

    document.title = p.title + (p.author ? ' by ' + p.author : '') + ' | Paper Bros';
    $('meta[name="description"]').content = p.desc || '';
    var ld = document.createElement('script');
    ld.type = 'application/ld+json';
    ld.textContent = JSON.stringify({
      '@context': 'https://schema.org', '@type': 'Product', name: p.title, description: p.desc, sku: p.id,
      image: pics.map(function (src) { return new URL(src, location.href).href; }), brand: { '@type': 'Brand', name: S.brand },
      offers: { '@type': 'Offer', price: p.price, priceCurrency: 'BDT', availability: 'https://schema.org/' + (p.inStock ? 'InStock' : 'OutOfStock') }
    });
    document.head.appendChild(ld);
  }

  function buyBox(p) {
    var pay = [];
    if (S.payment.bkashWhatsapp || S.payment.bkash) pay.push('bKash');
    if (S.payment.nagad) pay.push('Nagad');
    if (S.payment.cod || !pay.length) pay.push('Cash on delivery');
    var ask = waNumber() ? 'https://wa.me/' + waNumber() + '?text=' + encodeURIComponent('Hi Paper Bros! I have a question about "' + p.title + '".') : '';
    var cities = $$('#oCity option').map(function (o) { return o.value; }).filter(Boolean);
    return '<aside class="pd-buy" aria-label="Ordering options">' +
      '<p class="pd-stock ' + (p.inStock ? 'in' : 'out') + '">' + (p.inStock ? 'In stock' : 'Out of stock') + '</p>' +
      '<label class="pd-row" for="pdCity"><span>Deliver to</span><select id="pdCity"><option value="">Choose city</option>' +
        cities.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
      '<p class="pd-delivery" id="pdDelivery"></p>' +
      (p.inStock
        ? '<div class="pd-row"><span id="qtyLabel">Quantity</span><div class="qty qty-lg" role="group" aria-labelledby="qtyLabel"><button data-qty="-1" aria-label="Decrease quantity">−</button><span id="pdQty" aria-live="polite">1</span><button data-qty="1" aria-label="Increase quantity">+</button></div></div>' +
          '<div class="pd-row pd-total"><span>Total</span><strong data-total></strong></div>' +
          '<div id="pdButtons"><button class="btn btn-accent btn-block btn-lg" data-buy="cart">Add to cart</button>' +
          '<button class="btn btn-primary btn-block btn-lg" data-buy="now">Buy now</button></div>' +
          '<p class="pd-incart" id="pdInCart" hidden></p>'
        : '<p class="muted">This item is sold out right now. Message us and we\'ll tell you when it\'s back.</p>') +
      '<dl class="pd-facts"><div><dt>Payment</dt><dd>' + esc(pay.join(' or ')) + '</dd></div><div><dt>Sold by</dt><dd>' + esc(S.brand) + '</dd></div></dl>' +
      (ask ? '<a class="pd-ask" href="' + esc(ask) + '" target="_blank" rel="noopener">Ask a question on WhatsApp</a>' : '') +
      '</aside>';
  }

  function updateBuyBox() {
    if (!current) return;
    var p = current, free = Number(S.freeShippingThreshold) || 0;
    var city = $('#pdCity').value, sub = p.price * qty, fee = deliveryFee(city, sub);
    $('#pdDelivery').innerHTML = (!city
      ? money(S.deliveryInsideDhaka) + ' inside Dhaka, ' + money(S.deliveryOutsideDhaka) + ' elsewhere'
      : '<b>' + (fee === 0 ? 'Free delivery' : money(fee) + ' delivery') + '</b> to ' + esc(city === 'Other District' ? 'your district' : city)) +
      '<br>Arrives in ' + esc(S.deliveryTime) + (free > 0 && sub < free ? '<br>Free on orders over ' + money(free) : '');
    if (!p.inStock) return;
    $('#pdQty').textContent = qty;
    $('[data-qty="-1"]').disabled = qty <= 1;
    $('[data-qty="1"]').disabled = qty >= MAX_QTY;
    $$('[data-total]').forEach(function (el) { el.textContent = money(sub); });
    var n = cart[p.id], note = $('#pdInCart');
    note.hidden = !n;
    note.innerHTML = n ? n + ' in your cart. <button class="link-btn" data-open-cart>View cart</button>' : '';
  }

  function setHtml(p) {
    var set = fullSet(p);
    if (!set.length) return '';
    var total = set.reduce(function (n, q) { return n + q.price; }, 0), free = Number(S.freeShippingThreshold) || 0;
    return '<section class="pd-section"><div class="container"><h2>Get the full ' + esc(SUBJ[p.subject].name) + ' set</h2><div class="pd-set">' +
      '<ul>' + set.map(function (q) {
        return '<li>' + '<a href="' + esc(productUrl(q)) + '">' + (q.image ? '<img src="' + esc(q.image) + '" alt="" loading="lazy">' : '') +
          '<strong>' + esc(q.title) + '</strong></a><span>' + money(q.price) + '</span></li>';
      }).join('') + '</ul>' +
      '<div class="pd-set-buy"><small>' + set.length + ' items</small><strong>' + money(total) + '</strong>' +
        (free > 0 && total >= free ? '<p>Ships free</p>' : '') +
        '<button class="btn btn-primary" data-add-set="' + esc(set.map(function (q) { return q.id; }).join(',')) + '">Add all to cart</button></div>' +
      '</div></div></section>';
  }

  function relatedHtml(p) {
    var r = related(p);
    return r.list.length ? '<section class="pd-section"><div class="container"><h2>' + esc(r.title) + '</h2><div class="product-grid">' + r.list.map(productCard).join('') + '</div></div></section>' : '';
  }

  function renderResults(root, q) {
    var list = searchAll(q);
    document.title = 'Search: ' + q + ' | Paper Bros';
    $('#siteSearchInput').value = q;
    root.innerHTML = '<div class="container pd-results"><h1>Results for “' + esc(q) + '”</h1>' +
      (list.length
        ? '<p class="result-count">' + list.length + ' product' + (list.length === 1 ? '' : 's') + '</p><div class="product-grid">' + list.map(productCard).join('') + '</div>'
        : '<p class="muted">No products match. Try a subject name, a syllabus code like 5054, or “notes”.</p><a class="btn btn-primary" href="' + esc(homeUrl('catalog')) + '">Browse catalog</a>') + '</div>';
  }

  function closeZoom() { $('#zoom').hidden = true; document.body.classList.remove('no-scroll'); $('#pdStage').focus(); }

  function bindProduct() {
    if (!current) return;
    var city = $('#pdCity');
    city.value = read(CITY_KEY, '');
    city.addEventListener('change', function () { store(CITY_KEY, city.value); $('#oCity').value = city.value; updateBuyBox(); });
    $('#productPage').addEventListener('click', function (e) {
      var t = e.target, el;
      if ((el = t.closest('[data-qty]'))) { qty = Math.max(1, Math.min(MAX_QTY, qty + Number(el.getAttribute('data-qty')))); updateBuyBox(); }
      else if ((el = t.closest('[data-buy]'))) {
        if (el.getAttribute('data-buy') === 'cart') { addToCart(current.id, qty, el); setTimeout(openDrawer, CALM ? 0 : 560); }
        else { cart[current.id] = qty; saveCart(); openCheckout(); }
      }
      else if ((el = t.closest('[data-add-set]'))) {
        el.getAttribute('data-add-set').split(',').forEach(function (id) { if (!cart[id]) cart[id] = 1; });
        saveCart(); openDrawer();
      }
      else if (t.closest('[data-open-cart]')) openDrawer();
      else if ((el = t.closest('[data-pic]'))) {
        $('#pdImg').src = el.getAttribute('data-pic');
        $$('[data-pic]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === el)); });
      }
      else if (t.closest('#pdStage') && $('#pdImg')) {
        $('#zoomImg').src = $('#pdImg').src; $('#zoom').hidden = false;
        document.body.classList.add('no-scroll'); $('#zoom button').focus();
      }
      else if (t.closest('#zoom')) closeZoom();
    });
    // Phones: keep the order buttons in reach whenever the main ones are off screen.
    var bar = $('#pdBar');
    if (bar && window.IntersectionObserver) {
      new IntersectionObserver(function (en) { bar.classList.toggle('show', !en[0].isIntersecting); }).observe($('#pdButtons'));
    }
  }

  // ---------- contact form ----------
  function submitContact(e) {
    e.preventDefault();
    var form = $('#contactForm');
    var ok = validate(form, [
      { name: 'name', label: 'Your name', required: true },
      { name: 'phone', label: 'Phone', required: true, check: isPhone, msg: 'Enter a valid Bangladeshi mobile number' },
      { name: 'email', check: isEmail, msg: 'Enter a valid email or leave it blank' },
      { name: 'message', label: 'Message', required: true }
    ]);
    if (!ok) return;
    var f = form.elements;
    var payload = {
      _subject: 'Website message from ' + f.name.value.trim(),
      _template: 'table',
      _captcha: 'false',
      _honey: f._honey.value,
      'Name': f.name.value.trim(),
      'Phone': f.phone.value.trim(),
      'Message': f.message.value.trim()
    };
    if (f.email.value.trim()) payload.email = f.email.value.trim();
    var btn = form.querySelector('button[type="submit"]');
    var status = $('#contactStatus');
    btn.disabled = true; btn.textContent = 'Sending…';
    status.className = 'form-status'; status.textContent = '';
    sendToEmail(payload).then(function () {
      form.reset();
      status.className = 'form-status ok';
      status.textContent = 'Thanks! Your message has been sent. We\'ll get back to you soon.';
    }).catch(function (err) {
      status.className = 'form-status bad';
      status.textContent = 'Sorry, your message could not be sent (' + err.message + '). Please call ' + S.hotline + '.';
    }).then(function () { btn.disabled = false; btn.textContent = 'Send message'; });
  }

  // ---------- events ----------
  function bind() {
    document.addEventListener('click', function (e) {
      var t = e.target;
      var more = t.closest('[data-more]');
      if (more) {
        var key = more.getAttribute('data-more'), grid = $(key === 'a' ? '#alGrid' : '#productGrid');
        expanded[key] = true;
        if (key === 'a') renderALevel(); else renderProducts();
        var next = $$('h3 a', grid)[FIRST];
        if (next) next.focus({ preventScroll: true });
        return;
      }
      var add = t.closest('[data-add]');
      if (add) { addToCart(add.getAttribute('data-add'), 1, add); return; }
      var inc = t.closest('[data-inc]');
      if (inc) { var id = inc.getAttribute('data-inc'); cart[id] = Math.min(cart[id] + 1, MAX_QTY); saveCart(); return; }
      var dec = t.closest('[data-dec]');
      if (dec) { var d = dec.getAttribute('data-dec'); cart[d] -= 1; if (cart[d] <= 0) delete cart[d]; saveCart(); return; }
      var rem = t.closest('[data-remove]');
      if (rem) { delete cart[rem.getAttribute('data-remove')]; saveCart(); return; }
      var chip = PAGE === 'home' && t.closest('.chip[data-cat], a[data-cat]');
      if (chip) { setCategory(chip.getAttribute('data-cat')); return; }
      var alType = t.closest('[data-al-type]');
      if (alType) { alState.type = alType.getAttribute('data-al-type'); renderALevel(); deal('#alGrid'); return; }
      var alSub = t.closest('[data-al-subject]');
      if (alSub) { alState.subject = alSub.getAttribute('data-al-subject'); renderALevel(); deal('#alGrid'); return; }
      var subj = t.closest('[data-subject]');
      if (subj) { $('#' + showSubject(subj.getAttribute('data-subject'))).scrollIntoView(); return; }
      if (t.closest('[data-close-drawer]')) { closeDrawer(); return; }
      if (t.closest('[data-close]')) { closeModal(); return; }
      if (t === $('#checkoutModal')) closeModal();
    });

    $('#cartBtn').addEventListener('click', openDrawer);
    $('#closeDrawer').addEventListener('click', closeDrawer);
    $('#overlay').addEventListener('click', closeDrawer);
    $('#checkoutBtn').addEventListener('click', openCheckout);
    $('#orderForm').addEventListener('submit', submitOrder);
    $('#oCity').addEventListener('change', renderSummary);
    $('#payOptions').addEventListener('change', updatePayNote);
    $$('#orderForm input, #orderForm select, #orderForm textarea, #contactForm input, #contactForm textarea').forEach(function (el) {
      el.addEventListener('input', function () { if (el.closest('.field.invalid')) setError(el, ''); });
    });

    if (PAGE === 'home') bindHome();
    if (PAGE === 'product') bindProduct();
    bindSiteSearch();

    // Coming back with the Back button, or ordering in another tab: show the current cart.
    window.addEventListener('pageshow', function (e) { if (e.persisted) { cart = loadCart(); refreshCart(); } });
    window.addEventListener('storage', function (e) { if (e.key === CART_KEY) { cart = loadCart(); refreshCart(); } });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if ($('#zoom') && !$('#zoom').hidden) closeZoom();
      else if (!$('#checkoutModal').hidden) closeModal();
      else if ($('#drawer').classList.contains('open')) closeDrawer();
      else closeMenu();
    });

    // mobile menu
    var menuBtn = $('#menuBtn'), nav = $('#nav'), header = $('.site-header');
    function closeMenu() { nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }
    menuBtn.addEventListener('click', function () {
      var open = !nav.classList.contains('open');
      nav.style.setProperty('--nav-top', header.getBoundingClientRect().bottom + 'px');
      nav.classList.toggle('open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) closeMenu(); });

    var onScroll = function () { header.classList.toggle('scrolled', window.scrollY > 10); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  function bindHome() {
    $('#contactForm').addEventListener('submit', submitContact);
    var searchTimer;
    $('#search').addEventListener('input', function (e) {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { state.q = e.target.value; renderProducts(); }, 120);
    });
    $('#sort').addEventListener('change', function (e) { state.sort = e.target.value; renderProducts(); });
    $('#clearFilters').addEventListener('click', function () {
      state = { cat: 'all', q: '', sort: state.sort, subject: '' };
      $('#search').value = '';
      renderChips(); renderProducts();
    });
  }

  // ---------- init ----------
  fillSettings();
  if (PAGE === 'home') {
    var params = new URLSearchParams(location.search);
    if (CATS[params.get('cat')] || params.get('cat') === 'notes') state.cat = params.get('cat');
    renderDepts();
    renderWall(); renderSubjects();
    renderChips();
    renderProducts();
    renderTeachers();
    if (SUBJ[params.get('subject')]) showSubject(params.get('subject'));
  } else {
    renderProductPage();
  }
  bind();
  refreshCart();

  // Arriving on a link like index.html#teachers: jump there at once, then scroll smoothly from now on.
  window.addEventListener('load', function () {
    var target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
    setTimeout(function () { document.documentElement.classList.add('smooth'); }, 100);
  });
})();
