# Deploy ShopAlpha on Render

## Web Service settings
- Runtime: Node
- Branch: `main`
- Build command: `npm install`
- Start command: `npm start`
- Health check path: `/health`

## Environment variables
Add these in Render > your Web Service > Environment:
- `NODE_ENV` = `production`
- `JWT_SECRET` = a long, random secret (do not commit it)

## SQLite persistence
This project uses SQLite (`better-sqlite3`). Render service filesystems are ephemeral unless you attach a persistent disk.
To retain accounts, orders, and stock:
1. Attach a Render persistent disk and mount it at `/var/data`.
2. Add `DB_PATH` = `/var/data/store.db` in Environment.
3. Redeploy.

Without a persistent disk, the database may reset after a redeploy/restart. The app creates its tables and sample products on first start.

## Deploy
Push the contents of this folder to your GitHub repository, then create a Render Web Service using the settings above.
