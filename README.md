# Chapter & Co. gift shop

A local development storefront and FastAPI backend managed with uv. The frontend is served by FastAPI, so it uses the same origin for API requests; no separate frontend build is required.

## Run

Install [uv](https://docs.astral.sh/uv/), then:

```sh
uv sync
export SECRET_KEY="replace-with-a-long-random-secret-at-least-32-characters"
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000
```

On Windows PowerShell use `$env:SECRET_KEY = "..."` instead of `export`. Open http://127.0.0.1:8000/ for the storefront and http://127.0.0.1:8000/docs for the API. Use a private, randomly generated secret; changing it invalidates existing login tokens. `GROQ_API_KEY` is optional for the existing recommendations API; preferences and a limited catalog are sent to Groq. Recommendations are not currently included in the storefront. The `GET /hello-universe` endpoint returns `Hello Universe`.

## How it works

The server creates `data/gift-shop.json` on first launch with example gift listings. Users, listings, and orders persist there; the cart and login token live in the browser's session storage. Set `GIFT_SHOP_DATA_FILE` to use another gift-shop data path. The previous bookstore's `data/store.json` and SQLite data are not imported or deleted; existing bookstore accounts, listings, and orders are not available in the new shop. Create a new account for the gift shop. Do not point the gift-shop setting at the old bookstore file, because its listing format differs.

Browse or search the catalog by gift name or maker, open a gift, add it to your bag, register/sign in, and submit an order with delivery details. Orders reserve stock; buyers may cancel submitted orders, restoring stock. Sign in to create and edit seller listings and see orders. The example listings and generated product artwork are illustrative, not real offers.

**No payment is collected.** Payment, seller communication, and delivery fulfillment arrangements are not yet implemented. Do not use this prototype for real transactions or sensitive customer data.

## Limitations

File storage is intended only for local, single-process development: the in-process lock does not coordinate multiple processes or machines. Run exactly one server worker and do not edit the JSON file while the server is running. There is no production-grade access control, rate limiting, backup, audit trail, durable order workflow, or operational security. Before real deployment use a transactional database, robust authentication and session security, a proper fulfillment workflow, and security and concurrency reviews.

## Vercel read-only demo

The Vercel configuration serves a separate read-only demo from `api/index.py`. It uses only the eight built-in example gifts, never reads local shop data, and does not offer sign-in, selling, checkout, or orders. Search, category filters, and gift details remain available. No secret or database is needed for the demo.

To publish it yourself, import the repository into Vercel and deploy it using the included configuration. The `.vercelignore` excludes local data, the old database, environment files, and the virtual environment from CLI uploads. Review your Git repository as well to ensure private data is not tracked before connecting it. This demo is not suitable for real transactions or customer data. The normal local FastAPI app remains unchanged.

## Test

```sh
uv run python -m pytest
```
