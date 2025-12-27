// Initialize AOS (Animate On Scroll)
if (window.AOS) {
    AOS.init({
        duration: 600,
        easing: 'ease-out-cubic',
        once: true,
        offset: 100
    });
}

// Enhanced animations with GSAP
const animateOnLoad = () => {
    // Use fromTo for header to ensure explicit start/end states (reduces flicker)
    if (window.gsap) {
        gsap.fromTo('.header', { opacity: 0, y: -30 }, { opacity: 1, y: 0, duration: 0.8, ease: 'power2.out' });

        // Stagger quick test buttons
        gsap.from('.quick-test-btn', {
            opacity: 0,
            y: 20,
            duration: 0.6,
            stagger: 0.1,
            ease: 'back.out',
            delay: 0.4
        });

        // Animate main content
        gsap.from('.card', {
            opacity: 0,
            y: 30,
            duration: 0.8,
            stagger: 0.15,
            ease: 'power2.out',
            delay: 0.2
        });

        // Animate sidebar
        gsap.from('.sidebar', {
            opacity: 0,
            x: 30,
            duration: 0.8,
            ease: 'power2.out',
            delay: 0.3
        });
    }
};

// Run animations when page loads — wait for fonts/layout to settle to avoid FOUC/flicker
window.addEventListener('load', () => {
    const run = () => setTimeout(animateOnLoad, 120);
    if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(run).catch(run);
    } else {
        run();
    }
});

// Animate result cards when they appear
const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting && entry.target.classList.contains('result-card')) {
            if (window.gsap) {
                gsap.from(entry.target, {
                    opacity: 0,
                    y: 20,
                    duration: 0.5,
                    ease: 'power2.out'
                });
            }
            observer.unobserve(entry.target);
        }
    });
}, observerOptions);

// Observe result cards
document.addEventListener('DOMContentLoaded', () => {
    const resultCards = document.querySelectorAll('.result-card');
    resultCards.forEach(card => observer.observe(card));
});

// Pulse animation for status icons
const createPulseAnimation = (element) => {
    if (element && window.gsap) {
        gsap.to(element, {
            scale: 1.1,
            duration: 0.5,
            yoyo: true,
            repeat: -1,
            ease: 'sine.inOut'
        });
    }
};

// Smooth scrolling for buttons (requires gsap/ScrollTo plugin if used heavily)
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target && window.gsap) {
            gsap.to(window, {
                scrollTo: target,
                duration: 0.8,
                ease: 'power2.inOut'
            });
        } else if (target) {
            target.scrollIntoView({ behavior: 'smooth' });
        }
    });
});

// Add hover animations to interactive elements
const interactiveElements = document.querySelectorAll('.card, .history-item, .result-card');
interactiveElements.forEach(el => {
    el.addEventListener('mouseenter', () => {
        if (window.gsap) {
            gsap.to(el, {
                duration: 0.3,
                boxShadow: 'var(--shadow-lg)',
                ease: 'power2.out'
            });
        }
    });
});
