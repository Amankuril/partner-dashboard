# Partner Dashboard

A web-first partner panel for **restaurant** and **grocery** partners: choose a partner type, verify a phone number, complete the onboarding form, and land straight on a working dashboard (no admin approval step).

```
backend/   Express + MongoDB (Mongoose) API
frontend/  React (Vite) web app
```

## Quick start

```bash
# 1. API
cd backend
cp .env.example .env        # put your MongoDB connection string in MONGODB_URI
npm install
npm run dev                 # http://localhost:5000/api/v1

# 2. Web app (new terminal)
cd frontend
cp .env.example .env
npm install
npm run dev                 # http://localhost:5173
```

**Demo login:** any valid 10-digit Indian mobile number (starting 6–9) and the OTP `123456` (set by `OTP_FIXED_CODE`). No SMS is sent.

The server creates its starting data (platform categories, brands and policy pages) on first start; `npm run seed` does the same on demand. `npm test` in `backend` checks the opening-hours logic.

## What is inside

| Area | Screens |
| --- | --- |
| Onboarding | Partner type picker, phone + OTP login, 3-step registration for each type (business, owner & documents, bank & address with map pin), draft autosave |
| Overview | Dashboard (setup checklist, KPIs, sales trend, live order flow, busiest hours, top items), Orders (status tabs, accept / reject / prepare / ready / hand over), Notifications |
| Menu / Catalog | Categories and items (variants, add-ons, photos; grocery: brand, unit, MRP, stock, bulk pricing), item availability or stock with history, combos, bulk upload from Excel/CSV |
| Business | Outlets / store with map and delivery radius, operating hours and holidays, delivery zones, documents, business profile and bank account |
| Growth | Coupons, buy-one-get-one and free-gift offers, ratings & reviews with replies, complaints, returns (grocery), refer & earn |
| Finance | Wallet and withdrawals, sales reports with CSV export, business insights, monthly invoices (commission, GST, TDS), payout rules |
| Help | Support tickets with chat thread, FAQs, feedback, policies, settings (theme, order-alert sound, desktop alerts, delete account) |

Restaurants can run several outlets and switch between them from the top bar; the outlet status menu sets online, paused (15/30/60 min), rush mode or offline. New orders ring a chime and show a desktop notification while the dashboard is open. Light and dark themes follow the device or the partner's choice.

Orders come from the customer side of the platform, so a new account starts with empty order lists, reports and wallet.

## Configuration

`backend/.env`

| Variable | Meaning |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string (a separate database for this project) |
| `JWT_SECRET` | Any long random string |
| `JWT_EXPIRES_IN` | Session length, default `7d` |
| `PORT` | API port, default `5000` |
| `CORS_ORIGINS` | Comma-separated web origins allowed to call the API |
| `OTP_FIXED_CODE` | The demo OTP, default `123456` |
| `PUBLIC_BASE_URL` | Leave blank when the web app forwards `/uploads` (Vite, Vercel): links are then relative. Set it only if the API has its own public domain |

Uploaded photos and documents are stored on disk in `backend/uploads/`.

`frontend/.env`: `VITE_API_URL` (default `/api/v1`; the Vite dev server proxies `/api` and `/uploads` to port 5000).

## Production build

```bash
cd frontend && npm run build     # static files in frontend/dist
cd backend && npm start
```

Serve `frontend/dist` from any static host and point `VITE_API_URL` at the API (set it before building), or put both behind one domain with `/api` and `/uploads` routed to the API.
