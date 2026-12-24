const $ = (selector) => document.querySelector(selector);
const modal = $('#modal');
const content = $('#modal-content');
const state = { books: [], category: 'All', cart: JSON.parse(sessionStorage.getItem('gift-cart') || '{}'), token: sessionStorage.getItem('gift-token') || '', username: sessionStorage.getItem('gift-username') || '' };
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = cents => '$' + (cents / 100).toFixed(2);
let toastTimer;
function toast(message) { const el = $('#toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3000); }
async function api(path, options = {}) {
  const headers = { ...options.headers };
  if (options.body) headers['Content-Type'] = 'application/json';
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Please check your details and try again.');
  return data;
}
function openModal(html) { content.innerHTML = html; if (!modal.open) modal.showModal(); }
function showError(error) { const el = content.querySelector('.error'); if (el) el.textContent = error.message; else toast(error.message); }
function saveCart() { sessionStorage.setItem('gift-cart', JSON.stringify(state.cart)); $('#cart-count').textContent = Object.values(state.cart).reduce((sum, n) => sum + n, 0); }
function updateAccount() { $('#account-button').textContent = state.username ? 'Hi, ' + state.username : 'Sign in'; }
async function loadBooks() {
  try { state.books = await api('/listings?limit=100'); renderBooks(); }
  catch (e) { $('#books').innerHTML = `<p class="empty">Unable to load gifts. Please refresh the page.</p>`; }
}
function renderBooks() {
  const categories = ['All', ...new Set(state.books.map(b => b.category || 'Gifts'))];
  if (!categories.includes(state.category)) state.category = 'All';
  $('#filters').innerHTML = categories.map(c => `<button class="filter ${c === state.category ? 'active' : ''}" data-category="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('');
  const q = $('#search').value.trim().toLowerCase();
  const books = state.books.filter(b => (state.category === 'All' || b.category === state.category) && (b.title.toLowerCase().includes(q) || b.maker.toLowerCase().includes(q)));
  $('#results').textContent = `${books.length} ${books.length === 1 ? 'gift' : 'gifts'}`;
  $('#books').innerHTML = books.length ? books.map(b => `<article class="book-card"><div class="cover-wrap" data-detail="${b.id}" role="button" tabindex="0" aria-label="View ${escapeHtml(b.title)}"><span class="cover-tag">${escapeHtml(b.condition.toUpperCase())}</span><div class="book-cover" style="background:${escapeHtml(b.color || '#c7d2e7')}"><span class="cover-author">${escapeHtml(b.maker)}</span><span class="cover-title">${escapeHtml(b.title)}</span><span class="cover-ornament">✳</span></div></div><div class="book-info"><div class="book-category">${escapeHtml(b.category || 'Gifts')}</div><h3 class="book-title">${escapeHtml(b.title)}</h3><div class="book-author">${escapeHtml(b.maker)}</div><div class="book-bottom"><span class="price">${money(b.price_cents)}</span><button class="add-btn" data-add="${b.id}">+ Add to bag</button></div></div></article>`).join('') : '<p class="empty">No gifts found. Try another search or category.</p>';
}
function addToCart(id) { const book = state.books.find(b => b.id === id); if (!book) return; const next = (state.cart[id] || 0) + 1; if (next > book.quantity) return toast('No more items available.'); state.cart[id] = next; saveCart(); toast('Added to your bag.'); }
function detail(id) {
  const b = state.books.find(book => book.id === id); if (!b) return;
  if (window.GIFT_SHOP_DEMO) {
    openModal(`<div class="detail-cover" style="background:${escapeHtml(b.color || '#c7d2e7')}">${escapeHtml(b.title)}</div><h2 class="modal-title">${escapeHtml(b.title)}</h2><p class="modal-subtitle">by ${escapeHtml(b.maker)} · ${escapeHtml(b.category || 'Gifts')}</p><p>${escapeHtml(b.description)}</p><p><strong>${money(b.price_cents)}</strong></p><p class="notice">Example gift only; not available for purchase.</p>`);
    return;
  }
  openModal(`<div class="detail-cover" style="background:${escapeHtml(b.color || '#c7d2e7')}">${escapeHtml(b.title)}</div><h2 class="modal-title">${escapeHtml(b.title)}</h2><p class="modal-subtitle">by ${escapeHtml(b.maker)} · ${escapeHtml(b.category || 'Gifts')} · ${escapeHtml(b.condition)}</p><p>${escapeHtml(b.description || 'A thoughtful gift for someone special.')}</p><p><strong>${money(b.price_cents)}</strong> · ${b.quantity} available</p><button class="button dark" id="detail-add">Add to bag <span>→</span></button>`);
  $('#detail-add').onclick = () => { addToCart(id); modal.close(); };
}
function auth(mode = 'login') {
  const register = mode === 'register';
  openModal(`<h2 class="modal-title">${register ? 'Join our community.' : 'Welcome back.'}</h2><p class="modal-subtitle">${register ? 'Create an account to buy and sell gifts.' : 'Sign in to find something special.'}</p><form id="auth-form" class="form-grid"><label>Username<input name="username" required maxlength="100" autocomplete="username"></label><label>Password<input name="password" type="password" required minlength="8" maxlength="128" autocomplete="${register ? 'new-password' : 'current-password'}"></label><p class="error" role="alert"></p><button class="button dark">${register ? 'Create account' : 'Sign in'} <span>→</span></button></form><button class="modal-link" id="switch-auth">${register ? 'Already have an account? Sign in' : 'New here? Create an account'}</button>`);
  $('#switch-auth').onclick = () => auth(register ? 'login' : 'register');
  $('#auth-form').onsubmit = async event => { event.preventDefault(); const data = Object.fromEntries(new FormData(event.target)); try { if (register) await api('/register', {method:'POST', body:JSON.stringify(data)}); const result = await api('/login', {method:'POST', body:JSON.stringify(data)}); state.token = result.access_token; state.username = data.username; sessionStorage.setItem('gift-token', state.token); sessionStorage.setItem('gift-username', state.username); updateAccount(); modal.close(); toast('You are signed in.'); } catch (e) { showError(e); } };
}
function account() {
  if (!state.token) return auth();
  openModal(`<h2 class="modal-title">Hello, ${escapeHtml(state.username)}.</h2><p class="modal-subtitle">Your little corner of the gift shop.</p><div class="form-grid"><button class="button dark" id="view-orders">View my orders <span>→</span></button><button class="button light" id="view-selling">My seller dashboard <span>→</span></button><button class="modal-link" id="logout">Sign out</button></div>`);
  $('#view-orders').onclick = orders; $('#view-selling').onclick = sellerDashboard;
  $('#logout').onclick = () => { state.token = ''; state.username = ''; sessionStorage.removeItem('gift-token'); sessionStorage.removeItem('gift-username'); updateAccount(); modal.close(); toast('Signed out.'); };
}
function cart() {
  const entries = Object.entries(state.cart).map(([id, qty]) => ({ book: state.books.find(b => b.id === Number(id)), id, qty }));
  const total = entries.reduce((sum, x) => sum + (x.book ? x.book.price_cents * x.qty : 0), 0);
  openModal(`<h2 class="modal-title">Your gift bag.</h2><p class="modal-subtitle">Thoughtful finds, all in one place.</p>${entries.length ? entries.map(x => `<div class="modal-row"><div><strong>${escapeHtml(x.book?.title || 'Unavailable gift')}</strong><small>${x.book ? money(x.book.price_cents) : 'No longer available'} · Qty ${x.qty}</small></div><div><button data-cart-minus="${x.id}" aria-label="Remove one">−</button> <button data-cart-plus="${x.id}" aria-label="Add one">+</button> <button data-cart-remove="${x.id}">Remove</button></div></div>`).join('') + `<div class="cart-total"><span>Estimated total</span><span>${money(total)}</span></div><div class="notice">No payment is collected online. Submitting an order reserves the items only.</div><p class="error" role="alert"></p><button class="button dark" id="checkout-button" style="margin-top:16px">Continue to order <span>→</span></button>` : '<p class="notice">Your bag is empty. Find something you love in the gift shop.</p>'}`);
  content.querySelectorAll('[data-cart-minus]').forEach(el => el.onclick = () => { const id = el.dataset.cartMinus; if (--state.cart[id] <= 0) delete state.cart[id]; saveCart(); cart(); });
  content.querySelectorAll('[data-cart-plus]').forEach(el => el.onclick = () => { addToCart(Number(el.dataset.cartPlus)); cart(); });
  content.querySelectorAll('[data-cart-remove]').forEach(el => el.onclick = () => { delete state.cart[el.dataset.cartRemove]; saveCart(); cart(); });
  if ($('#checkout-button')) $('#checkout-button').onclick = () => { if (!state.token) { toast('Please sign in to submit an order.'); return auth(); } checkout(); };
}
function checkout() {
  openModal(`<h2 class="modal-title">Almost there.</h2><p class="modal-subtitle">Tell us where your gifts should go.</p><div class="notice">No payment is collected online. Payment and fulfillment arrangements are not yet available.</div><form id="checkout-form" class="form-grid" style="margin-top:18px"><label>Full name<input name="delivery_name" required maxlength="150"></label><label>Delivery address<textarea name="delivery_address" required maxlength="500"></textarea></label><p class="error" role="alert"></p><button class="button dark">Submit order <span>→</span></button></form>`);
  $('#checkout-form').onsubmit = async event => { event.preventDefault(); const button = event.target.querySelector('button'); button.disabled = true; const data = Object.fromEntries(new FormData(event.target)); data.items = Object.entries(state.cart).map(([listing_id, quantity]) => ({listing_id:Number(listing_id), quantity})); try { const result = await api('/checkout', {method:'POST', body:JSON.stringify(data)}); state.cart = {}; saveCart(); await loadBooks(); openModal(`<h2 class="modal-title">Your order is in.</h2><p class="modal-subtitle">${escapeHtml(result.message)}</p><div class="notice">${result.orders.length} gift ${result.orders.length === 1 ? 'listing' : 'listings'} submitted. Payment and fulfillment arrangements are not yet available.</div><button class="modal-link" id="view-orders">View your orders →</button>`); $('#view-orders').onclick = orders; } catch (e) { showError(e); button.disabled = false; } };
}
async function orders() {
  openModal('<h2 class="modal-title">Your orders.</h2><p>Loading…</p>');
  try { const data = await api('/orders'); openModal(`<h2 class="modal-title">Your orders.</h2><p class="modal-subtitle">No payment has been collected online.</p>${data.length ? data.map(o => `<div class="modal-row"><div><strong>${escapeHtml(o.title)}</strong><small>Order #${o.id} · Qty ${o.quantity} · ${money(o.unit_price_cents * o.quantity)} · ${escapeHtml(o.status)}</small></div>${o.status === 'submitted' && o.role === 'buyer' ? `<button data-cancel="${o.id}">Cancel order</button>` : ''}</div>`).join('') : '<p class="notice">No orders yet. A thoughtful gift is waiting.</p>'}<p class="error" role="alert"></p>`); content.querySelectorAll('[data-cancel]').forEach(el => el.onclick = async () => { try { await api(`/orders/${el.dataset.cancel}/cancel`, {method:'POST'}); await loadBooks(); orders(); } catch(e) { showError(e); } }); } catch (e) { showError(e); }
}
async function sellerDashboard() {
  if (!state.token) { toast('Please sign in to sell.'); return auth(); }
  openModal('<h2 class="modal-title">Your seller shelf.</h2><p>Loading…</p>');
  try { const books = await api('/listings/mine'); openModal(`<h2 class="modal-title">Your seller shelf.</h2><p class="modal-subtitle">Share something special with others.</p><button class="button dark" id="new-listing">List a gift <span>→</span></button>${books.length ? books.map(b => `<div class="modal-row"><div><strong>${escapeHtml(b.title)}</strong><small>${money(b.price_cents)} · ${b.quantity} in stock</small></div><button data-edit="${b.id}">Edit</button></div>`).join('') : '<p class="notice">You haven’t listed any gifts yet.</p>'}<p class="error" role="alert"></p>`); $('#new-listing').onclick = () => listingForm(); content.querySelectorAll('[data-edit]').forEach(el => el.onclick = () => listingForm(books.find(b => b.id === Number(el.dataset.edit)))); } catch(e) { toast(e.message); }
}
function listingForm(book = {}) {
  openModal(`<h2 class="modal-title">${book.id ? 'Edit your listing.' : 'List a gift.'}</h2><p class="modal-subtitle">Share a thoughtful find with someone special.</p><form id="listing-form" class="form-grid"><label>Title<input name="title" value="${escapeHtml(book.title || '')}" required maxlength="200"></label><label>Maker or brand<input name="maker" value="${escapeHtml(book.maker || '')}" required maxlength="200"></label><label>Category<input name="category" value="${escapeHtml(book.category || 'Gifts')}" required maxlength="100"></label><label>Condition<input name="condition" value="${escapeHtml(book.condition || 'New')}" required maxlength="100"></label><label>Price in dollars<input name="price" type="number" min="0.01" max="1000000" step="0.01" value="${book.price_cents ? (book.price_cents / 100).toFixed(2) : ''}" required></label><label>Quantity<input name="quantity" type="number" min="0" max="10000" value="${book.quantity ?? 1}" required></label><label>Description<textarea name="description" maxlength="2000">${escapeHtml(book.description || '')}</textarea></label><p class="error" role="alert"></p><button class="button dark">Save listing <span>→</span></button></form>`);
  $('#listing-form').onsubmit = async event => { event.preventDefault(); const raw = Object.fromEntries(new FormData(event.target)); const data = {title:raw.title, maker:raw.maker, category:raw.category, condition:raw.condition, description:raw.description, price_cents:Math.round(Number(raw.price) * 100), quantity:Number(raw.quantity), color:book.color || '#c7d2e7'}; try { await api(book.id ? `/listings/${book.id}` : '/listings', {method:book.id ? 'PUT' : 'POST', body:JSON.stringify(data)}); await loadBooks(); toast('Listing saved.'); sellerDashboard(); } catch(e) { showError(e); } };
}
$('#filters').addEventListener('click', e => { const button = e.target.closest('[data-category]'); if (button) { state.category = button.dataset.category; renderBooks(); } });
$('#books').addEventListener('click', e => { const add = e.target.closest('[data-add]'); const cover = e.target.closest('[data-detail]'); if (add) addToCart(Number(add.dataset.add)); else if (cover) detail(Number(cover.dataset.detail)); });
$('#books').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-detail]')) { e.preventDefault(); detail(Number(e.target.dataset.detail)); } });
$('#search').addEventListener('input', renderBooks);
$('#account-button').onclick = account;
$('#cart-button').onclick = cart;
$('#close-modal').onclick = () => modal.close();
document.querySelectorAll('[data-open="sell"]').forEach(el => el.onclick = sellerDashboard);
if (window.GIFT_SHOP_DEMO) $('.announcement').textContent = 'Read-only demo · Example gifts are not available for purchase.';
saveCart(); updateAccount(); loadBooks();
