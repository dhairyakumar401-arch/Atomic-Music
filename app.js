(() => {
  'use strict';

  const SAAVN_APIS = [
    'https://saavn.sumit.co/api/search/songs',
    'https://jiosaavn-api-privatecvc2.vercel.app/search/songs'
  ];
  const AUDIUS_API = 'https://discoveryprovider.audius.co/v1/tracks/search';
  const LRCLIB_GET = 'https://lrclib.net/api/get';

  const audio = document.getElementById('audio-player');
  const homeTracksEl = document.getElementById('home-tracks');
  const homeStatusEl = document.getElementById('home-status');
  const homeTitleEl = document.getElementById('home-section-title');
  const searchInput = document.getElementById('search-input');
  const searchClearBtn = document.getElementById('search-clear');
  const searchTracksEl = document.getElementById('search-tracks');
  const searchStatusEl = document.getElementById('search-status');
  const libraryTracksEl = document.getElementById('library-tracks');

  const miniPlayer = document.getElementById('mini-player');
  const miniProgress = document.getElementById('mini-progress');
  const miniArt = document.getElementById('mini-art');
  const miniTitle = document.getElementById('mini-title');
  const miniArtist = document.getElementById('mini-artist');
  const miniPlayBtn = document.getElementById('mini-play-btn');
  const miniLikeBtn = document.getElementById('mini-like-btn');

  const npSheet = document.getElementById('now-playing-sheet');
  const npBackdrop = document.getElementById('np-backdrop');
  const npArt = document.getElementById('np-art');
  const npTitle = document.getElementById('np-title');
  const npArtist = document.getElementById('np-artist');
  const npLikeBtn = document.getElementById('np-like-btn');
  const npPlayBtn = document.getElementById('btn-play');
  const npPrevBtn = document.getElementById('btn-prev');
  const npNextBtn = document.getElementById('btn-next');
  const npShuffleBtn = document.getElementById('btn-shuffle');
  const npRepeatBtn = document.getElementById('btn-repeat');
  const seekSlider = document.getElementById('seek-slider');
  const timeCurrent = document.getElementById('time-current');
  const timeTotal = document.getElementById('time-total');
  const npLyricsToggle = document.getElementById('np-lyrics-toggle');
  const npArtStage = document.getElementById('np-art-stage');
  const npLyricsStage = document.getElementById('np-lyrics-stage');
  const npLyricsContent = document.getElementById('np-lyrics-content');

  let queue = [];
  let currentIndex = -1;
  let isShuffle = false;
  let isRepeat = false;
  let activeLibTab = 'favorites';
  let syncedLyrics = [];
  let lyricsVisible = false;
  let searchTimer = null;

  const decodeEntities = (str) => {
    if (!str) return '';
    const txt = document.createElement('textarea');
    txt.innerHTML = str;
    return txt.value;
  };

  const formatTime = (sec) => {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? '0' : ''}${r}`;
  };

  const loadStored = (key) => {
    try {
      return JSON.parse(localStorage.getItem(key) || '[]');
    } catch {
      return [];
    }
  };

  const saveStored = (key, data) => {
    try {
      localStorage.setItem(key, JSON.stringify(data.slice(0, 80)));
    } catch {}
  };

  let favorites = loadStored('atomic_favorites');
  let recents = loadStored('atomic_recents');

  const isFavorite = (track) => track && favorites.some((f) => f.id === track.id);

  const toggleFavorite = (track) => {
    if (!track) return;
    if (isFavorite(track)) {
      favorites = favorites.filter((f) => f.id !== track.id);
    } else {
      favorites = [track, ...favorites];
    }
    saveStored('atomic_favorites', favorites);
    updateLikeButtons();
    if (activeLibTab === 'favorites') renderLibrary();
  };

  const addRecent = (track) => {
    recents = [track, ...recents.filter((r) => r.id !== track.id)].slice(0, 40);
    saveStored('atomic_recents', recents);
    if (activeLibTab === 'recent') renderLibrary();
  };

  async function searchTracks(query) {
    for (const base of SAAVN_APIS) {
      try {
        const res = await fetch(`${base}?query=${encodeURIComponent(query)}&limit=25`);
        if (!res.ok) continue;
        const json = await res.json();
        const items = json?.data?.results || [];
        const mapped = items
          .map((item) => {
            const urls = item.downloadUrl || [];
            const pickUrl = (u) => u?.url || u?.link || '';
            const bestAudio =
              pickUrl(urls.find((u) => u.quality === '320kbps')) ||
              pickUrl(urls.find((u) => u.quality === '160kbps')) ||
              pickUrl(urls[urls.length - 1]);
            const imgs = item.image || [];
            const bestImg =
              pickUrl(imgs[imgs.length - 1]) || pickUrl(imgs[0]) || 'icon.png';
            const artistStr =
              item.primaryArtists ||
              (Array.isArray(item.artists?.primary)
                ? item.artists.primary.map((a) => a.name).filter(Boolean).join(', ')
                : '') ||
              'Unknown Artist';
            if (!bestAudio) return null;
            return {
              id: `saavn_${item.id}`,
              title: decodeEntities(item.name || 'Unknown Track'),
              artist: decodeEntities(artistStr),
              album: decodeEntities(item.album?.name || ''),
              duration: Number(item.duration || 0),
              artwork: bestImg,
              streamUrl: bestAudio
            };
          })
          .filter(Boolean);
        if (mapped.length > 0) return mapped;
      } catch {}
    }

    // Fallback: Audius Discovery API
    const res = await fetch(`${AUDIUS_API}?query=${encodeURIComponent(query)}&app_name=AtomicMusic`);
    if (!res.ok) throw new Error('Search unavailable');
    const json = await res.json();
    const items = json?.data || [];
    return items.map((t) => ({
      id: `audius_${t.id}`,
      title: t.title || 'Unknown Track',
      artist: t.user?.name || 'Artist',
      album: '',
      duration: Number(t.duration || 0),
      artwork: t.artwork?.['480x480'] || t.artwork?.['150x150'] || 'icon.png',
      streamUrl: `https://discoveryprovider.audius.co/v1/tracks/${t.id}/stream?app_name=AtomicMusic`
    }));
  }

  function renderTrackList(container, tracks) {
    container.innerHTML = '';
    if (!tracks.length) {
      container.innerHTML = '<div class="empty-state">No tracks found. Try another search.</div>';
      return;
    }
    const currentId = queue[currentIndex]?.id;
    tracks.forEach((track, idx) => {
      const el = document.createElement('div');
      el.className = `track-item${track.id === currentId ? ' playing' : ''}`;
      el.innerHTML = `
        <img class="track-art" src="${track.artwork}" alt="" loading="lazy">
        <div class="track-info">
          <div class="track-title"></div>
          <div class="track-artist"></div>
        </div>
        <div class="track-dur">${formatTime(track.duration)}</div>
      `;
      el.querySelector('.track-title').textContent = track.title;
      el.querySelector('.track-artist').textContent = track.artist;
      el.addEventListener('click', () => playFromList(tracks, idx));
      container.appendChild(el);
    });
  }

  function playFromList(list, idx) {
    queue = list.slice();
    playAtIndex(idx);
  }

  function playAtIndex(idx) {
    if (idx < 0 || idx >= queue.length) return;
    currentIndex = idx;
    const track = queue[currentIndex];
    audio.src = track.streamUrl;
    audio.play().catch(() => {});

    miniPlayer.classList.remove('hidden');
    miniArt.src = track.artwork;
    miniTitle.textContent = track.title;
    miniArtist.textContent = track.artist;

    npArt.src = track.artwork;
    npBackdrop.style.backgroundImage = `url("${track.artwork}")`;
    npTitle.textContent = track.title;
    npArtist.textContent = track.artist;

    addRecent(track);
    updateLikeButtons();
    updatePlayButtons();
    updateMediaSession(track);
    loadLyricsForTrack(track);

    // Highlight active track in visible list
    document.querySelectorAll('.track-item.playing').forEach((n) => n.classList.remove('playing'));
  }

  function updatePlayButtons() {
    const icon = audio.paused ? '&#9654;' : '&#10074;&#10074;';
    miniPlayBtn.innerHTML = icon;
    npPlayBtn.innerHTML = icon;
  }

  function updateLikeButtons() {
    const liked = isFavorite(queue[currentIndex]);
    const glyph = liked ? '&#9829;' : '&#9825;';
    miniLikeBtn.innerHTML = glyph;
    npLikeBtn.innerHTML = glyph;
    miniLikeBtn.classList.toggle('active', liked);
    npLikeBtn.classList.toggle('active', liked);
  }

  function updateMediaSession(track) {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.album || 'Atomic Music',
      artwork: [{ src: track.artwork, sizes: '500x500', type: 'image/jpeg' }]
    });
    navigator.mediaSession.setActionHandler('play', () => audio.play());
    navigator.mediaSession.setActionHandler('pause', () => audio.pause());
    navigator.mediaSession.setActionHandler('previoustrack', playPrev);
    navigator.mediaSession.setActionHandler('nexttrack', playNext);
  }

  function playNext() {
    if (!queue.length) return;
    if (isShuffle && queue.length > 1) {
      let next = Math.floor(Math.random() * queue.length);
      if (next === currentIndex) next = (currentIndex + 1) % queue.length;
      playAtIndex(next);
      return;
    }
    const nextIdx = (currentIndex + 1) % queue.length;
    playAtIndex(nextIdx);
  }

  function playPrev() {
    if (!queue.length) return;
    if (audio.currentTime > 4) {
      audio.currentTime = 0;
      return;
    }
    const prevIdx = (currentIndex - 1 + queue.length) % queue.length;
    playAtIndex(prevIdx);
  }

  async function loadLyricsForTrack(track) {
    syncedLyrics = [];
    npLyricsContent.innerHTML = '<p class="lyrics-empty">Searching synced lyrics...</p>';
    try {
      const cleanTitle = track.title.replace(/\s*\(.*?\)\s*/g, '').trim();
      const primaryArtist = track.artist.split(',')[0].trim();
      const res = await fetch(
        `${LRCLIB_GET}?track_name=${encodeURIComponent(cleanTitle)}&artist_name=${encodeURIComponent(primaryArtist)}`
      );
      if (!res.ok) throw new Error('No lyrics');
      const data = await res.json();
      if (data.syncedLyrics) {
        syncedLyrics = parseLRC(data.syncedLyrics);
        renderLyricsLines();
      } else if (data.plainLyrics) {
        npLyricsContent.innerHTML = data.plainLyrics
          .split('\n')
          .map((line) => `<div class="lyric-line">${line || '&nbsp;'}</div>`)
          .join('');
      } else {
        npLyricsContent.innerHTML = '<p class="lyrics-empty">No lyrics available for this track.</p>';
      }
    } catch {
      npLyricsContent.innerHTML = '<p class="lyrics-empty">Lyrics unavailable for this track.</p>';
    }
  }

  function parseLRC(lrc) {
    const out = [];
    lrc.split('\n').forEach((line) => {
      const match = line.match(/^\[(\d{2}):(\d{2}(?:\.\d+)?)\](.*)$/);
      if (match) {
        const time = Number(match[1]) * 60 + Number(match[2]);
        const text = match[3].trim();
        if (text) out.push({ time, text });
      }
    });
    return out;
  }

  function renderLyricsLines() {
    npLyricsContent.innerHTML = '';
    syncedLyrics.forEach((line, idx) => {
      const div = document.createElement('div');
      div.className = 'lyric-line';
      div.dataset.idx = idx;
      div.textContent = line.text;
      div.addEventListener('click', () => {
        audio.currentTime = line.time;
      });
      npLyricsContent.appendChild(div);
    });
  }

  function syncLyricsHighlight(currentTime) {
    if (!syncedLyrics.length || !lyricsVisible) return;
    let activeIdx = -1;
    for (let i = 0; i < syncedLyrics.length; i++) {
      if (currentTime >= syncedLyrics[i].time) activeIdx = i;
      else break;
    }
    const nodes = npLyricsContent.querySelectorAll('.lyric-line');
    nodes.forEach((node, i) => {
      const active = i === activeIdx;
      if (node.classList.contains('active') !== active) {
        node.classList.toggle('active', active);
        if (active) node.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }

  async function loadHomeCategory(query, label) {
    homeTitleEl.textContent = label;
    homeStatusEl.textContent = 'Loading...';
    try {
      const tracks = await searchTracks(query);
      homeStatusEl.textContent = `${tracks.length} tracks`;
      renderTrackList(homeTracksEl, tracks);
    } catch {
      homeStatusEl.textContent = 'Offline';
      homeTracksEl.innerHTML = '<div class="empty-state">Unable to load tracks. Check connection.</div>';
    }
  }

  function renderLibrary() {
    const list = activeLibTab === 'favorites' ? favorites : recents;
    if (!list.length) {
      libraryTracksEl.innerHTML =
        activeLibTab === 'favorites'
          ? '<div class="empty-state">Tap the heart on any song to save it here.</div>'
          : '<div class="empty-state">Songs you play will appear here.</div>';
      return;
    }
    renderTrackList(libraryTracksEl, list);
  }

  // Event Listeners
  document.querySelectorAll('.tab-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-item').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const target = btn.dataset.view;
      document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
      document.getElementById(`view-${target}`).classList.add('active');
      if (target === 'library') renderLibrary();
      if (target === 'search') searchInput.focus();
    });
  });

  document.querySelectorAll('#mood-chips .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#mood-chips .chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      loadHomeCategory(chip.dataset.query, chip.textContent);
    });
  });

  document.querySelectorAll('.lib-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.lib-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      activeLibTab = tab.dataset.lib;
      renderLibrary();
    });
  });

  searchInput.addEventListener('input', () => {
    const q = searchInput.value.trim();
    searchClearBtn.classList.toggle('hidden', !q);
    clearTimeout(searchTimer);
    if (!q) {
      searchTracksEl.innerHTML = '';
      searchStatusEl.textContent = '';
      return;
    }
    searchStatusEl.textContent = 'Searching...';
    searchTimer = setTimeout(async () => {
      try {
        const tracks = await searchTracks(q);
        searchStatusEl.textContent = `${tracks.length} results`;
        renderTrackList(searchTracksEl, tracks);
      } catch {
        searchStatusEl.textContent = 'Error';
      }
    }, 350);
  });

  searchClearBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchClearBtn.classList.add('hidden');
    searchTracksEl.innerHTML = '';
    searchStatusEl.textContent = '';
  });

  const togglePlay = () => {
    if (!audio.src) return;
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  };

  miniPlayBtn.addEventListener('click', togglePlay);
  npPlayBtn.addEventListener('click', togglePlay);
  miniLikeBtn.addEventListener('click', () => toggleFavorite(queue[currentIndex]));
  npLikeBtn.addEventListener('click', () => toggleFavorite(queue[currentIndex]));
  npNextBtn.addEventListener('click', playNext);
  npPrevBtn.addEventListener('click', playPrev);

  npShuffleBtn.addEventListener('click', () => {
    isShuffle = !isShuffle;
    npShuffleBtn.classList.toggle('active', isShuffle);
  });

  npRepeatBtn.addEventListener('click', () => {
    isRepeat = !isRepeat;
    npRepeatBtn.classList.toggle('active', isRepeat);
  });

  document.getElementById('mini-open-now-playing').addEventListener('click', () => {
    npSheet.classList.add('open');
    npSheet.setAttribute('aria-hidden', 'false');
  });

  document.getElementById('np-close').addEventListener('click', () => {
    npSheet.classList.remove('open');
    npSheet.setAttribute('aria-hidden', 'true');
  });

  npLyricsToggle.addEventListener('click', () => {
    lyricsVisible = !lyricsVisible;
    npArtStage.classList.toggle('hidden', lyricsVisible);
    npLyricsStage.classList.toggle('hidden', !lyricsVisible);
    npLyricsToggle.textContent = lyricsVisible ? 'Artwork' : 'Lyrics';
  });

  seekSlider.addEventListener('input', () => {
    if (audio.duration) {
      audio.currentTime = (Number(seekSlider.value) / 100) * audio.duration;
    }
  });

  audio.addEventListener('play', updatePlayButtons);
  audio.addEventListener('pause', updatePlayButtons);
  audio.addEventListener('ended', () => {
    if (isRepeat) {
      audio.currentTime = 0;
      audio.play().catch(() => {});
    } else {
      playNext();
    }
  });

  audio.addEventListener('timeupdate', () => {
    const dur = audio.duration || 0;
    const cur = audio.currentTime || 0;
    const pct = dur ? (cur / dur) * 100 : 0;
    seekSlider.value = pct;
    miniProgress.style.width = `${pct}%`;
    timeCurrent.textContent = formatTime(cur);
    timeTotal.textContent = formatTime(dur);
    syncLyricsHighlight(cur);
  });

  // iOS Safari Add to Home Screen Banner
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  const iosBanner = document.getElementById('ios-install-banner');
  if (isIos && !isStandalone && !localStorage.getItem('atomic_ios_banner_dismissed')) {
    iosBanner.classList.remove('hidden');
  }
  document.getElementById('close-ios-banner').addEventListener('click', () => {
    iosBanner.classList.add('hidden');
    localStorage.setItem('atomic_ios_banner_dismissed', '1');
  });

  // Register Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Lightweight live Web App visit analytics
  if (!sessionStorage.getItem('atomic_webapp_counted')) {
    sessionStorage.setItem('atomic_webapp_counted', '1');
    fetch('https://abacus.jasoncameron.dev/hit/atomic-music-dhairya/webapp_visits', {
      mode: 'cors',
      keepalive: true
    }).catch(() => {});
  }

  // Initial load
  loadHomeCategory('trending hindi songs', 'Trending Now');
})();
