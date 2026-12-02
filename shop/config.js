// =====================================================================
//  STORE SETTINGS: edit this file first. Everything else reads from it.
// =====================================================================
window.STORE = {
  name: "Everyday Goods Co.",
  tagline: "Useful, well-made things for everyday life, shipped to your door.",

  // Where customers reach you. Use a real inbox you check daily.
  email: "support@example.com",

  // Shown on the policy pages. Online stores are usually required to list a
  // real business name and contact address.
  businessName: "Everyday Goods Co.",
  businessAddress: "123 Example Street, Your City, ST 00000, USA",

  currency: "USD",
  locale: "en-US",

  // ---- Checkout -------------------------------------------------------
  // Put your PayPal *business* account email here to turn on real checkout.
  // Leave it blank and the store runs in demo mode (nobody can be charged).
  paypalEmail: "",

  // ---- Shipping (be honest: dropshipped items take longer) ------------
  shippingFlat: 4.99,       // charged when the order is under the threshold
  freeShippingOver: 35,     // set to 0 to turn off free shipping
  processingDays: [1, 3],   // business days before the supplier ships
  shippingDays: [7, 15],    // business days in transit
  shipsTo: "the United States and Canada",

  // ---- Returns ---------------------------------------------------------
  returnDays: 30,

  // Optional: a free https://formspree.io form ID (e.g. "xyzabcd") so the
  // contact form sends you email. Blank = the form opens the visitor's email app.
  formspreeId: "",
};
