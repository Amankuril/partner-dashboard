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

The server creates its starting data (platform categories, brands and policy pages) on first start; `npm run seed` does the same on demand.
