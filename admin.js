(() => {
  'use strict';

  const ADMIN_PIN = '0411';
  const ANALYTICS_NS = 'atomic-music-dhairya';
  const REPO = 'dhairyakumar401-arch/Atomic-Music';
  const AUTH_KEY = 'atomic_admin_unlocked';

  const lockScreen = document.getElementById('lock-screen');
  const adminShell = document.getElementById('admin-shell');
  const pinForm = document.getElementById('pin-form');
  const pinInput = document.getElementById('pin-input');
  const pinError = document.getElementById('pin-error');

  const fmtNum = (n) => Number(n || 0).toLocaleString('en-IN');

  async function fetchCounter(key) {
    try {
      const res = await fetch(`https://abacus.jasoncameron.dev/get/${ANALYTICS_NS}/${key}`);
      if (!res.ok) return 0;
      const data = await res.json();
      return Number(data?.value || 0);
    } catch {
      return 0;
    }
  }

  function renderBars(containerId, items) {
    const el = document.getElementById(containerId);
    const maxVal = Math.max(1, ...items.map((i) => i.value));
    el.innerHTML = items
      .map((item) => {
        const pct = Math.round((item.value / maxVal) * 100);
        return `
          <div class="bar-row">
            <div class="bar-top">
              <span>${item.label}</span>
              <strong>${fmtNum(item.value)}</strong>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width: ${pct}%"></div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  async function loadDashboard() {
    const syncEl = document.getElementById('last-sync');
    syncEl.textContent = 'Refreshing...';

    // 1. Live Counter Metrics
    const keys = [
      'site_visits',
      'webapp_visits',
      'visits_android',
      'visits_windows',
      'visits_mac',
      'visits_ios',
      'visits_other',
      'clicks_apk',
      'clicks_win',
      'clicks_mac',
      'clicks_ios_web'
    ];
    const values = {};
    await Promise.all(
      keys.map(async (k) => {
        values[k] = await fetchCounter(k);
      })
    );

    const totalVisits = values.site_visits + values.webapp_visits;
    document.getElementById('kpi-visits').textContent = fmtNum(totalVisits);
    document.getElementById('kpi-visits-sub').textContent =
      `Landing: ${fmtNum(values.site_visits)} • Web App: ${fmtNum(values.webapp_visits)}`;
    document.getElementById('kpi-webapp').textContent = fmtNum(values.webapp_visits);

    renderBars('device-bars', [
      { label: 'Android', value: values.visits_android },
      { label: 'Windows', value: values.visits_windows },
      { label: 'macOS', value: values.visits_mac },
      { label: 'iPhone / iPad', value: values.visits_ios },
      { label: 'Other', value: values.visits_other }
    ]);

    renderBars('click-bars', [
      { label: 'Download APK (Android)', value: values.clicks_apk },
      { label: 'Download Portable (Windows)', value: values.clicks_win },
      { label: 'Download .dmg (macOS)', value: values.clicks_mac },
      { label: 'Launch Web & iOS App', value: values.clicks_ios_web }
    ]);

    // 2. Version Manifest
    try {
      const vRes = await fetch('version.json', { cache: 'no-store' });
      if (vRes.ok) {
        const vData = await vRes.json();
        document.getElementById('kpi-versions').textContent =
          `v${vData.versionName || '—'} / v${vData.desktopVersionName || '—'}`;
        document.getElementById('kpi-versions-sub').textContent =
          `Updated ${vData.releaseDate || 'recently'}`;
      }
    } catch {}

    // 3. GitHub Releases & Download Counts
    try {
      const relRes = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=20`);
      if (relRes.ok) {
        const releases = await relRes.json();
        let totalDownloads = 0;
        const rows = [];
        releases.forEach((rel) => {
          const pubDate = rel.published_at
            ? new Date(rel.published_at).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric'
              })
            : '—';
          (rel.assets || []).forEach((asset) => {
            const dl = Number(asset.download_count || 0);
            totalDownloads += dl;
            const mb = (Number(asset.size || 0) / (1024 * 1024)).toFixed(1);
            rows.push(`
              <tr>
                <td><span class="release-pill">${rel.tag_name}</span></td>
                <td>${asset.name}</td>
                <td>${mb} MB</td>
                <td>${pubDate}</td>
                <td class="num">${fmtNum(dl)}</td>
              </tr>
            `);
          });
        });
        document.getElementById('kpi-downloads').textContent = fmtNum(totalDownloads);
        document.getElementById('release-count-badge').textContent = `${releases.length} Releases`;
        document.getElementById('releases-tbody').innerHTML =
          rows.length > 0
            ? rows.join('')
            : '<tr><td colspan="5" class="loading-cell">No release files found yet.</td></tr>';
      }
    } catch {
      document.getElementById('releases-tbody').innerHTML =
        '<tr><td colspan="5" class="loading-cell">Could not load GitHub release stats.</td></tr>';
    }

    // 4. Recent GitHub Repo Commits
    try {
      const cRes = await fetch(`https://api.github.com/repos/${REPO}/commits?per_page=8`);
      if (cRes.ok) {
        const commits = await cRes.json();
        const listEl = document.getElementById('activity-list');
        listEl.innerHTML = commits
          .map((c) => {
            const msg = (c.commit?.message || '').split('\n')[0];
            const when = c.commit?.author?.date
              ? new Date(c.commit.author.date).toLocaleString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit'
                })
              : '';
            return `
              <li class="activity-item">
                <span class="activity-msg"></span>
                <span class="activity-time">${when}</span>
              </li>
            `;
          })
          .join('');
        const msgNodes = listEl.querySelectorAll('.activity-msg');
        commits.forEach((c, idx) => {
          if (msgNodes[idx]) {
            msgNodes[idx].textContent = (c.commit?.message || '').split('\n')[0];
          }
        });
      }
    } catch {}

    syncEl.textContent = `Updated ${new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit'
    })}`;
  }

  function unlock() {
    lockScreen.classList.add('hidden');
    adminShell.classList.remove('hidden');
    loadDashboard();
  }

  if (localStorage.getItem(AUTH_KEY) === '1') {
    unlock();
  }

  pinForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (pinInput.value.trim() === ADMIN_PIN) {
      localStorage.setItem(AUTH_KEY, '1');
      pinError.classList.add('hidden');
      unlock();
    } else {
      pinError.classList.remove('hidden');
      pinInput.value = '';
      pinInput.focus();
    }
  });

  document.getElementById('refresh-btn').addEventListener('click', loadDashboard);
  document.getElementById('lock-btn').addEventListener('click', () => {
    localStorage.removeItem(AUTH_KEY);
    adminShell.classList.add('hidden');
    lockScreen.classList.remove('hidden');
    pinInput.value = '';
  });
})();
