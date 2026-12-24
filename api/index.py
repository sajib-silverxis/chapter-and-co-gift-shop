from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import HTMLResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles

from app.main import BASE_DIR, initial_store


app = FastAPI(title="Gift Shop Demo API")
app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")


@app.get("/", response_class=HTMLResponse, include_in_schema=False)
def storefront():
    html = (BASE_DIR / "static" / "index.html").read_text(encoding="utf-8")
    return html.replace('<body>', '<body class="demo">').replace(
        '<script src="/static/app.js" defer></script>',
        '<script>window.GIFT_SHOP_DEMO = true;</script><script src="/static/app.js" defer></script>',
    )


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/hello", response_class=PlainTextResponse)
def hello():
    return "Hello Team"


@app.get("/hello-universe", response_class=PlainTextResponse)
def hello_universe():
    return "Hello Universe"


@app.get("/listings")
def list_listings(q: str = "", category: str = "", limit: int = Query(default=50, ge=1, le=100), offset: int = Query(default=0, ge=0)):
    query = q.casefold()
    listings = [x for x in initial_store()["listings"] if (query in x["title"].casefold() or query in x["maker"].casefold()) and (not category or x["category"] == category)]
    return listings[offset:offset + limit]


@app.get("/listings/{listing_id}")
def get_listing(listing_id: int):
    listing = next((x for x in initial_store()["listings"] if x["id"] == listing_id), None)
    if not listing:
        raise HTTPException(404, "Listing not found")
    return listing
