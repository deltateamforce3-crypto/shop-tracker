// Shared store logic: header/footer, cart, and each page's rendering.
// You normally don't need to edit this file; change config.js and products.js.
(function () {
  const S = window.STORE;
  const P = window.PRODUCTS;
  const $ = (sel, el = document) => el.querySelector(sel);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => new Intl.NumberFormat(S.locale, { style: "currency", currency: S.currency }).format(n);
  const byId = (id) => P.find((p) => p.id === id);
  const demo = !S.paypalEmail;

  // ---------- Cart (saved in the visitor's browser) ----------
  const KEY = "shop-cart-v1";
  const cart = {
    get() {
      try { return (JSON.parse(localStorage.getItem(KEY)) || []).filter((i) => byId(i.id)); } catch { return []; }
    },
    set(items) {
      try { localStorage.setItem(KEY, JSON.stringify(items)); } catch {}
      updateCount();
    },
    add(id, option, qty) {
      const items = cart.get();
      const hit = items.find((i) => i.id === id && i.option === option);
      if (hit) hit.qty = Math.min(hit.qty + qty, 20); else items.push({ id, option, qty });
      cart.set(items);
    },
    count() { return cart.get().reduce((n, i) => n + i.qty, 0); },
  };
  function totals(items) {
    const subtotal = items.reduce((s, i) => s + byId(i.id).price * i.qty, 0);
    const free = S.freeShippingOver > 0 && subtotal >= S.freeShippingOver;
    const shipping = items.length === 0 || free ? 0 : S.shippingFlat;
    return { subtotal, shipping, total: subtotal + shipping };
  }

  // ---------- Delivery estimate in business days ----------
  function addBusinessDays(date, n) {
    const d = new Date(date);
    while (n > 0) { d.setDate(d.getDate() + 1); if (d.getDay() % 6 !== 0) n--; }
    return d;
  }
  function deliveryWindow() {
    const fmt = (d) => d.toLocaleDateString(S.locale, { month: "short", day: "numeric" });
    const now = new Date();
    const a = addBusinessDays(now, S.processingDays[0] + S.shippingDays[0]);
    const b = addBusinessDays(now, S.processingDays[1] + S.shippingDays[1]);
    return `${fmt(a)} – ${fmt(b)}`;
  }

  // ---------- Shared chrome ----------
  const ICON = {
    bag: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 7h12l1 13H5L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>',
    truck: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/></svg>',
    lock: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    undo: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>',
    chat: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z"/></svg>',
  };

  function header() {
    const bar = S.freeShippingOver > 0
      ? `Free shipping on orders over ${money(S.freeShippingOver)} · ${S.returnDays}-day returns`
      : `${S.returnDays}-day returns · Secure checkout`;
    return `
      ${demo ? '<div class="demo">Demo mode: checkout isn\'t connected yet, so no one can be charged. Add your PayPal email in config.js to go live.</div>' : ""}
      <div class="announce">${esc(bar)}</div>
      <header class="site-header"><div class="wrap head-row">
        <a class="logo" href="index.html">${esc(S.name)}</a>
        <nav class="nav">
          <a href="index.html#shop">Shop</a>
          <a href="policies.html#shipping">Shipping</a>
          <a href="policies.html#returns">Returns</a>
          <a href="contact.html">Contact</a>
        </nav>
        <a class="cart-link" href="cart.html" aria-label="Cart">${ICON.bag}<span class="count" id="cart-count">0</span></a>
      </div></header>`;
  }
  function footer() {
    return `
      <footer class="site-footer"><div class="wrap foot-grid">
        <div>
          <div class="logo">${esc(S.name)}</div>
          <p class="muted">${esc(S.tagline)}</p>
          <p class="muted">Questions? <a href="mailto:${esc(S.email)}">${esc(S.email)}</a></p>
        </div>
        <div><h4>Shop</h4><a href="index.html#shop">All products</a><a href="cart.html">Cart</a></div>
        <div><h4>Help</h4>
          <a href="policies.html#shipping">Shipping</a><a href="policies.html#returns">Returns &amp; refunds</a>
          <a href="contact.html">Contact us</a><a href="contact.html#faq">FAQ</a></div>
        <div><h4>Legal</h4><a href="policies.html#privacy">Privacy policy</a><a href="policies.html#terms">Terms of service</a></div>
      </div>
      <div class="wrap foot-base muted">© ${new Date().getFullYear()} ${esc(S.businessName)} · Payments processed securely by PayPal. We never see or store your card details.</div>
      </footer>`;
  }
  function updateCount() {
    const el = $("#cart-count");
    if (!el) return;
    const n = cart.count();
    el.textContent = n;
    el.hidden = n === 0;
  }
  function toast(msg) {
    let t = $("#toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.innerHTML = msg;
    t.classList.add("show");
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove("show"), 3200);
  }

  const thumb = (p, cls = "") => p.image
    ? `<div class="ph ${cls}"><img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy"></div>`
    : `<div class="ph ${cls}" style="background:${esc(p.color || "#eee")}"><span aria-hidden="true">${p.emoji || "📦"}</span></div>`;
  const priceTag = (p) => `<span class="price">${money(p.price)}</span>${p.compareAt > p.price ? ` <s class="muted">${money(p.compareAt)}</s>` : ""}`;

  const trustRow = () => `
    <div class="trust">
      <div>${ICON.truck}<div><b>Tracked shipping</b><span>Tracking number emailed when your order ships</span></div></div>
      <div>${ICON.undo}<div><b>${S.returnDays}-day returns</b><span>Not happy? We'll make it right</span></div></div>
      <div>${ICON.lock}<div><b>Secure checkout</b><span>Pay with PayPal or card through PayPal</span></div></div>
      <div>${ICON.chat}<div><b>Real support</b><span>Replies within 1 business day</span></div></div>
    </div>`;

  // ---------- Pages ----------
  const pages = {
    home() {
      const cats = ["All", ...new Set(P.map((p) => p.category))];
      $("#main").innerHTML = `
        <section class="hero"><div class="wrap">
          <h1>${esc(S.tagline)}</h1>
          <p class="lead">A small, hand-picked collection. Clear prices, honest delivery times, and a real person answering your emails.</p>
          <a class="btn" href="#shop">Shop the collection</a>
        </div></section>
        <div class="wrap">${trustRow()}</div>
        <section id="shop" class="wrap">
          <div class="shop-bar">
            <h2>Shop</h2>
            <input id="q" type="search" placeholder="Search products" aria-label="Search products">
            <select id="sort" aria-label="Sort">
              <option value="">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option>
            </select>
          </div>
          <div class="chips" role="group" aria-label="Category">${cats.map((c, i) => `<button class="chip${i ? "" : " on"}" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}</div>
          <div class="grid" id="grid"></div>
        </section>`;
      let cat = "All";
      const draw = () => {
        const q = $("#q").value.trim().toLowerCase();
        let list = P.filter((p) => (cat === "All" || p.category === cat) && (p.name + " " + p.summary).toLowerCase().includes(q));
        const s = $("#sort").value;
        if (s) list = [...list].sort((a, b) => (s === "low" ? a.price - b.price : b.price - a.price));
        $("#grid").innerHTML = list.length
          ? list.map((p) => `<a class="card" href="product.html?id=${encodeURIComponent(p.id)}">${thumb(p)}<div class="card-body"><h3>${esc(p.name)}</h3><p class="muted small">${esc(p.summary)}</p><div>${priceTag(p)}</div></div></a>`).join("")
          : `<p class="muted">No products match your search.</p>`;
      };
      $(".chips").addEventListener("click", (e) => {
        const b = e.target.closest(".chip"); if (!b) return;
        cat = b.dataset.cat;
        document.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c === b));
        draw();
      });
      $("#q").addEventListener("input", draw);
      $("#sort").addEventListener("change", draw);
      draw();
    },

    product() {
      const p = byId(new URLSearchParams(location.search).get("id"));
      if (!p) { $("#main").innerHTML = `<div class="wrap narrow"><h1>Product not found</h1><p><a href="index.html#shop">Back to the shop</a></p></div>`; return; }
      document.title = `${p.name} · ${S.name}`;
      const opt = p.options;
      $("#main").innerHTML = `
        <div class="wrap">
          <p class="crumbs small"><a href="index.html#shop">Shop</a> / ${esc(p.category)}</p>
          <div class="pdp">
            ${thumb(p, "big")}
            <div>
              <h1>${esc(p.name)}</h1>
              <p class="pdp-price">${priceTag(p)}</p>
              <p>${esc(p.summary)}</p>
              ${opt ? `<label class="field">${esc(opt.label)}<select id="opt">${opt.values.map((v) => `<option>${esc(v)}</option>`).join("")}</select></label>` : ""}
              <label class="field">Quantity<input id="qty" type="number" min="1" max="20" value="1"></label>
              <button class="btn wide" id="add">Add to cart</button>
              <p class="eta">${ICON.truck}<span>Estimated delivery <b>${deliveryWindow()}</b> if ordered today</span></p>
              <details open><summary>Details</summary><ul>${p.details.map((d) => `<li>${esc(d)}</li>`).join("")}</ul></details>
              <details><summary>Shipping</summary><p>Orders are processed in ${S.processingDays[0]}–${S.processingDays[1]} business days and arrive in ${S.shippingDays[0]}–${S.shippingDays[1]} business days. We ship to ${esc(S.shipsTo)}. ${S.freeShippingOver > 0 ? `Free shipping over ${money(S.freeShippingOver)}, otherwise ${money(S.shippingFlat)}.` : `Flat ${money(S.shippingFlat)} shipping.`} <a href="policies.html#shipping">Full shipping policy</a></p></details>
              <details><summary>Returns</summary><p>${S.returnDays}-day returns on unused items, and a full refund or replacement for anything damaged or defective. <a href="policies.html#returns">Full return policy</a></p></details>
            </div>
          </div>
        </div>`;
      $("#add").addEventListener("click", () => {
        const qty = Math.max(1, Math.min(20, parseInt($("#qty").value, 10) || 1));
        cart.add(p.id, opt ? $("#opt").value : "", qty);
        toast(`Added to cart · <a href="cart.html">View cart</a>`);
      });
    },

    cart() {
      const draw = () => {
        const items = cart.get();
        if (!items.length) {
          $("#main").innerHTML = `<div class="wrap narrow center"><h1>Your cart is empty</h1><p class="muted">Take a look around. Everything ships with tracking.</p><a class="btn" href="index.html#shop">Continue shopping</a></div>`;
          return;
        }
        const t = totals(items);
        const toFree = S.freeShippingOver > 0 && t.subtotal < S.freeShippingOver ? S.freeShippingOver - t.subtotal : 0;
        $("#main").innerHTML = `
          <div class="wrap"><h1>Your cart</h1>
          <div class="cart-grid">
            <div class="lines">${items.map((i, n) => {
              const p = byId(i.id);
              return `<div class="line">${thumb(p, "sm")}<div class="line-info"><a href="product.html?id=${encodeURIComponent(p.id)}"><b>${esc(p.name)}</b></a>${i.option ? `<span class="muted small">${esc(p.options.label)}: ${esc(i.option)}</span>` : ""}<span class="small">${money(p.price)}</span></div>
                <div class="qty"><button data-n="${n}" data-d="-1" aria-label="Decrease quantity">−</button><span>${i.qty}</span><button data-n="${n}" data-d="1" aria-label="Increase quantity">+</button></div>
                <div class="line-total">${money(p.price * i.qty)}<button class="link small" data-rm="${n}">Remove</button></div></div>`;
            }).join("")}</div>
            <aside class="summary">
              ${toFree ? `<p class="note">Add ${money(toFree)} more for free shipping.</p>` : S.freeShippingOver > 0 ? `<p class="note ok">Your order ships free.</p>` : ""}
              <div class="row"><span>Subtotal</span><span>${money(t.subtotal)}</span></div>
              <div class="row"><span>Shipping</span><span>${t.shipping ? money(t.shipping) : "Free"}</span></div>
              <div class="row total"><span>Total</span><span>${money(t.total)}</span></div>
              <p class="small muted">Estimated delivery ${deliveryWindow()}. Taxes, if any, are shown at checkout.</p>
              <button class="btn wide" id="checkout">${ICON.lock} Check out securely</button>
              <p class="small muted center">You'll pay on PayPal's secure page with a PayPal account or any major card. No PayPal account needed.</p>
            </aside>
          </div></div>`;
      };
      $("#main").addEventListener("click", (e) => {
        const items = cart.get();
        const b = e.target.closest("button"); if (!b) return;
        if (b.dataset.rm) { items.splice(+b.dataset.rm, 1); cart.set(items); draw(); }
        else if (b.dataset.d) {
          const i = items[+b.dataset.n];
          i.qty = Math.max(1, Math.min(20, i.qty + +b.dataset.d));
          cart.set(items); draw();
        } else if (b.id === "checkout") checkout();
      });
      draw();
    },

    thanks() { cart.set([]); },

    contact() {
      const f = $("#contact-form");
      if (S.formspreeId) f.action = `https://formspree.io/f/${encodeURIComponent(S.formspreeId)}`;
      f.addEventListener("submit", (e) => {
        if (S.formspreeId) return; // posts to Formspree
        e.preventDefault();
        const d = new FormData(f);
        const body = `${d.get("message")}\n\nName: ${d.get("name")}\nOrder #: ${d.get("order") || "n/a"}\nReply to: ${d.get("email")}`;
        location.href = `mailto:${S.email}?subject=${encodeURIComponent("Question from " + d.get("name"))}&body=${encodeURIComponent(body)}`;
      });
    },
  };

  // ---------- Checkout: PayPal cart upload (no server needed) ----------
  function checkout() {
    if (demo) { toast("Checkout isn't connected yet. Add your PayPal email in <b>config.js</b>."); return; }
    const items = cart.get();
    const t = totals(items);
    const base = location.href.replace(/[^/]*([?#].*)?$/, "");
    const fields = {
      cmd: "_cart", upload: "1", business: S.paypalEmail, currency_code: S.currency,
      no_shipping: "2", // require a shipping address
      return: base + "thanks.html", cancel_return: base + "cart.html",
      handling_cart: t.shipping.toFixed(2),
    };
    items.forEach((i, n) => {
      const p = byId(i.id), k = n + 1;
      fields["item_name_" + k] = p.name + (i.option ? ` (${i.option})` : "");
      fields["item_number_" + k] = p.id;
      fields["amount_" + k] = p.price.toFixed(2);
      fields["quantity_" + k] = String(i.qty);
    });
    const form = document.createElement("form");
    form.method = "POST";
    form.action = "https://www.paypal.com/cgi-bin/webscr";
    for (const [k, v] of Object.entries(fields)) {
      const inp = document.createElement("input");
      inp.type = "hidden"; inp.name = k; inp.value = v;
      form.appendChild(inp);
    }
    document.body.appendChild(form);
    form.submit();
  }

  // ---------- Fill in store details on static pages ----------
  function fillTokens() {
    const map = {
      name: S.name, email: S.email, businessName: S.businessName, businessAddress: S.businessAddress,
      returnDays: S.returnDays, shipsTo: S.shipsTo, shippingFlat: money(S.shippingFlat),
      freeShippingOver: money(S.freeShippingOver),
      processing: `${S.processingDays[0]}–${S.processingDays[1]}`,
      transit: `${S.shippingDays[0]}–${S.shippingDays[1]}`,
      total: `${S.processingDays[0] + S.shippingDays[0]}–${S.processingDays[1] + S.shippingDays[1]}`,
      updated: new Date().toLocaleDateString(S.locale, { year: "numeric", month: "long", day: "numeric" }),
    };
    document.querySelectorAll("[data-s]").forEach((el) => { el.textContent = map[el.dataset.s] ?? ""; });
    document.querySelectorAll("a[data-mail]").forEach((a) => { a.href = "mailto:" + S.email; });
    document.querySelectorAll("[data-if-free]").forEach((el) => { el.hidden = !(S.freeShippingOver > 0); });
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.body.insertAdjacentHTML("afterbegin", header());
    document.body.insertAdjacentHTML("beforeend", footer());
    if (!document.title.includes(S.name)) document.title = document.title ? `${document.title} · ${S.name}` : S.name;
    fillTokens();
    const page = document.body.dataset.page;
    if (pages[page]) pages[page]();
    updateCount();
  });
})();
