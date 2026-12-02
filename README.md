# AaharSetu Frontend

Food waste reduction and safe surplus redistribution platform — **Emerald Minimal SaaS** frontend built strictly with static HTML5 (`public/index.html`), Next.js 14 App Router (plain JavaScript), and Tailwind CSS 3.4.

## How `/` Serves the HTML Page
- `next.config.js` configures a rewrite from `/` to `/index.html`, so visiting `http://localhost:3000/` serves the zero-JS static HTML5 landing page (`public/index.html`).
- Its stylesheet (`public/landing.css`) is built from `styles/landing.css` using the shared `tailwind.config.js` via `npm run build:landing` (run automatically by `predev` and `prebuild`).
- Both forms on `public/index.html` use native HTML5 validation and submit via `GET` to the Next.js `/thanks` page.

## Mock Mode & Swapping to a Real Backend
- All data access goes through `/lib/api/index.js` (`predictWaste`, `getGroceryList`, `createDonation`, `listDonations`, `acceptDonation`, `verifyHandover`, `getProfile`, `updateProfile`, `registerProvider`, `registerReceiver`, `login`, `logout`).
- When `NEXT_PUBLIC_USE_MOCK=1` (default), `/lib/mock/adapter.js` handles persistence in `localStorage` and displays clearly labelled `"Sample data"` / `"Estimate"` chips.
- To connect a real backend later, implement a REST adapter with the same JSDoc signatures and swap it inside `/lib/api/index.js` without modifying any page components.

## Running Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the landing page, or [http://localhost:3000/login](http://localhost:3000/login) for the two-portal chooser.

## CSV to JSON Dishes Script
Place `indian_food_ingredient_breakdown_100.csv` in `data/` and run:

```bash
node scripts/csv-to-json.mjs
```
