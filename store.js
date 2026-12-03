// Shared site logic: header/footer, product sections, the product viewer with
// price history, and deal alerts. You normally don't need to edit this file;
// change config.js and products.js instead.
(function () {
  const S = window.STORE;
  const P = window.PRODUCTS;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => new Intl.NumberFormat(S.locale, { style: "currency", currency: S.currency }).format(n);
  const day = (iso) => new Date(iso + "T12:00:00");
  const fmtDate = (iso, opts = { month: "short", day: "numeric" }) => day(iso).toLocaleDateString(S.locale, opts);
  const byId = (id) => P.find((p) => p.id === id);
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  // ---------- Saved in the visitor's browser ----------
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem("deals-" + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem("deals-" + k, JSON.stringify(v)); } catch {} },
  };
  const watches = () => store.get("watches", {}); // { id: { target: number|null, seen: number } }

  // ---------- Price math ----------
  function stats(p) {
    const h = p.history;
    const prices = h.map((x) => x[1]);
    const cur = prices[prices.length - 1];
    const low = Math.min(...prices), high = Math.max(...prices);
    // Time-weighted average: each price counts for as long as it lasted.
    const end = day(S.pricesUpdated > h[h.length - 1][0] ? S.pricesUpdated : h[h.length - 1][0]).getTime() + 864e5;
    let sum = 0, span = 0;
    h.forEach(([d, v], i) => {
      const a = day(d).getTime(), b = i + 1 < h.length ? day(h[i + 1][0]).getTime() : end;
      sum += v * (b - a); span += b - a;
    });
    const avg = span ? sum / span : cur;
    let prev = null;
    for (let i = h.length - 2; i >= 0; i--) if (h[i][1] !== cur) { prev = { price: h[i][1], since: h[i + 1][0] }; break; }
    const belowAvg = ((avg - cur) / avg) * 100;
    const atLow = low < high && cur <= low * (1 + S.nearLowPercent / 100);
    const deal = low < high && (belowAvg >= S.dealPercent || atLow);
    return { cur, low, high, avg, prev, belowAvg, atLow, deal, since: h[0][0] };
  }
  function badge(st) {
    if (st.low < st.high && st.cur === st.low) return `<span class="badge">Lowest price tracked</span>`;
    if (st.deal) return `<span class="badge">${Math.round(st.belowAvg)}% below average</span>`;
    return "";
  }
  function change(st) {
    if (!st.prev) return `<span class="chg muted">No change since ${fmtDate(st.since)}</span>`;
    const d = st.cur - st.prev.price;
    return d < 0
      ? `<span class="chg down">↓ ${money(-d)} on ${fmtDate(st.prev.since)}</span>`
      : `<span class="chg up">↑ ${money(d)} on ${fmtDate(st.prev.since)}</span>`;
  }

  // ---------- Store links ----------
  function withTag(url) {
    try {
      const u = new URL(url);
      if (S.amazonTag && /(^|\.)amazon\./.test(u.hostname)) u.searchParams.set("tag", S.amazonTag);
      return u.toString();
    } catch { return url; }
  }
  function links(p) {
    const q = encodeURIComponent(p.search || [p.brand, p.name].filter(Boolean).join(" "));
    const own = p.links && p.links.length ? p.links : [{ store: "Amazon", url: `https://www.amazon.com/s?k=${q}` }];
    const more = [
      ["Amazon", `https://www.amazon.com/s?k=${q}`],
      ["Walmart", `https://www.walmart.com/search?q=${q}`],
      ["Target", `https://www.target.com/s?searchTerm=${q}`],
      ["eBay", `https://www.ebay.com/sch/i.html?_nkw=${q}`],
    ].filter(([s]) => !own.some((o) => o.store === s)).map(([store, url]) => ({ store, url }));
    return [...own, ...more].map((l) => ({ ...l, url: withTag(l.url) }));
  }
  const ext = 'target="_blank" rel="noopener sponsored nofollow"';
  const ARROW = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';
  const BELL = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>';
  const CHART = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17h5v-5h5v-4h8"/></svg>';

  // ---------- Header & footer ----------
  function header() {
    return `
      ${S.sampleData ? '<div class="demo">Sample data: these prices are examples for the demo, not real store prices.</div>' : ""}
      <header class="site-header"><div class="wrap head-row">
        <a class="logo" href="index.html">${esc(S.name)}</a>
        <form class="head-search" id="head-search" action="index.html" role="search">
          <input name="q" type="search" placeholder="Search products or brands" aria-label="Search products or brands" autocomplete="off">
        </form>
        <nav class="nav">
          <a href="index.html?deals=1">Deals</a>
          <a href="index.html#categories">Categories</a>
          <a href="about.html">How it works</a>
        </nav>
        <a class="cart-link" href="index.html#watchlist" aria-label="Your watchlist">${BELL}<span class="count" id="watch-count">0</span></a>
      </div></header>`;
  }
  function footer() {
    return `
      <footer class="site-footer"><div class="wrap foot-grid">
        <div>
          <div class="logo">${esc(S.name)}</div>
          <p class="muted">${esc(S.tagline)}</p>
          <p class="muted">Prices last checked ${fmtDate(S.pricesUpdated, { month: "long", day: "numeric", year: "numeric" })}. Prices change often, so check the store for the current price.</p>
        </div>
        <div><h4>Browse</h4><a href="index.html#deals">Today's deals</a><a href="index.html#categories">Categories</a><a href="index.html#watchlist">Your watchlist</a></div>
        <div><h4>About</h4><a href="about.html">How it works</a><a href="about.html#disclosure">Affiliate disclosure</a><a href="about.html#privacy">Privacy</a><a href="contact.html">Contact</a></div>
      </div>
      <div class="wrap foot-base muted">© ${new Date().getFullYear()} ${esc(S.name)} · ${S.amazonTag ? "As an Amazon Associate we earn from qualifying purchases. " : ""}We may earn a commission from links on this site, at no extra cost to you. We don't sell products ourselves.</div>
      </footer>`;
  }
  function updateCount() {
    const el = $("#watch-count");
    if (!el) return;
    const n = Object.keys(watches()).filter(byId).length;
    el.textContent = n;
    el.hidden = n === 0;
  }
  let toastEl = null;
  function toast(msg) {
    let t = $("#toast");
    if (!t) t = toastEl;
    if (!t) { t = toastEl = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); }
    const dlg = $("#viewer");
    (dlg && dlg.open ? dlg : document.body).appendChild(t); // stay above an open viewer
    t.innerHTML = msg;
    t.classList.add("show");
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove("show"), 3600);
  }

  // ---------- Pieces ----------
  const pic = (p, eager) => p.image
    ? `<img src="${esc(p.image)}" alt="${esc((p.brand ? p.brand + " " : "") + p.name)}" ${eager ? "" : 'loading="lazy"'} decoding="async" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'emoji',textContent:'${p.emoji || "📦"}'}))">`
    : `<span class="emoji" aria-hidden="true">${p.emoji || "📦"}</span>`;
  const phStyle = (p) => p.image ? "" : `style="background:${esc(p.color || "#eee")}"`;
  const brandTag = (p) => p.brand ? `<a class="brand" href="index.html?brand=${encodeURIComponent(p.brand)}" data-brand="${esc(p.brand)}" title="More from ${esc(p.brand)}">${esc(p.brand)}</a>` : "";
  function credit(p) {
    const c = p.imageCredit;
    if (!c) return "";
    return `<p class="credit">Photo: ${c.author ? esc(c.author) + ", " : ""}<a href="${esc(c.page)}" target="_blank" rel="noopener">${esc(c.license || "Wikimedia Commons")}</a>, via Wikimedia Commons${c.note ? ` (${esc(c.note)})` : ""}</p>`;
  }

  function spark(p) {
    const h = p.history, w = 96, ht = 28;
    const t0 = day(h[0][0]).getTime(), t1 = Math.max(day(S.pricesUpdated).getTime(), day(h[h.length - 1][0]).getTime());
    const st = stats(p), lo = st.low, hi = st.high === lo ? lo + 1 : st.high;
    const x = (d) => ((day(d).getTime() - t0) / (t1 - t0 || 1)) * (w - 4) + 2;
    const y = (v) => ht - 3 - ((v - lo) / (hi - lo)) * (ht - 6);
    let d = `M${x(h[0][0])},${y(h[0][1])}`;
    h.forEach(([dt, v], i) => { if (i) d += `H${x(dt)}V${y(v)}`; });
    d += `H${w - 2}`;
    return `<svg class="spark" width="${w}" height="${ht}" viewBox="0 0 ${w} ${ht}" aria-hidden="true"><path d="${d}"/><circle cx="${w - 2}" cy="${y(st.cur)}" r="2.5"/></svg>`;
  }

  function watchBtn(p) {
    const on = !!watches()[p.id];
    return `<button class="watch${on ? " on" : ""}" data-watch="${esc(p.id)}" aria-pressed="${on}" title="${on ? "Stop watching" : "Alert me when the price drops"}" aria-label="${on ? "Stop watching" : "Watch"} ${esc(p.name)}">${BELL}</button>`;
  }

  function card(p) {
    const st = stats(p), main = links(p)[0];
    return `
      <article class="card" data-id="${esc(p.id)}">
        <button class="ph${p.image ? " photo" : ""}" data-view="${esc(p.id)}" ${phStyle(p)} aria-label="Open price history and details for ${esc(p.brand || "")} ${esc(p.name)}">
          ${pic(p)}${badge(st)}<span class="peek">${CHART} Price history</span>
        </button>
        <div class="card-body">
          ${brandTag(p)}
          <a class="title" href="${esc(main.url)}" ${ext}>${esc(p.name)} ${ARROW}</a>
          <div class="price-row"><span class="price">${money(st.cur)}</span>${spark(p)}</div>
          <div class="small">${change(st)}</div>
          <div class="small muted">Avg ${money(st.avg)} · Low ${money(st.low)}</div>
          <div class="actions">
            <a class="btn sm" href="${esc(main.url)}" ${ext} aria-label="View ${esc(p.name)} on ${esc(main.store)}">View<span class="on-store">&nbsp;on ${esc(main.store)}</span> ${ARROW}</a>
            ${watchBtn(p)}
          </div>
        </div>
      </article>`;
  }

  // ---------- Price history chart (single series, step line) ----------
  function chart(p) {
    const h = p.history, st = stats(p);
    const W = 640, H = 240, m = { t: 16, r: 16, b: 28, l: 52 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const endIso = S.pricesUpdated > h[h.length - 1][0] ? S.pricesUpdated : h[h.length - 1][0];
    const t0 = day(h[0][0]).getTime(), t1 = day(endIso).getTime();
    // "Nice" y-axis from just under the low to just over the high.
    const span = Math.max(st.high - st.low, st.high * 0.1);
    const stepRaw = span / 3, mag = Math.pow(10, Math.floor(Math.log10(stepRaw)));
    const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => s >= stepRaw);
    const y0 = Math.floor((st.low - step * 0.5) / step) * step, y1 = Math.ceil((st.high + step * 0.25) / step) * step;
    const x = (t) => m.l + ((t - t0) / (t1 - t0 || 1)) * iw;
    const y = (v) => m.t + ih - ((v - Math.max(0, y0)) / (y1 - Math.max(0, y0))) * ih;
    const ticks = [];
    for (let v = Math.max(0, y0); v <= y1 + 1e-9; v += step) ticks.push(v);
    // Month labels on the x-axis.
    const months = [];
    const c = new Date(t0); c.setDate(1); c.setMonth(c.getMonth() + 1);
    while (c.getTime() <= t1) { months.push(c.getTime()); c.setMonth(c.getMonth() + 1); }
    let line = `M${x(t0)},${y(h[0][1])}`;
    h.forEach(([d, v], i) => { if (i) line += `H${x(day(d).getTime())}V${y(v)}`; });
    line += `H${x(t1)}`;
    const area = `${line}V${m.t + ih}H${x(t0)}Z`;
    const lowPt = h.find(([, v]) => v === st.low);
    const lowX = x(day(lowPt[0]).getTime()), lowY = y(st.low);
    const showLow = st.low < st.high;
    return `
      <div class="chart" data-chart="${esc(p.id)}">
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Price history for ${esc(p.name)}: currently ${money(st.cur)}, lowest ${money(st.low)}, highest ${money(st.high)}.">
          ${ticks.map((v) => `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${money(v).replace(/\.00$/, "")}</text>`).join("")}
          ${months.map((t) => `<text class="axis" x="${x(t)}" y="${H - 8}" text-anchor="middle">${new Date(t).toLocaleDateString(S.locale, { month: "short" })}</text>`).join("")}
          <path class="area" d="${area}"/>
          <path class="line" d="${line}"/>
          ${showLow ? `<circle class="dot low" cx="${lowX}" cy="${lowY}" r="4.5"/><text class="axis lbl" x="${Math.min(Math.max(lowX, m.l + 60), W - m.r - 64)}" y="${Math.min(lowY + 18, m.t + ih - 4)}" text-anchor="middle">Low ${money(st.low)}</text>` : ""}
          <circle class="dot" cx="${x(t1)}" cy="${y(st.cur)}" r="4.5"/>
          <g class="hover" hidden><line class="cross" y1="${m.t}" y2="${m.t + ih}"/><circle class="dot" r="4.5"/></g>
          <rect class="hit" x="${m.l}" y="${m.t}" width="${iw}" height="${ih}" fill="transparent"/>
        </svg>
        <div class="tip" hidden></div>
      </div>`;
    // Hover handled in wireChart().
  }
  function wireChart(root, p) {
    const box = $(".chart", root), svg = $("svg", box), tip = $(".tip", box), g = $(".hover", svg);
    const h = p.history, W = 640, m = { l: 52, r: 16 };
    const endIso = S.pricesUpdated > h[h.length - 1][0] ? S.pricesUpdated : h[h.length - 1][0];
    const t0 = day(h[0][0]).getTime(), t1 = day(endIso).getTime();
    const lineEl = $(".line", svg);
    const move = (e) => {
      const r = svg.getBoundingClientRect();
      const sx = ((e.clientX - r.left) / r.width) * W;
      const t = t0 + ((sx - m.l) / (W - m.l - m.r)) * (t1 - t0);
      let i = 0;
      while (i + 1 < h.length && day(h[i + 1][0]).getTime() <= t) i++;
      const v = h[i][1];
      const nextIso = i + 1 < h.length ? h[i + 1][0] : null;
      const px = Math.min(Math.max(sx, m.l), W - m.r);
      // Find y for this price from the rendered line's geometry via its scale.
      const ys = [...lineEl.getAttribute("d").matchAll(/V([\d.]+)/g)].map((a) => +a[1]);
      const yFirst = +lineEl.getAttribute("d").match(/^M[\d.]+,([\d.]+)/)[1];
      const py = i === 0 ? yFirst : ys[i - 1];
      g.hidden = false;
      $(".cross", g).setAttribute("x1", px); $(".cross", g).setAttribute("x2", px);
      $("circle", g).setAttribute("cx", px); $("circle", g).setAttribute("cy", py);
      tip.hidden = false;
      tip.innerHTML = `<b>${money(v)}</b><span>${fmtDate(h[i][0])}${nextIso ? " – " + fmtDate(nextIso) : " – now"}</span>`;
      const left = (px / W) * r.width;
      tip.style.left = Math.min(Math.max(left, 70), r.width - 70) + "px";
    };
    const hide = () => { g.hidden = true; tip.hidden = true; };
    svg.addEventListener("pointermove", move);
    svg.addEventListener("pointerdown", move);
    svg.addEventListener("pointerleave", hide);
  }

  // ---------- Product viewer ----------
  function openViewer(id, push = true) {
    const p = byId(id);
    if (!p) return;
    const st = stats(p), ls = links(p), w = watches()[p.id];
    let dlg = $("#viewer");
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.id = "viewer";
      document.body.appendChild(dlg);
      dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-close]")) dlg.close(); });
      dlg.addEventListener("close", () => { if (location.hash.startsWith("#p=")) history.replaceState(null, "", location.pathname + location.search); document.body.classList.remove("noscroll"); });
    }
    dlg.innerHTML = `
      <div class="viewer">
        <button class="close" data-close aria-label="Close">×</button>
        <div class="v-top">
          <div><div class="ph v-ph${p.image ? " photo" : ""}" ${phStyle(p)}>${pic(p, true)}</div>${credit(p)}</div>
          <div>
            <p class="small muted">${esc(p.category)}</p>
            ${brandTag(p)}
            <h2>${esc(p.name)}</h2>
            <div class="v-price"><span class="price">${money(st.cur)}</span>${badge(st)}</div>
            <div class="small">${change(st)}</div>
            <div class="buy">
              <a class="btn" href="${esc(ls[0].url)}" ${ext}>${ls[0].url.includes("/s?") || ls[0].url.includes("search") ? "Find" : "Buy"} on ${esc(ls[0].store)} ${ARROW}</a>
              <p class="small muted">Also check: ${ls.slice(1).map((l) => `<a href="${esc(l.url)}" ${ext}>${esc(l.store)}</a>`).join(" · ")}</p>
            </div>
          </div>
        </div>
        <div class="stats">
          <div><span>Current</span><b>${money(st.cur)}</b></div>
          <div><span>Lowest</span><b>${money(st.low)}</b></div>
          <div><span>Average</span><b>${money(st.avg)}</b></div>
          <div><span>Highest</span><b>${money(st.high)}</b></div>
        </div>
        <h3>Price history <span class="small muted">since ${fmtDate(st.since, { month: "short", day: "numeric", year: "numeric" })}</span></h3>
        ${chart(p)}
        <details class="table-view"><summary class="small">Show as table</summary>
          <table><thead><tr><th>Date</th><th>Price</th></tr></thead><tbody>
          ${[...p.history].reverse().map(([d, v]) => `<tr><td>${fmtDate(d, { month: "short", day: "numeric", year: "numeric" })}</td><td>${money(v)}</td></tr>`).join("")}
          </tbody></table></details>
        <div class="watch-box">
          <div>${BELL}</div>
          <form id="watch-form">
            <b>${w ? "You're watching this item" : "Get an alert when the price drops"}</b>
            <label class="small">Alert me when it's at or below
              <span class="money-in"><input id="target" type="number" min="0" step="0.01" inputmode="decimal" placeholder="any drop" value="${w && w.target != null ? w.target : ""}"></span>
            </label>
            <div class="row-btns">
              <button class="btn sm">${w ? "Update alert" : "Watch this item"}</button>
              ${w ? `<button type="button" class="link small" id="unwatch">Stop watching</button>` : ""}
            </div>
            <p class="small muted">Leave the box empty to be alerted about any price drop.</p>
          </form>
        </div>
        <h3>About this product</h3>
        <p>${esc(p.description)}</p>
        <ul>${(p.details || []).map((d) => `<li>${esc(d)}</li>`).join("")}</ul>
        <p class="small muted">Prices last checked ${fmtDate(S.pricesUpdated, { month: "long", day: "numeric" })}. The store's price may be different now.</p>
      </div>`;
    if (toastEl) dlg.appendChild(toastEl); // re-rendering removed it
    wireChart(dlg, p);
    $("#watch-form", dlg).addEventListener("submit", async (e) => {
      e.preventDefault();
      const raw = $("#target", dlg).value.trim();
      const target = raw === "" ? null : Math.max(0, parseFloat(raw));
      await setWatch(p.id, Number.isFinite(target) ? target : null);
      openViewer(p.id, false);
    });
    const un = $("#unwatch", dlg);
    if (un) un.addEventListener("click", () => { setWatch(p.id, undefined); openViewer(p.id, false); });
    if (!dlg.open) { dlg.showModal(); document.body.classList.add("noscroll"); dlg.scrollTop = 0; }
    if (push) history.replaceState(null, "", "#p=" + encodeURIComponent(p.id));
  }

  // ---------- Watching & alerts ----------
  async function askPermission() {
    if (!("Notification" in window)) return "unsupported";
    if (Notification.permission === "default") {
      try { return await Notification.requestPermission(); } catch { return "denied"; }
    }
    return Notification.permission;
  }
  async function setWatch(id, target) {
    const all = watches();
    if (target === undefined) {
      delete all[id];
      store.set("watches", all);
      toast("Stopped watching.");
    } else {
      all[id] = { target, seen: stats(byId(id)).cur };
      store.set("watches", all);
      const perm = await askPermission();
      const how = perm === "granted" ? "You'll get a notification" : "You'll see an alert at the top of this page";
      toast(`Watching. ${how} when the price drops${target != null ? " to " + money(target) + " or less" : ""}.`);
    }
    updateCount();
    refreshWatchUI();
  }
  function refreshWatchUI() {
    const all = watches();
    $$("[data-watch]").forEach((b) => {
      const on = !!all[b.dataset.watch];
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on);
      b.title = on ? "Stop watching" : "Alert me when the price drops";
    });
    const wl = $("#watch-grid");
    if (wl) {
      const items = P.filter((p) => all[p.id]);
      wl.innerHTML = items.length ? items.map(card).join("") : `<p class="muted empty">Tap the ${BELL} on any product to watch it. We'll alert you when its price drops.</p>`;
    }
  }
  function notify(title, body, id) {
    try {
      if ("Notification" in window && Notification.permission === "granted") {
        const n = new Notification(title, { body, tag: "deal-" + id });
        n.onclick = () => { window.focus(); openViewer(id); };
      }
    } catch {}
  }
  // Compare saved prices with the current ones. Runs every time the site opens.
  function checkAlerts() {
    const all = watches(), hits = [];
    for (const [id, w] of Object.entries(all)) {
      const p = byId(id);
      if (!p) continue;
      const cur = stats(p).cur;
      if (cur < w.seen && (w.target == null || cur <= w.target)) hits.push({ p, from: w.seen, cur, why: "watch" });
      w.seen = cur;
    }
    store.set("watches", all);
    if (store.get("allDeals", false)) {
      const seen = store.get("seenDeals", {});
      for (const p of P) {
        const st = stats(p);
        if (st.deal && seen[p.id] !== st.cur && !hits.some((h) => h.p === p)) hits.push({ p, from: st.avg, cur: st.cur, why: "deal" });
        seen[p.id] = st.deal ? st.cur : undefined;
      }
      store.set("seenDeals", seen);
    }
    return hits;
  }

  // ---------- Pages ----------
  const pages = {
    home() {
      const cats = [...new Set(P.map((p) => p.category))].sort();
      const brands = [...new Set(P.map((p) => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b));
      const deals = P.filter((p) => stats(p).deal).sort((a, b) => stats(b).belowAvg - stats(a).belowAvg);
      const allDeals = store.get("allDeals", false);
      const SHOW = 8; // cards per section before "See all"
      const params = new URLSearchParams(location.search);
      const state = { q: params.get("q") || "", cat: params.get("cat") || "", brand: params.get("brand") || "", deals: params.get("deals") === "1", sort: params.get("sort") || "" };
      const seeAll = (label, attrs) => `<button class="see-all" ${attrs}>See all ${label} →</button>`;
      $("#main").innerHTML = `
        <section class="hero"><div class="wrap">
          <h1>${esc(S.tagline)}</h1>
          <form class="big-search" role="search" id="search-form">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
            <input id="q" type="search" placeholder="Search ${P.length} products or brands, e.g. Apple, coffee, headphones" aria-label="Search products or brands" autocomplete="off" value="${esc(state.q)}">
            <button class="btn">Search</button>
          </form>
          <p class="lead">Tap a product's photo to see its price history. Tap its name to shop it. Watch anything and we'll tell you when the price drops.</p>
          <div class="hero-btns">
            <label class="toggle"><input type="checkbox" id="all-deals" ${allDeals ? "checked" : ""}><span></span>Alert me about every new deal</label>
          </div>
          ${S.formspreeId ? `<form class="signup" method="POST" action="https://formspree.io/f/${encodeURIComponent(S.formspreeId)}"><label class="small" for="su-email">Or get deals by email</label><div><input id="su-email" type="email" name="email" placeholder="you@example.com" required autocomplete="email"><button class="btn sm">Sign up</button></div></form>` : ""}
        </div></section>
        <div class="wrap">
          <div id="alerts"></div>
          <div class="tools" id="categories">
            <nav class="chips" aria-label="Filter by category">
              <button class="chip" data-cat="">All</button>
              ${cats.map((c) => `<button class="chip" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}
            </nav>
            <div class="filters">
              <select id="brand" aria-label="Brand"><option value="">All brands (${brands.length})</option>${brands.map((b) => `<option>${esc(b)}</option>`).join("")}</select>
              <select id="sort" aria-label="Sort by">
                <option value="">Sort: Featured</option><option value="drop">Biggest discount</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="az">Name: A to Z</option>
              </select>
              <label class="check"><input type="checkbox" id="deals-only"> Deals only</label>
            </div>
          </div>
          <section id="results" class="sec" hidden>
            <div class="sec-head"><h2 id="results-title">Results</h2><span class="muted small" id="results-count"></span><button class="link small" id="clear">Clear filters</button></div>
            <div class="grid" id="results-grid"></div>
          </section>
          <div id="browse">
            <section id="deals" class="sec">
              <div class="sec-head"><h2>Today's deals</h2><span class="muted small">${deals.length} items at least ${S.dealPercent}% below average, or near their lowest tracked price</span></div>
              <div class="grid">${deals.length ? deals.slice(0, SHOW).map(card).join("") : `<p class="muted empty">No deals right now. Watch a few items and we'll let you know.</p>`}</div>
              ${deals.length > SHOW ? seeAll(deals.length + " deals", 'data-all-deals') : ""}
            </section>
            ${cats.map((c) => {
              const items = P.filter((p) => p.category === c);
              return `
              <section id="cat-${slug(c)}" class="sec">
                <div class="sec-head"><h2>${esc(c)}</h2><span class="muted small">${items.length} items</span></div>
                <div class="grid">${items.slice(0, SHOW).map(card).join("")}</div>
                ${items.length > SHOW ? seeAll(items.length + " in " + esc(c), `data-cat="${esc(c)}"`) : ""}
              </section>`;
            }).join("")}
          </div>
          <section id="watchlist" class="sec">
            <div class="sec-head"><h2>Your watchlist</h2><span class="muted small">Saved in this browser only</span></div>
            <div class="grid" id="watch-grid"></div>
          </section>
        </div>`;

      // Price-drop alerts since the last visit.
      const hits = checkAlerts();
      if (hits.length) {
        $("#alerts").innerHTML = `<div class="alert-box" role="status"><div class="alert-head">${BELL}<b>${hits.length === 1 ? "A price dropped" : hits.length + " prices dropped"} since your last visit</b><button class="link small" data-dismiss>Dismiss</button></div>
          ${hits.map((h) => `<button class="alert-row" data-view="${esc(h.p.id)}"><span>${esc([h.p.brand, h.p.name].filter(Boolean).join(" "))}</span><span><s class="muted">${money(h.from)}</s> <b>${money(h.cur)}</b></span></button>`).join("")}</div>`;
        hits.forEach((h) => notify(`Price drop: ${[h.p.brand, h.p.name].filter(Boolean).join(" ")}`, `Now ${money(h.cur)} (was ${money(h.from)})`, h.p.id));
      }

      $("#all-deals").addEventListener("change", async (e) => {
        store.set("allDeals", e.target.checked);
        if (e.target.checked) {
          const seen = {};
          P.forEach((p) => { const st = stats(p); if (st.deal) seen[p.id] = st.cur; });
          store.set("seenDeals", seen); // only alert about deals that are new from now on
          const perm = await askPermission();
          toast(perm === "granted" ? "You'll get a notification when new deals drop." : "New deals will be highlighted at the top of this page when you visit.");
        }
      });
      // ----- Search, filters and sort -----
      const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
      const hay = new Map(P.map((p) => [p, norm([p.brand, p.name, p.category, p.description, ...(p.tags || [])].join(" "))]));
      function results() {
        const words = norm(state.q).split(/\s+/).filter(Boolean);
        let list = P.filter((p) =>
          (!state.cat || p.category === state.cat) &&
          (!state.brand || p.brand === state.brand) &&
          (!state.deals || stats(p).deal) &&
          words.every((w) => hay.get(p).includes(w)));
        const by = {
          drop: (a, b) => stats(b).belowAvg - stats(a).belowAvg,
          low: (a, b) => stats(a).cur - stats(b).cur,
          high: (a, b) => stats(b).cur - stats(a).cur,
          az: (a, b) => (a.brand + a.name).localeCompare(b.brand + b.name),
        }[state.sort];
        if (by) list = [...list].sort(by);
        else if (words.length) { // brand or name matches first
          const score = (p) => (words.some((w) => norm(p.brand || "").startsWith(w)) ? 2 : 0) + (words.every((w) => norm(p.name).includes(w)) ? 1 : 0);
          list = [...list].sort((a, b) => score(b) - score(a));
        }
        return list;
      }
      function apply(scroll) {
        const active = state.q || state.cat || state.brand || state.deals || state.sort;
        $("#q").value = state.q;
        $("#brand").value = state.brand;
        $("#sort").value = state.sort;
        $("#deals-only").checked = state.deals;
        $$(".chips .chip").forEach((c) => c.classList.toggle("on", c.dataset.cat === state.cat));
        $("#results").hidden = !active;
        $("#browse").hidden = !!active;
        if (active) {
          const list = results();
          const bits = [state.deals && "Deals", state.brand, state.cat].filter(Boolean);
          $("#results-title").textContent = state.q ? `Results for “${state.q}”` : bits.length ? bits.join(" · ") : "All products";
          if (state.q && bits.length) $("#results-title").textContent += " in " + bits.join(" · ");
          $("#results-count").textContent = `${list.length} ${list.length === 1 ? "item" : "items"}`;
          $("#results-grid").innerHTML = list.length ? list.map(card).join("")
            : `<p class="muted empty">Nothing matches. Try a brand name like “Apple” or a word like “coffee”.</p>`;
        }
        const qs = new URLSearchParams();
        if (state.q) qs.set("q", state.q);
        if (state.cat) qs.set("cat", state.cat);
        if (state.brand) qs.set("brand", state.brand);
        if (state.deals) qs.set("deals", "1");
        if (state.sort) qs.set("sort", state.sort);
        history.replaceState(null, "", location.pathname + (qs.toString() ? "?" + qs : ""));
        if (scroll && active) $("#categories").scrollIntoView({ behavior: "smooth" });
      }
      let typing;
      $("#q").addEventListener("input", (e) => { clearTimeout(typing); typing = setTimeout(() => { state.q = e.target.value.trim(); apply(false); }, 150); });
      $("#search-form").addEventListener("submit", (e) => { e.preventDefault(); state.q = $("#q").value.trim(); apply(true); });
      $("#head-search").addEventListener("submit", (e) => { e.preventDefault(); const i = $("input", e.target); state.q = i.value.trim(); i.value = ""; apply(true); });
      $("#brand").addEventListener("change", (e) => { state.brand = e.target.value; apply(false); });
      $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; apply(false); });
      $("#deals-only").addEventListener("change", (e) => { state.deals = e.target.checked; apply(false); });
      $("#clear").addEventListener("click", () => { Object.assign(state, { q: "", cat: "", brand: "", deals: false, sort: "" }); apply(false); });
      $("#main").addEventListener("click", (e) => {
        const c = e.target.closest("[data-cat]");
        if (c) { state.cat = state.cat === c.dataset.cat && c.classList.contains("chip") ? "" : c.dataset.cat; apply(true); return; }
        if (e.target.closest("[data-all-deals]")) { state.deals = true; apply(true); return; }
        const b = e.target.closest("[data-brand]");
        if (b) { e.preventDefault(); state.brand = b.dataset.brand; state.q = ""; apply(true); }
      });
      apply(false);
      refreshWatchUI();
    },
    contact() {
      const f = $("#contact-form");
      if (S.formspreeId) f.action = `https://formspree.io/f/${encodeURIComponent(S.formspreeId)}`;
      f.addEventListener("submit", (e) => {
        if (S.formspreeId) return;
        e.preventDefault();
        const d = new FormData(f);
        const body = `${d.get("message")}\n\nName: ${d.get("name")}\nReply to: ${d.get("email")}`;
        location.href = `mailto:${S.email}?subject=${encodeURIComponent("Message from " + d.get("name"))}&body=${encodeURIComponent(body)}`;
      });
    },
  };

  // Clicks anywhere: open the viewer, toggle a watch, dismiss alerts.
  document.addEventListener("click", (e) => {
    const v = e.target.closest("[data-view]");
    if (v) { e.preventDefault(); openViewer(v.dataset.view); return; }
    const w = e.target.closest("[data-watch]");
    if (w) { e.preventDefault(); setWatch(w.dataset.watch, watches()[w.dataset.watch] ? undefined : null); return; }
    const d = e.target.closest("[data-dismiss]");
    if (d) d.closest(".alert-box").remove();
  });

  function fillTokens() {
    const st = P.map(stats);
    const map = {
      name: S.name, email: S.email, dealPercent: S.dealPercent + "%", nearLow: S.nearLowPercent + "%",
      count: P.length, updated: fmtDate(S.pricesUpdated, { month: "long", day: "numeric", year: "numeric" }),
      deals: st.filter((s) => s.deal).length,
    };
    $$("[data-s]").forEach((el) => { el.textContent = map[el.dataset.s] ?? ""; });
    $$("a[data-mail]").forEach((a) => { a.href = "mailto:" + S.email; });
    $$("[data-if-amazon]").forEach((el) => { el.hidden = !S.amazonTag; });
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.body.insertAdjacentHTML("afterbegin", header());
    document.body.insertAdjacentHTML("beforeend", footer());
    if (!document.title.includes(S.name)) document.title = document.title ? `${document.title} · ${S.name}` : S.name;
    fillTokens();
    const page = document.body.dataset.page;
    if (pages[page]) pages[page]();
    updateCount();
    const m = location.hash.match(/^#p=(.+)$/);
    if (m) openViewer(decodeURIComponent(m[1]), false);
  });
})();
