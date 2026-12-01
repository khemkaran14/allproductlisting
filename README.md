# The Digital Shelf — your own store for books, guides & printables

A small, self-hosted shop where you sell your PDFs directly, without Amazon or Etsy.

- **Storefront**: category filters, search, sorting, product pages with cover, gallery and a free sample.
- **Locked files**: the full PDF/ZIP/EPUB sits in a private folder and is never publicly reachable. It unlocks only after a verified payment.
- **Checkout**: cart → Razorpay (UPI, cards, net banking, wallets) → private download page (and an email, if SMTP is set up). Price `0` means a free download.
- **Admin (`/admin`)**: add/edit products, upload the cover, gallery images, a free sample and the locked file, set prices and status (published / coming soon / draft / archived), view orders, mark manual (UPI/bank) payments as paid, reset download limits.
- **Buyer safety**: download links use random tokens, each file can be downloaded `MAX_DOWNLOADS` times (default 10), and a product that has been sold is archived instead of deleted so past buyers keep access. Replacing a file gives every past buyer the new version.

The catalogue comes preloaded with 21 products (self-help, career & tech, cheat sheets, language, fiction, kids printables, planners & journals). They show **"Available soon"** until you upload each PDF in the admin panel.

## Run locally

```bash
npm install
cp .env.example .env     # then edit it
ALLOW_DEMO_PAYMENTS=true NODE_ENV=development npm start
```

Open http://localhost:3000. The admin panel is at http://localhost:3000/admin (in development without `ADMIN_PASSWORD` the password is `admin123`).
`ALLOW_DEMO_PAYMENTS=true` adds a "simulate payment" step so you can test the whole flow without Razorpay. It is always off when `NODE_ENV=production`.

## Go live checklist

1. **Razorpay**: create an account, finish KYC, copy the API keys (start with `rzp_test_` keys, switch to live keys later). To accept payments from outside India, enable International Payments in the Razorpay dashboard.
2. **Webhook**: Razorpay Dashboard → Webhooks → add `https://YOUR-DOMAIN/api/razorpay/webhook` with the events `payment.captured` and `order.paid`, and put its secret in `RAZORPAY_WEBHOOK_SECRET`. This unlocks orders even if the buyer closes the tab mid-payment.
3. **Email (recommended)**: set the `SMTP_*` variables so buyers get their download link by email.
4. **Hosting**: any Node 20+ host **with a persistent disk**, because products, orders and files live in `DATA_DIR`:
   - **Render**: push this repo, choose "New → Blueprint" (uses `render.yaml`), and fill in the secret env vars.
   - **Hostinger VPS**: step-by-step guide in [`deploy/HOSTINGER.md`](deploy/HOSTINGER.md).
   - **Railway / Fly.io / other VPS**: use the `Dockerfile` and mount a volume at `/data`.
   - Vercel/Netlify-style serverless hosts will **not** work (they have no persistent disk).
5. Set `BASE_URL` to your real domain, set a strong `ADMIN_PASSWORD`, then upload your PDFs and covers in `/admin`.
6. **Backups**: copy the `DATA_DIR` folder regularly. It holds everything (`db.json` + `uploads/`).

## Project layout

```
server.js            Express app
lib/config.js        settings from environment / .env
lib/db.js            JSON-file datastore (data/db.json) with atomic writes
lib/seed.js          starter catalogue
lib/payments.js      Razorpay order creation + signature checks
lib/orders.js        mark an order paid (idempotent) + email
lib/auth.js          admin login (signed cookie, rate-limited)
routes/shop.js       storefront, cart, checkout, downloads
routes/admin.js      admin panel + uploads
views/               EJS templates
public/              CSS + JS
```

Run the tests with `npm test`.
