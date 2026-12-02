# Your dropshipping store

A simple, fast store that needs no server, no database, and no monthly fees. Customers browse, add to cart, and pay on PayPal's secure checkout. You then order the item from your supplier and ship it to the customer's address.

## Get it running in 4 steps

1. **Edit `config.js`.** Set your store name, support email, business name and address, and your shipping times. Be honest about delivery times: slow shipping you warned people about is fine, slow shipping you hid is what gets chargebacks and bad reviews.
2. **Edit `products.js`.** Replace the sample products with what you sell. Add a photo with `image: "images/your-photo.jpg"` (create an `images/` folder) or a supplier's image URL you're allowed to use. Use `supplier` to note where you order each item; customers never see it.
3. **Turn on payments.** Put your PayPal **business** account email in `paypalEmail`. Until then the store shows a yellow "demo mode" bar and nobody can be charged. Customers can pay with a card without a PayPal account.
4. **Publish it.** Any static host works. The easiest free ones:
   - **Netlify Drop**: drag the `shop` folder onto https://app.netlify.com/drop
   - **GitHub Pages**: push this repo, then Settings → Pages
   - **Render**: add a Static Site pointing at the `shop` folder

   Then buy a domain name (about $12/year) and connect it. A real domain matters a lot for trust.

## When an order comes in

1. PayPal emails you with the items, the customer's shipping address, and the payment.
2. Order the same item(s) from your supplier, using **the customer's address** as the shipping address.
3. When the supplier gives you a tracking number, email it to the customer. (In PayPal you can also add tracking to the transaction, which protects you in disputes.)

## What makes people trust a store (already built in)

- A real contact email, business address, and clear shipping, returns, privacy, and terms pages
- Realistic delivery dates on every product and in the cart
- Clear prices, shipping shown before checkout, no surprise fees
- A well-known payment processor, so customers never type card details into your site

**Things to avoid**, because they destroy trust and many are illegal (FTC rules in the US, similar laws elsewhere): fake reviews or testimonials, fake "only 2 left!" stock counters, fake countdown timers, made-up "was $99" prices, and hiding where products ship from. Use `compareAt` only for a price you really charged before. Once you have real customers, ask them for reviews and add those.

## Before you launch

- Read `policies.html` and change anything that doesn't match how you'll actually operate. These are a sensible starting template, not legal advice.
- Place a real test order to yourself with a cheap item, start to finish.
- Check your supplier's real shipping times and update `processingDays` / `shippingDays`.
- Check whether you need to collect sales tax where you sell. PayPal can add tax in your PayPal account settings.
- Optional: create a free form at https://formspree.io and put its ID in `formspreeId` so the contact form emails you directly.

## Outgrowing this

If you start getting steady orders, a hosted platform like Shopify connects directly to suppliers (orders forward automatically, tracking syncs back) and handles tax and discount codes. Your products and policies here will move over easily.

## Files

| File | What it is |
| --- | --- |
| `config.js` | Store settings, the one file to edit first |
| `products.js` | Your product catalog |
| `index.html` | Home page and product grid |
| `product.html` | Product detail page |
| `cart.html` | Cart and checkout |
| `thanks.html` | Shown after a successful payment |
| `policies.html` | Shipping, returns, privacy, and terms |
| `contact.html` | Contact form and FAQ |
| `store.js`, `styles.css` | Shared logic and design (no need to touch) |
