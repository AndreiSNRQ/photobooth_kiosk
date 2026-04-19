/**
 * collage.js — Combines captured photo blobs into a template collage.
 * Returns a Blob of the final collage image.
 */
const Collage = (() => {

  const TEMPLATES = {
    'classic-4': { cols: 2, rows: 2, w: 1200, h: 1200, label: 'Classic 4',  icon: '⊞', desc: '2×2 grid, 4 shots' },
    'strip-3':   { cols: 1, rows: 3, w: 600,  h: 1800, label: 'Strip 3',    icon: '▤', desc: 'Vertical strip, 3 shots' },
    'wide-2':    { cols: 2, rows: 1, w: 1400, h: 700,  label: 'Wide 2',     icon: '▬', desc: 'Side by side, 2 shots' },
    'single-1':  { cols: 1, rows: 1, w: 900,  h: 900,  label: 'Single',     icon: '□', desc: '1 big shot' },
  };

  function getTemplates() { return TEMPLATES; }

  function getShotCount(templateKey) {
    const t = TEMPLATES[templateKey];
    return t ? t.cols * t.rows : 4;
  }

  /**
   * Build collage canvas from array of Blobs.
   * @param {string}   templateKey
   * @param {Blob[]}   blobs
   * @param {HTMLCanvasElement} canvas  — target canvas (will be resized)
   * @returns {Promise<Blob>}
   */
  async function build(templateKey, blobs, canvas) {
    const tpl = TEMPLATES[templateKey] || TEMPLATES['classic-4'];
    const PAD = 16;
    const BORDER_RADIUS = 12;

    canvas.width  = tpl.w;
    canvas.height = tpl.h;

    const ctx = canvas.getContext('2d');

    // Background
    ctx.fillStyle = '#111111';
    ctx.fillRect(0, 0, tpl.w, tpl.h);

    const cellW = Math.floor((tpl.w - PAD * (tpl.cols + 1)) / tpl.cols);
    const cellH = Math.floor((tpl.h - PAD * (tpl.rows + 1)) / tpl.rows);

    const images = await Promise.all(blobs.map(blobToImage));

    let idx = 0;
    for (let r = 0; r < tpl.rows; r++) {
      for (let c = 0; c < tpl.cols; c++) {
        if (idx >= images.length) break;
        const x = PAD + c * (cellW + PAD);
        const y = PAD + r * (cellH + PAD);

        // Rounded clip
        ctx.save();
        roundRect(ctx, x, y, cellW, cellH, BORDER_RADIUS);
        ctx.clip();

        // Cover-fit image
        const img = images[idx++];
        const scale = Math.max(cellW / img.width, cellH / img.height);
        const sw = img.width  * scale;
        const sh = img.height * scale;
        const sx = x + (cellW - sw) / 2;
        const sy = y + (cellH - sh) / 2;
        ctx.drawImage(img, sx, sy, sw, sh);

        ctx.restore();
      }
    }

    // Watermark
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.font = 'bold 22px Segoe UI, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('📸 Photobooth', tpl.w - PAD, tpl.h - PAD);

    return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  function blobToImage(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload  = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = reject;
      img.src = url;
    });
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  return { getTemplates, getShotCount, build };
})();
