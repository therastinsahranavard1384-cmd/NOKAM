# AURELIA — Fine Jewelry Storefront

A premium, fully responsive luxury jewelry e-commerce experience built with React 19, TypeScript and Vite.
This project lives in its own folder so the repository's original storefront app at the root stays untouched.

## Run it

```bash
cd aurelia
npm install
npm run dev        # http://localhost:3000
npm run build      # production bundle
npm run lint       # tsc --noEmit
```

## Pages

| Route | What it is |
| --- | --- |
| `/` | Editorial homepage: hero, benefits, categories, featured pieces, promo banners, brand values, brand story, testimonials, Instagram gallery, newsletter |
| `/shop` | Full catalog with category filters (`?category=`), text search (`?q=`) and sorting |
| `/product/:slug` | Product detail: gallery, price, description, materials, quantity, add to bag, wishlist, related pieces |
| `/collections` | Curated collection edits |
| `/about` | Brand story, atelier, values |
| `/blog`, `/blog/:slug` | Journal index and articles |
| `/contact` | Contact form with validation, atelier details, customer care |
| `/wishlist` | Saved pieces |
| `/account` | Demonstration account panel |

## Functionality

Cart and wishlist are persisted in `localStorage` (`aurelia.cart.v1`, `aurelia.wishlist.v1`), so both survive reloads.
The cart drawer opens on add, supports quantity changes and removal, and calculates the subtotal.
Search, filters, sorting and every link are wired to real routes — there are no dead ends.

**Demo limitations:** this is a front-end storefront. There is no payment processing (the checkout button is
explicitly disabled), no account backend, and the contact/newsletter forms validate and confirm in the browser
without sending anything.

## Design system

- Palette, type and spacing tokens: `src/styles/tokens.css`
- Base components (buttons, chips, product card, reveal animation): `src/styles/base.css`
- Header, overlays and drawers: `src/styles/header.css`
- Homepage sections: `src/styles/home.css`
- Footer: `src/styles/footer.css`
- Inner pages: `src/styles/pages.css`

Imagery lives in `src/assets/images` and is bundled by Vite; `src/lib/images.ts` resolves it by file name.
Product, category, testimonial and journal content is data-driven from `src/data/`.
