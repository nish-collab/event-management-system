// Event Management System - Original localStorage Version

// State
let events = [];
let feedbacks = [];
let notifications = [];
let currentUserRole = null; // Track current user role

// Initialize role selector
function initializeRoleSelector() {
    const user = JSON.parse(localStorage.getItem('user'));
    const roleSelector = document.getElementById('role-selector');
    
    if (user) {
        // User already logged in, close selector
        if (roleSelector) {
            roleSelector.classList.remove('open');
            roleSelector.setAttribute('aria-hidden', 'true');
        }
        currentUserRole = user.role;
        updateUIForRole(user.role);
    } else {
        // Show role selector
        if (roleSelector) {
            roleSelector.classList.add('open');
            roleSelector.setAttribute('aria-hidden', 'false');
        }
    }
}

function selectRole(role) {
    currentUserRole = role;
    localStorage.setItem('selectedRole', role);
    
    // Close role selector
    const roleSelector = document.getElementById('role-selector');
    if (roleSelector) {
        roleSelector.classList.remove('open');
        roleSelector.setAttribute('aria-hidden', 'true');
    }
    
    // Open login modal
    const authModal = document.getElementById('auth-modal');
    if (authModal) {
        authModal.classList.add('open');
        authModal.setAttribute('aria-hidden', 'false');
        document.getElementById('auth-role').value = role;
    }
    
    showNotification(`Selected role: ${role.toUpperCase()}`, 'info');
    updateUIForRole(role);
}

function updateUIForRole(role) {
    // Show/hide create event section based on role
    const createSection = document.getElementById('create');
    const navAdmin = document.getElementById('nav-admin');
    
    if (role === 'admin') {
        // Admin gets full access
        if (createSection) {
            createSection.style.display = 'block';
            createSection.classList.add('visible');
        }
        if (navAdmin) {
            navAdmin.style.display = 'inline-block';
            navAdmin.classList.add('visible');
        }
    } else if (role === 'student') {
        // Students CANNOT create events
        if (createSection) {
            createSection.style.display = 'none';
            createSection.classList.remove('visible');
        }
        if (navAdmin) {
            navAdmin.style.display = 'none';
            navAdmin.classList.remove('visible');
        }
    }
}

// Utility Functions
function formatDate(dateStr) {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateStr).toLocaleDateString('en-US', options);
}

function formatTime(timeStr) {
    return new Date(`2000/01/01 ${timeStr}`).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    });
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function getUserId() {
    let userId = localStorage.getItem('userId');
    if (!userId) {
        userId = 'user_' + Date.now();
        localStorage.setItem('userId', userId);
    }
    return userId;
}

function saveEvents() {
    localStorage.setItem('universityEvents', JSON.stringify(events));
}

function deleteCompletedEvents() {
    const now = new Date();
    const initialCount = events.length;
    
    events = events.filter(evt => {
        const eventDateTime = new Date(evt.date + 'T' + evt.time);
        return eventDateTime > now;
    });
    
    const deletedCount = initialCount - events.length;
    if (deletedCount > 0) {
        saveEvents();
        showNotification(`${deletedCount} completed event(s) removed`, 'info');
    }
}

function loadFeedbacks() {
    const stored = localStorage.getItem('feedbacks');
    feedbacks = stored ? JSON.parse(stored) : [];
}

