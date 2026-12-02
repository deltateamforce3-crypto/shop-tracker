// =====================================================================
//  PRODUCT CATALOG
//  Add, remove, or edit products here. Fields:
//    id          unique, URL-safe (letters, numbers, dashes)
//    name        product title
//    price       what the customer pays
//    compareAt   optional: only use a real former price, never a made-up one
//    category    used for the filter buttons on the home page
//    image       optional: path or URL to a photo (e.g. "images/lamp.jpg").
//                Without one, the emoji + color is shown as a placeholder.
//    emoji, color  placeholder look when there's no photo
//    options     optional: { label: "Color", values: ["Black", "White"] }
//    summary     one line under the title
//    details     bullet points (materials, size, what's in the box)
//    supplier    for YOUR reference only (never shown): where you order it
// =====================================================================
window.PRODUCTS = [
  {
    id: "led-desk-lamp",
    name: "Dimmable LED Desk Lamp",
    price: 34.99,
    category: "Home",
    emoji: "💡",
    color: "#FDF3D8",
    options: { label: "Color", values: ["Black", "White"] },
    summary: "Eye-friendly light with 5 brightness levels and a USB charging port.",
    details: [
      "5 brightness levels and 3 color temperatures",
      "Built-in USB-A port for charging your phone",
      "Foldable arm, 40 cm tall at full height",
      "Includes lamp and power adapter",
    ],
    supplier: "",
  },
  {
    id: "insulated-bottle",
    name: "Insulated Steel Water Bottle, 750 ml",
    price: 24.99,
    category: "Outdoors",
    emoji: "🥤",
    color: "#DCEFF5",
    options: { label: "Color", values: ["Slate", "Sage", "Sand"] },
    summary: "Keeps drinks cold for 24 hours or hot for 12.",
    details: [
      "Double-wall 18/8 stainless steel",
      "Leak-proof lid with carry loop",
      "BPA-free, hand wash recommended",
    ],
    supplier: "",
  },
  {
    id: "cable-organizer",
    name: "Cable Organizer Box",
    price: 19.99,
    category: "Home",
    emoji: "🔌",
    color: "#E7E4F6",
    options: { label: "Color", values: ["White", "Gray"] },
    summary: "Hides a power strip and messy cords behind a clean cover.",
    details: [
      "Fits most 6-outlet power strips",
      "Ventilated, flame-retardant plastic",
      "31 × 13 × 12 cm",
    ],
    supplier: "",
  },
  {
    id: "phone-stand",
    name: "Adjustable Aluminum Phone Stand",
    price: 16.99,
    category: "Tech",
    emoji: "📱",
    color: "#E3ECE4",
    summary: "Sturdy stand for video calls, recipes, and watching on the go.",
    details: [
      "Fits phones and small tablets, 4–8 inch",
      "Adjustable angle and height",
      "Non-slip silicone pads",
    ],
    supplier: "",
  },
  {
    id: "wireless-charger",
    name: "15W Wireless Charging Pad",
    price: 22.99,
    category: "Tech",
    emoji: "🔋",
    color: "#F6E3DE",
    summary: "Drop your phone down and it charges. Works through most cases.",
    details: [
      "Works with Qi-enabled phones",
      "Up to 15W fast charging",
      "USB-C cable included (wall adapter not included)",
    ],
    supplier: "",
  },
  {
    id: "yoga-mat",
    name: "Non-Slip Yoga Mat, 6 mm",
    price: 29.99,
    category: "Fitness",
    emoji: "🧘",
    color: "#E0EEE8",
    options: { label: "Color", values: ["Charcoal", "Ocean", "Clay"] },
    summary: "Cushioned, grippy mat with a carry strap.",
    details: [
      "183 × 61 cm, 6 mm thick",
      "Textured non-slip surface on both sides",
      "Carry strap included",
    ],
    supplier: "",
  },
  {
    id: "resistance-bands",
    name: "Resistance Band Set (5 levels)",
    price: 18.99,
    category: "Fitness",
    emoji: "💪",
    color: "#F3E6D3",
    summary: "Five color-coded bands for home workouts and stretching.",
    details: [
      "5 resistance levels, light to extra heavy",
      "Natural latex",
      "Storage pouch and exercise guide included",
    ],
    supplier: "",
  },
  {
    id: "camping-lantern",
    name: "Rechargeable Camping Lantern",
    price: 27.99,
    category: "Outdoors",
    emoji: "🏕️",
    color: "#E8E9DA",
    summary: "Bright, collapsible lantern that also works as a power bank.",
    details: [
      "Up to 30 hours on low setting",
      "USB-C rechargeable, 3600 mAh",
      "Splash-resistant, hook and handle",
    ],
    supplier: "",
  },
];
