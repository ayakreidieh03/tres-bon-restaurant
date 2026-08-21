// Default Menu Items
const defaultMenuItems = [
    { id: 1, name: "Très Bon Smash Burger", category: "Burgers", price: 10.99, img: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600", desc: "Dual beef patties, melted cheddar, pickles & special house sauce." },
    { id: 2, name: "Creamy Fettuccine Alfredo", category: "Pasta", price: 13.50, img: "https://images.unsplash.com/photo-1645112411341-6c4fd023714a?w=600", desc: "Silky parmesan cream sauce, fresh pasta, garlic herb infusion." },
    { id: 3, name: "Spicy Penne Arrabbiata", category: "Pasta", price: 11.00, img: "https://images.unsplash.com/photo-1551183053-bf91a1d81141?w=600", desc: "San Marzano tomatoes, fresh red chilies, extra virgin olive oil." },
    { id: 4, name: "Crispy Caesar Salad", category: "Salads", price: 8.99, img: "https://images.unsplash.com/photo-1550304943-4f24f54ddde9?w=600", desc: "Crisp romaine, toasted croutons, shredded parmesan, Caesar dressing." },
    { id: 5, name: "Golden Seasoned Fries", category: "Fries", price: 4.50, img: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=600", desc: "Double-fried crispy potatoes with signature herb paprika blend." },
    { id: 6, name: "Cold Pepsi Can", category: "Drinks", price: 2.00, img: "https://images.unsplash.com/photo-1629203851122-3726ecdf080e?w=600", desc: "330ml ice cold refreshing Pepsi can." }
];

let menu = defaultMenuItems;
let orders = [];
let cart = [];
let currentUser = JSON.parse(localStorage.getItem('tb_current_user')) || null;
let isDarkMode = JSON.parse(localStorage.getItem('tb_dark_mode')) || false;

let appliedDiscountRate = 0;
let selectedPaymentMethod = 'COD';
let currentRatingScore = 1;
let liveMap = null;
let driverMarker = null;

// Real-Time Socket Connection (Safe Setup)
try {
    if (typeof io !== 'undefined') {
        const socket = io();
        socket.on('orderUpdate', (data) => {
            loadData();
            showToast(`Live Update: Order <b>${data.id}</b> is now <b>${data.status}</b>!`, 'info');
        });
    }
} catch (e) {
    console.log("Socket connection skipped:", e);
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-area');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast-card ${type}`;
    
    let icon = 'fa-circle-check';
    if (type === 'error') icon = 'fa-circle-xmark';
    if (type === 'info') icon = 'fa-circle-info';

    toast.innerHTML = `<i class="fa-solid ${icon}"></i><div>${message}</div>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'fadeOut 0.4s ease forwards';
        setTimeout(() => toast.remove(), 400);
    }, 3500);
}

function togglePasswordVisibility(inputId, btn) {
    const input = document.getElementById(inputId);
    const icon = btn.querySelector('i');
    if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'fa-regular fa-eye-slash';
    } else {
        input.type = 'password';
        icon.className = 'fa-regular fa-eye';
    }
}

function clearAuthInputs() {
    document.getElementById('login-user').value = '';
    document.getElementById('login-pass').value = '';
    document.getElementById('reg-name').value = '';
    document.getElementById('reg-user').value = '';
    document.getElementById('reg-pass').value = '';
}

function renderMenu(items = menu) {
    const container = document.getElementById('menu-container');
    if (!container) return;
    
    container.innerHTML = items.map(item => `
        <div class="card">
            <img src="${item.img}" alt="${item.name}" loading="lazy">
            <div class="card-body">
                <div class="card-title">${item.name}</div>
                <div class="card-desc">${item.desc}</div>
                <div class="card-footer">
                    <div class="price">$${Number(item.price).toFixed(2)}</div>
                    <button class="btn-add" onclick="addToCart(${item.id})"><i class="fa-solid fa-plus"></i> Add</button>
                </div>
            </div>
        </div>
    `).join('');
}

async function loadData() {
    try {
        const resMenu = await fetch('/api/menu');
        if (resMenu.ok) {
            const data = await resMenu.json();
            if (data && data.length > 0) {
                menu = data;
            }
        }
    } catch (err) {
        console.warn("Using fallback menu:", err);
    }
    
    renderMenu(menu);

    try {
        const resOrders = await fetch('/api/orders');
        if (resOrders.ok) {
            orders = await resOrders.json();
            if (currentUser) {
                if (currentUser.role === 'customer') renderCustomerOrders();
                if (currentUser.role === 'driver') renderDriverOrders();
                if (currentUser.role === 'admin') renderAdmin();
            }
        }
    } catch (err) {
        console.warn("Orders error:", err);
    }
}

function initTheme() {
    if(isDarkMode) {
        document.body.classList.add('dark-theme');
        document.getElementById('theme-icon').className = 'fa-solid fa-sun';
    } else {
        document.body.classList.remove('dark-theme');
        document.getElementById('theme-icon').className = 'fa-solid fa-moon';
    }
}

function toggleTheme() {
    isDarkMode = !isDarkMode;
    localStorage.setItem('tb_dark_mode', JSON.stringify(isDarkMode));
    initTheme();
}

function hideAllViews() {
    document.getElementById('store-view').style.display = 'none';
    document.getElementById('admin-view').style.display = 'none';
    document.getElementById('portal-view').style.display = 'none';
    document.getElementById('driver-view').style.display = 'none';
    document.getElementById('btn-nav-menu').classList.remove('active');
    if(document.getElementById('btn-nav-orders')) document.getElementById('btn-nav-orders').classList.remove('active');
    if(document.getElementById('btn-nav-driver')) document.getElementById('btn-nav-driver').classList.remove('active');
    if(document.getElementById('btn-admin-dash')) document.getElementById('btn-admin-dash').classList.remove('active');
}

function showStore() {
    hideAllViews();
    document.getElementById('store-view').style.display = 'block';
    document.getElementById('btn-nav-menu').classList.add('active');
}

function showCustomerPortal() {
    if(!currentUser) return openAuthModal();
    hideAllViews();
    document.getElementById('portal-view').style.display = 'block';
    document.getElementById('btn-nav-orders').classList.add('active');
    renderCustomerOrders();
}

function showDriverPortal() {
    if(!currentUser || currentUser.role !== 'driver') {
        showToast("Driver access required.", "error");
        return;
    }
    hideAllViews();
    document.getElementById('driver-view').style.display = 'block';
    document.getElementById('btn-nav-driver').classList.add('active');
    renderDriverOrders();
}

function showAdmin() {
    if(!currentUser || currentUser.role !== 'admin') {
        showToast("Admin access only.", "error");
        return;
    }
    hideAllViews();
    document.getElementById('admin-view').style.display = 'block';
    document.getElementById('btn-admin-dash').classList.add('active');
    renderAdmin();
}

function filterMenu(category, btn) {
    document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    if (category === 'All') renderMenu(menu);
    else renderMenu(menu.filter(i => i.category === category));
}

function togglePaymentInputs(method) {
    selectedPaymentMethod = method;
    document.getElementById('card-details-fields').style.display = method === 'CARD' ? 'flex' : 'none';
}

function formatCardNumber(input) {
    let val = input.value.replace(/\D/g, '');
    let formatted = '';
    for (let i = 0; i < val.length; i++) {
        if (i > 0 && i % 4 === 0) formatted += ' ';
        formatted += val[i];
    }
    input.value = formatted;
}

function formatExpiry(input) {
    let val = input.value.replace(/\D/g, '');
    input.value = val.length >= 2 ? val.substring(0, 2) + '/' + val.substring(2, 4) : val;
}

function toggleCart() {
    document.getElementById('cart-sidebar').classList.toggle('open');
}

function addToCart(id) {
    const item = menu.find(i => i.id === id);
    if (!item) return;
    const found = cart.find(i => i.id === id);
    if(found) found.qty += 1;
    else cart.push({ ...item, qty: 1 });
    updateCartUI();
    showToast(`Added <b>${item.name}</b> to cart!`, 'info');
}

function changeQty(id, delta) {
    const item = cart.find(i => i.id === id);
    if(!item) return;
    item.qty += delta;
    if(item.qty <= 0) cart = cart.filter(i => i.id !== id);
    updateCartUI();
}

function applyCoupon() {
    const code = document.getElementById('coupon-input').value.trim().toUpperCase();
    if(code === 'BON20') { 
        appliedDiscountRate = 0.20; 
        showToast("Coupon Applied: <b>20% Discount</b>! 🎉"); 
    } else if (code === 'TRES10') { 
        appliedDiscountRate = 0.10; 
        showToast("Coupon Applied: <b>10% Discount</b>! 🎉"); 
    } else { 
        appliedDiscountRate = 0; 
        showToast("Invalid Promo Code", "error"); 
    }
    updateCartUI();
}

function updateCartUI() {
    const count = cart.reduce((acc, i) => acc + i.qty, 0);
    const subtotal = cart.reduce((acc, i) => acc + (i.price * i.qty), 0);
    const discountAmount = subtotal * appliedDiscountRate;
    const finalTotal = subtotal - discountAmount;

    document.getElementById('cart-count').innerText = count;
    document.getElementById('cart-subtotal').innerText = `$${subtotal.toFixed(2)}`;
    
    const discountRow = document.getElementById('discount-row');
    if(appliedDiscountRate > 0) {
        discountRow.style.display = 'flex';
        document.getElementById('discount-label').innerText = `${appliedDiscountRate * 100}%`;
        document.getElementById('cart-discount').innerText = `-$${discountAmount.toFixed(2)}`;
    } else {
        discountRow.style.display = 'none';
    }

    document.getElementById('cart-total').innerText = `$${finalTotal.toFixed(2)}`;

    const container = document.getElementById('cart-items');
    container.innerHTML = cart.length === 0 
        ? `<p style="text-align:center; color:var(--text-muted); margin-top:50px;">Your cart is empty.</p>`
        : cart.map(i => `
            <div class="cart-item">
                <div>
                    <div style="font-weight:600; font-size:14px;">${i.name}</div>
                    <div style="color:var(--text-muted); font-size:12px;">$${(i.price * i.qty).toFixed(2)}</div>
                </div>
                <div style="display:flex; align-items:center; gap:8px;">
                    <button onclick="changeQty(${i.id}, -1)" style="padding:2px 8px; border:1px solid var(--border); background:var(--surface); color:var(--text-dark); border-radius:4px; cursor:pointer;">-</button>
                    <span style="font-weight:700; font-size:13px;">${i.qty}</span>
                    <button onclick="changeQty(${i.id}, 1)" style="padding:2px 8px; border:1px solid var(--border); background:var(--surface); color:var(--text-dark); border-radius:4px; cursor:pointer;">+</button>
                </div>
            </div>
        `).join('');
}

async function handleCheckout() {
    if(cart.length === 0) return showToast("Your cart is empty!", "error");
    if(!currentUser) {
        showToast("Please log in to complete your order.", "error");
        openAuthModal();
        return;
    }

    let cardMaskedId = null;
    if(selectedPaymentMethod === 'CARD') {
        const cardHolder = document.getElementById('card-holder').value.trim();
        const cardNum = document.getElementById('card-num').value.replace(/\s+/g, '');
        const cardExp = document.getElementById('card-exp').value.trim();
        const cardCvv = document.getElementById('card-cvv').value.trim();

        if(!cardHolder || cardNum.length < 15 || !cardExp || cardCvv.length < 3) {
            return showToast("Please fill valid card payment details.", "error");
        }
        cardMaskedId = `CARD-****-${cardNum.slice(-4)}`;
    }

    const subtotal = cart.reduce((acc, i) => acc + (i.price * i.qty), 0);
    const discountAmount = subtotal * appliedDiscountRate;
    const finalTotal = (subtotal - discountAmount).toFixed(2);

    const newOrder = {
        id: '#' + Math.floor(1000 + Math.random() * 9000),
        customerId: currentUser.username,
        customer: currentUser.name,
        paymentType: selectedPaymentMethod === 'CARD' ? 'Card Online' : 'Cash on Delivery',
        cardId: cardMaskedId,
        items: cart.map(i => `${i.qty}x ${i.name}`).join(', '),
        total: parseFloat(finalTotal),
        status: 'Placed',
        createdAt: Date.now()
    };

    await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOrder)
    });

    cart = [];
    appliedDiscountRate = 0;
    document.getElementById('coupon-input').value = '';
    updateCartUI();
    toggleCart();
    await loadData();
    showCustomerPortal();
    showToast(`Order <b>${newOrder.id}</b> placed! 🍔`);
}

function initLiveMap() {
    const mapBox = document.getElementById('live-map-box');
    if (!mapBox) return;
    mapBox.style.display = 'block';
    
    setTimeout(() => {
        try {
            if (typeof L !== 'undefined') {
                if (!liveMap) {
                    liveMap = L.map('map').setView([33.8938, 35.5018], 14);
                    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                        attribution: '© OpenStreetMap'
                    }).addTo(liveMap);

                    L.marker([33.8938, 35.5018]).addTo(liveMap).bindPopup('<b>TRÈS BON Restaurant</b>').openPopup();
                    driverMarker = L.marker([33.8980, 35.4950]).addTo(liveMap).bindPopup('🛵 <b>Delivery Driver Live</b>');
                } else {
                    liveMap.invalidateSize();
                }
            }
        } catch(e) {
            console.log("Leaflet map load error:", e);
        }
    }, 200);
}

function renderCustomerOrders() {
    const container = document.getElementById('customer-orders-list');
    if (!container) return;
    const myOrders = orders.filter(o => o.customerId === currentUser.username);

    if(myOrders.length === 0) {
        const mapBox = document.getElementById('live-map-box');
        if (mapBox) mapBox.style.display = 'none';
        container.innerHTML = `<div style="text-align:center; padding:50px; background:var(--surface); border-radius:var(--radius); border:1px solid var(--border);">
            <h3>No past orders found.</h3>
            <p style="color:var(--text-muted); margin-top:8px;">Choose something delicious from our menu!</p>
        </div>`;
        return;
    }

    const hasActiveDelivery = myOrders.some(o => o.status === 'Out for Delivery');
    if (hasActiveDelivery) initLiveMap();
    else {
        const mapBox = document.getElementById('live-map-box');
        if (mapBox) mapBox.style.display = 'none';
    }

    const stages = ['Placed', 'In Kitchen', 'Out for Delivery', 'Delivered'];

    container.innerHTML = myOrders.map(order => {
        const currentStageIdx = stages.indexOf(order.status);
        const orderTimeStr = new Date(order.createdAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
        const twoHoursPassed = (Date.now() - order.createdAt) >= (2 * 60 * 60 * 1000);
        const eligibleForReview = (order.status === 'Delivered' || twoHoursPassed) && !order.rating;

        return `
        <div class="order-history-card">
            <div class="order-header">
                <div>
                    <strong style="font-size:17px;">Order ${order.id}</strong>
                    <div style="font-size:12px; color:var(--text-muted); margin-top:2px;"><i class="fa-regular fa-clock"></i> Placed at ${orderTimeStr}</div>
                </div>
                <div style="text-align:right;">
                    <div style="font-size:18px; font-weight:800; color:var(--primary);">$${Number(order.total).toFixed(2)}</div>
                    <span class="pay-tag">${order.paymentType}${order.cardId ? ` (${order.cardId})` : ''}</span>
                </div>
            </div>

            <div style="margin-bottom:15px; font-size:14px;"><strong>Items:</strong> ${order.items}</div>

            <div class="tracker-container">
                ${stages.map((stage, idx) => {
                    let stateClass = '';
                    if(idx < currentStageIdx) stateClass = 'completed';
                    else if(idx === currentStageIdx) stateClass = 'active';
                    return `
                        <div class="tracker-step ${stateClass}">
                            <div class="step-icon">${idx + 1}</div>
                            <div class="step-label">${stage}</div>
                        </div>
                    `;
                }).join('')}
            </div>

            ${eligibleForReview ? `
                <div class="review-prompt-box">
                    <div>
                        <strong>How was your meal?</strong>
                        <div style="font-size:12px; color:var(--text-muted);">Share your rating with our chef!</div>
                    </div>
                    <button class="btn-review" onclick="openReviewModal('${order.id}')"><i class="fa-solid fa-star"></i> Leave Review</button>
                </div>
            ` : ''}

            ${order.rating ? `
                <div style="background:var(--bg); padding:12px; border-radius:8px; margin-top:15px; font-size:13px;">
                    <div style="color:var(--gold); margin-bottom:4px;">${'★'.repeat(order.rating)}${'☆'.repeat(5 - order.rating)}</div>
                    ${order.reviewText ? `<div><b>Your Review:</b> "${order.reviewText}"</div>` : `<div style="color:var(--text-muted); font-size:12px;">Rating submitted without comments.</div>`}
                </div>
            ` : ''}
        </div>
        `;
    }).join('');
}

function renderDriverOrders() {
    const container = document.getElementById('driver-orders-list');
    if (!container) return;
    if(orders.length === 0) {
        container.innerHTML = `<div style="text-align:center; padding:50px; background:var(--surface); border-radius:var(--radius); border:1px solid var(--border);"><h3>No active delivery tasks.</h3></div>`;
        return;
    }

    container.innerHTML = orders.map((o) => {
        const isOutForDelivery = o.status === 'Out for Delivery';
        const isDelivered = o.status === 'Delivered';

        return `
        <div class="order-history-card">
            <div class="order-header">
                <div>
                    <strong style="font-size:18px;">Delivery ${o.id}</strong>
                    <div style="font-size:13px; color:var(--text-muted); margin-top:3px;"><i class="fa-solid fa-user"></i> Customer: <b>${o.customer}</b></div>
                </div>
                <div style="text-align:right;">
                    <div style="font-size:18px; font-weight:800; color:var(--primary);">$${Number(o.total).toFixed(2)}</div>
                    <span class="pay-tag">${o.paymentType === 'Cash on Delivery' ? 'Collect Cash' : 'Paid Online (Card)'}</span>
                </div>
            </div>

            <div style="margin:12px 0; font-size:14px;"><strong>Order Items:</strong> ${o.items}</div>

            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:15px; background:var(--bg); padding:12px 16px; border-radius:10px;">
                <div>Status: <span class="status-badge ${o.status.replace(/\s+/g, '')}">${o.status}</span></div>
                <div style="display:flex; gap:10px;">
                    ${!isOutForDelivery && !isDelivered ? `
                        <button class="btn-driver-start" onclick="setDriverStatus('${o.id}', 'Out for Delivery')">
                            <i class="fa-solid fa-route"></i> Start Delivery
                        </button>
                    ` : ''}
                    ${isOutForDelivery ? `
                        <button class="btn-driver-done" onclick="setDriverStatus('${o.id}', 'Delivered')">
                            <i class="fa-solid fa-check-double"></i> Mark Delivered
                        </button>
                    ` : ''}
                    ${isDelivered ? `
                        <span style="font-size:13px; font-weight:700; color:var(--success);"><i class="fa-solid fa-circle-check"></i> Delivered</span>
                    ` : ''}
                </div>
            </div>
        </div>
        `;
    }).join('');
}

async function setDriverStatus(id, status) {
    await fetch(`/api/orders/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
    });
    await loadData();
    renderDriverOrders();
}

