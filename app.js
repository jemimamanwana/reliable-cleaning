/* ========================================
   Reliable Cleaning Services - App JS
   Full Supabase Integration
   ======================================== */

// =============================================
// CONFIGURATION - UPDATE THESE VALUES
// =============================================
const SUPABASE_URL = 'https://ypzsnzkcgbitcqfsradr.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlwenNuemtjZ2JpdGNxZnNyYWRyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg0MTMzNzIsImV4cCI6MjA4Mzk4OTM3Mn0.MFPH41H8gBSljFr5uOJOnvpCvh6N62zwI1PALQoHbbk';

// =============================================
// GLOBAL VARIABLES
// =============================================
let supabase = null;
let currentUser = null;

// Service prices and info
const servicePrices = {
    home: { name: 'Home Cleaning', price: 'P350', emoji: '🏠' },
    office: { name: 'Office Cleaning', price: 'P500', emoji: '🏢' },
    deep: { name: 'Deep Cleaning', price: 'P600', emoji: '✨' },
    moveinout: { name: 'Move In/Out Cleaning', price: 'P800', emoji: '📦' },
    carpet: { name: 'Carpet Cleaning', price: 'P400', emoji: '🧹' },
    window: { name: 'Window Cleaning', price: 'P250', emoji: '🪟' },
    weekly: { name: 'Weekly Package', price: 'P1,200/month', emoji: '⭐' }
};

// =============================================
// INITIALIZATION
// =============================================
async function initApp() {
    // Initialize Supabase
    if (SUPABASE_URL !== 'YOUR_SUPABASE_URL' && SUPABASE_ANON_KEY !== 'YOUR_SUPABASE_ANON_KEY') {
        try {
            supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
            console.log('✅ Supabase connected');
            
            // Check for existing session
            const { data: { session } } = await supabase.auth.getSession();
            if (session) {
                currentUser = session.user;
                console.log('✅ User session restored:', currentUser.email);
            }

            // Listen for auth changes
            supabase.auth.onAuthStateChange((event, session) => {
                console.log('Auth event:', event);
                if (session) {
                    currentUser = session.user;
                } else {
                    currentUser = null;
                }
                if (typeof updateAuthUI === 'function') {
                    updateAuthUI();
                }
            });

        } catch (e) {
            console.error('❌ Supabase init failed:', e);
        }
    } else {
        console.log('ℹ️ Demo mode - Add your Supabase credentials to app.js');
        
        // Check for demo user in localStorage
        const demoUser = localStorage.getItem('demoUser');
        if (demoUser) {
            currentUser = JSON.parse(demoUser);
        }
    }

    // Initialize page-specific features
    initBookingForm();
    initServiceFromURL();
    registerServiceWorker();

    // Update UI if function exists (profile page)
    if (typeof updateAuthUI === 'function') {
        updateAuthUI();
    }
}

// =============================================
// BOOKING FORM
// =============================================
function initBookingForm() {
    const form = document.getElementById('bookingForm');
    if (!form) return;

    // Set minimum date to today
    const dateInput = document.getElementById('bookingDate');
    if (dateInput) {
        const today = new Date().toISOString().split('T')[0];
        dateInput.min = today;
        dateInput.value = today; // Pre-fill with today
    }

    // Pre-fill user info if logged in
    if (currentUser) {
        const nameInput = document.getElementById('bookingName');
        const phoneInput = document.getElementById('bookingPhone');
        const emailInput = document.getElementById('bookingEmail');
        const addressInput = document.getElementById('bookingAddress');

        if (nameInput && currentUser.user_metadata?.full_name) {
            nameInput.value = currentUser.user_metadata.full_name;
        }
        if (phoneInput && currentUser.user_metadata?.phone) {
            phoneInput.value = currentUser.user_metadata.phone;
        }
        if (emailInput && currentUser.email) {
            emailInput.value = currentUser.email;
        }
        if (addressInput && currentUser.user_metadata?.address) {
            addressInput.value = currentUser.user_metadata.address;
        }
    }

    // Handle form submission
    form.addEventListener('submit', handleBookingSubmit);
}

