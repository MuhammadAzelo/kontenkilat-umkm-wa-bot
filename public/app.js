const state = {
  activePanel: 'chat',
  simPhone: '081111111111',
  busy: false,
  timerSeconds: 15 * 60,
  timerHandle: null,
  latestCaption: '',
  pollTimer: null,
};

const PACKAGE_LABELS = {
  trial_3_hari: 'Uji Coba Gratis 3 Hari (Rp0)',
  paket_hemat: 'Paket Hemat (Rp50.000/mgg)',
  paket_pro: 'Paket Pro (Rp100.000/mgg)',
};

const els = {
  toast: document.getElementById('toast'),
  headerStatusText: document.getElementById('header-status-text'),
  headerWaBadge: document.getElementById('header-wa-badge'),
  btnHeaderWa: document.getElementById('btn-header-wa'),

  navButtons: Array.from(document.querySelectorAll('.nav-btn')),
  panels: {
    chat: document.getElementById('panel-chat'),
    shotlist: document.getElementById('panel-shotlist'),
    upload: document.getElementById('panel-upload'),
    pricing: document.getElementById('panel-pricing'),
    koneksi: document.getElementById('panel-koneksi'),
  },

  chatMessages: document.getElementById('chat-messages'),
  chatForm: document.getElementById('chat-form'),
  chatInput: document.getElementById('chat-input'),
  btnChatSend: document.getElementById('btn-chat-send'),
  quickChips: Array.from(document.querySelectorAll('.quick-chip')),

  profileForm: document.getElementById('profile-form'),
  inputBusinessName: document.getElementById('input-business-name'),
  selectCategory: document.getElementById('select-category'),
  btnShuffleIdea: document.getElementById('btn-shuffle-idea'),
  shotProgressBadge: document.getElementById('shot-progress-badge'),
  shotProgressBar: document.getElementById('shot-progress-bar'),
  countdownDisplay: document.getElementById('countdown-display'),
  btnTimerToggle: document.getElementById('btn-timer-toggle'),
  btnTimerReset: document.getElementById('btn-timer-reset'),
  shotlistCards: document.getElementById('shotlist-cards'),
  btnGotoUpload: document.getElementById('btn-goto-upload'),

  uploadVideoForm: document.getElementById('upload-video-form'),
  videoInput: document.getElementById('video-input'),
  btnUploadClip: document.getElementById('btn-upload-clip'),
  btnSimClips: document.getElementById('btn-sim-clips'),
  selectedFilesInfo: document.getElementById('selected-files-info'),
  optionsForm: document.getElementById('options-form'),
  optNoise: document.getElementById('opt-noise'),
  optCut: document.getElementById('opt-cut'),
  optCaption: document.getElementById('opt-caption'),
  inputOverlayText: document.getElementById('input-overlay-text'),
  btnProcessVideo: document.getElementById('btn-process-video'),
  processingBox: document.getElementById('processing-box'),
  processStatusText: document.getElementById('process-status-text'),
  processBar: document.getElementById('process-bar'),
  resultBox: document.getElementById('result-box'),
  resultDurationBadge: document.getElementById('result-duration-badge'),
  resultVideo: document.getElementById('result-video'),
  statRawDur: document.getElementById('stat-raw-dur'),
  statOutDur: document.getElementById('stat-out-dur'),
  statSessionTime: document.getElementById('stat-session-time'),
  resultCaptionText: document.getElementById('result-caption-text'),
  btnDownloadVideo: document.getElementById('btn-download-video'),
  btnCopyCaption: document.getElementById('btn-copy-caption'),

  trialForm: document.getElementById('trial-form'),
  trialName: document.getElementById('trial-name'),
  trialPackage: document.getElementById('trial-package'),
  trialCountBadge: document.getElementById('trial-count-badge'),
  trialsEmpty: document.getElementById('trials-empty'),
  trialsList: document.getElementById('trials-list'),

  waModeBadge: document.getElementById('wa-mode-badge'),
  waLoading: document.getElementById('wa-loading'),
  waError: document.getElementById('wa-error'),
  waErrorText: document.getElementById('wa-error-text'),
  btnRetryWa: document.getElementById('btn-retry-wa'),
  waContent: document.getElementById('wa-content'),
  waStatusLabel: document.getElementById('wa-status-label'),
  waConnectedPhone: document.getElementById('wa-connected-phone'),
  waAiStatus: document.getElementById('wa-ai-status'),
  waCronSchedule: document.getElementById('wa-cron-schedule'),
  waLastError: document.getElementById('wa-last-error'),
  qrContainer: document.getElementById('qr-container'),
  qrImage: document.getElementById('qr-image'),
  pairingResult: document.getElementById('pairing-result'),
  pairingCodeValue: document.getElementById('pairing-code-value'),
  btnWaConnect: document.getElementById('btn-wa-connect'),
  btnWaDisconnect: document.getElementById('btn-wa-disconnect'),
  btnWaLogout: document.getElementById('btn-wa-logout'),
  pairingForm: document.getElementById('pairing-form'),
  pairingPhone: document.getElementById('pairing-phone'),
  btnBroadcastMorning: document.getElementById('btn-broadcast-morning'),
  broadcastFeedback: document.getElementById('broadcast-feedback'),
  simPhoneForm: document.getElementById('sim-phone-form'),
  simPhoneInput: document.getElementById('sim-phone-input'),
  btnSimClear: document.getElementById('btn-sim-clear'),
  profileCount: document.getElementById('profile-count'),
  profilesEmpty: document.getElementById('profiles-empty'),
  profilesList: document.getElementById('profiles-list'),
};