function openReviewModal(orderId) {
    document.getElementById('review-order-id').value = orderId;
    setRating(1);
    document.getElementById('review-text').value = '';
    document.getElementById('review-modal').classList.add('show');
}

function closeReviewModal() {
    document.getElementById('review-modal').classList.remove('show');
}

function setRating(rating) {
    currentRatingScore = rating;
    const stars = document.getElementById('star-rating-box').children;
    for (let i = 0; i < stars.length; i++) {
        if (i < rating) stars[i].classList.add('active');
        else stars[i].classList.remove('active');
    }
}

async function submitReview(e) {
    e.preventDefault();
    const orderId = document.getElementById('review-order-id').value;
    const text = document.getElementById('review-text').value.trim();

    await fetch(`/api/orders/${encodeURIComponent(orderId)}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating: currentRatingScore, reviewText: text })
    });

    closeReviewModal();
    await loadData();
    renderCustomerOrders();
    showToast("Thank you for your review! ⭐");
}

function openAuthModal() { 
    clearAuthInputs();
    document.getElementById('auth-modal').classList.add('show'); 
}

function closeAuthModal() { 
    clearAuthInputs();
    document.getElementById('auth-modal').classList.remove('show'); 
}

function switchAuthTab(tab) {
    clearAuthInputs();
    document.getElementById('tab-login').classList.toggle('active', tab === 'login');
    document.getElementById('tab-reg').classList.toggle('active', tab === 'register');
    document.getElementById('form-login').style.display = tab === 'login' ? 'block' : 'none';
    document.getElementById('form-register').style.display = tab === 'register' ? 'block' : 'none';
}

async function handleLogin(e) {
    e.preventDefault();
    const u = document.getElementById('login-user').value.trim();
    const p = document.getElementById('login-pass').value.trim();

    const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: u, password: p })
    });

    if (res.ok) {
        currentUser = await res.json();
        localStorage.setItem('tb_current_user', JSON.stringify(currentUser));
        updateAuthUI();
        closeAuthModal();
        
        showToast(`Welcome back, <b>${currentUser.name}</b>!`);

        if (currentUser.role === 'admin') showAdmin();
        else if (currentUser.role === 'driver') showDriverPortal();
        else showCustomerPortal();
    } else {
        showToast("Invalid username or password.", "error");
    }
}

async function handleRegister(e) {
    e.preventDefault();
    const name = document.getElementById('reg-name').value.trim();
    const username = document.getElementById('reg-user').value.trim();
    const pass = document.getElementById('reg-pass').value.trim();

    const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, username, password: pass })
    });

    if (res.ok) {
        currentUser = await res.json();
        localStorage.setItem('tb_current_user', JSON.stringify(currentUser));
        updateAuthUI();
        closeAuthModal();
        showCustomerPortal();
        showToast(`Welcome to Très Bon, <b>${currentUser.name}</b>!`);
    } else {
        showToast("Username already taken. Please choose another.", "error");
    }
}

function handleLogout() {
    currentUser = null;
    localStorage.removeItem('tb_current_user');
    clearAuthInputs();
    updateAuthUI();
    showStore();
    showToast("You have been logged out.", "info");
}

function updateAuthUI() {
    const container = document.getElementById('auth-container');
    const adminBtn = document.getElementById('btn-admin-dash');
    const ordersBtn = document.getElementById('btn-nav-orders');
    const driverBtn = document.getElementById('btn-nav-driver');

    if(currentUser) {
        container.innerHTML = `
            <div style="display:flex; align-items:center; gap:10px;">
                <span style="font-size:13px; font-weight:700;"><i class="fa-solid fa-user-check"></i> ${currentUser.name}</span>
                <button class="nav-btn" onclick="handleLogout()" style="color:var(--primary); padding:4px 8px;"><i class="fa-solid fa-arrow-right-from-bracket"></i></button>
            </div>
        `;
        adminBtn.style.display = currentUser.role === 'admin' ? 'flex' : 'none';
        driverBtn.style.display = currentUser.role === 'driver' ? 'flex' : 'none';
        ordersBtn.style.display = currentUser.role === 'customer' ? 'flex' : 'none';
    } else {
        container.innerHTML = `<button class="nav-btn" onclick="openAuthModal()"><i class="fa-solid fa-user"></i> Login</button>`;
        adminBtn.style.display = 'none';
        driverBtn.style.display = 'none';
        ordersBtn.style.display = 'none';
    }
}

function renderAdmin() {
    const revenue = orders.reduce((sum, o) => sum + parseFloat(o.total), 0);
    document.getElementById('stat-rev').innerText = `$${revenue.toFixed(2)}`;
    document.getElementById('stat-orders').innerText = orders.length;
    document.getElementById('stat-items').innerText = menu.length;

    const tbody = document.getElementById('orders-list');
    if (!tbody) return;
    tbody.innerHTML = orders.map((o) => `
        <tr>
            <td><strong>${o.id}</strong></td>
            <td>${o.customer}</td>
            <td><span class="pay-tag">${o.paymentType}</span></td>
            <td>${o.items}</td>
            <td>$${Number(o.total).toFixed(2)}</td>
            <td>
                <select onchange="updateOrderStatus('${o.id}', this.value)" style="padding:4px; border-radius:6px; border:1px solid var(--border); font-size:12px; background:var(--surface); color:var(--text-dark);">
                    <option value="Placed" ${o.status === 'Placed' ? 'selected' : ''}>Placed</option>
                    <option value="In Kitchen" ${o.status === 'In Kitchen' ? 'selected' : ''}>In Kitchen</option>
                    <option value="Out for Delivery" ${o.status === 'Out for Delivery' ? 'selected' : ''}>Out for Delivery</option>
                    <option value="Delivered" ${o.status === 'Delivered' ? 'selected' : ''}>Delivered</option>
                </select>
            </td>
            <td>${o.rating ? `<span style="color:var(--gold); font-size:12px;">★ ${o.rating}/5</span>` : '<span style="color:#999; font-size:11px;">Pending</span>'}</td>
        </tr>
    `).join('');
}

async function updateOrderStatus(id, newStatus) {
    await fetch(`/api/orders/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
    });
    await loadData();
    renderAdmin();
}

async function handleAddItem(e) {
    e.preventDefault();
    const newItem = {
        name: document.getElementById('new-name').value,
        category: document.getElementById('new-category').value,
        price: parseFloat(document.getElementById('new-price').value),
        img: document.getElementById('new-img').value,
        desc: document.getElementById('new-desc').value
    };

    await fetch('/api/menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newItem)
    });

    e.target.reset();
    showToast(`<b>${newItem.name}</b> added to menu! 🍕`);
    await loadData();
}

// Initial Boot Sequence
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    updateAuthUI();
    renderMenu(defaultMenuItems); // Render immediately
    loadData(); // Sync with SQLite
});