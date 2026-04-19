/**
 * app.js — Main screen controller.
 * Wires all screens together and drives the full user journey.
 */

// ── Helpers ──────────────────────────────────────────────────────────────────

function $(id)   { return document.getElementById(id); }
function show(id){ document.querySelectorAll('.screen').forEach(s => s.classList.remove('active')); $(id).classList.add('active'); }
function sleep(ms){ return new Promise(r => setTimeout(r, ms)); }

function blobToDataUrl(blob) {
  return new Promise(r => { const fr = new FileReader(); fr.onload = e => r(e.target.result); fr.readAsDataURL(blob); });
}

// ── Boot ─────────────────────────────────────────────────────────────────────

let CONFIG = {};

async function boot() {
  CONFIG = await window.kiosk.getConfig();
  API.init(CONFIG.apiBase, CONFIG.apiKey);
  buildTemplateGrid();
  bindAll();
  show('screen-start');
}

// ── Template Grid ─────────────────────────────────────────────────────────────

function buildTemplateGrid() {
  const grid = $('template-grid');
  grid.innerHTML = '';
  const templates = Collage.getTemplates();
  Object.entries(templates).forEach(([key, tpl]) => {
    const card = document.createElement('div');
    card.className = 'template-card';
    card.dataset.key = key;
    card.innerHTML = `
      <div class="t-icon">${tpl.icon}</div>
      <div class="t-name">${tpl.label}</div>
      <div class="t-desc">${tpl.desc}</div>
    `;
    card.addEventListener('click', () => selectTemplate(key));
    grid.appendChild(card);
  });
}

function selectTemplate(key) {
  document.querySelectorAll('.template-card').forEach(c => c.classList.remove('selected'));
  document.querySelector(`.template-card[data-key="${key}"]`).classList.add('selected');
  Session.set({
    template:   key,
    totalShots: Collage.getShotCount(key),
    retakeLimit: Collage.getShotCount(key) * CONFIG.retakeMultiplier,
  });
  setTimeout(() => show('screen-payment'), 300);
}

// ── Payment Screen ────────────────────────────────────────────────────────────

function initPaymentScreen() {
  $('payment-price').textContent = `₱${CONFIG.defaultPrice}`;
  Session.set({ paymentMethod: 'cash', paymentType: 'pay_now' });
  $('payment-qr-box').classList.add('hidden');
}

