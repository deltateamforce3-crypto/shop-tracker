// =====================================================================
//  SITE SETTINGS: edit this file first. Everything else reads from it.
// =====================================================================
window.STORE = {
  name: "Everyday Deals",
  tagline: "Track prices on everyday things and get alerted when they drop.",

  // Where visitors reach you.
  email: "support@example.com",

  currency: "USD",
  locale: "en-US",

  // Show a banner saying the prices are sample data. Set to false once
  // products.js holds real prices you've tracked yourself.
  sampleData: true,

  // When you last checked prices (shown on the site so visitors know how fresh
  // the data is). Format: YYYY-MM-DD
  pricesUpdated: "2026-12-02",

  // ---- Affiliate links (optional) --------------------------------------
  // Your Amazon Associates tracking ID, e.g. "yourname-20". It is added to
  // every amazon.com link so you earn a commission. Leave blank for none.
  amazonTag: "",

  // ---- What counts as a deal -------------------------------------------
  dealPercent: 15, // a price at least this % below the item's average price
  // ...or within this % of its all-time low also counts as a deal
  nearLowPercent: 2,

  // Optional: a free https://formspree.io form ID so visitors can sign up to
  // get deal alerts by email (you then email the list when prices drop).
  // Blank = the email signup box is hidden.
  formspreeId: "",
};
