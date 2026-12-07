/**
 * Interactive Image Cropper Modal (Zero-dependency Canvas 2D)
 * Supports:
 *  - Circle mask (for all avatars: author, doctor, likers, comments)
 *  - Rectangle mask with aspect presets (for Pic. photos, Text. covers, Music. covers)
 *  - Mouse & Touch drag-to-pan, wheel zoom, slider zoom (- / +), reset, Esc/Enter shortcuts
 *  - High-DPI crisp display & high-resolution cropped DataURL output
 */
(function (global) {
  const MAX_ZOOM = 15;
  const LOG_MAX_ZOOM = Math.log(MAX_ZOOM);

  function sliderToZoom(t) {
    const v = Math.max(0, Math.min(1, t));
    return Math.pow(MAX_ZOOM, v);
  }

  function zoomToSlider(z) {
    const clamped = Math.max(1, Math.min(MAX_ZOOM, z));
    return Math.log(clamped) / LOG_MAX_ZOOM;
  }

  const ASPECT_OPTIONS = [
    { key: 'portrait', label: '竖图 3:4', ratio: 0.75 },
    { key: 'square', label: '方图 1:1', ratio: 1 },
    { key: 'landscape', label: '横图 4:3', ratio: 4 / 3 },
    { key: 'auto', label: '原图比例', ratio: null },
  ];

  let modalEl = null;
  let titleEl = null;
  let aspectBarEl = null;
  let stageCanvas = null;
  let zoomRange = null;
  let btnZoomOut = null;
  let btnZoomIn = null;
  let btnReset = null;
  let btnSave = null;
  let btnCancel = null;
  let btnClose = null;

  let activeSession = null;

  function ensureModalDOM() {
    if (modalEl) return;
    modalEl = document.getElementById('cropperModal');
    titleEl = document.getElementById('cropperTitle');
    aspectBarEl = document.getElementById('cropperAspectBar');
    stageCanvas = document.getElementById('cropperCanvas');
    zoomRange = document.getElementById('cropperZoomRange');
    btnZoomOut = document.getElementById('btnCropZoomOut');
    btnZoomIn = document.getElementById('btnCropZoomIn');
    btnReset = document.getElementById('btnCropReset');
    btnSave = document.getElementById('btnCropSave');
    btnCancel = document.getElementById('btnCropCancel');
    btnClose = document.getElementById('btnCropClose');

    // Drag to pan (Pointer Events handle both mouse and touch smoothly)
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    stageCanvas.addEventListener('pointerdown', (e) => {
      if (!activeSession) return;
      dragging = true;
      activeSession.isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      stageCanvas.setPointerCapture(e.pointerId);
      drawCropper();
    });

    stageCanvas.addEventListener('pointermove', (e) => {
      if (!dragging || !activeSession) return;
      const rect = stageCanvas.getBoundingClientRect();
      const scaleToLogical = activeSession.stageSize / rect.width;
      const dx = (e.clientX - lastX) * scaleToLogical;
      const dy = (e.clientY - lastY) * scaleToLogical;
      lastX = e.clientX;
      lastY = e.clientY;
      activeSession.offsetX += dx;
      activeSession.offsetY += dy;
      clampOffsets();
      drawCropper();
    });

    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      if (activeSession) {
        activeSession.isDragging = false;
        drawCropper();
      }
      try {
        stageCanvas.releasePointerCapture(e.pointerId);
      } catch {}
    }
    stageCanvas.addEventListener('pointerup', endDrag);
    stageCanvas.addEventListener('pointercancel', endDrag);

    // Mouse wheel zoom (multiplicative so zoom speed feels uniform from 1x up to 15x)
    stageCanvas.addEventListener(
      'wheel',
      (e) => {
        if (!activeSession) return;
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
        setZoom(activeSession.zoom * factor);
      },
      { passive: false }
    );

    zoomRange.addEventListener('input', () => {
      if (!activeSession) return;
      setZoom(sliderToZoom(parseFloat(zoomRange.value)));
    });

    btnZoomOut.addEventListener('click', () => {
      if (activeSession) setZoom(activeSession.zoom / 1.25);
    });
    btnZoomIn.addEventListener('click', () => {
      if (activeSession) setZoom(activeSession.zoom * 1.25);
    });
    btnReset.addEventListener('click', () => {
      if (!activeSession) return;
      activeSession.zoom = 1;
      activeSession.offsetX = 0;
      activeSession.offsetY = 0;
      zoomRange.value = '0';
      clampOffsets();
      drawCropper();
    });

    btnSave.addEventListener('click', confirmCrop);
    btnCancel.addEventListener('click', () => closeCropper(null));
    btnClose.addEventListener('click', () => closeCropper(null));
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) closeCropper(null);
    });

    window.addEventListener('keydown', (e) => {
      if (!activeSession) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeCropper(null);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        confirmCrop();
      }
    });
  }

  function computeCropBox() {
    const s = activeSession;
    const size = s.stageSize;
    const maxW = size - 56;
    const maxH = size - 56;
    let ratio = s.ratio;
    if (!ratio || ratio <= 0) {
      ratio = s.img.naturalWidth / s.img.naturalHeight;
    }
    let cw, ch;
    if (ratio >= 1) {
      cw = maxW;
      ch = cw / ratio;
      if (ch > maxH) {
        ch = maxH;
        cw = ch * ratio;
      }
    } else {
      ch = maxH;
      cw = ch * ratio;
      if (cw > maxW) {
        cw = maxW;
        ch = cw / ratio;
      }
    }
    s.cropW = cw;
    s.cropH = ch;
    s.cropX = (size - cw) / 2;
    s.cropY = (size - ch) / 2;
    // Scale at zoom=1 ensures the image completely covers the crop box
    s.baseScale = Math.max(cw / s.img.naturalWidth, ch / s.img.naturalHeight);
  }

  function clampOffsets() {
    const s = activeSession;
    const scale = s.baseScale * s.zoom;
    const drawW = s.img.naturalWidth * scale;
    const drawH = s.img.naturalHeight * scale;
    const maxX = Math.max(0, (drawW - s.cropW) / 2);
    const maxY = Math.max(0, (drawH - s.cropH) / 2);
    s.offsetX = Math.max(-maxX, Math.min(maxX, s.offsetX));
    s.offsetY = Math.max(-maxY, Math.min(maxY, s.offsetY));
  }

  function setZoom(nextZoom) {
    const s = activeSession;
    const clamped = Math.max(1, Math.min(MAX_ZOOM, nextZoom));
    const prevScale = s.baseScale * s.zoom;
    const newScale = s.baseScale * clamped;
    // Preserve focal point at center of crop frame
    if (prevScale > 0) {
      const ratio = newScale / prevScale;
      s.offsetX *= ratio;
      s.offsetY *= ratio;
    }
    s.zoom = clamped;
    zoomRange.value = String(zoomToSlider(clamped));
    clampOffsets();
    drawCropper();
  }

  function drawCropper() {
    const s = activeSession;
    if (!s) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = s.stageSize;
    if (stageCanvas.width !== size * dpr || stageCanvas.height !== size * dpr) {
      stageCanvas.width = size * dpr;
      stageCanvas.height = size * dpr;
    }

    const ctx = stageCanvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Dark studio canvas background
    ctx.fillStyle = '#14161A';
    ctx.fillRect(0, 0, size, size);

    // 2. Draw scaled & panned image
    const scale = s.baseScale * s.zoom;
    const drawW = s.img.naturalWidth * scale;
    const drawH = s.img.naturalHeight * scale;
    const cx = size / 2 + s.offsetX;
    const cy = size / 2 + s.offsetY;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(s.img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);

    // 3. Dark translucent dim mask with even-odd spotlight cutout
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, size, size);
    if (s.shape === 'circle') {
      ctx.arc(size / 2, size / 2, Math.min(s.cropW, s.cropH) / 2, 0, Math.PI * 2, true);
    } else {
      // Counter-clockwise inner rect for even-odd hole
      ctx.moveTo(s.cropX, s.cropY);
      ctx.lineTo(s.cropX, s.cropY + s.cropH);
      ctx.lineTo(s.cropX + s.cropW, s.cropY + s.cropH);
      ctx.lineTo(s.cropX + s.cropW, s.cropY);
      ctx.closePath();
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
    ctx.fill('evenodd');
    ctx.restore();

    // 4. Crisp subtle cutout border + rule-of-thirds guide while dragging
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.6;
    if (s.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, Math.min(s.cropW, s.cropH) / 2, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeRect(s.cropX, s.cropY, s.cropW, s.cropH);
      // Subtle rule-of-thirds grid
      ctx.strokeStyle = s.isDragging ? 'rgba(255, 255, 255, 0.36)' : 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 2; i++) {
        const gx = s.cropX + (s.cropW * i) / 3;
        const gy = s.cropY + (s.cropH * i) / 3;
        ctx.beginPath();
        ctx.moveTo(gx, s.cropY);
        ctx.lineTo(gx, s.cropY + s.cropH);
        ctx.moveTo(s.cropX, gy);
        ctx.lineTo(s.cropX + s.cropW, gy);
        ctx.stroke();
      }
      // Bright corner brackets
      const bl = 16;
      ctx.strokeStyle = '#28DDD6';
      ctx.lineWidth = 2.6;
      const x1 = s.cropX, y1 = s.cropY, x2 = s.cropX + s.cropW, y2 = s.cropY + s.cropH;
      ctx.beginPath();
      ctx.moveTo(x1, y1 + bl); ctx.lineTo(x1, y1); ctx.lineTo(x1 + bl, y1);
      ctx.moveTo(x2 - bl, y1); ctx.lineTo(x2, y1); ctx.lineTo(x2, y1 + bl);
      ctx.moveTo(x1, y2 - bl); ctx.lineTo(x1, y2); ctx.lineTo(x1 + bl, y2);
      ctx.moveTo(x2 - bl, y2); ctx.lineTo(x2, y2); ctx.lineTo(x2, y2 - bl);
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  }

  function confirmCrop() {
    const s = activeSession;
    if (!s) return;

    const scale = s.baseScale * s.zoom;
    const drawW = s.img.naturalWidth * scale;
    const drawH = s.img.naturalHeight * scale;
    const imgLeft = s.stageSize / 2 + s.offsetX - drawW / 2;
    const imgTop = s.stageSize / 2 + s.offsetY - drawH / 2;

    // Map crop box back to source image pixel coords
    const srcX = (s.cropX - imgLeft) / scale;
    const srcY = (s.cropY - imgTop) / scale;
    const srcW = s.cropW / scale;
    const srcH = s.cropH / scale;

    // Target output resolution
    const maxDim = s.outMaxSize || (s.shape === 'circle' ? 320 : 1200);
    let outW, outH;
    if (s.shape === 'circle') {
      outW = maxDim;
      outH = maxDim;
    } else {
      const ratio = s.cropW / s.cropH;
      if (ratio >= 1) {
        outW = Math.min(maxDim, Math.max(480, Math.round(srcW)));
        outH = Math.round(outW / ratio);
      } else {
        outH = Math.min(maxDim, Math.max(480, Math.round(srcH)));
        outW = Math.round(outH * ratio);
      }
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const octx = outCanvas.getContext('2d');
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(s.img, srcX, srcY, srcW, srcH, 0, 0, outW, outH);

    // Export lossless PNG for crisp avatars & transparent PNGs
    const dataUrl = outCanvas.toDataURL('image/png');
    closeCropper({ dataUrl, aspectKey: s.aspectKey });
  }

  function closeCropper(result) {
    if (!activeSession) return;
    const resolve = activeSession.resolve;
    activeSession = null;
    modalEl.classList.remove('open');
    resolve(result);
  }

  function renderAspectBar() {
    const s = activeSession;
    if (!s.allowAspectSwitch) {
      aspectBarEl.style.display = 'none';
      aspectBarEl.innerHTML = '';
      return;
    }
    aspectBarEl.style.display = 'flex';
    aspectBarEl.innerHTML = '';
    for (const opt of ASPECT_OPTIONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cropper-aspect-btn' + (s.aspectKey === opt.key ? ' active' : '');
      btn.textContent = opt.label;
      btn.addEventListener('click', () => {
        s.aspectKey = opt.key;
        s.ratio = opt.ratio;
        s.zoom = 1;
        s.offsetX = 0;
        s.offsetY = 0;
        zoomRange.value = '0';
        computeCropBox();
        clampOffsets();
        renderAspectBar();
        drawCropper();
      });
      aspectBarEl.appendChild(btn);
    }
  }

  /**
   * Open the interactive cropper modal for an image DataURL.
   * Returns Promise<{ dataUrl, aspectKey } | null>.
   */
  function open(opts) {
    ensureModalDOM();
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const shape = opts.shape || 'circle';
        const aspectKey = opts.aspectKey || (shape === 'circle' ? 'square' : 'portrait');
        let ratio = opts.ratio;
        if (ratio === undefined) {
          const found = ASPECT_OPTIONS.find((o) => o.key === aspectKey);
          ratio = found ? found.ratio : 1;
        }
        activeSession = {
          img,
          shape,
          ratio: shape === 'circle' ? 1 : ratio,
          aspectKey,
          allowAspectSwitch: Boolean(opts.allowAspectSwitch),
          outMaxSize: opts.outMaxSize || (shape === 'circle' ? 320 : 1200),
          stageSize: 440,
          zoom: 1,
          offsetX: 0,
          offsetY: 0,
          isDragging: false,
          resolve,
        };
        titleEl.textContent = opts.title || '裁剪图片';
        zoomRange.min = '0';
        zoomRange.max = '1';
        zoomRange.step = '0.002';
        zoomRange.value = '0';
        computeCropBox();
        clampOffsets();
        renderAspectBar();
        modalEl.classList.add('open');
        drawCropper();
      };
      img.onerror = () => resolve(null);
      img.src = opts.imageSrc;
    });
  }

  global.RICC_CROPPER = { open };
})(window);