function showNotification(message, type = 'success') {
    // Add to notifications array
    const notifObj = {
        id: Date.now(),
        message,
        type,
        timestamp: new Date()
    };
    notifications.push(notifObj);
    localStorage.setItem('notifications', JSON.stringify(notifications.slice(-50)));
    
    // Display toast
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <i class="fas fa-${type === 'error' ? 'exclamation-circle' : type === 'info' ? 'info-circle' : 'check-circle'}"></i>
        <span>${message}</span>
    `;
    
    const container = document.getElementById('notification-bar') || createNotificationBar();
    container.appendChild(notification);
    
    setTimeout(() => {
        notification.classList.add('fade-out');
        setTimeout(() => notification.remove(), 500);
    }, 3000);
}

function createNotificationBar() {
    const bar = document.createElement('div');
    bar.id = 'notification-bar';
    bar.className = 'notification-bar';
    document.body.insertBefore(bar, document.body.firstChild);
    return bar;
}

// Load events from localStorage
function loadEvents() {
    const stored = localStorage.getItem('universityEvents');
    events = stored ? JSON.parse(stored) : [];
    loadFeedbacks();
    deleteCompletedEvents();
}

// Modal Handling
const modal = document.getElementById('event-modal');
const modalTitle = document.getElementById('modal-title');
const modalCategory = document.getElementById('modal-category');
const modalDate = document.getElementById('modal-date');
const modalTime = document.getElementById('modal-time');
const modalLocation = document.getElementById('modal-location');
const modalDescription = document.getElementById('modal-description');
const modalAttendees = document.getElementById('modal-attendees');
const modalRegisterBtn = document.getElementById('modal-register');

let currentModalEventId = null;

function openEventModal(eventId) {
    const evt = events.find(e => e.id === eventId);
    if (!evt || !modal) return;
    
    currentModalEventId = eventId;
    modalTitle.textContent = evt.name;
    modalCategory.textContent = evt.type.charAt(0).toUpperCase() + evt.type.slice(1);
    modalDate.innerHTML = `<i class="fas fa-calendar"></i> ${formatDate(evt.date)}`;
    modalTime.innerHTML = `<i class="fas fa-clock"></i> ${formatTime(evt.time)}`;
    modalLocation.innerHTML = `<i class="fas fa-map-marker-alt"></i> ${escapeHtml(evt.location)}`;
    modalDescription.textContent = evt.description;
    modalAttendees.textContent = `Attendees: ${evt.attendees.length}`;
    
    const userId = getUserId();
    modalRegisterBtn.textContent = evt.attendees.includes(userId) ? 'Cancel Registration' : 'Register';
    
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
}

function closeEventModal() {
    if (!modal) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    currentModalEventId = null;
}

// Modal event handlers
if (modalRegisterBtn) {
    modalRegisterBtn.addEventListener('click', () => {
        if (currentModalEventId) {
            handleEventRegistration(currentModalEventId);
            openEventModal(currentModalEventId);
        }
    });
}

document.addEventListener('click', (e) => {
    if (e.target && e.target.matches('.modal-overlay')) {
        closeEventModal();
    }
});

document.querySelectorAll('.modal-close').forEach(btn => {
    btn.addEventListener('click', () => closeEventModal());
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeEventModal();
});

// Display Events
function displayEvents(eventsToShow = events) {
    const eventsGrid = document.getElementById('events-grid');
    if (!eventsGrid) return;
    
    if (eventsToShow.length === 0) {
        eventsGrid.innerHTML = '<p class="no-events">No events found. Why not create one?</p>';
        return;
    }
    
    const eventCategories = {
        academic: { icon: 'fa-book', color: 'var(--primary)' },
        cultural: { icon: 'fa-theater-masks', color: 'var(--secondary)' },
        technical: { icon: 'fa-laptop-code', color: 'var(--accent)' },
        sports: { icon: 'fa-running', color: '#7c3aed' }
    };
    
    eventsGrid.innerHTML = eventsToShow.map(event => `
        <div class="event-card ${event.type}" data-id="${event.id}">
            <div class="event-icon">
                <i class="fas ${eventCategories[event.type]?.icon || 'fa-calendar'}"></i>
            </div>
            <h3>${escapeHtml(event.name)}</h3>
            <p class="event-date">
                <i class="fas fa-calendar"></i>
                ${formatDate(event.date)}
            </p>
            <p class="event-time">
                <i class="fas fa-clock"></i>
                ${formatTime(event.time)}
            </p>
            <p class="event-location">
                <i class="fas fa-map-marker-alt"></i>
                ${escapeHtml(event.location)}
            </p>
            <p class="event-description">${escapeHtml(event.description)}</p>
            <div class="event-actions">
                <button class="view-details btn-link" data-id="${event.id}">View Details</button>
                <button class="register-event-btn" data-id="${event.id}">Register</button>
            </div>
        </div>
    `).join('');
    
    // Attach click handlers
    document.querySelectorAll('.view-details').forEach(btn => {
        btn.addEventListener('click', () => openEventModal(Number(btn.getAttribute('data-id'))));
    });
    
    document.querySelectorAll('.register-event-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = Number(btn.getAttribute('data-id'));
            handleEventRegistration(id);
            displayEvents();
        });
    });
    
    attachCountdowns();
}

// Registration Details Storage
let registrationDetails = {};

function loadRegistrationDetails() {
    const stored = localStorage.getItem('registrationDetails');
    registrationDetails = stored ? JSON.parse(stored) : {};
}

function saveRegistrationDetails() {
    localStorage.setItem('registrationDetails', JSON.stringify(registrationDetails));
}

// Handle event registration - show modal to collect details
function showRegistrationModal(eventId) {
    const event = events.find(e => e.id === eventId);
    if (!event) return;
    
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user) {
        showNotification('Please login first', 'error');
        return;
    }
    
    // Check if already registered
    const registrationKey = `event_${eventId}`;
    if (registrationDetails[registrationKey]) {
        showNotification('You are already registered for this event', 'info');
        return;
    }
    
    // Populate modal with event name
    document.getElementById('registration-event-name').textContent = `Event: ${event.name}`;
    document.getElementById('registration-event-id').value = eventId;
    
    // Pre-fill email with user's email if available
    if (user.email) {
        document.getElementById('reg-email').value = user.email;
    }
    
    const registrationModal = document.getElementById('registration-modal');
    if (registrationModal) {
        registrationModal.classList.add('open');
        registrationModal.setAttribute('aria-hidden', 'false');
    }
}

// Handle event registration
function handleEventRegistration(eventId) {
    const event = events.find(e => e.id === eventId);
    if (!event) return;
    
    const user = JSON.parse(localStorage.getItem('user'));
    
    // If student, show registration modal
    if (user && user.role === 'student') {
        showRegistrationModal(eventId);
        return;
    }
    
    // For admins or unregistered users, direct registration
    const userId = getUserId();
    const index = event.attendees.indexOf(userId);
    
    if (index > -1) {
        event.attendees.splice(index, 1);
        showNotification('Registration cancelled', 'info');
    } else {
        event.attendees.push(userId);
        showNotification('Registration successful!', 'success');
    }
    
    saveEvents();
}

// Filter Events
function filterEvents() {
    const searchInput = document.querySelector('.search-box input');
    const categorySelect = document.querySelector('select[name="category"]');
    
    const searchTerm = searchInput?.value.toLowerCase() || '';
    const selectedCategory = categorySelect?.value || '';
    
    const filtered = events.filter(event => {
        const matchesSearch = event.name.toLowerCase().includes(searchTerm) ||
                            event.description.toLowerCase().includes(searchTerm) ||
                            event.location.toLowerCase().includes(searchTerm);
        const matchesCategory = !selectedCategory || event.type === selectedCategory;
        return matchesSearch && matchesCategory;
    });
    
    displayEvents(filtered);
}

// Sort Events
function sortAndDisplay(mode) {
    let sorted = [...events];
    
    if (mode === 'date_asc') {
        sorted.sort((a, b) => new Date(a.date) - new Date(b.date));
    } else if (mode === 'date_desc') {
        sorted.sort((a, b) => new Date(b.date) - new Date(a.date));
    } else if (mode === 'name_asc') {
        sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else if (mode === 'name_desc') {
        sorted.sort((a, b) => b.name.localeCompare(a.name));
    }
    
    displayEvents(sorted);
}

// Countdown Timers
function attachCountdowns() {
    document.querySelectorAll('.event-card').forEach(card => {
        const id = Number(card.getAttribute('data-id'));
        const evt = events.find(e => e.id === id);
        if (!evt) return;
        
        let badge = card.querySelector('.countdown-badge');
        if (!badge) {
            badge = document.createElement('div');
            badge.className = 'countdown-badge';
            badge.style.cssText = 'position:absolute;right:12px;top:12px;background:var(--secondary);color:#fff;padding:6px 8px;border-radius:999px;font-weight:700;font-size:0.9rem;';
            card.style.position = 'relative';
            card.appendChild(badge);
        }
        
        let interval = null;
        const update = () => {
            const now = new Date();
            const target = new Date(evt.date + 'T' + evt.time);
            const diff = target - now;
            
            if (diff <= 0) {
                badge.textContent = 'Started';
                if (interval) clearInterval(interval);
                return;
            }
            
            const days = Math.floor(diff / (1000 * 60 * 60 * 24));
            const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
            const mins = Math.floor((diff / (1000 * 60)) % 60);
            
            if (days > 0) {
                badge.textContent = `${days}d ${hours}h`;
            } else {
                badge.textContent = `${hours}h ${mins}m`;
            }
        };
        
        update();
        interval = setInterval(update, 60000);
    });
}

// Event Form
const eventForm = document.querySelector('.event-form');
if (eventForm) {
    eventForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const user = JSON.parse(localStorage.getItem('user'));
        if (!user || user.role !== 'admin') {
            showNotification('Only admins can create events!', 'error');
            return;
        }
        
        const newEvent = {
            id: Date.now(),
            name: document.getElementById('eventName').value,
            type: document.getElementById('eventType').value,
            date: document.getElementById('eventDate').value,
            time: document.getElementById('eventTime').value,
            location: document.getElementById('eventLocation').value,
            description: document.getElementById('eventDescription').value,
            attendees: [],
            createdBy: user.id,
            createdAt: new Date().toISOString()
        };
        
        events.push(newEvent);
        saveEvents();
        eventForm.reset();
        showNotification('Event created successfully!', 'success');
        displayEvents();
    });
}

// Auth UI
const authForm = document.getElementById('auth-form');
const authModal = document.getElementById('auth-modal');
const authBtn = document.getElementById('login-btn');
const userBadge = document.getElementById('user-badge');

if (authBtn && authModal) {
    authBtn.addEventListener('click', () => {
        document.getElementById('auth-name').value = '';
        document.getElementById('auth-email').value = '';
        document.getElementById('auth-role').value = 'student';
        authModal.classList.add('open');
        authModal.setAttribute('aria-hidden', 'false');
    });
}

if (authForm) {
    authForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const name = document.getElementById('auth-name').value.trim();
        const email = document.getElementById('auth-email').value.trim();
        const role = document.getElementById('auth-role').value;
        
        if (!email || !name) {
            showNotification('Please provide name and email', 'error');
            return;
        }
        
        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            showNotification('Please enter a valid email', 'error');
            return;
        }
        
        const user = { id: 'u_' + Date.now(), name, email, role, loginTime: new Date().toISOString() };
        localStorage.setItem('user', JSON.stringify(user));
        
        showNotification(`Welcome, ${name}! (${role.toUpperCase()})`, 'success');
        authModal.classList.remove('open');
        authModal.setAttribute('aria-hidden', 'true');
        authForm.reset();
        updateUIForUser();
    });
}

function updateUIForUser() {
    const user = JSON.parse(localStorage.getItem('user'));
    const loginBtn = document.getElementById('login-btn');
    const logoutBtn = document.getElementById('logout-btn');
    const navAdmin = document.getElementById('nav-admin');
    const userBadge = document.getElementById('user-badge');
    const createSection = document.getElementById('create');
    
    if (!user) {
        // Not logged in
        if (loginBtn) loginBtn.style.display = 'inline-block';
        if (logoutBtn) logoutBtn.style.display = 'none';
        if (navAdmin) navAdmin.style.display = 'none';
        if (createSection) createSection.style.display = 'none';
        if (userBadge) userBadge.textContent = 'Not logged in';
        if (userBadge) userBadge.style.color = 'var(--text-secondary)';
        return;
    }
    
    // Logged in
    if (loginBtn) loginBtn.style.display = 'none';
    if (logoutBtn) logoutBtn.style.display = 'inline-block';
    if (userBadge) {
        userBadge.textContent = `${user.name} (${user.role.toUpperCase()})`;
        userBadge.style.color = user.role === 'admin' ? '#ef4444' : '#10b981';
    }
    
    // Control features based on role
    if (user.role === 'admin') {
        // Admin: Can create events and access admin panel
        if (createSection) {
            createSection.style.display = 'block';
            createSection.classList.add('visible');
        }
        if (navAdmin) {
            navAdmin.style.display = 'inline-block';
            navAdmin.classList.add('visible');
        }
    } else if (user.role === 'student') {
        // Student: CANNOT create events, NO admin panel access
        if (createSection) {
            createSection.style.display = 'none';
            createSection.classList.remove('visible');
        }
        if (navAdmin) {
            navAdmin.style.display = 'none';
            navAdmin.classList.remove('visible');
        }
    }
}

function logout() {
    const user = JSON.parse(localStorage.getItem('user'));
    const userName = user?.name || 'User';
    localStorage.removeItem('user');
    localStorage.removeItem('selectedRole');
    currentUserRole = null;
    
    showNotification(`${userName} logged out successfully!`, 'info');
    updateUIForUser();
    
    // Hide profile/admin sections if visible
    const profileSection = document.getElementById('profile');
    const adminSection = document.getElementById('admin');
    const eventsSection = document.getElementById('events-section');
    
    if (profileSection) profileSection.style.display = 'none';
    if (adminSection) adminSection.style.display = 'none';
    if (eventsSection) eventsSection.style.display = 'block';
    
    // Show role selector again
    const roleSelector = document.getElementById('role-selector');
    if (roleSelector) {
        roleSelector.classList.add('open');
        roleSelector.setAttribute('aria-hidden', 'false');
    }
}

// Student Registration Form
const registrationForm = document.getElementById('registration-form');
const registrationModal = document.getElementById('registration-modal');

if (registrationForm) {
    registrationForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const eventId = Number(document.getElementById('registration-event-id').value);
        const fullName = document.getElementById('reg-full-name').value.trim();
        const rollNumber = document.getElementById('reg-roll-number').value.trim();
        const department = document.getElementById('reg-department').value;
        const phone = document.getElementById('reg-phone').value.trim();
        const email = document.getElementById('reg-email').value.trim();
        const year = document.getElementById('reg-year').value;
        const interest = document.getElementById('reg-interest').value.trim();
        
        // Validation
        if (!fullName || !rollNumber || !department || !phone || !email || !year) {
            showNotification('Please fill in all required fields', 'error');
            return;
        }
        
        if (!/^[0-9]{10}$/.test(phone)) {
            showNotification('Please enter a valid 10-digit phone number', 'error');
            return;
        }
        
        // Store registration details
        const registrationKey = `event_${eventId}`;
        registrationDetails[registrationKey] = {
            eventId,
            fullName,
            rollNumber,
            department,
            phone,
            email,
            year,
            interest,
            registrationTime: new Date().toISOString()
        };
        
        saveRegistrationDetails();
        
        // Add attendee to event
        const event = events.find(e => e.id === eventId);
        if (event) {
            const userId = getUserId();
            if (!event.attendees.includes(userId)) {
                event.attendees.push(userId);
                saveEvents();
            }
        }
        
        showNotification(`Successfully registered for the event! Confirmation email will be sent to ${email}`, 'success');
        registrationModal.classList.remove('open');
        registrationModal.setAttribute('aria-hidden', 'true');
        registrationForm.reset();
        displayEvents();
    });
}

// Cancel registration
const cancelRegistrationBtn = document.getElementById('cancel-registration');
if (cancelRegistrationBtn) {
    cancelRegistrationBtn.addEventListener('click', () => {
        registrationModal.classList.remove('open');
        registrationModal.setAttribute('aria-hidden', 'true');
        registrationForm.reset();
    });
}

// Feedback
const feedbackForm = document.getElementById('feedback-form');
const feedbackModal = document.getElementById('feedback-modal');

if (feedbackForm) {
    feedbackForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const eventId = Number(document.getElementById('feedback-event-id').value);
        const text = document.getElementById('feedback-text').value.trim();
        
        if (!text) {
            showNotification('Please write feedback', 'error');
            return;
        }
        
        feedbacks.push({ id: Date.now(), eventId, text });
        localStorage.setItem('feedbacks', JSON.stringify(feedbacks));
        
        showNotification('Thanks for your feedback!', 'success');
        feedbackModal.classList.remove('open');
        feedbackModal.setAttribute('aria-hidden', 'true');
        feedbackForm.reset();
    });
}

// Profile
const profileSection = document.getElementById('profile');
const profileContent = document.getElementById('profile-content');

function renderProfile() {
    const user = JSON.parse(localStorage.getItem('user'));
    if (!profileContent) return;
    
    if (!user) {
        profileContent.innerHTML = '<p>Please login to view your profile.</p>';
        return;
    }
    
    const userId = getUserId();
    const registered = events.filter(evt => evt.attendees.includes(userId));
    const loginTime = new Date(user.loginTime);
    
    profileContent.innerHTML = `
        <div class="user-profile-card">
            <div class="profile-header">
                <h3>${escapeHtml(user.name)}</h3>
                <span class="role-badge role-${user.role}">${user.role.toUpperCase()}</span>
            </div>
            <div class="profile-info">
                <p><strong>Email:</strong> ${escapeHtml(user.email)}</p>
                <p><strong>Member ID:</strong> ${escapeHtml(user.id)}</p>
                <p><strong>Logged in:</strong> ${loginTime.toLocaleDateString()} at ${loginTime.toLocaleTimeString()}</p>
                <p><strong>Registered Events:</strong> ${registered.length}</p>
            </div>
        </div>
        <h4>Your Registered Events</h4>
        <div class="profile-events">
            ${registered.length ? registered.map(r => `
                <div class="profile-event-card">
                    <div class="event-info">
                        <h5>${escapeHtml(r.name)}</h5>
                        <p><i class="fas fa-calendar"></i> ${formatDate(r.date)}</p>
                        <p><i class="fas fa-clock"></i> ${formatTime(r.time)}</p>
                        <p><i class="fas fa-map-marker-alt"></i> ${escapeHtml(r.location)}</p>
                    </div>
                </div>
            `).join('') : '<p class="no-events">No registered events yet. Browse and register for events!</p>'}
        </div>
    `;
}

// Admin
const adminContent = document.getElementById('admin-content');

function renderAdmin() {
    const user = JSON.parse(localStorage.getItem('user'));
    if (!adminContent) return;
    
    if (!user || user.role !== 'admin') {
        adminContent.innerHTML = '<p>Admin access required.</p>';
        return;
    }
    
    // Events Management
    adminContent.innerHTML = `
        <div class="admin-section">
            <h3>Events Management</h3>
            <table class="admin-table">
                <thead><tr><th>Event</th><th>Date</th><th>Type</th><th>Attendees</th><th>Feedbacks</th><th>Actions</th></tr></thead>
                <tbody>
                    ${events.map(evt => {
                        const eventFeedbacks = feedbacks.filter(f => f.eventId === evt.id);
                        return `<tr>
                            <td>${escapeHtml(evt.name)}</td>
                            <td>${formatDate(evt.date)}</td>
                            <td>${escapeHtml(evt.type)}</td>
                            <td>${evt.attendees.length}</td>
                            <td>${eventFeedbacks.length}</td>
                            <td class="admin-actions">
                                <button class="btn-link" data-feedback="${evt.id}">View</button>
                                <button class="btn-link" data-delete="${evt.id}">Delete</button>
                            </td>
                        </tr>`;
                    }).join('')}
                </tbody>
            </table>
        </div>
        
        <div class="admin-section">
            <h3>All Feedbacks</h3>
            <table class="admin-table">
                <thead><tr><th>Event</th><th>Feedback</th><th>Date</th></tr></thead>
                <tbody>
                    ${feedbacks.length ? feedbacks.map(fb => {
                        const evt = events.find(e => e.id === fb.eventId);
                        return `<tr>
                            <td>${evt ? escapeHtml(evt.name) : 'Unknown Event'}</td>
                            <td>${escapeHtml(fb.text)}</td>
                            <td>${new Date(fb.id).toLocaleDateString()}</td>
                        </tr>`;
                    }).join('') : '<tr><td colspan="3">No feedbacks yet</td></tr>'}
                </tbody>
            </table>
        </div>
        
        <div class="admin-section">
            <h3>Utilities</h3>
            <button class="btn btn-sm" id="clear-completed-btn">Clear Completed Events</button>
            <button class="btn btn-sm" id="clear-notifications-btn" style="margin-left: 0.5rem;">Clear Notifications</button>
        </div>
    `;
    
    // Event deletion
    adminContent.querySelectorAll('[data-delete]').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = Number(btn.getAttribute('data-delete'));
            events = events.filter(e => e.id !== id);
            saveEvents();
            renderAdmin();
            displayEvents();
            showNotification('Event deleted', 'success');
        });
    });
    
    // View feedbacks
    adminContent.querySelectorAll('[data-feedback]').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = Number(btn.getAttribute('data-feedback'));
            const evt = events.find(e => e.id === id);
            const eventFeedbacks = feedbacks.filter(f => f.eventId === id);
            
            alert(`Feedbacks for "${evt.name}":\n\n${eventFeedbacks.map(f => f.text).join('\n---\n') || 'No feedbacks'}`);
        });
    });
    
    // Clear completed events
    const clearCompletedBtn = document.getElementById('clear-completed-btn');
    if (clearCompletedBtn) {
        clearCompletedBtn.addEventListener('click', () => {
            deleteCompletedEvents();
            renderAdmin();
            displayEvents();
        });
    }
    
    // Clear old notifications
    const clearNotifBtn = document.getElementById('clear-notifications-btn');
    if (clearNotifBtn) {
        clearNotifBtn.addEventListener('click', () => {
            notifications = [];
            localStorage.removeItem('notifications');
            showNotification('Notifications cleared', 'info');
            renderAdmin();
        });
    }
}

// Event Listeners
const searchInput = document.querySelector('.search-box input');
if (searchInput) {
    searchInput.addEventListener('input', filterEvents);
}

const categorySelect = document.querySelector('select[name="category"]');
if (categorySelect) {
    categorySelect.addEventListener('change', filterEvents);
}

const sortSelect = document.querySelector('select[name="sort"]');
if (sortSelect) {
    sortSelect.addEventListener('change', () => {
        sortAndDisplay(sortSelect.value);
    });
}

// Logout button
const logoutBtn = document.getElementById('logout-btn');
if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        logout();
    });
}

// Role selector buttons
const selectStudentBtn = document.getElementById('select-student');
const selectAdminBtn = document.getElementById('select-admin');

if (selectStudentBtn) {
    selectStudentBtn.addEventListener('click', () => selectRole('student'));
}

if (selectAdminBtn) {
    selectAdminBtn.addEventListener('click', () => selectRole('admin'));
}

// Close role selector overlay
document.addEventListener('click', (e) => {
    const roleSelector = document.getElementById('role-selector');
    if (e.target && e.target === roleSelector && !e.target.closest('.modal-body')) {
        // Don't close on overlay click during initial selection
    }
});

// Dark mode toggle
const darkToggle = document.getElementById('dark-toggle');
if (darkToggle) {
    darkToggle.addEventListener('click', () => {
        document.body.classList.toggle('dark');
        localStorage.setItem('dark', document.body.classList.contains('dark'));
    });
    
    if (localStorage.getItem('dark') === 'true') {
        document.body.classList.add('dark');
    }
}

// Mobile menu
const menuToggle = document.querySelector('.menu-toggle');
const navLinks = document.querySelector('.nav-links');
if (menuToggle && navLinks) {
    menuToggle.addEventListener('click', () => {
        navLinks.classList.toggle('active');
    });
}

// Profile/Admin nav
const navProfile = document.getElementById('nav-profile');
const navAdmin = document.getElementById('nav-admin');

if (navProfile) {
    navProfile.addEventListener('click', (e) => {
        e.preventDefault();
        document.querySelectorAll('.tab-content').forEach(tc => tc.style.display = 'none');
        profileSection.style.display = 'block';
        renderProfile();
    });
}

if (navAdmin) {
    navAdmin.addEventListener('click', (e) => {
        e.preventDefault();
        document.querySelectorAll('.tab-content').forEach(tc => tc.style.display = 'none');
        document.getElementById('admin').style.display = 'block';
        renderAdmin();
    });
}

// Feedback button
const feedbackBtn = document.getElementById('feedback-btn');
if (feedbackBtn) {
    feedbackBtn.addEventListener('click', () => {
        feedbackModal.classList.add('open');
        feedbackModal.setAttribute('aria-hidden', 'false');
    });
}

// Initialize
loadEvents();
displayEvents();
updateUIForUser();
initializeRoleSelector();

// Sample events if empty
if (events.length === 0) {
    events = [
        {
            id: 1,
            name: "Welcome Week Orientation",
            type: "academic",
            date: "2025-11-01",
            time: "09:00",
            location: "Main Auditorium",
            description: "Welcome session for new students with campus tour and department introductions.",
            attendees: []
        },
        {
            id: 2,
            name: "Annual Cultural Festival",
            type: "cultural",
            date: "2025-11-15",
            time: "17:00",
            location: "University Amphitheater",
            description: "Celebrate diversity with performances, food, and cultural exhibitions.",
            attendees: []
        },
        {
            id: 3,
            name: "Hackathon 2025",
            type: "technical",
            date: "2025-11-30",
            time: "10:00",
            location: "Engineering Building",
            description: "24-hour coding competition with amazing prizes and networking opportunities.",
            attendees: []
        }
    ];
    saveEvents();
    displayEvents();
}
