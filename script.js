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

// Scroll-triggered reveal for bento, update, and desktop cards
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
const supportMessage = 'Welcome! Atomic Music by Dhairya Kumar is ready — Android, macOS & Windows!';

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

// Keep download links & version labels synced with version.json (and use local files on localhost)
(async function syncVersionManifest() {
  const isLocal = window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
  if (isLocal) {
    document.querySelectorAll('.js-apk-download').forEach((link) => {
      link.setAttribute('href', 'downloads/AtomicMusic-v1.4.14.apk');
      link.setAttribute('download', '');
    });
    document.querySelectorAll('.js-macos-download').forEach((link) => {
      link.setAttribute('href', 'downloads/AtomicMusic-1.1.2-macos-arm64.dmg');
      link.setAttribute('download', '');
    });
    document.querySelectorAll('.js-windows-download').forEach((link) => {
      link.setAttribute('href', 'downloads/AtomicMusic-1.1.2-windows-amd64-portable.zip');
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
    if (data.desktopVersionName) {
      const deskCaption = document.getElementById('desktop-version-caption');
      if (deskCaption) {
        deskCaption.innerHTML = `DESKTOP CLIENT &bull; v${data.desktopVersionName}`;
      }
    }
    if (!isLocal) {
      if (data.apkUrl) {
        document.querySelectorAll('.js-apk-download').forEach((link) => {
          link.setAttribute('href', data.apkUrl);
        });
      }
      if (data.macosDmgUrl) {
        document.querySelectorAll('.js-macos-download').forEach((link) => {
          link.setAttribute('href', data.macosDmgUrl);
        });
      }
      if (data.windowsExeUrl) {
        document.querySelectorAll('.js-windows-download').forEach((link) => {
          link.setAttribute('href', data.windowsExeUrl);
        });
      }
    }
  } catch (_) {
    // Keep static fallback URLs
  }

  // Lightweight live visit & download click analytics
  const ANALYTICS_NS = 'atomic-music-dhairya';

  // Ensure silent autoplay starts immediately on Safari / iOS
  const heroVideo = document.getElementById('hero-promo-video');
  if (heroVideo) {
    heroVideo.muted = true;
    heroVideo.play().catch(() => {});
  }
  const hitMetric = (key) => {
    try {
      fetch(`https://abacus.jasoncameron.dev/hit/${ANALYTICS_NS}/${key}`, {
        mode: 'cors',
        keepalive: true
      }).catch(() => {});
    } catch (_) {}
  };

  if (!sessionStorage.getItem('atomic_visit_counted')) {
    sessionStorage.setItem('atomic_visit_counted', '1');
    hitMetric('site_visits');
    const ua = navigator.userAgent || '';
    if (/android/i.test(ua)) hitMetric('visits_android');
    else if (/iphone|ipad|ipod/i.test(ua)) hitMetric('visits_ios');
    else if (/windows/i.test(ua)) hitMetric('visits_windows');
    else if (/macintosh|mac os x/i.test(ua)) hitMetric('visits_mac');
    else hitMetric('visits_other');
  }

  document.querySelectorAll('.js-apk-download').forEach((el) => {
    el.addEventListener('click', () => hitMetric('clicks_apk'));
  });
  document.querySelectorAll('.js-macos-download').forEach((el) => {
    el.addEventListener('click', () => hitMetric('clicks_mac'));
  });
  document.querySelectorAll('.js-windows-download').forEach((el) => {
    el.addEventListener('click', () => hitMetric('clicks_win'));
  });
  ['launch-ios-web-btn', 'open-ios-webapp-btn'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', () => hitMetric('clicks_ios_web'));
  });
})();
