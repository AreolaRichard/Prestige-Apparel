// --- 1. CONFIGURATION ---
// PASTE YOUR PUBLISHED CSV LINK HERE
const SHEET_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTX9w98t-QdUuk7KqGOsWNJl31y-dzQsCIAoV-xtrKO6G9UUuMw5POtAjTK2xQO1UKe-Rp8XrA3sVSV/pub?gid=0&single=true&output=csv";

let products = []; // This will be filled from the Google Sheet
let cart = [];

// --- 2. INITIALIZATION (The Google Sheets "Fetch") ---
async function initStore() {
    try {
        const response = await fetch(SHEET_URL);
        const csvData = await response.text();
        
        Papa.parse(csvData, {
            header: true,
            dynamicTyping: true,
            skipEmptyLines: true,
            complete: function(results) {
                products = results.data.map(p => ({
                    ...p,
                    // .trim() removes any hidden accidental spaces
                    cat: p.cat ? p.cat.toString().trim() : "",
                    subCat: p.subCat ? p.subCat.toString().trim() : "",
                    // Ensures "TRUE" from your sheet is read correctly 
                    inStock: String(p.inStock).toUpperCase().trim() === 'TRUE',
                    // Fixes the price if it has spaces
                    price: parseInt(p.price) || 0,
                    sizes: p.sizes ? p.sizes.toString().split(',').map(s => s.trim()) : ["M", "L", "XL"]
                }));
                
                console.log("Arare Inventory Loaded:", products);
                
                // Forces the home page to show immediately
                showPage('home'); 
            }
        });
    } catch (error) {
        console.error("Failed to load inventory:", error);
    }
}

// --- 3. RENDERING ---
function renderProducts(list) {
    const grid = document.getElementById('product-grid');
    if (!grid) return;

    if (list.length === 0) {
        grid.innerHTML = `<p style="text-align:center; width:100%; padding:50px; color:#ccc;">No items found in this category.</p>`;
        return;
    }

    grid.innerHTML = list.map(p => {
        let buttonHTML = p.inStock ? 
            `<button class="outline-btn" onclick="addToCart(${p.id})">ADD TO CART</button>` : 
            `<button class="outline-btn" style="background:#333; color:#777; border-color:#444; cursor:not-allowed;" disabled>SOLD OUT</button>`;

        return `
            <div class="product-card">
                <img src="${p.img}" onerror="this.src='https://via.placeholder.com/400?text=Prestige+Apparel'">
                <div class="product-info">
                    <h4>${p.brand}</h4>
                    <h3>${p.name}</h3>
                    <p style="color:#b7905d; font-size:0.8rem">${p.color}</p>
                    <p class="price">#${p.price.toLocaleString()}</p>
                    <div style="display:flex; gap:5px; margin:10px 0;">
                        <select id="size-${p.id}" style="flex:2; padding:5px; background:#2d3748; color:white; border:1px solid #b7905d;">
                            ${p.sizes.map(s => `<option value="${s}">${s}</option>`).join('')}
                        </select>
                        <input type="number" id="qty-${p.id}" value="1" min="1" style="flex:1; width:50px; text-align:center; background:#2d3748; color:white; border:1px solid #b7905d;">
                    </div>
                    ${buttonHTML}
                </div>
            </div>
        `;
    }).join('');
}

// --- 4. CART LOGIC ---
function addToCart(id) {
    // Fixed: find the product from the loaded products list
    const product = products.find(p => p.id === id);
    if (!product) return;

    const selectedSize = document.getElementById(`size-${id}`).value;
    const selectedQty = parseInt(document.getElementById(`qty-${id}`).value) || 1;
    const cartUniqueId = `${id}-${selectedSize}`;

    const cartIcon = document.querySelector('.cart-icon');
    if (cartIcon) {
        cartIcon.style.transform = 'scale(1.3)';
        setTimeout(() => cartIcon.style.transform = 'scale(1)', 200);
    }

    const existingItem = cart.find(item => item.cartUniqueId === cartUniqueId);
    if (existingItem) {
        existingItem.qty += selectedQty;
    } else {
        cart.push({
            cartUniqueId,
            id: product.id,
            name: product.name,
            price: product.price,
            color: product.color,
            img: product.img, // Added to ensure image data is in the cart
            size: selectedSize,
            qty: selectedQty
        });
    }
    updateCartUI();
    document.getElementById('cart-modal').classList.remove('hidden');
}

function removeFromCart(uniqueId) {
    cart = cart.filter(item => item.cartUniqueId !== uniqueId);
    updateCartUI();
}

