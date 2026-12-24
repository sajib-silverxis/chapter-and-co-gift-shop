import os

os.environ["SECRET_KEY"] = "test-only-secret-key-at-least-32-characters"

import pytest
from fastapi.testclient import TestClient

import app.main as main


@pytest.fixture
def client(monkeypatch, tmp_path):
    monkeypatch.setattr(main, "DATA_FILE", tmp_path / "store.json")
    with TestClient(main.app) as client:
        yield client


def account(client, name):
    credentials = {"username": name, "password": "password123"}
    assert client.post("/register", json=credentials).status_code == 201
    token = client.post("/login", json=credentials).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_storefront_and_hello(client):
    assert client.get("/").status_code == 200
    assert "chapter" in client.get("/").text
    assert client.get("/static/app.js").status_code == 200
    assert client.get("/hello").text == "Hello Team"
    assert client.get("/hello-universe").text == "Hello Universe"
    listings = client.get("/listings").json()
    assert len(listings) == 8
    assert listings[0]["maker"] == "Meadow Studio"
    assert len(client.get("/listings", params={"q": "Meadow Studio"}).json()) == 2
    assert client.get("/listings", params={"category": "Stationery"}).json()


def test_buy_sell_and_cancel(client):
    seller = account(client, "seller")
    buyer = account(client, "buyer")
    listing = {"title": "Test candle", "maker": "A maker", "condition": "new", "price_cents": 1200, "quantity": 2}
    response = client.post("/listings", json=listing, headers=seller)
    assert response.status_code == 201
    listing_id = response.json()["id"]
    assert len(client.get("/listings", params={"q": "Test candle"}).json()) == 1
    assert client.put(f"/listings/{listing_id}", json=listing, headers=buyer).status_code == 403
    assert client.post("/orders", json={"listing_id": listing_id, "quantity": 1}, headers=seller).status_code == 400
    order = client.post("/orders", json={"listing_id": listing_id, "quantity": 2}, headers=buyer)
    assert order.status_code == 201
    assert order.json()["status"] == "submitted"
    assert client.post("/orders", json={"listing_id": listing_id, "quantity": 1}, headers=buyer).status_code == 409
    assert len(client.get("/orders", headers=seller).json()) == 1
    assert client.post(f"/orders/{order.json()['id']}/cancel", headers=seller).status_code == 403
    assert client.post(f"/orders/{order.json()['id']}/cancel", headers=buyer).status_code == 200
    assert client.get(f"/listings/{listing_id}").json()["quantity"] == 2
    assert client.post(f"/orders/{order.json()['id']}/cancel", headers=buyer).status_code == 409


def test_checkout_is_atomic_and_persistent(client):
    buyer = account(client, "buyer")
    payload = {"items": [{"listing_id": 1, "quantity": 1}, {"listing_id": 2, "quantity": 99}], "delivery_name": "Customer", "delivery_address": "123 Gift Street"}
    assert client.post("/checkout", json=payload, headers=buyer).status_code == 409
    assert client.get("/listings/1").json()["quantity"] == 8
    payload["items"][1]["quantity"] = 2
    response = client.post("/checkout", json=payload, headers=buyer)
    assert response.status_code == 201
    assert len(response.json()["orders"]) == 2
    assert "No payment" in response.json()["message"]
    assert main.DATA_FILE.exists()
    assert client.get("/listings/1").json()["quantity"] == 7
    assert len(client.get("/orders", headers=buyer).json()) == 2


def test_read_only_demo(monkeypatch, tmp_path):
    from api.index import app as demo_app

    monkeypatch.setattr(main, "DATA_FILE", tmp_path / "private.json")
    main.DATA_FILE.write_text('{"users": [], "listings": [], "orders": []}', encoding="utf-8")
    monkeypatch.delenv("SECRET_KEY", raising=False)
    with TestClient(demo_app) as demo:
        assert demo.get("/health").json() == {"status": "ok"}
        assert demo.get("/static/style.css").status_code == 200
        assert 'class="demo"' in demo.get("/").text
        assert len(demo.get("/listings").json()) == 8
        assert len(demo.get("/listings", params={"q": "Meadow Studio"}).json()) == 2
        assert demo.get("/listings/1").status_code == 200
        assert demo.get("/static/app.js").status_code == 200
        assert demo.get("/hello-universe").text == "Hello Universe"
        for path in ("/register", "/login", "/listings", "/orders", "/checkout", "/recommendations"):
            assert demo.post(path, json={}).status_code in (404, 405)
        assert demo.get("/orders").status_code == 404
    assert main.DATA_FILE.read_text(encoding="utf-8") == '{"users": [], "listings": [], "orders": []}'


def test_auth_and_groq_configuration(client, monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    assert client.get("/orders").status_code == 401
    headers = account(client, "reader")
    assert client.post("/register", json={"username": "reader", "password": "password123"}).status_code == 409
    assert client.post("/recommendations", json={"preferences": "cozy gifts"}, headers=headers).status_code == 503
