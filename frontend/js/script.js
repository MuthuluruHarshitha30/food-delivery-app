// Configuration
const API_URL = 'http://localhost:5000/api';

// State
let menuItems = [];
let cart = [];

// DOM Elements
const menuGrid = document.getElementById('menu-grid');
const cartBtn = document.getElementById('cart-btn');
const closeCartBtn = document.getElementById('close-cart');
const cartSidebar = document.getElementById('cart-sidebar');
const cartOverlay = document.getElementById('cart-overlay');
const cartItemsContainer = document.getElementById('cart-items');
const cartCountElements = document.querySelectorAll('.cart-count');
const totalPriceElement = document.getElementById('total-price');
const checkoutBtn = document.getElementById('checkout-btn');
const toastElement = document.getElementById('toast');

// Event Listeners
document.addEventListener('DOMContentLoaded', initApp);
cartBtn.addEventListener('click', toggleCart);
closeCartBtn.addEventListener('click', toggleCart);
cartOverlay.addEventListener('click', toggleCart);
checkoutBtn.addEventListener('click', placeOrder);

// Functions
async function initApp() {
    loadCartFromStorage();
    await fetchMenu();
}

async function fetchMenu() {
    try {
        const response = await fetch(`${API_URL}/menu`);
        if (!response.ok) throw new Error('Failed to fetch menu');

        const data = await response.json();
        menuItems = data.data;
        renderMenu();
    } catch (error) {
        console.error('Error fetching menu:', error);
        menuGrid.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: #ff4757;">
                <i class="fa-solid fa-triangle-exclamation" style="font-size: 2rem; margin-bottom: 10px;"></i>
                <p>Failed to load menu. Please ensure backend server is running on port 5000.</p>
                <p style="font-size: 0.9rem; margin-top: 10px;">Hint: Start backend with 'npm run dev' or 'node server.js' inside the backend folder.</p>
            </div>
        `;
    }
}

function renderMenu() {
    menuGrid.innerHTML = '';

    if (menuItems.length === 0) {
        menuGrid.innerHTML = '<p class="loader">No menu items found.</p>';
        return;
    }

    menuItems.forEach(item => {
        const menuItemEl = document.createElement('div');
        menuItemEl.classList.add('menu-item');
        menuItemEl.innerHTML = `
            <img src="${item.image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&q=80'}" alt="${item.name}" class="menu-img">
            <div class="menu-content">
                <div class="menu-top">
                    <h3 class="menu-title">${item.name}</h3>
                    <span class="menu-price">$${item.price.toFixed(2)}</span>
                </div>
                <p class="menu-desc">${item.description}</p>
                <button class="add-to-cart" onclick="addToCart('${item.id}')">Add to Cart</button>
            </div>
        `;
        menuGrid.appendChild(menuItemEl);
    });
}

function addToCart(itemId) {
    const item = menuItems.find(i => i.id === itemId);
    if (!item) return;

    const existingCartItem = cart.find(cartItem => cartItem.menuItemId === itemId);

    if (existingCartItem) {
        existingCartItem.quantity += 1;
    } else {
        cart.push({
            menuItemId: item.id,
            name: item.name,
            price: item.price,
            image: item.image,
            quantity: 1
        });
    }

    updateCart();
    showToast(`${item.name} added to cart!`);

    // Animate cart icon
    cartBtn.style.transform = 'scale(1.2)';
    setTimeout(() => { cartBtn.style.transform = 'scale(1)'; }, 200);
}

function removeFromCart(itemId) {
    cart = cart.filter(item => item.menuItemId !== itemId);
    updateCart();
}

function changeQuantity(itemId, delta) {
    const item = cart.find(i => i.menuItemId === itemId);
    if (!item) return;

    item.quantity += delta;

    if (item.quantity <= 0) {
        removeFromCart(itemId);
    } else {
        updateCart();
    }
}

function updateCart() {
    // Save to local storage
    localStorage.setItem('foodAppCart', JSON.stringify(cart));

    // Update count and total
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    cartCountElements.forEach(el => el.textContent = totalItems);
    totalPriceElement.textContent = `$${totalPrice.toFixed(2)}`;

    // Enable/disable checkout
    checkoutBtn.disabled = cart.length === 0;

    // Render items
    renderCartItems();
}

function renderCartItems() {
    if (cart.length === 0) {
        cartItemsContainer.innerHTML = '<div class="empty-cart-msg">Your cart is empty.</div>';
        return;
    }

    cartItemsContainer.innerHTML = '';

    cart.forEach(item => {
        const cartItemEl = document.createElement('div');
        cartItemEl.classList.add('cart-item');
        cartItemEl.innerHTML = `
            <img src="${item.image || 'https://via.placeholder.com/60'}" alt="${item.name}" class="cart-item-img">
            <div class="cart-item-info">
                <div class="cart-item-title">${item.name}</div>
                <div class="cart-item-price">$${(item.price * item.quantity).toFixed(2)}</div>
                <div class="cart-item-controls">
                    <button class="qty-btn" onclick="changeQuantity('${item.menuItemId}', -1)">-</button>
                    <span class="qty">${item.quantity}</span>
                    <button class="qty-btn" onclick="changeQuantity('${item.menuItemId}', 1)">+</button>
                </div>
            </div>
            <button class="remove-btn" onclick="removeFromCart('${item.menuItemId}')">
                <i class="fa-solid fa-trash"></i>
            </button>
        `;
        cartItemsContainer.appendChild(cartItemEl);
    });
}

function loadCartFromStorage() {
    const savedCart = localStorage.getItem('foodAppCart');
    if (savedCart) {
        try {
            cart = JSON.parse(savedCart);
            updateCart();
        } catch (e) {
            console.error('Error loading cart', e);
        }
    }
}

function toggleCart() {
    cartSidebar.classList.toggle('active');
    cartOverlay.classList.toggle('active');

    // Lock body scroll when cart is open
    if (cartSidebar.classList.contains('active')) {
        document.body.style.overflow = 'hidden';
    } else {
        document.body.style.overflow = '';
    }
}
async function placeOrder() {
    if (cart.length === 0) return;

    checkoutBtn.disabled = true;
    checkoutBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Initializing...';

    const totalAmount = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    const orderItems = cart.map(item => ({
        menuItemId: item.menuItemId,
        name: item.name,
        price: item.price,
        quantity: item.quantity
    }));

    try {
        // Step 1: Tell backend to generate a Razorpay Order ID.
        const orderRes = await fetch(`${API_URL}/order/create-order`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ totalAmount })
        });

        const orderData = await orderRes.json();

        if (!orderData.success) throw new Error('Failed to create Razorpay Order');

        // Step 2: Open Razorpay Popup Options
        const options = {
            "key": "rzp_test_SfGzQXMMtym109",
            "amount": orderData.amount,
            "currency": orderData.currency,
            "name": "Yummy Delivery",
            "description": "Test Transaction for Food Order",
            "order_id": orderData.order_id,
            "handler": async function (response) {
                // Step 3: Verify the payment strictly on the backend
                try {
                    const verifyRes = await fetch(`${API_URL}/order/verify-payment`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature,
                            items: orderItems,
                            totalAmount
                        })
                    });

                    const verifyData = await verifyRes.json();

                    if (verifyData.success) {
                        cart = [];
                        updateCart();
                        toggleCart();
                        showToast('Payment Successful! Order placed. 🎉', 'success');
                    } else {
                        showToast('Payment Verification Failed.', 'error');
                    }
                } catch (err) {
                    showToast('Server error verifying payment.', 'error');
                }
            },
            "prefill": {
                "name": "Jane Customer",
                "email": "jane@example.com",
                "contact": "9999999999"
            },
            "theme": { "color": "#ff4757" }
        };

        // Open the native Razorpay modal
        const rzp1 = new Razorpay(options);
        rzp1.on('payment.failed', function (response) {
            showToast('User cancelled or payment failed', 'error');
        });
        rzp1.open();

    } catch (error) {
        console.error('Error initiating payment:', error);
        showToast('Error initiating payment. Please try again.', 'error');
    } finally {
        checkoutBtn.disabled = false;
        checkoutBtn.textContent = 'Pay Now';
    }
}
function showToast(message, type = 'success') {
    toastElement.textContent = message;
    toastElement.className = 'toast show';
    if (type === 'error') {
        toastElement.classList.add('error');
    } else {
        toastElement.classList.add('success');
    }

    setTimeout(() => {
        toastElement.className = 'toast';
    }, 3000);
}