function initServiceFromURL() {
    const urlParams = new URLSearchParams(window.location.search);
    const service = urlParams.get('service');
    
    if (service) {
        const serviceSelect = document.getElementById('serviceSelect');
        if (serviceSelect) {
            serviceSelect.value = service;
        }
    }
}

async function handleBookingSubmit(e) {
    e.preventDefault();
    
    const btn = document.getElementById('bookingSubmitBtn');
    const originalText = btn.innerHTML;
    
    // Gather form data
    const booking = {
        service: document.getElementById('serviceSelect').value,
        date: document.getElementById('bookingDate').value,
        time: document.getElementById('bookingTime').value,
        name: document.getElementById('bookingName').value.trim(),
        phone: document.getElementById('bookingPhone').value.trim(),
        email: document.getElementById('bookingEmail')?.value.trim() || null,
        address: document.getElementById('bookingAddress').value.trim(),
        notes: document.getElementById('bookingNotes')?.value.trim() || null,
        status: 'pending'
    };

    // Validate required fields
    if (!booking.service || !booking.date || !booking.time || !booking.name || !booking.phone || !booking.address) {
        showToast('Please fill in all required fields', 'error');
        return;
    }

    // Validate phone format (basic)
    if (booking.phone.length < 8) {
        showToast('Please enter a valid phone number', 'error');
        return;
    }

    btn.innerHTML = '<span class="loader"></span>';
    btn.disabled = true;

    try {
        if (supabase) {
            // Add user_id if logged in
            if (currentUser) {
                booking.user_id = currentUser.id;
            }

            // Save to Supabase database
            const { data, error } = await supabase
                .from('bookings')
                .insert([booking])
                .select();
            
            if (error) throw error;

            console.log('✅ Booking saved to database:', data);
            showToast('Booking submitted successfully! We\'ll call you shortly.', 'success');

        } else {
            // Demo mode - save to localStorage
            await new Promise(r => setTimeout(r, 1000)); // Simulate network delay
            
            const bookings = JSON.parse(localStorage.getItem('bookings') || '[]');
            booking.id = 'demo-' + Date.now();
            booking.created_at = new Date().toISOString();
            bookings.unshift(booking);
            localStorage.setItem('bookings', JSON.stringify(bookings));

            console.log('✅ Booking saved locally (demo mode)');
            showToast('Booking submitted! (Demo Mode)', 'success');
        }

        // Reset form
        e.target.reset();
        
        // Redirect to profile after delay
        setTimeout(() => {
            window.location.href = 'profile.html';
        }, 2000);

    } catch (error) {
        console.error('❌ Booking error:', error);
        showToast('Failed to submit booking: ' + (error.message || 'Unknown error'), 'error');
    }

    btn.innerHTML = originalText;
    btn.disabled = false;
}

// =============================================
// AUTHENTICATION
// =============================================
async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const btn = document.getElementById('loginBtn');
    const msg = document.getElementById('authMessage');
    const originalText = btn.innerHTML;

    if (!email || !password) {
        msg.textContent = '❌ Please enter email and password';
        msg.className = 'auth-msg error';
        return;
    }

    btn.innerHTML = '<span class="loader"></span>';
    btn.disabled = true;
    msg.className = 'auth-msg'; // Hide message

    try {
        if (supabase) {
            const { data, error } = await supabase.auth.signInWithPassword({ 
                email, 
                password 
            });
            
            if (error) throw error;
            
            currentUser = data.user;
            showToast('Welcome back, ' + (currentUser.user_metadata?.full_name || email.split('@')[0]) + '!', 'success');
            
            if (typeof updateAuthUI === 'function') {
                updateAuthUI();
            }

        } else {
            // Demo mode
            await new Promise(r => setTimeout(r, 800));
            
            currentUser = {
                id: 'demo-' + Date.now(),
                email: email,
                user_metadata: { 
                    full_name: email.split('@')[0],
                    phone: '',
                    address: ''
                }
            };
            localStorage.setItem('demoUser', JSON.stringify(currentUser));
            
            showToast('Welcome! (Demo Mode)', 'success');
            
            if (typeof updateAuthUI === 'function') {
                updateAuthUI();
            }
        }

    } catch (error) {
        console.error('Login error:', error);
        msg.textContent = '❌ ' + (error.message || 'Login failed');
        msg.className = 'auth-msg error';
    }

    btn.innerHTML = originalText;
    btn.disabled = false;
}