function updateCartUI() {
    const itemsDiv = document.getElementById('cart-items');
    const cartCountElement = document.getElementById('cart-count');
    const totalPriceElement = document.getElementById('total-price');

    const totalItemsCount = cart.reduce((sum, item) => sum + item.qty, 0);
    if (cartCountElement) cartCountElement.innerText = totalItemsCount;

    if (cart.length === 0) {
        itemsDiv.innerHTML = "<p style='text-align:center; padding:20px; color:#ccc;'>Your bag is empty.</p>";
        totalPriceElement.innerText = "#0";
        return;
    }

    itemsDiv.innerHTML = cart.map(item => `
        <div style="border-bottom:1px solid #333; padding:15px 0; display:flex; justify-content:space-between; align-items:center;">
            <div>
                <p style="margin:0;"><strong>${item.qty}x ${item.name}</strong></p>
                <p style="font-size:0.75rem; color:#b7905d; margin:4px 0;">Size: ${item.size} | ${item.color}</p>
                <p>#${(item.qty * item.price).toLocaleString()}</p>
            </div>
            <button onclick="removeFromCart('${item.cartUniqueId}')" style="background:#ff4444; color:white; border:none; padding:5px 10px; cursor:pointer; border-radius:4px; font-size:0.7rem;">Remove</button>
        </div>
    `).join('');

    const grandTotal = cart.reduce((sum, item) => sum + (item.qty * item.price), 0);
    totalPriceElement.innerText = "#" + grandTotal.toLocaleString();
}

// --- 5. WHATSAPP LOGIC ---
function sendOrder() {
    const nameField = document.getElementById('customer-name');
    if (!nameField) return;

    const customerName = nameField.value.trim();
    if (cart.length === 0) { alert("Your cart is empty!"); return; }
    if (!customerName) { alert("Please enter your name!"); return; }

    let baseUrl = window.location.href.split('#')[0].split('index.html')[0];
    if (!baseUrl.endsWith('/')) baseUrl += '/';

    let message = `*NEW ORDER - ARARE PRESTIGE*\n`;
    message += `*Customer:* ${customerName.toUpperCase()}\n`;
    message += `--------------------------\n\n`;
    
    let subtotal = 0;

    cart.forEach((item, index) => {
        const itemTotal = item.qty * item.price;
        subtotal += itemTotal;
        
        // Smart image link: works with local folder or Cloudinary links
        const fullImageUrl = item.img.startsWith('http') ? item.img : baseUrl + item.img;

        message += `*Item ${index + 1}:* ${item.name}\n`;
        message += `Color: ${item.color} | Size: ${item.size} | Qty: ${item.qty}\n`;
        message += `Price: #${itemTotal.toLocaleString()}\n`;
        message += `🖼️ *Photo:* ${encodeURI(fullImageUrl)}\n\n`;
    });

    message += `--------------------------\n`;
    message += `*TOTAL PAYABLE: #${subtotal.toLocaleString()}*`;

    const phoneNumber = "2347034486356"; 
    const whatsappUrl = `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank');
}

// --- 6. NAVIGATION ---
function showPage(p) {
    document.getElementById('home-page').classList.add('hidden');
    document.getElementById('shop-page').classList.remove('hidden');
    
    if (p === 'home') {
        document.getElementById('home-page').classList.remove('hidden');
        document.getElementById('shop-page').classList.add('hidden');
    } else {
        document.getElementById('category-title').innerText = p.toUpperCase();
        // Filters only items in that category that are in stock
        renderProducts(products.filter(item => item.cat === p && item.inStock));
    }
}

function showSubCategory(cat, sub) {
    document.getElementById('home-page').classList.add('hidden');
    document.getElementById('shop-page').classList.remove('hidden');
    document.getElementById('category-title').innerText = `${sub} ${cat}`.toUpperCase();
    
    const filtered = products.filter(p => 
        p.cat.toLowerCase() === cat.toLowerCase() && 
        p.subCat.toLowerCase() === sub.toLowerCase() &&
        p.inStock
    );
    renderProducts(filtered);
}

function handleSearch() {
    const q = document.getElementById('searchInput').value.toLowerCase();
    const filtered = products.filter(p => 
        (p.name.toLowerCase().includes(q) || 
        p.color.toLowerCase().includes(q) ||
        p.subCat.toLowerCase().includes(q)) && p.inStock
    );
    document.getElementById('home-page').classList.add('hidden');
    document.getElementById('shop-page').classList.remove('hidden');
    renderProducts(filtered, "SEARCH RESULTS");
}

function toggleCart() { document.getElementById('cart-modal').classList.toggle('hidden'); }

// --- 7. START THE STORE ---
initStore();