(() => {
  'use strict';

  const STORAGE_KEY = 'santas_list_levi_v1';
  const DEFAULT_PIN = '1225';

  const NICE_DEEDS = [
    { id: 'listening', emoji: '👂', label: 'Great Listening', points: 10 },
    { id: 'sharing', emoji: '🤝', label: 'Sharing & Turns', points: 10 },
    { id: 'cleanup', emoji: '🧹', label: 'Helped Clean Up', points: 10 },
    { id: 'kind', emoji: '💛', label: 'Kind Words & Hugs', points: 10 },
    { id: 'bedtime', emoji: '🌙', label: 'Bedtime Champ', points: 10 },
    { id: 'teeth', emoji: '🪥', label: 'Brushed Teeth', points: 5 },
    { id: 'food', emoji: '🥦', label: 'Tried New Food', points: 5 },
    { id: 'gentle', emoji: '🐶', label: 'Being Gentle', points: 10 },
  ];

  const OOPS_DEEDS = [
    { id: 'no-listen', emoji: '🙉', label: 'Forgot to Listen', points: -5 },
    { id: 'grumpy', emoji: '😤', label: 'Grumpy Moment', points: -5 },
    { id: 'no-share', emoji: '🚫', label: 'Hard Time Sharing', points: -5 },
    { id: 'mess', emoji: '🌪️', label: 'Skipped Cleanup', points: -5 },
    { id: 'stall', emoji: '💤', label: 'Bedtime Stall', points: -5 },
  ];

  const SANTA_TAP_MESSAGES = [
    'Ho Ho Ho, Levi! Rudolph says you are doing a super job!',
    'Jingle bells, Levi! The elves just waved hello to you!',
    'Santa loves seeing your big bright smile, Levi!',
    'Keep shining your gold stars, Levi — the sleigh is getting ready!',
    'Mrs. Claus baked extra gingerbread cookies at the North Pole!',
    'You are such a brave, kind 4-year-old, Levi!',
  ];

  const DEFAULT_STATE = {
    score: 75,
    stars: 3,
    soundEnabled: true,
    pin: DEFAULT_PIN,
    history: [
      {
        id: 'welcome-1',
        emoji: '🎅',
        label: 'Welcome to Santa\'s List, Levi!',
        points: 10,
        timestamp: Date.now(),
      },
    ],
  };

  let state = loadState();
  let parentUnlocked = false;
  let pinBuffer = '';
  let pinMode = 'unlock'; // 'unlock' | 'change-new'
  let santaTapIndex = 0;
  let toastTimer = null;
  let audioCtx = null;

  // DOM Elements
  const el = {
    snowLayer: document.getElementById('snowLayer'),
    confettiCanvas: document.getElementById('confettiCanvas'),
    countdownText: document.getElementById('countdownText'),
    soundToggleBtn: document.getElementById('soundToggleBtn'),
    soundIcon: document.getElementById('soundIcon'),
    soundLabel: document.getElementById('soundLabel'),
    parentModeBtn: document.getElementById('parentModeBtn'),
    parentLockIcon: document.getElementById('parentLockIcon'),
    parentLockLabel: document.getElementById('parentLockLabel'),
    santaTapBtn: document.getElementById('santaTapBtn'),
    statusChip: document.getElementById('statusChip'),
    santaSpeech: document.getElementById('santaSpeech'),
    meterScoreLabel: document.getElementById('meterScoreLabel'),
    meterProgressBar: document.getElementById('meterProgressBar'),
    meterFill: document.getElementById('meterFill'),
    sleighMarker: document.getElementById('sleighMarker'),
    milestones: Array.from(document.querySelectorAll('.milestone')),
    parentPanel: document.getElementById('parentPanel'),
    lockParentBtn: document.getElementById('lockParentBtn'),
    niceDeedGrid: document.getElementById('niceDeedGrid'),
    oopsDeedGrid: document.getElementById('oopsDeedGrid'),
    customDeedForm: document.getElementById('customDeedForm'),
    customDeedInput: document.getElementById('customDeedInput'),
    customDeedPoints: document.getElementById('customDeedPoints'),
    undoBtn: document.getElementById('undoBtn'),
    nudgeDownBtn: document.getElementById('nudgeDownBtn'),
    nudgeUpBtn: document.getElementById('nudgeUpBtn'),
    changePinBtn: document.getElementById('changePinBtn'),
    resetDayBtn: document.getElementById('resetDayBtn'),
    starCountBadge: document.getElementById('starCountBadge'),
    starJar: document.getElementById('starJar'),
    logCountBadge: document.getElementById('logCountBadge'),
    deedLog: document.getElementById('deedLog'),
    pinModal: document.getElementById('pinModal'),
    pinModalTitle: document.getElementById('pinModalTitle'),
    pinModalDesc: document.getElementById('pinModalDesc'),
    pinDefaultHint: document.getElementById('pinDefaultHint'),
    pinDots: Array.from(document.querySelectorAll('.pin-dot')),
    pinError: document.getElementById('pinError'),
    pinKeypad: document.getElementById('pinKeypad'),
    closePinModalBtn: document.getElementById('closePinModalBtn'),
    toast: document.getElementById('toast'),
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return {
        score: clamp(Number(parsed.score ?? DEFAULT_STATE.score), 0, 100),
        stars: Math.max(0, Number(parsed.stars ?? DEFAULT_STATE.stars)),
        soundEnabled: parsed.soundEnabled !== false,
        pin: typeof parsed.pin === 'string' && /^\d{4}$/.test(parsed.pin) ? parsed.pin : DEFAULT_PIN,
        history: Array.isArray(parsed.history) ? parsed.history.slice(0, 40) : [],
      };
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  // --- Festive Web Audio Sounds ---
  function getAudioContext() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) audioCtx = new AudioCtx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, startOffset, duration, type = 'triangle', volume = 0.12) {
    if (!state.soundEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playNiceSound() {
    // Sparkly holiday chime arpeggio
    playTone(523.25, 0.0, 0.22, 'triangle', 0.13); // C5
    playTone(659.25, 0.09, 0.22, 'triangle', 0.13); // E5
    playTone(783.99, 0.18, 0.26, 'triangle', 0.14); // G5
    playTone(1046.5, 0.27, 0.42, 'sine', 0.15); // C6
  }

  function playOopsSound() {
    // Gentle soft boop (never harsh)
    playTone(330, 0.0, 0.16, 'sine', 0.1);
    playTone(277.18, 0.12, 0.22, 'sine', 0.09);
  }

  function playBellChime() {
    playTone(880, 0.0, 0.18, 'sine', 0.11);
    playTone(1174.66, 0.08, 0.28, 'sine', 0.11);
  }

  // --- Confetti Engine ---
  const confettiParticles = [];
  let confettiAnimating = false;

  function resizeConfettiCanvas() {
    el.confettiCanvas.width = window.innerWidth;
    el.confettiCanvas.height = window.innerHeight;
  }

  function launchConfetti(count = 45) {
    resizeConfettiCanvas();
    const colors = ['#fbbf24', '#d62828', '#22c55e', '#38bdf8', '#ffffff', '#f97316'];
    const originX = window.innerWidth * 0.5;
    const originY = Math.min(window.innerHeight * 0.35, 280);

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 7;
      confettiParticles.push({
        x: originX + (Math.random() - 0.5) * 140,
        y: originY + (Math.random() - 0.5) * 40,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4,
        size: 6 + Math.random() * 7,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * 360,
        vRot: (Math.random() - 0.5) * 12,
        life: 1,
      });
    }

    if (!confettiAnimating) {
      confettiAnimating = true;
      requestAnimationFrame(tickConfetti);
    }
  }

  function tickConfetti() {
    const ctx = el.confettiCanvas.getContext('2d');
    ctx.clearRect(0, 0, el.confettiCanvas.width, el.confettiCanvas.height);

    for (let i = confettiParticles.length - 1; i >= 0; i--) {
      const p = confettiParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.18;
      p.rotation += p.vRot;
      p.life -= 0.014;

      if (p.life <= 0 || p.y > el.confettiCanvas.height + 20) {
        confettiParticles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rotation * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
      ctx.restore();
    }

    if (confettiParticles.length > 0) {
      requestAnimationFrame(tickConfetti);
    } else {
      confettiAnimating = false;
    }
  }

  // --- Snowfall ---
  function initSnowfall() {
    const flakeCount = 28;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < flakeCount; i++) {
      const flake = document.createElement('span');
      flake.className = 'snowflake';
      const size = 4 + Math.random() * 7;
      flake.style.width = `${size}px`;
      flake.style.height = `${size}px`;
      flake.style.left = `${Math.random() * 100}%`;
      flake.style.opacity = `${0.35 + Math.random() * 0.6}`;
      flake.style.animationDuration = `${7 + Math.random() * 10}s`;
      flake.style.animationDelay = `${-Math.random() * 12}s`;
      frag.appendChild(flake);
    }
    el.snowLayer.appendChild(frag);
  }

  // --- Christmas Countdown ---
  function updateCountdown() {
    const now = new Date();
    const year = now.getFullYear();
    const today = new Date(year, now.getMonth(), now.getDate());
    let christmas = new Date(year, 11, 25);

    if (today > christmas) {
      christmas = new Date(year + 1, 11, 25);
    }

    const diffDays = Math.round((christmas - today) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      el.countdownText.textContent = 'Merry Christmas, Levi! Santa visited last night!';
    } else if (diffDays === 1) {
      el.countdownText.textContent = '1 Sleep Until Christmas! Santa\'s sleigh takes off tonight!';
    } else {
      el.countdownText.textContent = `${diffDays} Sleeps Until Christmas!`;
    }
  }

  // --- Status Tiers ---
  function getStatusForScore(score) {
    if (score >= 90) {
      return {
        chip: '🌟 Santa\'s Top Helper!',
        chipClass: 'tier-top',
        speech: '"Ho Ho Ho, Levi! Your sleigh bell is glowing super bright at the North Pole!"',
      };
    }
    if (score >= 70) {
      return {
        chip: '🎄 Officially on the Nice List!',
        chipClass: 'tier-nice',
        speech: '"Way to go, Levi! Santa and the elves are cheering for you!"',
      };
    }
    if (score >= 45) {
      return {
        chip: '⛄ Almost Sparkly Nice!',
        chipClass: 'tier-close',
        speech: '"You\'re doing great, Levi! One or two kind choices will make your stars shine!"',
      };
    }
    if (score >= 20) {
      return {
        chip: '🦌 Warming Up!',
        chipClass: 'tier-warm',
        speech: '"Oopsie! Everyone has tricky moments, Levi. Let\'s do a kind deed to earn a gold star!"',
      };
    }
    return {
      chip: '❄️ Time for a Fresh Start!',
      chipClass: 'tier-warm',
      speech: '"Santa believes in you, Levi! A big hug and good listening will zoom you right back up!"',
    };
  }

  // --- Rendering ---
  function render() {
    const score = clamp(state.score, 0, 100);
    const status = getStatusForScore(score);

    // Status & Speech
    el.statusChip.textContent = status.chip;
    el.statusChip.className = `status-chip ${status.chipClass}`;
    el.santaSpeech.textContent = status.speech;

    // Meter
    el.meterScoreLabel.textContent = `Nice Meter: ${score}%`;
    el.meterProgressBar.setAttribute('aria-valuenow', String(score));
    el.meterFill.style.width = `${Math.max(4, score)}%`;
    el.sleighMarker.style.left = `${clamp(score, 5, 95)}%`;

    el.milestones.forEach((m) => {
      const threshold = Number(m.dataset.threshold || 0);
      m.classList.toggle('reached', score >= threshold);
    });

    // Sound Toggle
    el.soundIcon.textContent = state.soundEnabled ? '🔔' : '🔕';
    el.soundLabel.textContent = state.soundEnabled ? 'Sound On' : 'Muted';

    // Parent Mode UI
    el.parentPanel.classList.toggle('hidden', !parentUnlocked);
    el.parentModeBtn.classList.toggle('unlocked', parentUnlocked);
    el.parentLockIcon.textContent = parentUnlocked ? '🔓' : '🔒';
    el.parentLockLabel.textContent = parentUnlocked ? 'Unlocked' : 'Parents';

    // Star Jar
    renderStarJar();

    // Deed Log
    renderDeedLog();
  }

  function renderStarJar() {
    const count = state.stars;
    el.starCountBadge.textContent = `${count} ${count === 1 ? 'Star' : 'Stars'}`;
    el.starJar.innerHTML = '';

    if (count === 0) {
      const empty = document.createElement('p');
      empty.className = 'jar-empty';
      empty.textContent = 'Levi\'s jar is ready for shiny gold stars! ⭐';
      el.starJar.appendChild(empty);
      return;
    }

    const visibleCount = Math.min(count, 24);
    const frag = document.createDocumentFragment();
    for (let i = 0; i < visibleCount; i++) {
      const star = document.createElement('span');
      star.className = 'jar-star';
      star.textContent = '⭐';
      star.title = 'Tap for a chime!';
      star.addEventListener('click', () => {
        playBellChime();
        launchConfetti(14);
      });
      frag.appendChild(star);
    }

    if (count > visibleCount) {
      const more = document.createElement('div');
      more.className = 'jar-overflow';
      more.textContent = `+ ${count - visibleCount} more sparkling stars!`;
      frag.appendChild(more);
    }

    el.starJar.appendChild(frag);
  }

  function formatRelativeTime(timestamp) {
    const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
    if (diffSec < 60) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function renderDeedLog() {
    el.deedLog.innerHTML = '';
    el.logCountBadge.textContent = `${state.history.length} ${state.history.length === 1 ? 'Note' : 'Notes'}`;

    if (state.history.length === 0) {
      const li = document.createElement('li');
      li.className = 'log-empty';
      li.textContent = 'No notes on Santa\'s scroll yet today!';
      el.deedLog.appendChild(li);
      return;
    }

    const frag = document.createDocumentFragment();
    state.history.slice(0, 15).forEach((entry) => {
      const isNice = entry.points >= 0;
      const li = document.createElement('li');
      li.className = `deed-item ${isNice ? 'is-nice' : 'is-oops'}`;

      const left = document.createElement('div');
      left.className = 'deed-item-left';

      const emojiSpan = document.createElement('span');
      emojiSpan.className = 'deed-item-emoji';
      emojiSpan.textContent = entry.emoji || (isNice ? '⭐' : '❄️');

      const textWrap = document.createElement('div');
      const labelSpan = document.createElement('span');
      labelSpan.className = 'deed-item-text';
      labelSpan.textContent = entry.label;

      const timeSpan = document.createElement('span');
      timeSpan.className = 'deed-item-time';
      timeSpan.textContent = formatRelativeTime(entry.timestamp);

      textWrap.appendChild(labelSpan);
      textWrap.appendChild(timeSpan);
      left.appendChild(emojiSpan);
      left.appendChild(textWrap);

      const badge = document.createElement('span');
      badge.className = 'deed-item-badge';
      badge.textContent = isNice ? `⭐ +${entry.points}` : `Try again`;

      li.appendChild(left);
      li.appendChild(badge);
      frag.appendChild(li);
    });

    el.deedLog.appendChild(frag);
  }

  // --- Deed Actions ---
  function logDeed({ emoji, label, points }) {
    const prevScore = state.score;
    state.score = clamp(state.score + points, 0, 100);

    if (points > 0) {
      state.stars += 1;
      playNiceSound();
      launchConfetti(55);
      showToast(`⭐ Gold star for Levi: ${label}!`);
    } else {
      playOopsSound();
      showToast(`❄️ Logged "${label}" — Levi can earn it right back!`);
    }

    state.history.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      emoji,
      label,
      points,
      prevScore,
      timestamp: Date.now(),
    });
    state.history = state.history.slice(0, 40);

    saveState();
    render();
  }

  function undoLastDeed() {
    if (state.history.length === 0) {
      showToast('Nothing to undo!');
      return;
    }
    const last = state.history.shift();
    if (typeof last.prevScore === 'number') {
      state.score = clamp(last.prevScore, 0, 100);
    } else {
      state.score = clamp(state.score - last.points, 0, 100);
    }
    if (last.points > 0 && state.stars > 0) {
      state.stars -= 1;
    }
    saveState();
    render();
    showToast(`↩️ Undid "${last.label}"`);
  }

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.add('hidden');
    }, 2800);
  }

  // --- Parent Quick Deed Buttons ---
  function buildDeedButtons() {
    NICE_DEEDS.forEach((deed) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'deed-btn deed-btn-nice';
      btn.innerHTML = `
        <span class="deed-btn-main">
          <span class="deed-emoji">${deed.emoji}</span>
          <span>${deed.label}</span>
        </span>
        <span class="deed-pts">+${deed.points}</span>
      `;
      btn.addEventListener('click', () => logDeed(deed));
      el.niceDeedGrid.appendChild(btn);
    });

    OOPS_DEEDS.forEach((deed) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'deed-btn deed-btn-oops';
      btn.innerHTML = `
        <span class="deed-btn-main">
          <span class="deed-emoji">${deed.emoji}</span>
          <span>${deed.label}</span>
        </span>
        <span class="deed-pts">${deed.points}</span>
      `;
      btn.addEventListener('click', () => logDeed(deed));
      el.oopsDeedGrid.appendChild(btn);
    });
  }

  // --- PIN Modal ---
  function openPinModal(mode = 'unlock') {
    pinMode = mode;
    pinBuffer = '';
    el.pinError.classList.add('hidden');

    if (mode === 'change-new') {
      el.pinModalTitle.textContent = 'Set New Parent PIN';
      el.pinModalDesc.textContent = 'Choose a new 4-digit PIN';
      el.pinDefaultHint.classList.add('hidden');
    } else {
      el.pinModalTitle.textContent = 'Parent Mode';
      el.pinModalDesc.textContent = 'Enter your 4-digit Parent PIN';
      el.pinDefaultHint.classList.toggle('hidden', state.pin !== DEFAULT_PIN);
    }

    updatePinDots();
    el.pinModal.classList.remove('hidden');
  }

  function closePinModal() {
    pinBuffer = '';
    el.pinModal.classList.add('hidden');
  }

  function updatePinDots() {
    el.pinDots.forEach((dot, idx) => {
      dot.classList.toggle('filled', idx < pinBuffer.length);
    });
  }

  function handlePinKey(key) {
    el.pinError.classList.add('hidden');

    if (key === 'clear') {
      pinBuffer = '';
      updatePinDots();
      return;
    }
    if (key === 'back') {
      pinBuffer = pinBuffer.slice(0, -1);
      updatePinDots();
      return;
    }
    if (!/^\d$/.test(key) || pinBuffer.length >= 4) return;

    pinBuffer += key;
    updatePinDots();

    if (pinBuffer.length === 4) {
      setTimeout(() => {
        if (pinMode === 'change-new') {
          state.pin = pinBuffer;
          saveState();
          closePinModal();
          showToast('🔢 New Parent PIN saved!');
          return;
        }

        if (pinBuffer === state.pin) {
          parentUnlocked = true;
          closePinModal();
          render();
          playBellChime();
          showToast('🔓 Parent Mode unlocked!');
          el.parentPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else {
          pinBuffer = '';
          updatePinDots();
          el.pinError.classList.remove('hidden');
          playOopsSound();
        }
      }, 120);
    }
  }

  // --- Event Listeners ---
  function bindEvents() {
    el.soundToggleBtn.addEventListener('click', () => {
      state.soundEnabled = !state.soundEnabled;
      saveState();
      render();
      if (state.soundEnabled) playBellChime();
    });

    el.parentModeBtn.addEventListener('click', () => {
      if (parentUnlocked) {
        parentUnlocked = false;
        render();
        showToast('🔒 Parent Mode locked');
      } else {
        openPinModal('unlock');
      }
    });

    el.lockParentBtn.addEventListener('click', () => {
      parentUnlocked = false;
      render();
      showToast('🔒 Parent Mode locked');
    });

    el.santaTapBtn.addEventListener('click', () => {
      el.santaTapBtn.classList.add('bounce');
      setTimeout(() => el.santaTapBtn.classList.remove('bounce'), 200);
      playBellChime();
      launchConfetti(22);

      const msg = SANTA_TAP_MESSAGES[santaTapIndex % SANTA_TAP_MESSAGES.length];
      santaTapIndex += 1;
      el.santaSpeech.textContent = `"${msg}"`;
    });

    el.customDeedForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const label = el.customDeedInput.value.trim();
      const points = Number(el.customDeedPoints.value);
      if (!label) return;
      logDeed({
        emoji: points > 0 ? '🌟' : '❄️',
        label,
        points,
      });
      el.customDeedInput.value = '';
    });

    el.undoBtn.addEventListener('click', undoLastDeed);

    el.nudgeUpBtn.addEventListener('click', () => {
      state.score = clamp(state.score + 5, 0, 100);
      playBellChime();
      saveState();
      render();
    });

    el.nudgeDownBtn.addEventListener('click', () => {
      state.score = clamp(state.score - 5, 0, 100);
      playOopsSound();
      saveState();
      render();
    });

    el.changePinBtn.addEventListener('click', () => openPinModal('change-new'));

    el.resetDayBtn.addEventListener('click', () => {
      const ok = window.confirm('Give Levi a fresh start? This resets the meter to 75% and clears the scroll & star jar.');
      if (!ok) return;
      state.score = 75;
      state.stars = 0;
      state.history = [
        {
          id: `fresh-${Date.now()}`,
          emoji: '🌅',
          label: 'Brand new day on Santa\'s List!',
          points: 0,
          timestamp: Date.now(),
        },
      ];
      saveState();
      render();
      playBellChime();
      showToast('🌅 Fresh start ready for Levi!');
    });

    el.pinKeypad.addEventListener('click', (e) => {
      const btn = e.target.closest('.key-btn');
      if (!btn) return;
      handlePinKey(btn.dataset.key);
    });

    el.closePinModalBtn.addEventListener('click', closePinModal);
    el.pinModal.addEventListener('click', (e) => {
      if (e.target === el.pinModal) closePinModal();
    });

    window.addEventListener('keydown', (e) => {
      if (el.pinModal.classList.contains('hidden')) return;
      if (e.key === 'Escape') {
        closePinModal();
      } else if (/^\d$/.test(e.key)) {
        handlePinKey(e.key);
      } else if (e.key === 'Backspace') {
        handlePinKey('back');
      }
    });

    window.addEventListener('resize', resizeConfettiCanvas);
  }

  // --- Init ---
  initSnowfall();
  updateCountdown();
  buildDeedButtons();
  bindEvents();
  render();
})();
