/**
 * camera.js — WebRTC camera access + capture with CSS filter support.
 */
const Camera = (() => {
  let _stream   = null;
  let _filter   = 'none';
  let _brightness = 1;
  let _contrast   = 1;
  let _blur       = 0;

  function buildFilter() {
    const parts = [];
    if (_filter !== 'none') parts.push(_filter);
    if (_brightness !== 1)  parts.push(`brightness(${_brightness})`);
    if (_contrast   !== 1)  parts.push(`contrast(${_contrast})`);
    if (_blur       !== 0)  parts.push(`blur(${_blur}px)`);
    return parts.join(' ') || 'none';
  }

  async function start(videoEl) {
    if (_stream) stop();
    _stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
      audio: false,
    });
    videoEl.srcObject = _stream;
    await videoEl.play();
    return _stream;
  }

  function stop() {
    if (_stream) {
      _stream.getTracks().forEach(t => t.stop());
      _stream = null;
    }
  }

  /**
   * Capture a frame from videoEl, apply filters, return a Blob.
   * @param {HTMLVideoElement} videoEl
   * @param {HTMLCanvasElement} canvasEl  — scratch canvas (can be hidden)
   * @returns {Promise<Blob>}
   */
  function capture(videoEl, canvasEl) {
    return new Promise((resolve) => {
      const w = videoEl.videoWidth  || 1280;
      const h = videoEl.videoHeight || 720;
      canvasEl.width  = w;
      canvasEl.height = h;

      const ctx = canvasEl.getContext('2d');
      ctx.filter = buildFilter();
      // Mirror horizontally (selfie feel)
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(videoEl, 0, 0, w, h);
      ctx.setTransform(1, 0, 0, 1, 0, 0); // reset

      canvasEl.toBlob(resolve, 'image/jpeg', 0.92);
    });
  }

  function setFilter(f)      { _filter     = f; }
  function setBrightness(v)  { _brightness = parseFloat(v); }
  function setContrast(v)    { _contrast   = parseFloat(v); }
  function setBlur(v)        { _blur       = parseFloat(v); }

  /** Apply current filter to a video element's CSS (live preview) */
  function applyPreview(videoEl) {
    videoEl.style.filter    = buildFilter();
    videoEl.style.transform = 'scaleX(-1)'; // mirror
  }

  return { start, stop, capture, setFilter, setBrightness, setContrast, setBlur, applyPreview };
})();
