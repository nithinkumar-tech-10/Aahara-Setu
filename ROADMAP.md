# AaharSetu Frontend Roadmap

## Completed Phases
- **Phase 1**: Project scaffold (`next`, `react`, `react-dom`, `tailwindcss`, `postcss`, `autoprefixer`, `eslint`, `eslint-config-next`), shared `tailwind.config.js`, zero-JS `public/index.html` + `/thanks`, `components/icons.js`, SVG `BarChart` / `Gauge` / `ProgressRing`, `lib/validation.js`, `lib/format.js`.
- **Phase 2**: `/lib/api` + `/lib/mock` (`localStorage` + sample data), `AuthContext` + `RoleGuard`, `/login` portal chooser, `/provider/{login,register}`, `/receiver/{login,register}`.
- **Phase 3**: `scripts/csv-to-json.mjs`, 100-dish `data/dishes.json`, `/provider/dashboard`, `/provider/prediction`, `/provider/donate` (2.5h countdown, image check states, 4-digit OTP handover), `/provider/profile`.
- **Phase 4**: `/receiver/dashboard`, `/receiver/donations` (filters + first-to-accept), `/receiver/pickups` (driver OTP + route placeholder), `/receiver/profile` (Pending/Verified/Rejected + masked ID).
- **Phase 5**: `README.md`, `ROADMAP.md`, lint/build verification, and browser review.

## Next Backend Integration Steps
1. Replace `/lib/mock/adapter.js` behind `/lib/api/index.js` with live REST endpoints.
2. Connect the trained ML demand model to `predictWaste()`.
3. Connect real vision spoilage inference to the photo check endpoint.
4. Enable server-side document verification workflow for receiver `Pending -> Verified` transitions.
