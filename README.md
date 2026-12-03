# Price tracker & deal alerts

A simple, free website that tracks prices on products you pick, shows each one's price history, and alerts visitors when prices drop. It needs no server or database, and it doesn't sell anything: product links send people to Amazon and other stores, where you can earn affiliate commissions.

## How visitors use it

- **Category sections** on the home page, plus a **Today's deals** section and a personal **Watchlist**.
- **Tap a product's name** (or its "View on Amazon" button) to go to the store.
- **Tap a product's picture** to open a viewer with its current price, lowest/average/highest price, a price-history chart, a description, and links to compare at other stores.
- **Tap the bell** to watch a product, or set a target price in the viewer. Visitors can also turn on "Alert me about every new deal".

## Set it up

1. **Edit `config.js`:** site name, contact email, your Amazon Associates ID (`amazonTag`) if you have one, and what counts as a deal.
2. **Edit `products.js`:** add the products you want to track. For each one, add a link to the exact product page (`links`) and a photo you're allowed to use (`image`). Without `links`, the site links to a store search for the product name.
3. **Replace the sample prices.** The prices included are made-up examples, and the site shows a "Sample data" banner until you set `sampleData: false`. Only do that once the history holds prices you've actually seen. Calling something a deal based on invented prices is misleading to visitors.
4. **Publish it** on any static host. On Vercel, import the repo with Framework Preset "Other" and no build command. Netlify Drop and GitHub Pages also work. (The old to-do app lives in `todo/` and is not part of the site.)

## Keeping prices up to date

When a price changes, add a line to the end of that product's `history` and update `pricesUpdated` in `config.js`:

```js
history: [ ..., ["2026-12-09", 49.99] ],
```

Anyone who watched that product gets alerted the next time they open the site.

**Doing this by hand gets slow past a few dozen products.** The next step up is a small script that checks prices on a schedule and updates `products.js` for you. For Amazon, the legitimate way to get prices is the Product Advertising API, which you get access to through Amazon Associates. Scraping Amazon's pages breaks their terms.

## Things to know

- **Amazon's rules on showing prices:** the Amazon Associates agreement only allows showing Amazon prices that came from their API and were refreshed within the last 24 hours. Until you use the API, either keep prices up to date or use your own tracked prices for other stores. Read the current Associates Operating Agreement before you launch.
- **Disclose affiliate links.** The footer and the How it works page already do this, as US law and Amazon require.
- **Alerts and their limits:** alerts run in the visitor's browser when they open the site. They pop up as notifications if the visitor allowed them, and show at the top of the home page either way. To alert people while the site is closed, you'd need email or push notifications sent by a server. The easy version is to set `formspreeId` so visitors can sign up by email, then email that list when deals drop.
- Watchlists are saved per browser (in `localStorage`). Nothing is sent to you.

## Files

| File | What it is |
| --- | --- |
| `config.js` | Site settings, the one file to edit first |
| `products.js` | Tracked products and their price history |
| `index.html` | Home page: deals, categories, watchlist, product viewer |
| `about.html` | How it works, deal rules, affiliate disclosure, privacy |
| `contact.html` | Contact form and FAQ |
| `store.js`, `styles.css` | Shared logic and design (no need to touch) |
