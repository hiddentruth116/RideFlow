# Upstox OAuth Demo

## Setup
1. Copy .env.example to .env and fill values.
2. npm install
3. npm run start

## OAuth URLs
- Login: http://localhost:3000/oauth/upstox/login
- Callback path: /oauth/upstox/callback

## Public URL Auto-Detection
Works behind Codespaces/Replit via X-Forwarded-* headers or env fallbacks.
Optionally set PUBLIC_BASE_URL to force a base URL.
