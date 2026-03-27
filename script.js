document.addEventListener('DOMContentLoaded', () => {
    // --- Preloader Logic ---
    const preloader = document.getElementById('preloader');

    const hidePreloader = () => {
        if (preloader) {
            preloader.classList.add('hidden');
            preloader.addEventListener('transitionend', () => {
                preloader.remove();
            }, { once: true });
        }
    };

    if (preloader) {
        preloader.classList.remove('hidden');
    }
    setTimeout(hidePreloader, 1500); // Show preloader for 1.5 seconds

    // --- Mobile Menu Toggle ---
    const mobileMenuToggle = document.getElementById('mobile-menu-toggle');
    const navbar = document.querySelector('.navbar');
    
    if (mobileMenuToggle && navbar) {
        mobileMenuToggle.addEventListener('click', () => {
            const isExpanded = mobileMenuToggle.getAttribute('aria-expanded') === 'true';
            
            // Toggle the aria-expanded attribute
            mobileMenuToggle.setAttribute('aria-expanded', !isExpanded);
            
            // Toggle the mobile-open class on navbar
            navbar.classList.toggle('mobile-open');
            
            // Toggle icon between bars and times
            const icon = mobileMenuToggle.querySelector('i');
            if (navbar.classList.contains('mobile-open')) {
                icon.classList.remove('fa-bars');
                icon.classList.add('fa-times');
            } else {
                icon.classList.remove('fa-times');
                icon.classList.add('fa-bars');
            }
        });
    }

    // --- General Setup (Main Site) ---
    const enableNotificationsBtn = document.getElementById('enable-notifications-btn');
    const currentDayElement = document.querySelector('.current-date');
    const announcementFeed = document.getElementById('announcement-feed');
    const noApprovedAnnouncementsMsg = document.getElementById('no-approved-announcements-msg');
    const userSubmissionModal = document.getElementById('user-submission-modal');
    const userSubmissionForm = document.getElementById('user-submission-form');
    const closeUserSubmissionModalBtn = userSubmissionModal ? userSubmissionModal.querySelector('.close-btn') : null;

    const API_BASE_URL = 'http://127.0.0.1:8000'; // Backend API URL - Make sure this matches your backend's address

    // --- Date Display ---
    const today = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    if (currentDayElement) {
        currentDayElement.textContent = today.toLocaleDateString(undefined, options);
    }

    // --- Fetching Approved Announcements ---
    const displayAnnouncements = (announcements) => {
        if (!announcementFeed) return;

        announcementFeed.innerHTML = ''; // Clear existing feed
        if (announcements.length === 0) {
            if (noApprovedAnnouncementsMsg) {
                noApprovedAnnouncementsMsg.style.display = 'block';
            }
        } else {
            if (noApprovedAnnouncementsMsg) {
                noApprovedAnnouncementsMsg.style.display = 'none';
            }
            announcements.forEach(ann => {
                announcementFeed.insertAdjacentHTML('afterbegin', renderAnnouncementCard(ann));
            });
            observeScrollElements(); // Observe elements after initial render
        }
    };

    const loadApprovedAnnouncements = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/announcements/approved`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const announcements = await response.json();
            displayAnnouncements(announcements);
        } catch (error) {
            console.error("Error fetching approved announcements:", error);
            if (announcementFeed) {
                announcementFeed.innerHTML = '<p class="error-message">Could not load announcements. Please check the backend server or try again later.</p>';
            }
        }
    };

    // --- Rendering Functions ---
    const renderAnnouncementCard = (announcement) => {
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

    // --- Intersection Observer for Scroll Animations ---
    const observerOptions = {
        root: null,
        rootMargin: '0px',
        threshold: 0.1
    };

    const observer = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);

    const observeScrollElements = () => {
        document.querySelectorAll('.slide-up-on-scroll').forEach(item => {
            observer.observe(item);
        });
    };

    // --- User Submission Form Handling ---
    if (userSubmissionForm && userSubmissionModal) {
        userSubmissionForm.addEventListener('submit', async (event) => {
            event.preventDefault();

            const titleInput = document.getElementById('submission-title');
            const categoryInput = document.getElementById('submission-category');
            const contentInput = document.getElementById('submission-content');

            const title = titleInput.value.trim();
            const category = categoryInput.value;
            const content = contentInput.value.trim();

            if (!title || !category || !content) {
                alert('Please fill in all fields.');
                return;
            }

            const newSubmission = {
                title: title,
                category: category,
                content: content,
                // Backend will add timestamp and set status to 'pending'
            };

            try {
                const response = await fetch(`${API_BASE_URL}/announcements/submit`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(newSubmission),
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.detail || `HTTP error! status: ${response.status}`);
                }

                // Backend returns the created announcement object
                // const result = await response.json(); 

                alert('Your submission has been sent for review! It will appear on the site once approved.');
                userSubmissionForm.reset();
                userSubmissionModal.style.display = 'none';
            } catch (error) {
                console.error("Error submitting announcement:", error);
                alert(`Submission failed: ${error.message}`);
            }
        });

        // Modal close functionality
        if (closeUserSubmissionModalBtn) {
            closeUserSubmissionModalBtn.addEventListener('click', () => {
                userSubmissionModal.style.display = 'none';
                userSubmissionForm.reset();
            });
        }
        window.addEventListener('click', (event) => {
            if (event.target === userSubmissionModal) {
                userSubmissionModal.style.display = 'none';
                userSubmissionForm.reset();
            }
        });

        // Trigger for the user submission modal (e.g., a button in the connect section)
        const submitAnnouncementTrigger = document.getElementById('submit-announcement-btn');
        if (submitAnnouncementTrigger) {
            submitAnnouncementTrigger.addEventListener('click', () => {
                userSubmissionModal.style.display = 'block';
            });
        }
    }


    // --- Initialization ---
    loadApprovedAnnouncements();
    // observeScrollElements(); // Called within displayAnnouncements

    // --- Global Event Listeners ---
    document.body.addEventListener('click', (event) => {
        // Share button on main site announcements
        if (event.target.classList.contains('share-btn')) {
            const button = event.target;
            const title = button.getAttribute('data-title');
            const url = button.getAttribute('data-url');

            if (navigator.share) {
                navigator.share({
                    title: title,
                    text: `Check out this announcement: "${title}"`,
                    url: url
                }).then(() => console.log('Successful share'), (error) => console.error('Error sharing:', error));
            } else {
                alert(`Share this: "${title}"
Link: ${url}`);
            }
        }

        // Heart icon micro-interaction
        if (event.target.classList.contains('micro-interaction-btn')) {
            const icon = event.target;
            icon.style.transform = 'scale(1.5)';
            setTimeout(() => {
                icon.style.transform = 'scale(1)';
            }, 200);
        }
    });

    // --- Notification Request ---
    if (enableNotificationsBtn) {
        enableNotificationsBtn.addEventListener('click', () => {
            if ('Notification' in window) {
                Notification.requestPermission().then(permission => {
                    if (permission === 'granted') {
                        console.log('Notification permission granted.');
                        alert('Notifications enabled! You will receive updates.');
                    } else if (permission === 'denied') {
                        console.log('Notification permission denied.');
                        alert('Notification permission denied. You can enable them in your browser settings.');
                    } else {
                        console.log('Notification permission dismissed.');
                        alert('Notification permission not granted.');
                    }
                });
            } else {
                alert('Notifications are not supported in this browser.');
            }
        });
    }

    // --- Smooth Scrolling ---
    document.querySelectorAll('.nav-links a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const targetElement = document.querySelector(this.getAttribute('href'));
            if (targetElement) {
                targetElement.scrollIntoView({ behavior: 'smooth' });
            }
        });
    });
});
