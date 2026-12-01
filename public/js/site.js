(function () {
  'use strict';
  var KEY = 'cart';
  var Cart = window.Cart = {
    get: function () { try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } },
    set: function (a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} Cart.badge(); },
    add: function (id) { var a = Cart.get(); if (a.indexOf(id) === -1) a.push(id); Cart.set(a); },
    remove: function (id) { Cart.set(Cart.get().filter(function (x) { return x !== id; })); },
    clear: function () { Cart.set([]); },
    badge: function () {
      var n = Cart.get().length;
      document.querySelectorAll('[data-cart-count]').forEach(function (el) { el.textContent = n; el.hidden = !n; });
      document.querySelectorAll('[data-add-to-cart]').forEach(function (b) {
        if (Cart.get().indexOf(b.getAttribute('data-add-to-cart')) !== -1) { b.textContent = 'In cart ✓'; b.classList.add('in-cart'); }
      });
    }
  };

  var toastEl = document.querySelector('.toast'), toastTimer;
  window.toast = function (msg) {
    if (!toastEl) return;
    toastEl.innerHTML = msg; toastEl.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2600);
  };

  document.addEventListener('click', function (e) {
    var add = e.target.closest('[data-add-to-cart]');
    if (add) {
      var id = add.getAttribute('data-add-to-cart');
      if (add.classList.contains('in-cart')) { location.href = '/cart'; return; }
      Cart.add(id);
      window.toast('Added to cart · <a href="/cart">Checkout →</a>');
      return;
    }
    var buy = e.target.closest('[data-buy-now]');
    if (buy) { Cart.add(buy.getAttribute('data-buy-now')); location.href = '/cart'; return; }

    var thumb = e.target.closest('[data-thumb]');
    if (thumb) {
      var main = document.querySelector('[data-gallery-main]');
      var img = main && main.querySelector('img');
      if (img) img.src = thumb.getAttribute('data-thumb');
      document.querySelectorAll('[data-thumb]').forEach(function (t) { t.classList.toggle('active', t === thumb); });
      return;
    }
    var copy = e.target.closest('[data-copy]');
    if (copy && navigator.clipboard) {
      navigator.clipboard.writeText(copy.getAttribute('data-copy')).then(function () { window.toast('Order link copied'); });
    }
  });

  Cart.badge();
})();
