// --- Simulated Admin Login Logic ---
const loginForm = document.getElementById('admin-login-form');
const loginErrorMessage = document.getElementById('login-error-message');

// NOTE: Hardcoded admin credentials and API Key are used here for simulation.
// In a production environment, these must be securely managed (e.g., environment variables, secure storage).
const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = 'password';
const ADMIN_API_KEY = 'supersecretadminapikey123'; // Must match the one in main.py

const API_BASE_URL = 'http://127.0.0.1:8000'; // Backend API URL

if (loginForm) { // If we are on the login page
    loginForm.addEventListener('submit', async (event) => { // Changed to async
        event.preventDefault();
        const usernameInput = document.getElementById('admin-username');
        const passwordInput = document.getElementById('admin-password');

        const enteredUsername = usernameInput.value;
        const enteredPassword = passwordInput.value;

        // Simulate backend login check (a real backend would verify credentials)
        if (enteredUsername === ADMIN_USERNAME && enteredPassword === ADMIN_PASSWORD) {
            localStorage.setItem('adminLoggedIn', 'true');
            localStorage.setItem('adminApiKey', ADMIN_API_KEY); // Store API key for subsequent requests
            loginErrorMessage.textContent = '';
            window.location.href = 'admin-dashboard.html'; // Redirect to dashboard
        } else {
            loginErrorMessage.textContent = 'Invalid username or password.';
            passwordInput.value = '';
        }
    });
}

// --- Admin Dashboard Logic ---
const adminDashboardContainer = document.querySelector('.admin-dashboard-container');

