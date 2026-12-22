/* Paper Bros — parts shared by every storefront page:
   header with search, footer, cart drawer and checkout. Edit them here once. */
(function () {
  'use strict';

  var isHome = document.body.getAttribute('data-page') === 'home';
  var preview = new URLSearchParams(location.search).has('preview');
  // On the home page links stay on the page (#catalog); elsewhere they go back to it.
  var HOME = isHome ? '' : 'index.html' + (preview ? '?preview=1' : '');

  var ICON_CART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="20.5" r="1.3" fill="currentColor"/><circle cx="17" cy="20.5" r="1.3" fill="currentColor"/></svg>';
  var ICON_SEARCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="m20 20-3.5-3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  var HEADER =
    '<div class="preview-bar" id="previewBar" hidden>Preview mode: you\'re seeing unpublished changes from the admin page. <a href="index.html">Exit preview</a></div>' +
    '<div class="announce" id="announce"></div>' +
    '<header class="site-header" id="top">' +
      '<div class="container header-inner">' +
        '<a href="' + HOME + '#top" class="brand" aria-label="Paper Bros home">' +
          '<img class="brand-logo" src="assets/img/logo.jpg" alt="" width="44" height="44">' +
          '<span class="brand-text">Paper<span>Bros</span></span>' +
        '</a>' +
        '<form class="site-search" id="siteSearch" role="search">' +
          '<input type="search" id="siteSearchInput" placeholder="Search books, subjects or codes" aria-label="Search all products" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="siteSearchList" aria-autocomplete="list">' +
          '<button type="submit" aria-label="Search">' + ICON_SEARCH + '</button>' +
          '<div class="search-list" id="siteSearchList" role="listbox" aria-label="Matching products" hidden></div>' +
        '</form>' +
        '<div class="header-actions">' +
          '<button class="cart-btn" id="cartBtn" aria-label="Open cart">' + ICON_CART + '<span>Cart</span><span class="cart-count" id="cartCount">0</span></button>' +
          '<button class="menu-btn" id="menuBtn" aria-label="Open menu" aria-expanded="false"><span></span><span></span><span></span></button>' +
        '</div>' +
      '</div>' +
      '<nav class="nav" id="nav" aria-label="Main"><div class="container nav-inner">' +
        '<a href="' + HOME + '#catalog">O Level</a>' +
        '<a href="' + HOME + '#alevel">A Level</a>' +
        '<a href="' + HOME + '#teachers">Teacher\'s Resources</a>' +
        '<a href="' + HOME + '#subjects">Subjects</a>' +
        '<a href="' + HOME + '#how">How to order</a>' +
        '<a href="' + HOME + '#faq">FAQ</a>' +
        '<a href="' + HOME + '#contact">Contact</a>' +
      '</div></nav>' +
    '</header>';

  var FOOTER =
    '<footer class="site-footer">' +
      '<div class="container footer-grid">' +
        '<div>' +
          '<a href="' + HOME + '#top" class="brand brand-light">' +
            '<img class="brand-logo" src="assets/img/logo.jpg" alt="" width="52" height="52" loading="lazy">' +
            '<span class="brand-text">Paper<span>Bros</span></span>' +
          '</a>' +
          '<p>O Level and A Level past papers, revision notes and teacher\'s resources, delivered across Bangladesh.</p>' +
          '<div class="socials" id="socials"></div>' +
        '</div>' +
        '<div><h4>Shop</h4><ul class="footer-links" id="footerCats"></ul></div>' +
        '<div><h4>Help</h4><ul class="footer-links">' +
          '<li><a href="' + HOME + '#how">How to order</a></li>' +
          '<li><a href="' + HOME + '#faq">FAQ</a></li>' +
          '<li><a href="' + HOME + '#contact">Contact us</a></li>' +
        '</ul></div>' +
        '<div><h4>Contact</h4><ul class="footer-links" id="footerContact"></ul></div>' +
      '</div>' +
      '<div class="container footer-bottom">' +
        '<span>© <span id="year"></span> Paper Bros. All rights reserved.</span>' +
        '<span>Cambridge O Level is a trademark of Cambridge University Press &amp; Assessment. Paper Bros is not affiliated with Cambridge.</span>' +
      '</div>' +
    '</footer>';

  var CART =
    '<div class="overlay" id="overlay" hidden></div>' +
    '<aside class="drawer" id="drawer" aria-label="Shopping cart" aria-hidden="true">' +
      '<div class="drawer-head"><h3>Your cart</h3><button class="icon-btn" id="closeDrawer" aria-label="Close cart">&times;</button></div>' +
      '<div class="drawer-body" id="cartItems"></div>' +
      '<div class="drawer-foot" id="cartFoot">' +
        '<div class="free-meter" id="freeMeter"></div>' +
        '<div class="row"><span>Subtotal</span><strong id="cartSubtotal">৳0</strong></div>' +
        '<p class="muted small">Delivery charge is calculated at checkout.</p>' +
        '<button class="btn btn-primary btn-block btn-lg" id="checkoutBtn">Checkout</button>' +
      '</div>' +
    '</aside>';

  var CHECKOUT =
    '<div class="modal" id="checkoutModal" role="dialog" aria-modal="true" aria-labelledby="checkoutTitle" hidden>' +
      '<div class="modal-card">' +
        '<button class="icon-btn modal-close" data-close aria-label="Close">&times;</button>' +
        '<div id="checkoutView">' +
          '<h2 id="checkoutTitle">Checkout</h2>' +
          '<p class="muted">Fill in your details. We\'ll call you to confirm before dispatch.</p>' +
          '<div class="checkout-grid">' +
            '<form id="orderForm" class="form" novalidate>' +
              '<fieldset><legend>Your details</legend>' +
                '<div class="grid-2">' +
                  '<div class="field"><label for="oName">Full name *</label><input id="oName" name="name" required autocomplete="name"></div>' +
                  '<div class="field"><label for="oPhone">Phone number *</label><input id="oPhone" name="phone" type="tel" required autocomplete="tel" placeholder="01XXXXXXXXX"></div>' +
                '</div>' +
                '<div class="grid-2">' +
                  '<div class="field"><label for="oAltPhone">WhatsApp / alternate number</label><input id="oAltPhone" name="altPhone" type="tel" placeholder="Optional"></div>' +
                  '<div class="field"><label for="oEmail">Email</label><input id="oEmail" name="email" type="email" autocomplete="email" placeholder="Optional"></div>' +
                '</div>' +
                '<div class="grid-2">' +
                  '<div class="field"><label for="oSchool">School / college</label><input id="oSchool" name="school" placeholder="Optional"></div>' +
                  '<div class="field"><label for="oSession">Exam session</label><select id="oSession" name="session">' +
                    '<option value="">Select…</option><option>May/June 2027</option><option>Oct/Nov 2027</option><option>May/June 2028</option><option>Oct/Nov 2028</option><option>Not sure yet</option>' +
                  '</select></div>' +
                '</div>' +
              '</fieldset>' +
              '<fieldset><legend>Delivery address</legend>' +
                '<div class="grid-2">' +
                  '<div class="field"><label for="oCity">City / region *</label><select id="oCity" name="city" required>' +
                    '<option value="">Select…</option><option>Dhaka</option><option>Chittagong</option><option>Sylhet</option><option>Rajshahi</option>' +
                    '<option>Khulna</option><option>Barisal</option><option>Rangpur</option><option>Mymensingh</option><option>Other District</option>' +
                  '</select></div>' +
                  '<div class="field"><label for="oArea">Area / thana *</label><input id="oArea" name="area" required placeholder="e.g. Dhanmondi"></div>' +
                '</div>' +
                '<div class="field"><label for="oAddress">Full address *</label><textarea id="oAddress" name="address" rows="2" required placeholder="House, road, block, landmark"></textarea></div>' +
              '</fieldset>' +
              '<fieldset><legend>Payment</legend>' +
                '<div class="pay-options" id="payOptions"></div>' +
                '<div class="pay-note" id="payNote" hidden></div>' +
                '<div class="field" id="trxField" hidden><label for="oTrx">Transaction ID *</label><input id="oTrx" name="trx" placeholder="e.g. 9JH7K2LQ"></div>' +
              '</fieldset>' +
              '<div class="field"><label for="oNotes">Order notes</label><textarea id="oNotes" name="notes" rows="2" placeholder="Anything we should know? (optional)"></textarea></div>' +
              '<input type="text" name="_honey" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
            '</form>' +
            '<aside class="summary">' +
              '<h3>Order summary</h3>' +
              '<ul class="summary-items" id="summaryItems"></ul>' +
              '<div class="row"><span>Subtotal</span><span id="sumSubtotal">৳0</span></div>' +
              '<div class="row"><span>Delivery</span><span id="sumDelivery">Select city</span></div>' +
              '<div class="row total"><span>Total</span><strong id="sumTotal">৳0</strong></div>' +
              '<p class="muted small" id="sumEta"></p>' +
              '<button class="btn btn-primary btn-block btn-lg" id="placeOrder" type="submit" form="orderForm">Place order</button>' +
              '<p class="form-status" id="orderStatus" role="status"></p>' +
            '</aside>' +
          '</div>' +
        '</div>' +
        '<div id="successView" class="success" hidden>' +
          '<div class="success-icon"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
          '<h2>Order placed!</h2>' +
          '<p>Your order ID is <strong id="successId"></strong>.</p>' +
          '<p class="muted" id="successNote"></p>' +
          '<div class="success-actions">' +
            '<a class="btn btn-whatsapp" id="successWa" target="_blank" rel="noopener">Confirm on WhatsApp</a>' +
            '<button class="btn btn-ghost" data-close>Continue shopping</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="toast" id="toast" role="status" aria-live="polite"></div>';

  function mount(id, html) { document.getElementById(id).outerHTML = html; }

  window.PBShell = {
    HOME: HOME,
    header: function () { mount('shellHeader', HEADER); },
    footer: function () { mount('shellFooter', FOOTER + CART + CHECKOUT); }
  };
})();
