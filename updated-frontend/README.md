# Games web client

React 18 + Vite single-page app for the games platform (lottery, mini games, roulette, wallet).

## Run

```bash
npm install
npm run dev
```

The API defaults to the production origin set in `src/config/env.js`. Point it elsewhere with a `.env.local` file:

```
VITE_API_ORIGIN=http://localhost:5000
```

## Structure

| Path | Contents |
| --- | --- |
| `src/app` | Providers, router, desktop shell (sidebar, top bar) |
| `src/api` | HTTP client and per-domain endpoint modules |
| `src/features` | Screens grouped by feature: `auth`, `home`, `account`, `wallet`, `promotions`, `history`, `games/*` |
| `src/features/games/shared` | Socket connection manager, lottery round engine, table-game kit |
| `src/ui` | shadcn/ui primitives (Radix + Tailwind) |
| `src/lib`, `src/stores`, `src/config` | Helpers, session store, environment and catalogue config |
| `src/assets` | Images, grouped by `banners`, `lobby`, `common`, `games/<game>` |
| `public/sounds`, `public/sprites` | Audio and sprite frames loaded by URL |
# logo-frontend