let toastTimer = null;

function showToast(message, isError = false) {
  clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.classList.toggle('is-error', isError);
  els.toast.hidden = false;
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 3200);
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (HTTP ${res.status})`);
  }
  return data;
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatWaText(text) {
  return escapeHtml(text).replace(/\*([^*\n]+)\*/g, '<strong>$1</strong>');
}

function switchTab(panelKey) {
  if (!els.panels[panelKey]) return;
  state.activePanel = panelKey;

  els.navButtons.forEach((btn) => {
    const active = btn.dataset.panel === panelKey;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
    btn.setAttribute('tabindex', active ? '0' : '-1');
  });

  Object.entries(els.panels).forEach(([key, panel]) => {
    panel.hidden = key !== panelKey;
  });

  if (panelKey === 'chat' || panelKey === 'shotlist' || panelKey === 'upload') {
    loadSimulatorState();
  }
  if (panelKey === 'pricing') loadTrials();
  if (panelKey === 'koneksi') loadWaStatus();

  window.scrollTo({ top: 0 });
}

function initTabs() {
  els.navButtons.forEach((btn, idx) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.panel));
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        const nextBtn = els.navButtons[(idx + dir + els.navButtons.length) % els.navButtons.length];
        nextBtn.focus();
        switchTab(nextBtn.dataset.panel);
      }
    });
  });

  els.btnHeaderWa.addEventListener('click', () => switchTab('koneksi'));
  els.btnGotoUpload.addEventListener('click', () => switchTab('upload'));
}

function renderTimer() {
  const m = String(Math.floor(state.timerSeconds / 60)).padStart(2, '0');
  const s = String(state.timerSeconds % 60).padStart(2, '0');
  els.countdownDisplay.textContent = `${m}:${s}`;
}

function toggleTimer() {
  if (state.timerHandle) {
    clearInterval(state.timerHandle);
    state.timerHandle = null;
    els.btnTimerToggle.textContent = 'Lanjut';
    return;
  }
  els.btnTimerToggle.textContent = 'Jeda';
  state.timerHandle = setInterval(() => {
    if (state.timerSeconds > 0) {
      state.timerSeconds -= 1;
      renderTimer();
    } else {
      clearInterval(state.timerHandle);
      state.timerHandle = null;
      els.btnTimerToggle.textContent = 'Mulai';
      showToast('Target waktu 15 menit selesai!');
    }
  }, 1000);
}

function resetTimer() {
  if (state.timerHandle) {
    clearInterval(state.timerHandle);
    state.timerHandle = null;
  }
  state.timerSeconds = 15 * 60;
  els.btnTimerToggle.textContent = 'Mulai';
  renderTimer();
}

function renderWelcomeBubble() {
  return `
    <div class="chat-date-wrap">
      <span class="chat-date-pill">Hari Ini • 08.00 WIB</span>
    </div>
    <div class="bubble-row is-bot">
      <div class="wa-bubble wa-bubble-bot">
        <p class="bubble-sender">KontenKilat Bot • 08.00</p>
        <p>Assalamu'alaikum! Selamat datang di <strong>KontenKilat UMKM</strong>.</p>
        <p class="mt-xs">Saya siap bantu semua jenis usaha membuat video promosi harian <strong>&lt; 15 menit</strong> tanpa ribet edit dan bebas bising jalanan.</p>
        <p class="mt-xs bubble-cta-text">Apa nama usaha Anda dan kategori usahanya? Pilih cepat di bawah atau ketik langsung.</p>
      </div>
    </div>
  `;
}

function renderResultCard(result) {
  if (!result || !result.public_url) {
    els.resultBox.hidden = true;
    return;
  }
  els.resultBox.hidden = false;
  els.resultDurationBadge.textContent = `Durasi: ${result.durasi_akhir_dtk} dtk`;
  if (els.resultVideo.getAttribute('src') !== result.public_url) {
    els.resultVideo.src = result.public_url;
  }
  els.statRawDur.textContent = `${result.durasi_mentah_dtk} dtk`;
  els.statOutDur.textContent = `${result.durasi_akhir_dtk} dtk`;
  els.statSessionTime.textContent = `${result.waktu_produksi_menit} mnt`;
  els.resultCaptionText.textContent = result.caption || '';
  state.latestCaption = result.caption || '';
  els.btnDownloadVideo.href = result.public_url;
}

async function loadSimulatorState() {
  try {
    const data = await fetchJson(`/api/simulator/messages?phone=${encodeURIComponent(state.simPhone)}`);
    const { profile, session, clips, latestResult, messages } = data;

    if (profile) {
      els.inputBusinessName.value = profile.nama_kedai || 'Usaha Saya';
      els.selectCategory.value = profile.kategori_usaha || 'kuliner';
      if (!els.trialName.value.trim()) {
        els.trialName.value = profile.nama_kedai || '';
      }
    }

    if (clips && clips.length > 0) {
      els.selectedFilesInfo.textContent = `${clips.length} klip mentah tersimpan di sesi ini dan siap diproses FFmpeg.`;
    } else {
      els.selectedFilesInfo.textContent = 'Belum ada klip mentah. Unggah video dari HP atau klik Gunakan Klip Simulasi.';
    }

    if (session) {
      const shots = JSON.parse(session.shots_json || '[]');
      const doneCount = shots.filter((s) => s.done).length;
      els.shotProgressBadge.textContent = `${doneCount}/4 Klip`;
      els.shotProgressBar.style.width = `${Math.round((doneCount / 4) * 100)}%`;

      els.optNoise.checked = Boolean(session.opt_noise);
      els.optCut.checked = Boolean(session.opt_autocut);
      els.optCaption.checked = Boolean(session.opt_caption);
      els.inputOverlayText.value = session.overlay_text || '';

      els.shotlistCards.innerHTML = shots
        .map(
          (s) => `
          <button type="button" class="shot-card ${s.done ? 'is-done' : ''}" data-shot-id="${s.id}">
            <span class="shot-check" aria-hidden="true">${s.done ? 'V' : ''}</span>
            <span class="shot-body">
              <span class="shot-top">
                <span>Klip ${s.id}: ${escapeHtml(s.title)}</span>
                <span class="pill-soft">${s.duration} dtk</span>
              </span>
              <span class="shot-angle">Sudut: ${escapeHtml(s.angle || 'Close-up POV')}</span>
              <span class="shot-desc">${escapeHtml(s.instruction)}</span>
            </span>
          </button>
        `
        )
        .join('');
    } else {
      els.shotProgressBadge.textContent = '0/4 Klip';
      els.shotProgressBar.style.width = '0%';
      els.shotlistCards.innerHTML =
        '<div class="state-box">Pilih kategori di tab Chat WA atau klik <strong>Simpan Profil &amp; Sesuaikan 4 Adegan</strong> di atas.</div>';
    }

    renderResultCard(latestResult);

    if (!messages || messages.length === 0) {
      els.chatMessages.innerHTML = renderWelcomeBubble();
    } else {
      const itemsHtml = messages
        .map((m) => {
          const isUser = m.arah === 'masuk';
          const videoBlock =
            m.media_url && String(m.media_type).startsWith('video')
              ? `
              <div class="bubble-video-wrap">
                <video class="bubble-video" controls preload="metadata" width="210" height="373" src="${escapeHtml(m.media_url)}"></video>
              </div>
            `
              : '';
          const dlLink =
            m.media_url && !isUser
              ? `<a class="bubble-link" href="${escapeHtml(m.media_url)}" download>Unduh MP4 9:16</a>`
              : '';
          return `
            <div class="bubble-row ${isUser ? 'is-user' : 'is-bot'}">
              <div class="wa-bubble ${isUser ? 'wa-bubble-user' : 'wa-bubble-bot'}">
                ${isUser ? '' : '<p class="bubble-sender">KontenKilat Bot</p>'}
                ${videoBlock}
                <div class="bubble-text">${formatWaText(m.isi_pesan)}</div>
                <div class="bubble-meta">
                  <span>${isUser ? 'Anda' : 'Bot WA'}</span>
                  ${dlLink}
                </div>
              </div>
            </div>
          `;
        })
        .join('');
      els.chatMessages.innerHTML = renderWelcomeBubble() + itemsHtml;
      els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
    }
  } catch (err) {
    showToast(err.message, true);
  }
}

async function sendChatText(text) {
  if (state.busy || !text.trim()) return;
  state.busy = true;
  els.btnChatSend.disabled = true;

  try {
    await fetchJson('/api/simulator/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: state.simPhone, text: text.trim() }),
    });
    els.chatInput.value = '';
    await loadSimulatorState();
  } catch (err) {
    showToast(err.message, true);
  } finally {
    state.busy = false;
    els.btnChatSend.disabled = false;
  }
}

async function loadTrials() {
  try {
    const data = await fetchJson('/api/trials');
    const rows = data.rows || [];
    els.trialCountBadge.textContent = `${rows.length} usaha`;
    if (rows.length === 0) {
      els.trialsEmpty.hidden = false;
      els.trialsList.hidden = true;
      return;
    }
    els.trialsEmpty.hidden = true;
    els.trialsList.hidden = false;
    els.trialsList.innerHTML = rows
      .map(
        (r) => `
        <li class="list-row">
          <div>
            <strong>${escapeHtml(r.nama_usaha)}</strong>
            <small>${escapeHtml(r.kategori_label)} • ${escapeHtml(PACKAGE_LABELS[r.paket_minat] || r.paket_minat)} (${r.sumber === 'wa' ? 'WA' : 'Web'})</small>
          </div>
          <button type="button" class="btn btn-danger-outline btn-compact btn-delete-trial" data-id="${r.id}">Hapus</button>
        </li>
      `
      )
      .join('');
  } catch (err) {
    showToast(err.message, true);
  }
}

function translateStatus(status) {
  const map = {
    connected: 'Terhubung',
    qr: 'Menunggu Scan QR',
    connecting: 'Menghubungkan...',
    disconnected: 'Terputus',
    logged_out: 'Keluar sesi',
    simulator: 'Mode Simulator',
  };
  return map[status] || status;
}

async function loadWaStatus(silent = false) {
  if (!silent) {
    els.waLoading.hidden = false;
    els.waError.hidden = true;
  }

  try {
    const data = await fetchJson('/api/whatsapp/status');
    const wa = data.wa || {};

    els.waLoading.hidden = true;
    els.waError.hidden = true;
    els.waContent.hidden = false;

    const statusLabel = translateStatus(wa.status || data.waMode);
    els.waModeBadge.textContent = `Mode: ${data.waMode}`;
    els.waStatusLabel.textContent = statusLabel;
    els.waConnectedPhone.textContent = wa.connectedUser?.phone || 'Belum terhubung';
    els.waAiStatus.textContent = data.aiConfigured
      ? `Aktif (${data.geminiModel})`
      : 'Bank ide lokal (.env kosong)';
    els.waCronSchedule.textContent = `${data.morningCron} (WIB)`;

    els.headerWaBadge.textContent = wa.isReady ? 'WA AKTIF' : 'UNIVERSAL';
    els.headerStatusText.textContent = wa.isReady
      ? `Terhubung (${wa.connectedUser?.phone || 'WA'}) • Universal`
      : 'Online • Asisten Semua Jenis UMKM';

    if (wa.lastError && !wa.isReady && !wa.qrDataUrl) {
      els.waLastError.textContent = wa.lastError;
      els.waLastError.hidden = false;
    } else {
      els.waLastError.hidden = true;
    }

    if (wa.qrDataUrl && !wa.isReady) {
      els.qrImage.src = wa.qrDataUrl;
      els.qrContainer.hidden = false;
    } else {
      els.qrImage.removeAttribute('src');
      els.qrContainer.hidden = true;
    }

    if (wa.lastPairingCode && !wa.isReady) {
      els.pairingCodeValue.textContent = wa.lastPairingCode;
      els.pairingResult.hidden = false;
    } else {
      els.pairingResult.hidden = true;
    }

    const profiles = data.profiles || [];
    els.profileCount.textContent = `${profiles.length} usaha`;
    if (profiles.length === 0) {
      els.profilesEmpty.hidden = false;
      els.profilesList.hidden = true;
    } else {
      els.profilesEmpty.hidden = true;
      els.profilesList.hidden = false;
      els.profilesList.innerHTML = profiles
        .map(
          (p) => `
          <li class="list-row">
            <div>
              <strong>${escapeHtml(p.nama_kedai)}</strong>
              <small>${escapeHtml(p.jenis_usaha)} • <span class="mono">${escapeHtml(p.nomor_whatsapp)}</span></small>
            </div>
            <span class="pill-soft">${p.aktif_paket_pagi ? '08.00 Aktif' : 'Nonaktif'}</span>
          </li>
        `
        )
        .join('');
    }
  } catch (err) {
    els.waLoading.hidden = true;
    els.waError.hidden = false;
    els.waErrorText.textContent = err.message;
  }
}

function bindEvents() {
  els.quickChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      sendChatText(`!kategori ${chip.dataset.category}`);
    });
  });

  els.chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    sendChatText(els.chatInput.value);
  });

  els.profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nama = els.inputBusinessName.value.trim() || 'Usaha Saya';
    const kategori = els.selectCategory.value;
    try {
      await fetchJson('/api/simulator/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: state.simPhone, nama_kedai: nama, kategori_usaha: kategori }),
      });
      showToast(`Panduan 4 adegan disesuaikan untuk ${nama}`);
      await loadSimulatorState();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  els.btnShuffleIdea.addEventListener('click', async () => {
    await sendChatText('!ide');
    showToast('Ide 4 adegan baru dimuat!');
  });

  els.btnTimerToggle.addEventListener('click', toggleTimer);
  els.btnTimerReset.addEventListener('click', resetTimer);

  els.shotlistCards.addEventListener('click', async (e) => {
    const card = e.target.closest('.shot-card');
    if (!card) return;
    try {
      await fetchJson('/api/simulator/toggle-shot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: state.simPhone, shotId: Number(card.dataset.shotId) }),
      });
      await loadSimulatorState();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  els.uploadVideoForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = els.videoInput.files[0];
    if (!file) {
      showToast('Pilih file video mentah terlebih dahulu.', true);
      return;
    }
    els.btnUploadClip.disabled = true;
    els.btnUploadClip.textContent = 'Mengunggah...';
    try {
      const formData = new FormData();
      formData.append('phone', state.simPhone);
      formData.append('video', file);
      await fetchJson('/api/simulator/upload-video', { method: 'POST', body: formData });
      els.uploadVideoForm.reset();
      showToast('Klip video berhasil diunggah!');
      await loadSimulatorState();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      els.btnUploadClip.disabled = false;
      els.btnUploadClip.textContent = 'Unggah Klip';
    }
  });

  els.btnSimClips.addEventListener('click', async () => {
    els.btnSimClips.disabled = true;
    try {
      await sendChatText('!sampel');
      showToast('Klip simulasi bising siap diproses!');
    } finally {
      els.btnSimClips.disabled = false;
    }
  });

  els.optionsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.btnProcessVideo.disabled = true;
    els.processingBox.hidden = false;
    els.resultBox.hidden = true;
    els.processBar.style.width = '30%';
    els.processStatusText.textContent = 'Menyimpan pengaturan filter AI...';

    try {
      // Ensure active session exists, then save options.
      let simState = await fetchJson(`/api/simulator/messages?phone=${encodeURIComponent(state.simPhone)}`);
      if (!simState.session) {
        await fetchJson('/api/simulator/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phone: state.simPhone,
            nama_kedai: els.inputBusinessName.value.trim() || 'Usaha Saya',
            kategori_usaha: els.selectCategory.value,
          }),
        });
      }

      await fetchJson('/api/simulator/options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: state.simPhone,
          opt_noise: els.optNoise.checked,
          opt_autocut: els.optCut.checked,
          opt_caption: els.optCaption.checked,
          overlay_text: els.inputOverlayText.value.trim(),
        }),
      });

      simState = await fetchJson(`/api/simulator/messages?phone=${encodeURIComponent(state.simPhone)}`);
      if (!simState.clips || simState.clips.length === 0) {
        els.processBar.style.width = '50%';
        els.processStatusText.textContent = 'Menyiapkan klip simulasi bising...';
        await fetchJson('/api/simulator/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: state.simPhone, text: '!sampel' }),
        });
      }

      els.processBar.style.width = '75%';
      els.processStatusText.textContent = 'Menjalankan FFmpeg (Noise Reduction, Auto-Cut, 9:16)...';

      await fetchJson('/api/simulator/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: state.simPhone, text: '!proses' }),
      });

      els.processBar.style.width = '100%';
      await loadSimulatorState();
      showToast('Video bersih 9:16 siap diunggah!');
    } catch (err) {
      showToast(err.message, true);
    } finally {
      els.processingBox.hidden = true;
      els.btnProcessVideo.disabled = false;
    }
  });

  els.btnCopyCaption.addEventListener('click', async () => {
    if (!state.latestCaption) return;
    try {
      await navigator.clipboard.writeText(state.latestCaption);
      showToast('Caption disalin ke clipboard!');
    } catch {
      showToast('Salin teks caption secara manual dari kotak di atas.');
    }
  });

  els.trialForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await fetchJson('/api/trials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama_usaha: els.trialName.value.trim(),
          kategori_usaha: els.selectCategory.value,
          nomor_whatsapp: state.simPhone,
          paket_minat: els.trialPackage.value,
        }),
      });
      els.trialForm.reset();
      showToast('Pendaftaran Uji Coba Gratis 3 Hari tersimpan!');
      await loadTrials();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  els.trialsList.addEventListener('click', async (e) => {
    const btn = e.target.closest('.btn-delete-trial');
    if (!btn) return;
    try {
      await fetchJson(`/api/trials/${btn.dataset.id}`, { method: 'DELETE' });
      showToast('Data pendaftar dihapus.');
      await loadTrials();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  els.btnWaConnect.addEventListener('click', async () => {
    els.btnWaConnect.disabled = true;
    try {
      await fetchJson('/api/whatsapp/connect', { method: 'POST' });
      showToast('Menghubungkan ke WhatsApp, menyiapkan kode QR...');
      await loadWaStatus(true);
      // Poll quickly so the freshly emitted QR appears within seconds.
      for (let attempt = 0; attempt < 10; attempt++) {
        await new Promise((r) => setTimeout(r, 1200));
        await loadWaStatus(true);
        if (!els.qrContainer.hidden || els.waStatusLabel.textContent === 'Terhubung') break;
      }
    } catch (err) {
      showToast(err.message, true);
    } finally {
      els.btnWaConnect.disabled = false;
    }
  });

  els.btnWaDisconnect.addEventListener('click', async () => {
    try {
      await fetchJson('/api/whatsapp/disconnect', { method: 'POST' });
      showToast('Koneksi WhatsApp diputus.');
      await loadWaStatus(true);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  els.btnWaLogout.addEventListener('click', async () => {
    try {
      await fetchJson('/api/whatsapp/logout', { method: 'POST' });
      showToast('Sesi WhatsApp dihapus.');
      await loadWaStatus(true);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  els.btnRetryWa.addEventListener('click', () => loadWaStatus());

  els.pairingForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const phone = els.pairingPhone.value.trim();
    if (!phone) {
      showToast('Masukkan nomor WhatsApp terlebih dahulu.', true);
      return;
    }
    try {
      const res = await fetchJson('/api/whatsapp/pairing-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      showToast(`Kode pairing siap untuk ${res.phone}.`);
      await loadWaStatus(true);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  els.btnBroadcastMorning.addEventListener('click', async () => {
    els.btnBroadcastMorning.disabled = true;
    els.broadcastFeedback.textContent = 'Mengirim panduan pagi...';
    try {
      const res = await fetchJson('/api/scheduler/morning', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: true }),
      });
      const s = res.summary;
      els.broadcastFeedback.textContent =
        s.totalTarget === 0
          ? 'Belum ada usaha terdaftar.'
          : `Selesai: ${s.terkirim} terkirim, ${s.gagal} gagal.`;
      showToast('Uji kirim panduan pagi selesai.');
    } catch (err) {
      els.broadcastFeedback.textContent = err.message;
      showToast(err.message, true);
    } finally {
      els.btnBroadcastMorning.disabled = false;
    }
  });

  els.simPhoneForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = els.simPhoneInput.value.trim();
    if (!val) {
      showToast('Masukkan nomor penguji yang valid.', true);
      return;
    }
    state.simPhone = val;
    showToast(`Nomor simulasi diganti ke ${val}`);
    loadSimulatorState();
  });

  els.btnSimClear.addEventListener('click', async () => {
    try {
      await fetchJson(`/api/simulator/messages?phone=${encodeURIComponent(state.simPhone)}`, {
        method: 'DELETE',
      });
      showToast('Riwayat chat simulator dibersihkan.');
      await loadSimulatorState();
    } catch (err) {
      showToast(err.message, true);
    }
  });
}

function startPolling() {
  state.pollTimer = setInterval(() => {
    if (state.activePanel === 'koneksi') {
      loadWaStatus(true);
    }
  }, 2500);
}

initTabs();
renderTimer();
bindEvents();
loadSimulatorState();
loadWaStatus(true);
startPolling();