function updatePaymentMethod(method) {
  document.querySelectorAll('.btn-payment').forEach(b => b.classList.toggle('active', b.dataset.method === method));
  Session.set({ paymentMethod: method });

  const onlineQr = ['gcash', 'paypal'].includes(method);
  $('payment-qr-box').classList.toggle('hidden', !onlineQr);
  if (onlineQr) {
    $('payment-method-label').textContent = method === 'gcash' ? 'GCash' : 'PayPal';
    // In production: load real payment QR from your payment gateway
    $('payment-qr-img').src = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=PAY_${method.toUpperCase()}_DEMO`;
  }
}

function updatePaymentType(type) {
  document.querySelectorAll('.btn-type').forEach(b => b.classList.toggle('active', b.dataset.type === type));
  Session.set({ paymentType: type });
}

// ── Setup Screen ──────────────────────────────────────────────────────────────

const setupVideo  = $('setup-video');
const setupCanvas = $('setup-canvas');

async function initSetupScreen() {
  await Camera.start(setupVideo);
  Camera.applyPreview(setupVideo);
}

function stopSetup() {
  Camera.stop();
}

// ── Capture Screen ────────────────────────────────────────────────────────────

const captureVideo  = $('capture-video');
const captureCanvas = document.createElement('canvas'); // off-screen

let _capturing = false;
let _currentShot = 0;   // 0-indexed

async function initCaptureScreen() {
  _currentShot = 0;
  _capturing   = false;
  Session.set({ capturedBlobs: [], retakesUsed: 0 });

  await Camera.start(captureVideo);
  Camera.applyPreview(captureVideo);

  updateCaptureUI();
  $('thumbnail-strip').innerHTML = '';
  $('btn-capture-done').disabled = true;
  $('btn-retake').disabled       = true;
}

function updateCaptureUI() {
  const s = Session.get();
  $('shot-current').textContent  = Math.min(_currentShot + 1, s.totalShots);
  $('shot-total').textContent    = s.totalShots;
  $('retakes-left').textContent  = Session.retakesLeft();
  $('btn-retake').disabled       = _currentShot === 0 || Session.retakesLeft() === 0;
  $('btn-capture-done').disabled = !Session.isComplete();
  $('btn-capture').disabled      = Session.isComplete();
}

async function doCapture() {
  if (_capturing) return;
  _capturing = true;
  $('btn-capture').disabled = true;

  // Countdown
  const overlay = $('countdown-overlay');
  const numEl   = $('countdown-number');
  overlay.classList.remove('hidden');

  for (let i = CONFIG.countdownSecs; i >= 1; i--) {
    numEl.textContent = i;
    await sleep(1000);
  }
  overlay.classList.add('hidden');

  // Flash effect
  captureVideo.style.filter = 'brightness(3)';
  await sleep(80);
  captureVideo.style.filter = '';

  // Capture
  const blob = await Camera.capture(captureVideo, captureCanvas);

  if (_currentShot < Session.get().capturedBlobs.length) {
    // Retake mode — replace existing shot
    Session.replaceShot(_currentShot, blob);
  } else {
    Session.addShot(blob);
  }

  // Add thumbnail
  await addThumbnail(blob, _currentShot);

  _currentShot = Session.get().capturedBlobs.length;
  _capturing   = false;
  updateCaptureUI();
}

async function addThumbnail(blob, index) {
  const strip = $('thumbnail-strip');
  const dataUrl = await blobToDataUrl(blob);

  let img = strip.querySelector(`img[data-index="${index}"]`);
  if (!img) {
    img = document.createElement('img');
    img.dataset.index = index;
    strip.appendChild(img);
  }
  img.src = dataUrl;
  img.className = 'active';
  setTimeout(() => img.classList.remove('active'), 1000);
}

function doRetake() {
  if (Session.retakesLeft() === 0) return;
  // Go back one shot
  _currentShot = Math.max(0, Session.get().capturedBlobs.length - 1);
  updateCaptureUI();
}

// ── Preview Screen ────────────────────────────────────────────────────────────

async function initPreviewScreen() {
  Camera.stop();

  const s = Session.get();
  const canvas = $('preview-canvas');

  // Build collage
  const collageBlob = await Collage.build(s.template, s.capturedBlobs, canvas);
  Session.set({ collageBlob });

  // Show individual shots
  const shotsEl = $('preview-shots');
  shotsEl.innerHTML = '';
  for (const blob of s.capturedBlobs) {
    const img = document.createElement('img');
    img.src = await blobToDataUrl(blob);
    shotsEl.appendChild(img);
  }
}

// ── Upload Flow ───────────────────────────────────────────────────────────────

async function startUpload() {
  show('screen-uploading');
  const s = Session.get();

  function setStatus(msg, pct) {
    $('upload-status').textContent = msg;
    $('upload-progress').style.width = `${pct}%`;
  }

  try {
    // 1. Create session on server
    setStatus('Creating session…', 5);
    const res = await API.createSession({
      template:    s.template,
      total_shots: s.totalShots,
    });
    Session.set({ sessionId: res.session_id, galleryUrl: res.gallery_url, qrCodeUrl: res.qr_code_url });

    // 2. Create payment record
    setStatus('Recording payment…', 15);
    await API.createPayment(res.session_id, {
      amount:       CONFIG.defaultPrice,
      method:       s.paymentMethod,
      payment_type: s.paymentType,
    });

    // If pay_now, confirm immediately (cash handled at booth)
    if (s.paymentType === 'pay_now') {
      await API.confirmPayment(res.session_id, { confirmed_by: 'kiosk' });
    }

    // 3. Upload individual shots
    const total = s.capturedBlobs.length + 1; // +1 for collage
    for (let i = 0; i < s.capturedBlobs.length; i++) {
      setStatus(`Uploading photo ${i + 1} of ${s.capturedBlobs.length}…`, 20 + (i / total) * 60);
      await API.uploadPhoto(res.session_id, s.capturedBlobs[i], i + 1, false);
    }

    // 4. Upload collage
    setStatus('Uploading collage…', 85);
    await API.uploadPhoto(res.session_id, s.collageBlob, 0, true);

    // 5. Complete session
    setStatus('Finishing up…', 95);
    await API.completeSession(res.session_id);

    setStatus('Done!', 100);
    await sleep(500);

    show('screen-finish');
    await initFinishScreen();

  } catch (err) {
    console.error(err);
    setStatus(`Error: ${err.message}`, 0);
    await sleep(2000);
    // Fallback — still show finish with local QR
    show('screen-finish');
    await initFinishScreen();
  }
}

// ── Finish Screen ─────────────────────────────────────────────────────────────

async function initFinishScreen() {
  const s = Session.get();
  const url = s.galleryUrl || `${CONFIG.apiBase.replace('/api/v1', '')}/gallery/${s.sessionId || 'OFFLINE'}`;

  $('finish-gallery-url').textContent = url;

  // Generate QR with qrcode lib (loaded via CDN below)
  const canvas = $('finish-qr-canvas');
  if (window.QRCode) {
    QRCode.toCanvas(canvas, url, { width: 220, margin: 1, color: { dark: '#000', light: '#fff' } });
  }
}

async function sendEmail() {
  const email = $('finish-email').value.trim();
  if (!email) return;
  const s = Session.get();
  if (!s.sessionId) return;

  try {
    // Patch session with email then re-complete to trigger email send
    await fetch(`${CONFIG.apiBase}/sessions/${s.sessionId}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-Key': CONFIG.apiKey },
      body: JSON.stringify({ customer_email: email }),
    });
    $('finish-email').value = '';
    $('finish-email').placeholder = '✅ Email sent!';
  } catch (e) {
    console.error(e);
  }
}

