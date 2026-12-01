(function () {
  'use strict';
  var itemsEl = document.getElementById('cart-items');
  var summary = document.getElementById('cart-summary');
  var totalEl = document.getElementById('cart-total');
  var form = document.getElementById('checkout-form');
  var errEl = document.getElementById('checkout-error');
  var payBtn = document.getElementById('pay-btn');
  var items = [];
  var fmt = function (n) { return n === 0 ? 'Free' : new Intl.NumberFormat(window.STORE_LOCALE || 'en-IN', { style: 'currency', currency: window.STORE_CURRENCY || 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(n); };
  var esc = function (s) { var d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML; };

  function cover(p) {
    if (p.cover) return '<img src="/uploads/' + encodeURIComponent(p.cover) + '" alt="">';
    var c = /^#[0-9a-f]{6}$/i.test(p.coverColor || '') ? p.coverColor : '#3b4cca';
    return '<div class="ph-cover" style="--c:' + c + '"><span class="ph-title">' + esc(p.title) + '</span></div>';
  }

  function render() {
    if (!items.length) {
      itemsEl.innerHTML = '<div class="empty"><p>Your cart is empty.</p><a class="btn" href="/">Browse the shop</a></div>';
      summary.hidden = true; return;
    }
    itemsEl.innerHTML = items.map(function (p) {
      return '<div class="cart-row' + (p.purchasable ? '' : ' unavailable') + '">' +
        '<a class="dl-cover" href="/product/' + encodeURIComponent(p.slug) + '">' + cover(p) + '</a>' +
        '<div class="dl-info"><a href="/product/' + encodeURIComponent(p.slug) + '"><strong>' + esc(p.title) + '</strong></a>' +
        '<small class="muted">' + esc(p.format || 'PDF') + ' · instant download</small>' +
        (p.purchasable ? '' : '<small class="form-error">Not available right now — please remove</small>') + '</div>' +
        '<div class="cart-price">' + fmt(p.price) + '</div>' +
        '<button class="icon-btn" type="button" data-remove="' + esc(p.id) + '" aria-label="Remove ' + esc(p.title) + '">✕</button></div>';
    }).join('');
    var total = items.filter(function (p) { return p.purchasable; }).reduce(function (s, p) { return s + Number(p.price); }, 0);
    totalEl.textContent = fmt(Math.round(total * 100) / 100);
    payBtn.textContent = total > 0 ? 'Pay ' + fmt(total) + ' securely' : 'Get my free download';
    summary.hidden = false;
  }

  function load() {
    var ids = Cart.get();
    if (!ids.length) { items = []; return render(); }
    fetch('/api/cart', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: ids }) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        items = d.items || [];
        Cart.set(items.map(function (p) { return p.id; }));
        render();
      })
      .catch(function () { itemsEl.innerHTML = '<p class="form-error">Could not load your cart. Please refresh.</p>'; });
  }

  itemsEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-remove]');
    if (!b) return;
    var id = b.getAttribute('data-remove');
    Cart.remove(id);
    items = items.filter(function (p) { return p.id !== id; });
    render();
  });

  function showError(msg) { errEl.textContent = msg; errEl.hidden = false; payBtn.disabled = false; }

  function post(url, body) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Something went wrong.'); return d; }); });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    errEl.hidden = true;
    var fd = new FormData(form);
    var name = String(fd.get('name') || '').trim(), email = String(fd.get('email') || '').trim();
    if (!name) return showError('Please enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return showError('Please enter a valid email address.');
    payBtn.disabled = true;
    post('/api/checkout', { name: name, email: email, items: items.map(function (p) { return p.id; }) })
      .then(function (d) {
        if (d.redirect) { Cart.clear(); location.href = d.redirect; return; }
        if (!d.razorpay || !window.Razorpay) throw new Error('Payment window failed to load. Please refresh and try again.');
        var opts = Object.assign({}, d.razorpay, {
          theme: { color: '#1d1b16' },
          handler: function (resp) {
            post('/api/checkout/verify', Object.assign({ orderId: d.orderId }, resp))
              .then(function (v) { Cart.clear(); location.href = v.redirect; })
              .catch(function (err) { showError(err.message); });
          },
          modal: { ondismiss: function () { payBtn.disabled = false; } }
        });
        var rzp = new window.Razorpay(opts);
        rzp.on('payment.failed', function (r) { showError((r.error && r.error.description) || 'Payment failed. Please try again.'); });
        rzp.open();
      })
      .catch(function (err) { showError(err.message); });
  });

  load();
})();
