// Sticky reveal navbar on scroll past hero
const stickyNav = document.getElementById('sticky-nav');
const hero = document.querySelector('.hero');

function updateStickyNav() {
  if (!stickyNav || !hero) return;
  const triggerY = hero.offsetHeight * 0.55;
  if (window.scrollY > triggerY) {
    stickyNav.classList.add('visible');
  } else {
    stickyNav.classList.remove('visible');
  }
}

window.addEventListener('scroll', updateStickyNav, { passive: true });
updateStickyNav();

// Pill button click ripple effect
document.querySelectorAll('.btn').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    const rect = btn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const ripple = document.createElement('span');
    ripple.className = 'ripple-span';
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
    ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
    btn.appendChild(ripple);
    setTimeout(() => ripple.remove(), 600);
  });
});

// Scroll-triggered reveal for bento cards and update cards
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.04, rootMargin: '0px 0px -20px 0px' }
);

document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));

// FAQ accordion
document.querySelectorAll('.faq-question').forEach((btn) => {
  btn.addEventListener('click', () => {
    const item = btn.closest('.faq-item');
    const isOpen = item.classList.contains('open');
    document.querySelectorAll('.faq-item.open').forEach((openItem) => {
      openItem.classList.remove('open');
      openItem.querySelector('.faq-question')?.setAttribute('aria-expanded', 'false');
    });
    if (!isOpen) {
      item.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
    }
  });
});

// Typewriter message in floating support bubble
const typewriterEl = document.getElementById('support-typewriter');
const supportBubble = document.getElementById('support-bubble');
const supportAvatarBtn = document.getElementById('support-avatar-btn');
const supportMessage = 'Welcome! Atomic Music by Dhairya Kumar is ready — ad-free, synced lyrics & Material You!';

if (typewriterEl) {
  let idx = 0;
  function typeNext() {
    if (idx <= supportMessage.length) {
      typewriterEl.textContent = supportMessage.slice(0, idx);
      idx += 1;
      setTimeout(typeNext, 28);
    }
  }
  setTimeout(typeNext, 700);
}

if (supportAvatarBtn && supportBubble) {
  supportAvatarBtn.addEventListener('click', () => {
    supportBubble.classList.toggle('hidden');
  });
}

// Keep download links & version label synced with version.json (and use local APK on localhost)
(async function syncVersionManifest() {
  const isLocal = window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
  if (isLocal) {
    document.querySelectorAll('.js-apk-download').forEach((link) => {
      link.setAttribute('href', 'downloads/AtomicMusic-v1.4.11.apk');
      link.setAttribute('download', '');
    });
  }

  try {
    const res = await fetch('version.json', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (data.versionName) {
      const meta = document.getElementById('hero-version-meta');
      if (meta) {
        meta.innerHTML = `v${data.versionName} Universal Build &bull; Android 8.0+ &bull; By Dhairya Kumar`;
      }
      const footerLink = document.getElementById('footer-apk-link');
      if (footerLink) {
        footerLink.textContent = `Download APK (v${data.versionName})`;
      }
    }
    if (!isLocal && data.apkUrl) {
      document.querySelectorAll('.js-apk-download').forEach((link) => {
        link.setAttribute('href', data.apkUrl);
      });
    }
  } catch (_) {
    // Keep static fallback URLs
  }
})();