if (adminDashboardContainer) {
    // Redirect to login if not logged in
    if (localStorage.getItem('adminLoggedIn') !== 'true') {
        window.location.href = 'admin-login.html';
    }

    // --- DOM Elements ---
    const logoutBtn = document.querySelector('.logout-btn');
    const newAnnouncementForm = document.getElementById('admin-form');
    const pendingSubmissionsList = document.getElementById('pending-submissions-list');
    const adminDashboardAnnouncementsFeed = document.getElementById('manage-announcements-list'); // To list all announcements in dashboard

    // --- State Variables ---
    let currentAnnouncements = { // To hold announcements fetched from backend
        all: [],
        pending: [],
        approved: [],
        denied: []
    };
    let editingAnnouncementId = null; // For direct admin announcements

    // --- Initialization ---
    const initializeDashboard = async () => {
        await loadAllAnnouncements(); // Fetch all announcements from backend
        renderAdminDashboard();
        // On admin dashboard, we might also want to render approved announcements to see them
        // But for now, let's focus on managing pending ones and posting new ones.
    };

    // --- Backend API Interaction ---
    const apiFetch = async (endpoint, options = {}) => {
        const token = localStorage.getItem('adminApiKey');
        if (!token) {
            throw new Error("Admin API key not found. Please log in again.");
        }
        const headers = {
            ...options.headers,
            'X-API-Key': token,
            'Content-Type': 'application/json'
        };
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers: headers
        });

        if (!response.ok) {
            let errorData;
            try {
                errorData = await response.json();
            } catch (e) {
                errorData = { detail: "An unexpected error occurred." };
            }
            throw new Error(errorData.detail || `HTTP error! status: ${response.status}`);
        }
        return response.json();
    };

    const loadAllAnnouncements = async () => {
        try {
            const fetchedAnnouncements = await apiFetch("/announcements");
            currentAnnouncements = {
                all: fetchedAnnouncements,
                pending: fetchedAnnouncements.filter(ann => ann.status === 'pending'),
                approved: fetchedAnnouncements.filter(ann => ann.status === 'approved'),
                denied: fetchedAnnouncements.filter(ann => ann.status === 'denied')
            };
        } catch (error) {
            console.error("Error fetching announcements:", error);
            alert(`Failed to load announcements: ${error.message}`);
            if (error.message.includes("401") || error.message.includes("Unauthorized")) {
                localStorage.removeItem('adminLoggedIn');
                localStorage.removeItem('adminApiKey');
                window.location.href = 'admin-login.html';
            }
        }
    };

    // --- Rendering Functions ---
    const renderAnnouncementCard = (announcement) => { // Reused for direct admin posting on admin dashboard
        const postedDate = new Date(announcement.timestamp);
        const formattedDate = postedDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

        const cardHTML = `
            <div class="announcement-card slide-up-on-scroll" data-id="${announcement.id}">
                <div class="card-header">
                    <span class="category-badge ${announcement.category.toLowerCase()}">${announcement.category}</span>
                    <button class="share-btn" data-title="${announcement.title}" data-url="${window.location.href}">Share</button>
                </div>
                <div class="card-body">
                    <h3>${announcement.title}</h3>
                    <p>${announcement.content}</p>
                </div>
                <div class="card-footer">
                    <small>Posted: ${formattedDate}</small>
                </div>
            </div>
        `;
        return cardHTML;
    };

    const renderSubmissionItem = (submission) => {
        const postedDate = new Date(submission.timestamp);
        const formattedDate = postedDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

        return `
            <div class="pending-submission-item" data-id="${submission.id}">
                <div class="submission-info">
                    <h4>${submission.title}</h4>
                    <p>${submission.category} - Submitted: ${formattedDate}</p>
                </div>
                <div class="submission-actions">
                    <button class="btn-action btn-edit" data-id="${submission.id}">Approve</button>
                    <button class="btn-action btn-delete" data-id="${submission.id}">Deny</button>
                </div>
            </div>
        `;
    };

    const renderAdminDashboard = () => {
        // Render pending submissions
        pendingSubmissionsList.innerHTML = '';
        if (currentAnnouncements.pending.length === 0) {
            pendingSubmissionsList.innerHTML = '<p class="no-pending-submissions">No pending submissions.</p>';
        } else {
            currentAnnouncements.pending.forEach(sub => {
                pendingSubmissionsList.insertAdjacentHTML('beforeend', renderSubmissionItem(sub));
            });
            attachSubmissionActionListeners();
        }
        // Note: We could also re-render the main announcement feed here if it were on the dashboard
        // but it's currently only on index.html.
    };

    // --- Event Handlers ---
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('adminLoggedIn');
            localStorage.removeItem('adminApiKey');
            window.location.href = 'admin-login.html';
        });
    }

    // Handle new announcement posting (by admin directly)
    if (newAnnouncementForm) {
        newAnnouncementForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            const titleInput = document.getElementById('post-title');
            const categoryInput = document.getElementById('post-category');
            const contentInput = document.getElementById('post-content');

            const title = titleInput.value.trim();
            const category = categoryInput.value;
            const content = contentInput.value.trim();

            if (!title || !category || !content) {
                alert('Please fill in all fields.');
                return;
            }

            const announcementData = {
                title: title,
                category: category,
                content: content,
                status: 'approved' // Admin-posted are directly approved
            };

            try {
                let response;
                if (editingAnnouncementId) { // Update existing announcement
                    // For updates, we'll assume a PUT or PATCH to the specific announcement endpoint
                    // The backend would need an endpoint like /announcements/{announcement_id} for PUT/PATCH
                    // For simplicity here, let's assume we are only creating, or you'd implement PUT/PATCH on backend.
                    // For now, we'll focus on creation via POST to /announcements
                    alert("Editing functionality for direct admin posts is not yet fully implemented in this example.");
                    return; // Exit if editing is attempted without backend support for PUT/PATCH
                } else { // Create new announcement
                    response = await apiFetch('/announcements', {
                        method: 'POST',
                        body: JSON.stringify(announcementData)
                    });
                    alert('Announcement posted successfully!');
                }

                // Refresh data and UI
                await loadAllAnnouncements();
                renderAdminDashboard();
                // If announcements are also shown on admin dashboard, refresh that too.
                // If the main site's announcements are shown here, refresh them:
                // document.dispatchEvent(new CustomEvent('refreshMainSiteAnnouncements')); // Example of custom event

                newAnnouncementForm.reset();
                editingAnnouncementId = null; // Reset editing state
                newAnnouncementForm.querySelector('button[type="submit"]').textContent = 'Post Announcement'; // Reset button text
            } catch (error) {
                console.error("Error saving announcement:", error);
                alert(`Operation failed: ${error.message}`);
            }
        });
    }

    const attachSubmissionActionListeners = () => {
        document.querySelectorAll('.pending-submission-item .btn-edit').forEach(button => {
            button.addEventListener('click', handleApproveClick);
        });
        document.querySelectorAll('.pending-submission-item .btn-delete').forEach(button => {
            button.addEventListener('click', handleDenyClick);
        });
    };

    const handleApproveClick = async (event) => {
        const id = parseInt(event.target.getAttribute('data-id'));
        try {
            // Use the PATCH endpoint to update status
            await apiFetch(`/announcements/${id}/status?new_status=approved`, { method: 'PATCH' });
            await loadAllAnnouncements(); // Refresh data from backend
            renderAdminDashboard(); // Re-render pending list
            // Potentially trigger a refresh of the main site's announcements too
            // document.dispatchEvent(new CustomEvent('refreshMainSiteAnnouncements'));
            alert('Submission approved and posted!');
        } catch (error) {
            console.error(`Error approving submission ${id}:`, error);
            alert(`Approval failed: ${error.message}`);
        }
    };

    const handleDenyClick = async (event) => {
        const id = parseInt(event.target.getAttribute('data-id'));
        if (confirm('Are you sure you want to deny this submission?')) {
            try {
                await apiFetch(`/announcements/${id}/status?new_status=denied`, { method: 'PATCH' });
                await loadAllAnnouncements(); // Refresh data
                renderAdminDashboard();
                alert('Submission denied.');
            } catch (error) {
                console.error(`Error denying submission ${id}:`, error);
                alert(`Denial failed: ${error.message}`);
            }
        }
    };

    // --- Initialize ---
    initializeDashboard();
});