async function handleRegister(e) {
    e.preventDefault();
    
    const name = document.getElementById('registerName').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const phone = document.getElementById('registerPhone').value.trim();
    const password = document.getElementById('registerPassword').value;
    const btn = document.getElementById('registerBtn');
    const msg = document.getElementById('authMessage');
    const originalText = btn.innerHTML;

    if (!name || !email || !phone || !password) {
        msg.textContent = '❌ Please fill in all fields';
        msg.className = 'auth-msg error';
        return;
    }

    if (password.length < 6) {
        msg.textContent = '❌ Password must be at least 6 characters';
        msg.className = 'auth-msg error';
        return;
    }

    btn.innerHTML = '<span class="loader"></span>';
    btn.disabled = true;
    msg.className = 'auth-msg';

    try {
        if (supabase) {
            const { data, error } = await supabase.auth.signUp({
                email,
                password,
                options: {
                    data: { 
                        full_name: name, 
                        phone: phone 
                    }
                }
            });
            
            if (error) throw error;

            // Check if email confirmation is required
            if (data.user && !data.session) {
                msg.textContent = '✅ Account created! Please check your email to verify.';
                msg.className = 'auth-msg success';
                showToast('Please check your email to verify your account', 'info');
            } else if (data.session) {
                currentUser = data.user;
                showToast('Account created! Welcome, ' + name + '!', 'success');
                if (typeof updateAuthUI === 'function') {
                    updateAuthUI();
                }
            }

        } else {
            // Demo mode
            await new Promise(r => setTimeout(r, 800));
            
            currentUser = {
                id: 'demo-' + Date.now(),
                email: email,
                user_metadata: { 
                    full_name: name, 
                    phone: phone,
                    address: ''
                }
            };
            localStorage.setItem('demoUser', JSON.stringify(currentUser));
            
            showToast('Account created! (Demo Mode)', 'success');
            
            if (typeof updateAuthUI === 'function') {
                updateAuthUI();
            }
        }

    } catch (error) {
        console.error('Register error:', error);
        msg.textContent = '❌ ' + (error.message || 'Registration failed');
        msg.className = 'auth-msg error';
    }

    btn.innerHTML = originalText;
    btn.disabled = false;
}

async function signInWithGoogle() {
    if (!supabase) {
        showToast('Google sign-in requires Supabase configuration', 'info');
        return;
    }

    try {
        const { data, error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: { 
                redirectTo: window.location.origin + '/profile.html' 
            }
        });
        
        if (error) throw error;
        
    } catch (e) {
        console.error('Google login error:', e);
        showToast('Google sign-in failed: ' + e.message, 'error');
    }
}

async function signInWithFacebook() {
    if (!supabase) {
        showToast('Facebook sign-in requires Supabase configuration', 'info');
        return;
    }

    try {
        const { data, error } = await supabase.auth.signInWithOAuth({
            provider: 'facebook',
            options: { 
                redirectTo: window.location.origin + '/profile.html' 
            }
        });
        
        if (error) throw error;
        
    } catch (e) {
        console.error('Facebook login error:', e);
        showToast('Facebook sign-in failed: ' + e.message, 'error');
    }
}

async function signOut() {
    try {
        if (supabase) {
            await supabase.auth.signOut();
        }
        
        currentUser = null;
        localStorage.removeItem('demoUser');
        
        showToast('Signed out successfully', 'success');
        
        if (typeof updateAuthUI === 'function') {
            updateAuthUI();
        }

    } catch (e) {
        console.error('Sign out error:', e);
        showToast('Error signing out', 'error');
    }
}

