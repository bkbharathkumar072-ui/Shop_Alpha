# ShopAlpha: E-Commerce Store

> Full-stack demo store built with Express, SQLite and vanilla JavaScript.

**Live demo:**(https://codealpha-store-02do.onrender.com/)· CodeAlpha Full Stack internship

> Demo only: no real payments are processed.

## Features
- Product catalogue with search, category filters and price sorting
- Product detail view
- Register and login (bcrypt hashes, JWT valid for 7 days)
- Cart saved in the browser
- Checkout with server-side price and stock checks
- Order history

## Tech stack
Node.js · Express 4 · SQLite · bcryptjs · jsonwebtoken · HTML/CSS/JavaScript · Render

## Project structure
```text
├── server.js      # Routes and auth
├── db.js          # Schema, seed data, query helpers
├── public/        # index.html, app.js, styles.css, images/
├── render.yaml    # Render blueprint
├── .env.example
└── package.json
```

## Run locally
Requires Node.js 20–22.
```bash
git clone https://github.com/bharath71000-max/CodeAlpha_Store.git
cd CodeAlpha_Store
npm ci
npm start            # http://localhost:3001
```

## Environment variables

| Name | Required | Default |
|---|---|---|
| `JWT_SECRET` | In production | Development-only fallback |
| `NODE_ENV` | No | unset |
| `PORT` | No | 3001 |
| `DB_PATH` | No | `./store.db` |

The app does not load `.env` files itself. Set variables in your shell or host dashboard.

## API

| Method | Route | Auth | Purpose |
|---|---|---|---|
| POST | `/api/register` | No | Create account |
| POST | `/api/login` | No | Get token |
| GET | `/api/products?q=&category=&sort=` | No | List products (`price_asc`, `price_desc`) |
| GET | `/api/products/:id` | No | One product |
| POST | `/api/orders` | Yes | Place order |
| GET | `/api/orders` | Yes | My orders |
| GET | `/health` | No | Health check |

## Deployment (Render)
1. Push to GitHub.
2. Render → **New → Blueprint** → select the repository.
3. `render.yaml` sets: free plan, `npm install`, `npm start`, health check `/health`, Node 22.14.0, and a generated `JWT_SECRET`.

A service created by hand needs the same settings entered in the dashboard.

> On the free plan the filesystem is temporary: accounts, orders and stock reset after a restart, redeploy or idle spin-down. Use a paid disk (set `DB_PATH=/var/data/store.db`) or a hosted database to keep data.

## Author
Bharath Kumar · [GitHub](https://github.com/bharath71000-max) · [LinkedIn](https://linkedin.com/in/bharath-kumar-833471391)
