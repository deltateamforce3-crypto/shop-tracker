// =====================================================================
//  TRACKED PRODUCTS
//  Each product's price history is a list of [date, price] pairs, oldest
//  first. The LAST entry is the current price. To update a price, add a new
//  line at the end of that product's history, e.g. ["2026-12-09", 27.99].
//
//  Fields:
//    id          unique, URL-safe (letters, numbers, dashes)
//    name        product title
//    category    products are grouped into sections by this
//    image       optional: path or URL to a photo you're allowed to use.
//                Without one, the emoji + color is shown as a placeholder.
//    emoji, color  placeholder look when there's no photo
//    description a short paragraph
//    details     bullet points
//    links       where to buy. The first one is the main "View" button.
//                { store: "Amazon", url: "https://www.amazon.com/dp/XXXXXXXXXX" }
//                Without links, store search links are made from `search`.
//    search      words used for store search links (defaults to the name)
//    history     [date, price] pairs (see above)
//
//  The prices below are SAMPLE DATA for the demo. Replace them with prices
//  you've actually seen before telling visitors something is a deal.
// =====================================================================
window.PRODUCTS = [
  // ---------------- Tech ----------------
  {
    id: "wireless-earbuds",
    name: "Wireless Noise-Cancelling Earbuds",
    category: "Tech",
    emoji: "🎧",
    color: "#E7E4F6",
    description: "Compact earbuds with active noise cancellation, a wireless charging case, and around 6 hours of listening per charge.",
    details: ["Active noise cancellation and transparency mode", "Up to 24 hours total with the case", "Water and sweat resistant (IPX4)"],
    search: "wireless noise cancelling earbuds",
    history: [["2026-06-02", 79.99], ["2026-07-08", 69.99], ["2026-07-15", 79.99], ["2026-08-19", 74.99], ["2026-09-23", 79.99], ["2026-10-14", 64.99], ["2026-10-21", 79.99], ["2026-11-25", 54.99], ["2026-12-02", 54.99]],
  },
  {
    id: "wireless-charger",
    name: "15W Wireless Charging Pad",
    category: "Tech",
    emoji: "🔋",
    color: "#F6E3DE",
    description: "Set your phone down and it charges. Works through most phone cases up to 5 mm thick.",
    details: ["Works with Qi-enabled phones", "Up to 15W fast charging", "USB-C cable included, wall adapter not included"],
    search: "15W wireless charging pad",
    history: [["2026-06-02", 22.99], ["2026-07-08", 19.99], ["2026-08-05", 22.99], ["2026-09-09", 21.99], ["2026-10-14", 21.99], ["2026-11-25", 17.99], ["2026-12-02", 21.99]],
  },
  {
    id: "phone-stand",
    name: "Adjustable Aluminum Phone Stand",
    category: "Tech",
    emoji: "📱",
    color: "#E3ECE4",
    description: "A sturdy desk stand for video calls, recipes, and watching shows. Folds flat for travel.",
    details: ["Fits phones and small tablets, 4–8 inch", "Adjustable angle and height", "Non-slip silicone pads"],
    search: "adjustable aluminum phone stand",
    history: [["2026-06-02", 16.99], ["2026-07-15", 15.99], ["2026-08-19", 16.99], ["2026-10-07", 13.99], ["2026-10-28", 16.99], ["2026-12-02", 16.99]],
  },

  // ---------------- Home ----------------
  {
    id: "led-desk-lamp",
    name: "Dimmable LED Desk Lamp",
    category: "Home",
    emoji: "💡",
    color: "#FDF3D8",
    description: "An eye-friendly desk lamp with 5 brightness levels, 3 color temperatures, and a USB port for charging your phone.",
    details: ["5 brightness levels and 3 color temperatures", "Built-in USB-A charging port", "Foldable arm, 40 cm tall"],
    search: "dimmable LED desk lamp USB",
    history: [["2026-06-02", 34.99], ["2026-07-08", 29.99], ["2026-07-22", 34.99], ["2026-09-02", 32.99], ["2026-10-14", 34.99], ["2026-11-18", 26.99], ["2026-12-02", 27.99]],
  },
  {
    id: "robot-vacuum",
    name: "Robot Vacuum with App Control",
    category: "Home",
    emoji: "🤖",
    color: "#E0EAF0",
    description: "A slim robot vacuum that cleans on a schedule from your phone and returns to its dock to recharge.",
    details: ["App and voice assistant control", "About 120 minutes of run time", "Slim 7 cm profile fits under most furniture"],
    search: "robot vacuum app control",
    history: [["2026-06-02", 229.99], ["2026-07-08", 179.99], ["2026-07-15", 229.99], ["2026-08-26", 219.99], ["2026-10-07", 199.99], ["2026-10-21", 219.99], ["2026-11-25", 159.99], ["2026-12-02", 169.99]],
  },
  {
    id: "air-fryer",
    name: "5-Quart Air Fryer",
    category: "Kitchen",
    emoji: "🍟",
    color: "#F3E6D3",
    description: "Crisps food with little or no oil. Big enough for a family meal, with a nonstick, dishwasher-safe basket.",
    details: ["5-quart basket", "Temperature range 180–400°F", "Dishwasher-safe basket"],
    search: "5 quart air fryer",
    history: [["2026-06-02", 89.99], ["2026-07-08", 69.99], ["2026-07-22", 89.99], ["2026-09-02", 79.99], ["2026-10-14", 84.99], ["2026-11-25", 59.99], ["2026-12-02", 89.99]],
  },
  {
    id: "chef-knife",
    name: "8-inch Stainless Chef's Knife",
    category: "Kitchen",
    emoji: "🔪",
    color: "#E8E9DA",
    description: "An all-purpose chef's knife with a high-carbon stainless blade and a comfortable, balanced handle.",
    details: ["8-inch high-carbon stainless steel blade", "Full tang, ergonomic handle", "Hand wash recommended"],
    search: "8 inch stainless chef knife",
    history: [["2026-06-02", 39.99], ["2026-08-05", 34.99], ["2026-08-19", 39.99], ["2026-10-14", 36.99], ["2026-11-25", 29.99], ["2026-12-02", 31.99]],
  },

  // ---------------- Fitness & Outdoors ----------------
  {
    id: "yoga-mat",
    name: "Non-Slip Yoga Mat, 6 mm",
    category: "Fitness & Outdoors",
    emoji: "🧘",
    color: "#E0EEE8",
    description: "A cushioned, grippy mat for yoga, stretching, and floor workouts, with a carry strap.",
    details: ["183 × 61 cm, 6 mm thick", "Textured non-slip surface on both sides", "Carry strap included"],
    search: "non slip yoga mat 6mm",
    history: [["2026-06-02", 29.99], ["2026-07-01", 24.99], ["2026-07-15", 29.99], ["2026-09-09", 27.99], ["2026-11-25", 22.99], ["2026-12-02", 29.99]],
  },
  {
    id: "insulated-bottle",
    name: "Insulated Steel Water Bottle, 750 ml",
    category: "Fitness & Outdoors",
    emoji: "🥤",
    color: "#DCEFF5",
    description: "Keeps drinks cold for 24 hours or hot for 12. Leak-proof lid with a carry loop.",
    details: ["Double-wall 18/8 stainless steel", "Leak-proof lid", "BPA-free"],
    search: "insulated stainless steel water bottle 750ml",
    history: [["2026-06-02", 24.99], ["2026-07-08", 19.99], ["2026-07-22", 24.99], ["2026-09-16", 22.99], ["2026-11-18", 18.99], ["2026-12-02", 19.49]],
  },
  {
    id: "camping-lantern",
    name: "Rechargeable Camping Lantern",
    category: "Fitness & Outdoors",
    emoji: "🏕️",
    color: "#EDE6DA",
    description: "A bright, collapsible lantern that also works as a power bank for your phone.",
    details: ["Up to 30 hours on low", "USB-C rechargeable, 3600 mAh", "Splash resistant, with hook and handle"],
    search: "rechargeable camping lantern power bank",
    history: [["2026-06-02", 27.99], ["2026-07-01", 24.99], ["2026-08-12", 27.99], ["2026-10-07", 25.99], ["2026-12-02", 27.99]],
  },
];