// =============================================
// LOAD BOOKINGS
// =============================================
async function loadUserBookings() {
    const list = document.getElementById('bookingsList');
    if (!list) return;

    list.innerHTML = '<div style="text-align:center;padding:40px;"><span class="loader" style="border-color:var(--gray-300);border-top-color:var(--primary);"></span></div>';

    let bookings = [];

    try {
        if (supabase && currentUser) {
            const { data, error } = await supabase
                .from('bookings')
                .select('*')
                .eq('user_id', currentUser.id)
                .order('created_at', { ascending: false });
            
            if (error) throw error;
            bookings = data || [];
            
        } else {
            // Demo mode - load from localStorage
            bookings = JSON.parse(localStorage.getItem('bookings') || '[]');
        }

    } catch (e) {
        console.error('Error loading bookings:', e);
        showToast('Error loading bookings', 'error');
    }

    if (bookings.length === 0) {
        list.innerHTML = `
            <div class="empty-state">
                <div class="icon">📋</div>
                <h3>No bookings yet</h3>
                <p>Book your first cleaning service today!</p>
                <a href="book.html" class="btn btn-primary" style="max-width: 200px; margin: 0 auto;">Book Now</a>
            </div>
        `;
        return;
    }

    list.innerHTML = bookings.map(b => createBookingCard(b)).join('');
}

function loadGuestBookings() {
    const section = document.getElementById('guestBookingsSection');
    const list = document.getElementById('guestBookingsList');
    
    if (!section || !list) return;

    const bookings = JSON.parse(localStorage.getItem('bookings') || '[]');

    if (bookings.length === 0) {
        section.classList.add('hidden');
        return;
    }

    section.classList.remove('hidden');
    list.innerHTML = bookings.map(b => createBookingCard(b)).join('');
}

function createBookingCard(booking) {
    const serviceInfo = servicePrices[booking.service] || { 
        name: booking.service, 
        emoji: '📋',
        price: ''
    };
    
    const statusColors = {
        pending: 'pending',
        confirmed: 'confirmed',
        completed: 'completed',
        cancelled: 'cancelled'
    };
    
    return `
        <div class="booking-card ${statusColors[booking.status] || ''}">
            <div class="booking-top">
                <div>
                    <div class="booking-service">${serviceInfo.emoji} ${serviceInfo.name}</div>
                    <div class="booking-date">${formatDate(booking.date)} at ${formatTime(booking.time)}</div>
                </div>
                <span class="booking-status ${booking.status}">${booking.status}</span>
            </div>
            <div class="booking-details">
                <span class="booking-detail">📍 ${(booking.address || 'Location').split(',')[0]}</span>
                <span class="booking-detail">📞 ${booking.phone || 'N/A'}</span>
            </div>
        </div>
    `;
}

// =============================================
// UTILITIES
// =============================================
function formatDate(d) {
    if (!d) return 'N/A';
    try {
        return new Date(d).toLocaleDateString('en-GB', { 
            weekday: 'short', 
            day: 'numeric', 
            month: 'short', 
            year: 'numeric' 
        });
    } catch (e) {
        return d;
    }
}

function formatTime(t) {
    if (!t) return 'N/A';
    try {
        const [h, m] = t.split(':');
        const hour = parseInt(h);
        return (hour % 12 || 12) + ':' + (m || '00') + (hour >= 12 ? ' PM' : ' AM');
    } catch (e) {
        return t;
    }
}

function showToast(message, type = 'info') {
    let container = document.getElementById('toastContainer');
    
    // Create container if it doesn't exist
    if (!container) {
        container = document.createElement('div');
        container.id = 'toastContainer';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }

    const icons = { 
        success: '✓', 
        error: '✕', 
        warning: '⚠', 
        info: 'ℹ' 
    };
    
    const toast = document.createElement('div');
    toast.className = 'toast ' + type;
    toast.innerHTML = `
        <span class="icon">${icons[type] || icons.info}</span>
        <span class="message">${message}</span>
    `;
    
    container.appendChild(toast);
    
    // Auto-remove after 4 seconds
    setTimeout(() => {
        toast.style.animation = 'toastIn .3s ease reverse';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// =============================================
// SERVICE WORKER
// =============================================
function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('sw.js')
                .then(r => console.log('✅ Service Worker registered:', r.scope))
                .catch(e => console.log('⚠️ Service Worker failed:', e));
        });
    }
}

// =============================================
// INITIALIZE ON PAGE LOAD
// =============================================
document.addEventListener('DOMContentLoaded', initApp);