// ── Bind All Events ───────────────────────────────────────────────────────────

function bindAll() {

  // START
  $('btn-start').addEventListener('click', () => {
    Session.reset();
    show('screen-template');
  });

  // TEMPLATE
  $('btn-template-back').addEventListener('click', () => show('screen-start'));

  // PAYMENT
  document.querySelectorAll('.btn-payment').forEach(b =>
    b.addEventListener('click', () => updatePaymentMethod(b.dataset.method))
  );
  document.querySelectorAll('.btn-type').forEach(b =>
    b.addEventListener('click', () => updatePaymentType(b.dataset.type))
  );
  $('btn-payment-back').addEventListener('click', () => show('screen-template'));
  $('btn-payment-confirm').addEventListener('click', async () => {
    initPaymentScreen();
    show('screen-setup');
    await initSetupScreen();
  });

  // SETUP
  document.querySelectorAll('.btn-filter').forEach(b =>
    b.addEventListener('click', () => {
      document.querySelectorAll('.btn-filter').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      Camera.setFilter(b.dataset.filter);
      Camera.applyPreview(setupVideo);
    })
  );
  $('ctrl-brightness').addEventListener('input', e => { Camera.setBrightness(e.target.value); Camera.applyPreview(setupVideo); });
  $('ctrl-contrast').addEventListener('input',   e => { Camera.setContrast(e.target.value);   Camera.applyPreview(setupVideo); });
  $('ctrl-blur').addEventListener('input',       e => { Camera.setBlur(e.target.value);        Camera.applyPreview(setupVideo); });

  $('btn-setup-back').addEventListener('click', () => { stopSetup(); show('screen-payment'); initPaymentScreen(); });
  $('btn-setup-ready').addEventListener('click', async () => {
    stopSetup();
    show('screen-capture');
    await initCaptureScreen();
  });

  // CAPTURE
  $('btn-capture').addEventListener('click', doCapture);
  $('btn-retake').addEventListener('click',  doRetake);
  $('btn-capture-done').addEventListener('click', async () => {
    show('screen-preview');
    await initPreviewScreen();
  });

  // PREVIEW
  $('btn-preview-retake').addEventListener('click', async () => {
    show('screen-capture');
    await initCaptureScreen();
  });
  $('btn-preview-finish').addEventListener('click', startUpload);

  // FINISH
  $('btn-send-email').addEventListener('click', sendEmail);
  $('btn-finish-reset').addEventListener('click', () => {
    Session.reset();
    show('screen-start');
  });
}

// ── Load QRCode lib then boot ─────────────────────────────────────────────────
const qrScript = document.createElement('script');
qrScript.src = 'https://cdn.jsdelivr.net/npm/qrcode@1.5.4/build/qrcode.min.js';
qrScript.onload = boot;
qrScript.onerror = boot; // boot anyway if offline
document.head.appendChild(qrScript);
