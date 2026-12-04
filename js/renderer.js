/**
 * Rhodes Island Communication Channel — Fanmade Pure-Vector Canvas 2D Renderer
 * Zero third-party / game image assets bundled; all UI graphics, backdrops, and
 * vector badges are procedurally drawn on Canvas 2D using open-source web fonts.
 *
 * Output Modes:
 *   1. clean_modal — Pure floating detail window (Pic. / Text. / Music.)
 *   2. feed_card   — Standalone single feed card from the channel wall (Pic. / Text. / Music.)
 */
(function (global) {
  const CYAN = '#28DDD6';
  const CYAN_TEXT = '#22B3BA';
  const FONT_SANS = '"SourceHanSansCN-Medium", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
  const FONT_MONO = '"SourceCodePro-Medium", "JetBrains Mono", "Consolas", monospace';
  const FONT_HERO = '"TeXGyreHeros-Regular", "Helvetica Neue", "Arial", sans-serif';

  const imgCache = new Map();
  let offscreenBlurCanvas = null;

  function loadImage(src) {
    if (!src) return Promise.resolve(null);
    const cached = imgCache.get(src);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      return Promise.resolve(cached);
    }
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        imgCache.set(src, img);
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function getCachedImage(src) {
    if (!src) return null;
    const img = imgCache.get(src);
    if (img && img.complete && img.naturalWidth > 0) return img;
    return null;
  }

  function getDoctorDisplayName(state) {
    if (state.doctorMode === 'fallback') return '博士';
    const raw = String(state.doctorUsername || '').trim();
    if (!raw) return '博士';
    const stripped = raw.replace(/^Dr\.?\s*/i, '');
    return stripped ? `Dr.${stripped}` : '博士';
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    let tl, tr, br, bl;
    if (typeof r === 'number') {
      tl = tr = br = bl = Math.min(r, w / 2, h / 2);
    } else {
      tl = Math.min(r.tl || 0, w / 2, h / 2);
      tr = Math.min(r.tr || 0, w / 2, h / 2);
      br = Math.min(r.br || 0, w / 2, h / 2);
      bl = Math.min(r.bl || 0, w / 2, h / 2);
    }
    ctx.beginPath();
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y);
    if (tr > 0) ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
    ctx.lineTo(x + w, y + h - br);
    if (br > 0) ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    ctx.lineTo(x + bl, y + h);
    if (bl > 0) ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
    ctx.lineTo(x, y + tl);
    if (tl > 0) ctx.quadraticCurveTo(x, y, x + tl, y);
    ctx.closePath();
  }

  /**
   * Procedural geometric ribbon-loop icon (pure vector Bézier drawing).
   */
  function drawRibbonIcon(ctx, cx, cy, size, color) {
    ctx.save();
    ctx.translate(cx, cy);
    const s = size * 0.48;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = s * 0.36;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.56, s * 0.72);
    ctx.bezierCurveTo(-s * 0.12, s * 0.46, s * 0.44, s * 0.08, s * 0.40, -s * 0.34);
    ctx.bezierCurveTo(s * 0.36, -s * 0.76, -s * 0.28, -s * 0.76, -s * 0.36, -s * 0.30);
    ctx.bezierCurveTo(-s * 0.44, s * 0.12, -s * 0.02, s * 0.36, s * 0.56, s * 0.30);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 0.66, -s * 0.68, s * 0.165, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Procedural circular play button (pure vector).
   */
  function drawPlayButton(ctx, cx, cy, diam) {
    ctx.save();
    const r = diam / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(195, 198, 204, 0.92)';
    ctx.fill();

    // Rounded play triangle
    const tr = r * 0.44;
    ctx.beginPath();
    ctx.moveTo(cx - tr * 0.58, cy - tr * 0.9);
    ctx.lineTo(cx + tr * 1.02, cy);
    ctx.lineTo(cx - tr * 0.58, cy + tr * 0.9);
    ctx.closePath();
    ctx.fillStyle = '#111315';
    ctx.lineJoin = 'round';
    ctx.lineWidth = r * 0.14;
    ctx.strokeStyle = '#111315';
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  /**
   * Optional procedural clean wireframe backdrop for clean_modal / feed_card modes.
   */
  function drawProceduralWireframeBg(ctx, W, H, S) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#C5C7CA');
    bgGrad.addColorStop(0.55, '#CCCFD2');
    bgGrad.addColorStop(1, '#BABDC1');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    const horizonY = H * 0.48;
    const cols = 30;
    const rows = 18;
    const vanishX = W * 0.5;
    function project(gx, gz) {
      const depth = Math.pow(gz, 1.8);
      const spread = 0.3 + depth * 2.1;
      const sx = vanishX + gx * W * 0.48 * spread;
      const hill = Math.sin(gx * 3.0 + gz * 4.2) * 0.02 + Math.cos(gx * 4.8 - gz * 3.1) * 0.012;
      const sy = horizonY + depth * (H - horizonY) * 1.15 - hill * H * (0.25 + depth * 0.85);
      return [sx, sy];
    }
    const grid = [];
    for (let r = 0; r <= rows; r++) {
      const gz = 0.04 + (r / rows) * 0.98;
      const rowPts = [];
      for (let c = 0; c <= cols; c++) {
        rowPts.push(project(-1.5 + (c / cols) * 3.0, gz));
      }
      grid.push({ gz, pts: rowPts });
    }
    for (let r = 0; r <= rows; r++) {
      const { gz, pts } = grid[r];
      ctx.strokeStyle = `rgba(60, 64, 70, ${Math.min(0.36, Math.pow(gz, 1.1) * 0.40).toFixed(3)})`;
      ctx.lineWidth = (0.8 + gz * 1.0) * S;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
    }
    for (let c = 0; c <= cols; c++) {
      ctx.beginPath();
      for (let r = 0; r <= rows; r++) {
        const [x, y] = grid[r].pts[c];
        if (r === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(60, 64, 70, 0.22)';
      ctx.lineWidth = 1.05 * S;
      ctx.stroke();
    }
    const mist = ctx.createLinearGradient(0, horizonY - 15 * S, 0, horizonY + 110 * S);
    mist.addColorStop(0, 'rgba(204, 207, 210, 1)');
    mist.addColorStop(1, 'rgba(204, 207, 210, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, horizonY - 20 * S, W, 140 * S);
    ctx.restore();
  }

  /**
   * Rich text layout supporting procedural vector emojis & [c=#hex] colored spans.
   */
  function layoutRichText(ctx, text, fontSize, maxWidth, maxLines = 999, defaultColor = '#16181A') {
    const tokens = global.RICC_EMOJIS.tokenize(text, defaultColor);
    const emojiSize = fontSize * 1.16;
    const emojiAdvance = emojiSize + fontSize * 0.08;
    const lines = [];
    let curLine = [];
    let curW = 0;

    function pushLine() {
      lines.push(curLine);
      curLine = [];
      curW = 0;
    }

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.type === 'newline') {
        pushLine();
        if (lines.length >= maxLines) break;
        continue;
      }
      const w = tok.type === 'emoji' ? emojiAdvance : ctx.measureText(tok.text).width;
      if (curW + w > maxWidth && curLine.length > 0) {
        if (lines.length + 1 >= maxLines) {
          const ellW = ctx.measureText('…').width;
          while (curLine.length > 0 && curW + ellW > maxWidth) {
            const removed = curLine.pop();
            curW -= removed.w;
          }
          curLine.push({ type: 'char', text: '…', color: defaultColor, w: ellW });
          pushLine();
          return lines;
        }
        pushLine();
      }
      curLine.push({ ...tok, w });
      curW += w;
    }
    if (curLine.length > 0 && lines.length < maxLines) {
      lines.push(curLine);
    }
    return lines;
  }

  function drawRichTextLines(ctx, lines, x, y, fontSize, lineHeight, defaultColor) {
    const emojiSize = fontSize * 1.16;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const midY = y + li * lineHeight + lineHeight * 0.5;
      let cx = x;
      for (const tok of line) {
        if (tok.type === 'emoji') {
          tok.def.draw(ctx, cx, midY - emojiSize * 0.5, emojiSize);
        } else {
          ctx.fillStyle = tok.color || defaultColor;
          ctx.fillText(tok.text, cx, midY + fontSize * 0.04);
        }
        cx += tok.w;
      }
    }
    return lines.length * lineHeight;
  }

  /**
   * Draw clipped photo or clean minimalist geometric placeholder when no image is uploaded.
   */
  function drawClippedPhoto(ctx, img, x, y, w, h, radius, opts = {}) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.clip();

    if (!img) {
      // Aesthetic Y2K minimalist gradient placeholder
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, '#E8ECEF');
      g.addColorStop(0.55, '#DDE4E8');
      g.addColorStop(1, '#CFE5E6');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);

      // Subtle architectural grid lines
      ctx.strokeStyle = 'rgba(40, 180, 185, 0.14)';
      ctx.lineWidth = 1.2;
      const step = Math.max(28, Math.round(w / 10));
      for (let gx = x + step; gx < x + w; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx, y + h);
        ctx.stroke();
      }
      for (let gy = y + step; gy < y + h; gy += step) {
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.lineTo(x + w, gy);
        ctx.stroke();
      }

      // Soft cyan decorative circle
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.45, Math.min(w, h) * 0.16, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(40, 221, 214, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      drawRibbonIcon(ctx, x + w * 0.5, y + h * 0.45, Math.min(w, h) * 0.14, 'rgba(34, 179, 186, 0.55)');

      ctx.fillStyle = '#6A747E';
      ctx.font = `500 ${Math.round(Math.min(w, h) * 0.052)}px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('上传或拖入动态配图 (支持 Ctrl+V)', x + w / 2, y + h * 0.68);
      ctx.restore();
      return;
    }

    const fit = opts.fit || 'cover';
    const zoom = opts.zoom || 1;
    const panX = opts.panX || 0;
    const panY = opts.panY || 0;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const boxRatio = w / h;
    const imgRatio = iw / ih;

    let drawW, drawH;
    if (fit === 'contain') {
      ctx.fillStyle = 'rgba(240, 241, 243, 0.72)';
      ctx.fillRect(x, y, w, h);
      if (imgRatio > boxRatio) {
        drawW = w * zoom;
        drawH = (w / imgRatio) * zoom;
      } else {
        drawH = h * zoom;
        drawW = h * imgRatio * zoom;
      }
    } else {
      if (imgRatio > boxRatio) {
        drawH = h * zoom;
        drawW = h * imgRatio * zoom;
      } else {
        drawW = w * zoom;
        drawH = (w / imgRatio) * zoom;
      }
    }

    const maxOffsetX = Math.max(0, (drawW - w) / 2);
    const maxOffsetY = Math.max(0, (drawH - h) / 2);
    const dx = x + (w - drawW) / 2 + panX * (maxOffsetX + (fit === 'contain' ? w * 0.18 : 0));
    const dy = y + (h - drawH) / 2 + panY * (maxOffsetY + (fit === 'contain' ? h * 0.18 : 0));

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, dx, dy, drawW, drawH);
    ctx.restore();
  }

  /**
   * Procedural Text Post Cover ("Text." type — zero official image assets).
   * Supports optional user-uploaded cover background image + customizable tint gradient & title.
   */
  function drawTextCoverArtwork(ctx, post, x, y, w, h, radius, S, topOffset = 0) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.clip();

    const tint = post.textCoverColor || '#23c7c9';
    const customImg = post.textCoverCustom ? getCachedImage(post.textCoverCustom) : null;

    if (customImg) {
      drawClippedPhoto(ctx, customImg, x, y, w, h, 0, { fit: 'cover', zoom: 1 });
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, tint + 'F0');
      g.addColorStop(0.55, tint + '99');
      g.addColorStop(1, '#12283088');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    } else {
      // Sleek procedural architectural teal/slate gradient + subtle geometric blueprint grid
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, tint);
      g.addColorStop(0.45, tint);
      g.addColorStop(0.78, '#2A6A72');
      g.addColorStop(1, '#1D333B');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);

      // Subtle architectural diagonal/perspective blueprint lines on lower half
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.4 * S;
      const baseLineY = y + h * 0.62;
      for (let i = -2; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(x + (i / 6) * w, baseLineY);
        ctx.lineTo(x + ((i - 1.5) / 4.2) * w, y + h);
        ctx.stroke();
      }
      for (let j = 0; j < 5; j++) {
        const ly = baseLineY + (j / 4) * (h * 0.38);
        ctx.beginPath();
        ctx.moveTo(x, ly);
        ctx.lineTo(x + w, ly);
        ctx.stroke();
      }
    }

    // Subtle procedural ribbon watermark at bottom-right
    drawRibbonIcon(ctx, x + w - 76 * S, y + h - 78 * S, 110 * S, 'rgba(255, 255, 255, 0.16)');

    // Coordinate Title (e.g. "Rhodes Island") in open-source TeXGyreHeros-Regular
    const title = (post.title || 'Rhodes Island').trim();
    if (title) {
      const fSize = Math.round(Math.min(w * 0.102, 56 * S));
      const titleY = y + 32 * S + topOffset;
      ctx.font = `700 ${fSize}px ${FONT_HERO}, ${FONT_SANS}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.shadowColor = 'rgba(0, 35, 42, 0.22)';
      ctx.shadowBlur = 12 * S;
      ctx.fillText(title, x + 32 * S, titleY, w - 64 * S);
      ctx.shadowColor = 'transparent';

      ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.fillRect(x + 32 * S, titleY + fSize + 14 * S, 64 * S, 3 * S);
    }
    ctx.restore();
  }

  /**
   * Procedural Music Post Cover ("Music." type — zero official image assets).
   */
  function drawMusicCoverArtwork(ctx, post, x, y, w, h, radius, S, isCompactCard, topOffset = 0) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.clip();

    const accent = post.musicAccentColor || '#47d5d9';
    const baseGrad = ctx.createLinearGradient(x, y, x + w, y + h);
    baseGrad.addColorStop(0, '#E6E9ED');
    baseGrad.addColorStop(0.55, '#D4D8DD');
    baseGrad.addColorStop(1, '#C5CBD2');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(x, y, w, h);

    // Fluid cyan glow
    const glow1 = ctx.createRadialGradient(x + w * 0.25, y + h * 0.78, w * 0.05, x + w * 0.35, y + h * 0.7, w * 0.75);
    glow1.addColorStop(0, accent + 'B8');
    glow1.addColorStop(0.55, accent + '40');
    glow1.addColorStop(1, accent + '00');
    ctx.fillStyle = glow1;
    ctx.fillRect(x, y, w, h);

    const glow2 = ctx.createRadialGradient(x + w * 0.85, y + h * 0.18, w * 0.04, x + w * 0.8, y + h * 0.22, w * 0.55);
    glow2.addColorStop(0, '#FFFFFFCC');
    glow2.addColorStop(0.5, accent + '35');
    glow2.addColorStop(1, '#FFFFFF00');
    ctx.fillStyle = glow2;
    ctx.fillRect(x, y, w, h);

    drawRibbonIcon(ctx, x + w - 62 * S, y + 58 * S, 94 * S, 'rgba(255, 255, 255, 0.24)');

    const albumImg = getCachedImage(post.photoData);

    function drawAlbumBox(ax, ay, sz, rad) {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.20)';
      ctx.shadowBlur = 24 * S;
      ctx.shadowOffsetY = 10 * S;
      roundRectPath(ctx, ax, ay, sz, sz, rad);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();

      if (albumImg) {
        drawClippedPhoto(ctx, albumImg, ax, ay, sz, sz, rad, { fit: 'cover' });
      } else {
        // Minimalist procedural wave album cover placeholder
        ctx.save();
        roundRectPath(ctx, ax, ay, sz, sz, rad);
        ctx.clip();
        const ag = ctx.createLinearGradient(ax, ay, ax + sz, ay + sz);
        ag.addColorStop(0, '#DFF6F6');
        ag.addColorStop(0.5, '#7DE2E0');
        ag.addColorStop(1, '#298F9B');
        ctx.fillStyle = ag;
        ctx.fillRect(ax, ay, sz, sz);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2.5 * S;
        for (let i = 1; i <= 3; i++) {
          ctx.beginPath();
          ctx.arc(ax + sz / 2, ay + sz / 2, (sz * 0.12) * i, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    if (isCompactCard) {
      const pad = 28 * S;
      const topY = y + topOffset;
      const availH = h - topOffset - 46 * S;
      const covSize = Math.min(availH - 12 * S, w * 0.38);
      const covX = x + pad;
      const covY = topY + Math.max(8 * S, (availH - covSize) / 2);
      drawAlbumBox(covX, covY, covSize, 14 * S);

      const infoX = covX + covSize + 22 * S;
      const infoW = x + w - infoX - pad;
      ctx.fillStyle = '#191C20';
      ctx.font = `700 ${Math.round(27 * S)}px ${FONT_SANS}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(post.musicTitle || '未命名曲目', infoX, covY + 12 * S, infoW);

      ctx.fillStyle = '#555A62';
      ctx.font = `500 ${Math.round(20 * S)}px ${FONT_SANS}`;
      ctx.fillText(post.musicArtist || '艺术家 / 厂牌', infoX, covY + 52 * S, infoW);

      drawPlayButton(ctx, infoX + 27 * S, covY + covSize - 30 * S, 54 * S);
    } else {
      const covSize = Math.min(w * 0.68, h * 0.56);
      const covX = x + (w - covSize) / 2;
      const covY = y + h * 0.11;
      drawAlbumBox(covX, covY, covSize, 18 * S);

      const titleY = covY + covSize + 30 * S;
      ctx.fillStyle = '#181B1F';
      ctx.font = `700 ${Math.round(30 * S)}px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(post.musicTitle || '未命名曲目', x + w / 2, titleY, w - 48 * S);

      ctx.fillStyle = '#545961';
      ctx.font = `500 ${Math.round(21 * S)}px ${FONT_SANS}`;
      ctx.fillText(post.musicArtist || '艺术家 / 厂牌', x + w / 2, titleY + 42 * S, w - 48 * S);

      const barW = w * 0.72;
      const barX = x + (w - barW) / 2;
      const barY = titleY + 86 * S;
      roundRectPath(ctx, barX, barY, barW, 5 * S, 3 * S);
      ctx.fillStyle = 'rgba(30, 34, 40, 0.16)';
      ctx.fill();
      roundRectPath(ctx, barX, barY, barW * 0.34, 5 * S, 3 * S);
      ctx.fillStyle = CYAN;
      ctx.fill();

      drawPlayButton(ctx, x + w / 2, barY + 54 * S, 64 * S);
    }
    ctx.restore();
  }

  /**
   * Draw circular avatar (custom uploaded image or sleek initial placeholder).
   */
  function drawCircularAvatar(ctx, img, cx, cy, diam, fallbackChar, ringColor) {
    ctx.save();
    const r = diam / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#D5D8DC';
    ctx.fill();
    ctx.clip();

    if (img) {
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      const side = Math.min(iw, ih);
      const sx = (iw - side) / 2;
      const sy = (ih - side) / 2;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, side, side, cx - r, cy - r, diam, diam);
    } else {
      const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      grad.addColorStop(0, '#4E5864');
      grad.addColorStop(1, '#2D343C');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - r, cy - r, diam, diam);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.round(diam * 0.44)}px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText((fallbackChar || '访').slice(0, 1), cx, cy + diam * 0.03);
    }
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = ringColor || 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = Math.max(1.2, diam * 0.04);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Build the ordered list of active likers (Doctor + custom liker entries).
   */
  function collectActiveLikers(state) {
    const list = [];
    if (state.post.liked) {
      list.push({
        name: getDoctorDisplayName(state),
        avatar: state.doctorAvatar || '',
        isCyan: true,
      });
    }
    const custom = Array.isArray(state.post.customLikes) ? state.post.customLikes : [];
    for (const item of custom) {
      const name = String(item?.name || '').trim();
      if (!name && !item?.avatar) continue;
      list.push({
        name: name || '匿名用户',
        avatar: item.avatar || '',
        isCyan: Boolean(item.isCyan),
      });
    }
    return list;
  }

  /**
   * Draw Like Row with procedural ribbon circle + optional overlapping custom liker avatars + multi-user names!
   */
  function drawLikeRow(ctx, state, x, cy, circleDiam, isModal, maxW, S) {
    ctx.save();
    const r = circleDiam / 2;
    const cx = x + r;
    const likers = collectActiveLikers(state);
    const hasLikes = likers.length > 0;
    const isDoctorLiked = Boolean(state.post.liked);

    // Main circular ribbon like badge
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    if (isDoctorLiked) {
      ctx.fillStyle = CYAN;
      ctx.fill();
      drawRibbonIcon(ctx, cx, cy + circleDiam * 0.02, circleDiam * 0.56, '#FFFFFF');
    } else if (hasLikes) {
      ctx.fillStyle = '#8C929A';
      ctx.fill();
      drawRibbonIcon(ctx, cx, cy + circleDiam * 0.02, circleDiam * 0.56, '#FFFFFF');
    } else {
      ctx.strokeStyle = '#6D7177';
      ctx.lineWidth = Math.max(2, 2.8 * S);
      ctx.stroke();
      drawRibbonIcon(ctx, cx, cy + circleDiam * 0.02, circleDiam * 0.52, '#6D7177');
    }

    let curX = x + circleDiam + 14 * S;
    const fontSize = Math.round((isModal ? 28 : 25) * S);

    // If any liker has an uploaded custom avatar, display a neat overlapping mini avatar cluster!
    const likersWithAvatars = likers.filter((l) => Boolean(l.avatar));
    if (likersWithAvatars.length > 0) {
      const avDiam = Math.round((isModal ? 38 : 34) * S);
      const step = avDiam * 0.74;
      const shown = likersWithAvatars.slice(0, 5);
      shown.forEach((lk, idx) => {
        const avCx = curX + avDiam / 2 + idx * step;
        drawCircularAvatar(ctx, getCachedImage(lk.avatar), avCx, cy, avDiam, lk.name, '#FFFFFF');
      });
      curX += avDiam + (shown.length - 1) * step + 12 * S;
    }

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    if (hasLikes) {
      const suffixText = isModal ? '点赞了此帖' : '';
      const extraText = `等${likers.length}人`;
      ctx.font = `500 ${fontSize}px ${FONT_SANS}`;
      const suffixW = suffixText ? ctx.measureText(suffixText).width : 0;
      const extraW = ctx.measureText(extraText).width;
      const sepW = ctx.measureText('、').width;
      const limitX = x + maxW - suffixW - 6 * S;

      let overflowed = false;
      for (let i = 0; i < likers.length; i++) {
        const lk = likers[i];
        const isLast = i === likers.length - 1;
        const needSep = i > 0;
        ctx.font = `${lk.isCyan ? 700 : 500} ${fontSize}px ${FONT_SANS}`;
        const nw = ctx.measureText(lk.name).width;
        const reserve = isLast ? 0 : extraW;

        if (i > 0 && curX + (needSep ? sepW : 0) + nw + reserve > limitX) {
          overflowed = true;
          break;
        }
        if (needSep) {
          ctx.font = `500 ${fontSize}px ${FONT_SANS}`;
          ctx.fillStyle = '#26282B';
          ctx.fillText('、', curX, cy + 1 * S);
          curX += sepW;
        }
        ctx.font = `${lk.isCyan ? 700 : 500} ${fontSize}px ${FONT_SANS}`;
        ctx.fillStyle = lk.isCyan ? CYAN_TEXT : '#26282B';
        const avail = Math.max(40 * S, limitX - curX - reserve);
        ctx.fillText(lk.name, curX, cy + 1 * S, avail);
        curX += Math.min(nw, avail);
      }

      if (overflowed) {
        ctx.font = `500 ${fontSize}px ${FONT_SANS}`;
        ctx.fillStyle = '#26282B';
        ctx.fillText(extraText, curX, cy + 1 * S);
        curX += extraW;
      }

      if (suffixText) {
        ctx.font = `500 ${fontSize}px ${FONT_SANS}`;
        ctx.fillStyle = '#26282B';
        ctx.fillText(suffixText, curX + 1 * S, cy + 1 * S);
        curX += 1 * S + suffixW;
      }
    } else {
      ctx.font = `500 ${fontSize}px ${FONT_SANS}`;
      ctx.fillStyle = '#575B61';
      ctx.fillText('点赞', curX, cy + 1 * S);
      curX += ctx.measureText('点赞').width;
    }

    ctx.restore();
    return { x, y: cy - r, w: Math.max(circleDiam + 60 * S, curX - x), h: circleDiam };
  }

  /**
   * Draw frosted Gaussian-blurred backdrop inside Detail Modal.
   */
  function drawModalBlurredBackdrop(ctx, img, x, y, w, h, blurStrength, tintColor) {
    ctx.save();
    ctx.fillStyle = '#CFD1D4';
    ctx.fillRect(x, y, w, h);

    if (img && blurStrength > 0) {
      if (!offscreenBlurCanvas) {
        offscreenBlurCanvas = document.createElement('canvas');
      }
      const bw = 420;
      const bh = Math.round((bw * h) / w);
      offscreenBlurCanvas.width = bw;
      offscreenBlurCanvas.height = bh;
      const bctx = offscreenBlurCanvas.getContext('2d');
      bctx.clearRect(0, 0, bw, bh);

      const blurPx = Math.max(4, Math.round(blurStrength * 0.40));
      bctx.save();
      if ('filter' in bctx) {
        bctx.filter = `blur(${blurPx}px) saturate(1.12)`;
      }
      bctx.globalAlpha = 0.78;
      bctx.drawImage(img, bw * 0.14, bh * 0.02, bw * 0.33, bh * 0.96);
      bctx.globalAlpha = 0.72;
      bctx.drawImage(img, bw * 0.50, -bh * 0.04, bw * 0.34, bh * 1.08);
      bctx.restore();

      ctx.globalAlpha = 0.92;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(offscreenBlurCanvas, x, y, w, h);

      ctx.globalAlpha = 1;
      const veil = ctx.createLinearGradient(x, y, x + w, y);
      veil.addColorStop(0, 'rgba(205, 207, 210, 0.96)');
      veil.addColorStop(0.13, 'rgba(216, 218, 221, 0.42)');
      veil.addColorStop(0.45, 'rgba(214, 216, 220, 0.24)');
      veil.addColorStop(0.76, 'rgba(210, 212, 216, 0.36)');
      veil.addColorStop(0.88, 'rgba(204, 206, 210, 0.92)');
      veil.addColorStop(1, 'rgba(204, 206, 210, 0.98)');
      ctx.fillStyle = veil;
      ctx.fillRect(x, y, w, h);
    } else if (tintColor && blurStrength > 0) {
      // Soft procedural tinted glow when in Text. or Music. mode with no custom image
      const g = ctx.createRadialGradient(x + w * 0.42, y + h * 0.48, w * 0.06, x + w * 0.46, y + h * 0.5, w * 0.52);
      g.addColorStop(0, tintColor + '55');
      g.addColorStop(0.6, tintColor + '1C');
      g.addColorStop(1, tintColor + '00');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
  }

  /**
   * Draw Detail Modal right column (Author + Caption + Custom Likes + Custom Comments).
   */
  function drawModalRightColumn(ctx, state, x, y, maxW, maxH, avatarImg, S, hitRegions) {
    const post = state.post;
    let curY = y;

    // 1. Author Avatar + Name
    const avatarDiam = 72 * S;
    drawCircularAvatar(ctx, avatarImg, x + avatarDiam / 2, curY + avatarDiam / 2, avatarDiam, post.authorName);

    ctx.fillStyle = '#33363B';
    ctx.font = `500 ${Math.round(31 * S)}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(post.authorName || '未命名作者', x + avatarDiam + 16 * S, curY + avatarDiam / 2 + 2 * S);

    curY += avatarDiam + 32 * S;

    // 2. Post Text Body
    const bodyFontSize = Math.round(28 * S);
    const bodyLineH = bodyFontSize * 1.58;
    ctx.font = `500 ${bodyFontSize}px ${FONT_SANS}`;
    const bodyLines = layoutRichText(ctx, post.text || '', bodyFontSize, maxW, 13, '#16181A');
    const bodyH = drawRichTextLines(ctx, bodyLines, x + 4 * S, curY, bodyFontSize, bodyLineH, '#16181A');
    curY += Math.max(bodyH, bodyLineH) + 32 * S;

    // 3. Like Row (Doctor + Custom Likers with optional avatars)
    const likeDiam = 62 * S;
    const likeHit = drawLikeRow(ctx, state, x + 4 * S, curY + likeDiam / 2, likeDiam, true, maxW, S);
    hitRegions.push({ type: 'modal_like', rect: likeHit });
    curY += likeDiam + 28 * S;

    // 4. Custom Comments
    const comments = Array.isArray(post.comments) ? post.comments.filter((c) => c && (c.author || c.text || c.isDoctor)) : [];
    if (comments.length > 0 && curY < y + maxH - 40 * S) {
      ctx.strokeStyle = 'rgba(40, 44, 52, 0.14)';
      ctx.lineWidth = 1.5 * S;
      ctx.beginPath();
      ctx.moveTo(x + 4 * S, curY);
      ctx.lineTo(x + maxW, curY);
      ctx.stroke();
      curY += 22 * S;

      const cAvatarDiam = 44 * S;
      const cNameFont = Math.round(22 * S);
      const cTextFont = Math.round(22 * S);
      const cLineH = cTextFont * 1.48;

      for (const c of comments) {
        if (curY > y + maxH - 36 * S) break;
        const cImg = getCachedImage(c.avatar || (c.isDoctor ? state.doctorAvatar : ''));
        const authorLabel = c.isDoctor ? getDoctorDisplayName(state) : (c.author || '评论者');

        if (cImg) {
          drawCircularAvatar(ctx, cImg, x + 4 * S + cAvatarDiam / 2, curY + cAvatarDiam / 2, cAvatarDiam, authorLabel);
        } else if (c.isDoctor) {
          ctx.beginPath();
          ctx.arc(x + 4 * S + cAvatarDiam / 2, curY + cAvatarDiam / 2, cAvatarDiam / 2, 0, Math.PI * 2);
          ctx.fillStyle = CYAN;
          ctx.fill();
          drawRibbonIcon(ctx, x + 4 * S + cAvatarDiam / 2, curY + cAvatarDiam / 2 + 1 * S, cAvatarDiam * 0.56, '#FFFFFF');
        } else {
          drawCircularAvatar(ctx, null, x + 4 * S + cAvatarDiam / 2, curY + cAvatarDiam / 2, cAvatarDiam, authorLabel);
        }

        const textColX = x + 4 * S + cAvatarDiam + 14 * S;
        const textColW = maxW - (cAvatarDiam + 24 * S);

        ctx.font = `700 ${cNameFont}px ${FONT_SANS}`;
        ctx.fillStyle = c.isDoctor ? CYAN_TEXT : '#32363C';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(authorLabel, textColX, curY + 2 * S);

        ctx.font = `500 ${cTextFont}px ${FONT_SANS}`;
        const cLines = layoutRichText(ctx, c.text || '', cTextFont, textColW, 4, '#1F2226');
        const cTextH = drawRichTextLines(ctx, cLines, textColX, curY + cNameFont + 8 * S, cTextFont, cLineH, '#1F2226');

        curY += Math.max(cAvatarDiam, cNameFont + 8 * S + cTextH) + 20 * S;
      }
    }
  }

  /**
   * Mode 1: Pure Floating Detail Modal ("纯净动态弹窗").
   */
  function drawCleanModal(ctx, state, modalX, modalY, modalW, modalH, S, hitRegions) {
    const post = state.post;
    const ptype = post.postType || 'pic';
    const radius = 20 * S;
    const titleBarH = 46 * S;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.26)';
    ctx.shadowBlur = 40 * S;
    ctx.shadowOffsetY = 14 * S;
    roundRectPath(ctx, modalX, modalY, modalW, modalH, radius);
    ctx.fillStyle = '#CFD1D4';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    roundRectPath(ctx, modalX, modalY, modalW, modalH, radius);
    ctx.clip();

    // Title Bar
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(modalX, modalY, modalW, titleBarH);

    const defaultWinTitle = ptype === 'music' ? 'Music.' : ptype === 'text' ? 'Text.' : 'Pic.';
    ctx.fillStyle = '#75797F';
    ctx.font = `400 ${Math.round(23 * S)}px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(post.windowTitle || defaultWinTitle, modalX + 20 * S, modalY + titleBarH / 2 + 1 * S);

    // Close button
    const closeR = 19.5 * S;
    const closeCX = modalX + modalW - 28 * S;
    const closeCY = modalY + titleBarH / 2;
    ctx.beginPath();
    ctx.arc(closeCX, closeCY, closeR, 0, Math.PI * 2);
    ctx.fillStyle = CYAN;
    ctx.fill();
    const xr = 8.5 * S;
    ctx.strokeStyle = '#111214';
    ctx.lineWidth = 2.8 * S;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(closeCX - xr, closeCY - xr);
    ctx.lineTo(closeCX + xr, closeCY + xr);
    ctx.moveTo(closeCX + xr, closeCY - xr);
    ctx.lineTo(closeCX - xr, closeCY + xr);
    ctx.stroke();

    // Frosted Blurred Backdrop
    const bodyY = modalY + titleBarH;
    const bodyH = modalH - titleBarH;
    const backdropImg =
      ptype === 'text' ? getCachedImage(post.textCoverCustom) : getCachedImage(post.photoData);
    const tintColor =
      ptype === 'text' ? post.textCoverColor || '#23c7c9' : ptype === 'music' ? post.musicAccentColor || '#47d5d9' : null;
    drawModalBlurredBackdrop(ctx, backdropImg, modalX, bodyY, modalW, bodyH, post.backdropBlur ?? 34, tintColor);

    // Visual Showcase + Right Column
    const avatarImg = getCachedImage(post.authorAvatar);
    const showLeftVisual = ptype === 'pic' || ptype === 'music' || (ptype === 'text' && post.showTextCover !== false);

    if (showLeftVisual) {
      const maxPhotoH = bodyH - 64 * S;
      const maxPhotoW = modalW * 0.44;
      let photoW, photoH;

      if (ptype === 'text') {
        photoW = Math.min(maxPhotoW * 1.12, 740 * S);
        photoH = Math.min(maxPhotoH, photoW / 1.38);
      } else if (ptype === 'music') {
        photoW = Math.min(maxPhotoW * 1.02, 620 * S);
        photoH = Math.min(maxPhotoH, 660 * S);
      } else {
        const aspectMode = post.photoAspect || 'portrait';
        const photoImg = getCachedImage(post.photoData);
        if (aspectMode === 'square') {
          const side = Math.min(maxPhotoW, maxPhotoH * 0.92);
          photoW = side;
          photoH = side;
        } else if (aspectMode === 'landscape') {
          photoW = Math.min(maxPhotoW * 1.12, maxPhotoH * 1.33);
          photoH = photoW * 0.72;
        } else if (aspectMode === 'auto' && photoImg) {
          const ratio = photoImg.naturalWidth / photoImg.naturalHeight;
          if (ratio >= 1) {
            photoW = Math.min(maxPhotoW * 1.1, maxPhotoH * ratio);
            photoH = photoW / ratio;
          } else {
            photoH = maxPhotoH;
            photoW = Math.min(maxPhotoW, photoH * ratio);
          }
        } else {
          photoH = maxPhotoH;
          photoW = Math.min(maxPhotoW, photoH * 0.75);
        }
      }

      const leftZoneW = modalW * 0.54;
      const photoX = modalX + (leftZoneW - photoW) / 2 + modalW * 0.032;
      const photoY = bodyY + (bodyH - photoH) / 2;

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.14)';
      ctx.shadowBlur = 26 * S;
      ctx.shadowOffsetY = 8 * S;
      roundRectPath(ctx, photoX, photoY, photoW, photoH, 20 * S);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();

      if (ptype === 'text') {
        drawTextCoverArtwork(ctx, post, photoX, photoY, photoW, photoH, 20 * S, S);
      } else if (ptype === 'music') {
        drawMusicCoverArtwork(ctx, post, photoX, photoY, photoW, photoH, 20 * S, S, false);
      } else {
        drawClippedPhoto(ctx, getCachedImage(post.photoData), photoX, photoY, photoW, photoH, 20 * S, {
          fit: post.photoFit || 'cover',
          zoom: post.photoZoom || 1,
          panX: post.photoPanX || 0,
          panY: post.photoPanY || 0,
        });
      }

      const rightX = Math.max(photoX + photoW + 72 * S, modalX + modalW * 0.595);
      const rightW = modalX + modalW - rightX - 54 * S;
      drawModalRightColumn(ctx, state, rightX, bodyY + 38 * S, rightW, bodyH - 70 * S, avatarImg, S, hitRegions);
    } else {
      const contentW = Math.min(modalW * 0.68, 1080 * S);
      const contentX = modalX + (modalW - contentW) / 2;
      drawModalRightColumn(ctx, state, contentX, bodyY + 56 * S, contentW, bodyH - 96 * S, avatarImg, S, hitRegions);
    }

    ctx.restore();
  }

  /**
   * Mode 2: Standalone Channel Feed Card ("频道首页单张卡片").
   * Matches the official feed card layout pixel-for-pixel:
   *  - Pure white (#FFFFFF) card shell & thin white top title strip (h = 35/587 * cardW)
   *  - 100% full-bleed edge-to-edge cover artwork (ZERO left/right/top inner padding!)
   *  - Author circular avatar + codename overlaid on top-left of the cover
   *  - Smooth multi-stop white gradient melting the bottom ~15.5% of the cover into white
   *  - Clean white caption + bottom like bar (padX = 28/587 * cardW, likeDiam = 52/587 * cardW)
   */
  function renderStandaloneFeedCard(canvas, state, hitRegions) {
    const post = state.post;
    const ptype = post.postType || 'pic';
    const S = 1.65; // High-DPI scale (card = 969px wide)
    const padCanvas = Math.round(64 * S);
    const cardW = Math.round(587 * S);
    const padX = Math.round(28 * S);
    const radius = Math.round(20 * S);

    const hasVisualCover =
      ptype === 'pic' ||
      ptype === 'music' ||
      (ptype === 'text' && post.showTextCover !== false);

    // Official titleBar h = 35 on cardW = 587
    const titleBarH = hasVisualCover ? Math.round(35 * S) : 0;
    const defaultTitle = ptype === 'music' ? 'Music.' : ptype === 'text' ? 'Text.' : 'Pic.';

    // Full-bleed cover height matching official aspect ratios
    let coverH = 0;
    if (hasVisualCover) {
      if (ptype === 'music' || ptype === 'text') {
        // Official coverAspectRatio = 1.456 (width / height) -> height = cardW / 1.456
        coverH = Math.round(cardW / 1.456);
      } else {
        const aspect = post.photoAspect || 'portrait';
        const img = getCachedImage(post.photoData);
        if (aspect === 'square') coverH = cardW;
        else if (aspect === 'landscape') coverH = Math.round(cardW * 0.75);
        else if (aspect === 'auto' && img) {
          const r = img.naturalHeight / img.naturalWidth;
          coverH = Math.round(Math.max(cardW * 0.55, Math.min(cardW * 1.55, cardW * r)));
        } else {
          // Official portrait ratio (~1.38 - 1.414 on Leto/Kirara cards)
          coverH = Math.round(cardW * 1.38);
        }
      }
    }

    // Measure bottom caption lines
    const tmpCtx = canvas.getContext('2d');
    const fontSize = Math.round(25 * S);
    const lineHeight = Math.round(fontSize * 1.48);
    tmpCtx.font = `500 ${fontSize}px ${FONT_SANS}`;
    const textMaxW = cardW - padX * 2;
    const maxLines = state.cardTruncate !== false ? 2 : 14;
    const lines =
      ptype === 'music' && !post.showMusicCardCaption
        ? []
        : layoutRichText(tmpCtx, post.text || '', fontSize, textMaxW, maxLines, '#1F2124');
    const textBlockH = lines.length > 0 ? lines.length * lineHeight : 0;

    // If text-only card with NO visual cover, author sits above caption; otherwise author overlays cover top-left
    const inlineAuthorH = !hasVisualCover && state.cardShowAuthor !== false ? Math.round(68 * S) : 0;
    const captionTopPad = lines.length > 0 ? Math.round((hasVisualCover ? 10 : 20) * S) : 0;
    const likeTopGap = Math.round((lines.length > 0 ? 18 : 16) * S);
    const likeDiam = Math.round(52 * S);
    const bottomPad = Math.round(22 * S);

    const cardH =
      titleBarH +
      coverH +
      inlineAuthorH +
      captionTopPad +
      textBlockH +
      likeTopGap +
      likeDiam +
      bottomPad;

    const W = cardW + padCanvas * 2;
    const H = cardH + padCanvas * 2;
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    // Optional outer backdrop
    if (state.cleanBg === 'light') {
      ctx.fillStyle = '#D8DADF';
      ctx.fillRect(0, 0, W, H);
    } else if (state.cleanBg === 'wireframe') {
      drawProceduralWireframeBg(ctx, W, H, S * 0.72);
    }

    const x = padCanvas;
    const y = padCanvas;

    ctx.save();
    // Card outer shadow + PURE WHITE card shell
    ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
    ctx.shadowBlur = 32 * S;
    ctx.shadowOffsetY = 10 * S;
    roundRectPath(ctx, x, y, cardW, cardH, radius);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    roundRectPath(ctx, x, y, cardW, cardH, radius);
    ctx.clip();

    let curY = y;

    // 1. White Top Title Strip ("Pic." / "Text." / "Music.")
    if (hasVisualCover) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, curY, cardW, titleBarH);
      ctx.fillStyle = '#7D8187';
      ctx.font = `400 ${Math.round(18 * S)}px ${FONT_MONO}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(post.windowTitle || defaultTitle, x + 18 * S, curY + titleBarH / 2 + 1 * S);
      curY += titleBarH;

      // 2. 100% Full-Bleed Edge-to-Edge Cover Artwork (ZERO margins, ZERO inner radius!)
      const coverY = curY;
      const authorTopOffset = state.cardShowAuthor !== false ? Math.round(86 * S) : 0;
      if (ptype === 'music') {
        drawMusicCoverArtwork(ctx, post, x, coverY, cardW, coverH, 0, S, true, authorTopOffset);
      } else if (ptype === 'text') {
        drawTextCoverArtwork(ctx, post, x, coverY, cardW, coverH, 0, S, authorTopOffset);
      } else {
        drawClippedPhoto(ctx, getCachedImage(post.photoData), x, coverY, cardW, coverH, 0, {
          fit: post.photoFit || 'cover',
          zoom: post.photoZoom || 1,
          panX: post.photoPanX || 0,
          panY: post.photoPanY || 0,
        });
      }

      // 3. Official Smooth White Bottom Gradient Fade melting cover into white bottom area
      const fadeH = Math.round(Math.min(coverH * 0.24, 96 * S));
      const fadeY = coverY + coverH - fadeH;
      const whiteFade = ctx.createLinearGradient(0, fadeY, 0, coverY + coverH + 2);
      whiteFade.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
      whiteFade.addColorStop(0.24, 'rgba(255, 255, 255, 0.14)');
      whiteFade.addColorStop(0.52, 'rgba(255, 255, 255, 0.46)');
      whiteFade.addColorStop(0.78, 'rgba(255, 255, 255, 0.82)');
      whiteFade.addColorStop(0.95, 'rgba(255, 255, 255, 0.98)');
      whiteFade.addColorStop(1.0, 'rgba(255, 255, 255, 1)');
      ctx.fillStyle = whiteFade;
      ctx.fillRect(x, fadeY, cardW, fadeH + 2);

      // 4. Author Avatar + Name overlaid on Top-Left of cover (official placement!)
      if (state.cardShowAuthor !== false) {
        const avD = Math.round(62 * S);
        const avX = x + 28 * S;
        const avY = coverY + 24 * S;
        const useDarkText = ptype === 'music';

        // Gentle top readability gradient behind white author text on photo covers
        if (!useDarkText && ptype === 'pic') {
          const topShade = ctx.createLinearGradient(0, coverY, 0, coverY + 115 * S);
          topShade.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
          topShade.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = topShade;
          ctx.fillRect(x, coverY, cardW, 115 * S);
        }

        drawCircularAvatar(
          ctx,
          getCachedImage(post.authorAvatar),
          avX + avD / 2,
          avY + avD / 2,
          avD,
          post.authorName,
          useDarkText ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.45)'
        );

        ctx.save();
        ctx.font = `600 ${Math.round(26 * S)}px ${FONT_SANS}`;
        ctx.fillStyle = useDarkText ? '#4A4A4A' : '#FFFFFF';
        if (!useDarkText) {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
          ctx.shadowBlur = 10 * S;
          ctx.shadowOffsetY = 1 * S;
        }
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(post.authorName || '未命名作者', avX + avD + 14 * S, avY + avD / 2 + 1 * S);
        ctx.restore();
      }

      curY += coverH;
    } else if (state.cardShowAuthor !== false) {
      // Plain text card without visual cover: author header sits at top of white area
      const avD = Math.round(48 * S);
      const avCy = curY + inlineAuthorH * 0.58;
      drawCircularAvatar(ctx, getCachedImage(post.authorAvatar), x + padX + avD / 2, avCy, avD, post.authorName);
      ctx.fillStyle = '#33363B';
      ctx.font = `600 ${Math.round(24 * S)}px ${FONT_SANS}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(post.authorName || '未命名作者', x + padX + avD + 12 * S, avCy + 1 * S);
      curY += inlineAuthorH;
    }

    // 5. Bottom Pure-White Caption Snippet
    if (lines.length > 0) {
      curY += captionTopPad;
      ctx.font = `500 ${fontSize}px ${FONT_SANS}`;
      drawRichTextLines(ctx, lines, x + padX, curY, fontSize, lineHeight, '#1F2124');

      // Subtle white fade on last line when truncated
      const lastLine = lines[lines.length - 1];
      const isTruncated = lastLine && lastLine.length > 0 && lastLine[lastLine.length - 1].text === '…';
      if (isTruncated) {
        const tFadeH = lineHeight * 1.05;
        const tFadeY = curY + textBlockH - tFadeH;
        const fg = ctx.createLinearGradient(0, tFadeY, 0, tFadeY + tFadeH);
        fg.addColorStop(0, 'rgba(255, 255, 255, 0)');
        fg.addColorStop(1, 'rgba(255, 255, 255, 0.78)');
        ctx.fillStyle = fg;
        ctx.fillRect(x, tFadeY, cardW, tFadeH + 4 * S);
      }
      curY += textBlockH;
    }

    // 6. Bottom Like Bar
    const likeCenterY = curY + likeTopGap + likeDiam / 2;
    const likeHit = drawLikeRow(ctx, state, x + padX, likeCenterY, likeDiam, false, cardW - padX * 2, S);
    hitRegions.push({ type: 'modal_like', rect: likeHit });

    ctx.restore();
  }

  /**
   * Main scene render entry point.
   */
  async function renderScene(canvas, state) {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const srcs = new Set();
    if (state.post.photoData) srcs.add(state.post.photoData);
    if (state.post.textCoverCustom) srcs.add(state.post.textCoverCustom);
    if (state.post.authorAvatar) srcs.add(state.post.authorAvatar);
    if (state.doctorAvatar) srcs.add(state.doctorAvatar);
    if (Array.isArray(state.post.customLikes)) {
      for (const lk of state.post.customLikes) {
        if (lk && lk.avatar) srcs.add(lk.avatar);
      }
    }
    if (Array.isArray(state.post.comments)) {
      for (const c of state.post.comments) {
        if (c && c.avatar) srcs.add(c.avatar);
      }
    }
    await Promise.all(Array.from(srcs).map(loadImage));

    const hitRegions = [];
    const mode = state.mode || 'clean_modal';

    if (mode === 'feed_card') {
      renderStandaloneFeedCard(canvas, state, hitRegions);
      return hitRegions;
    }

    // Clean Detail Modal Mode
    const W = 1860;
    const H = 920;
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    const S = 1.0;
    if (state.cleanBg === 'light') {
      ctx.fillStyle = '#D8DADF';
      ctx.fillRect(0, 0, W, H);
    } else if (state.cleanBg === 'wireframe') {
      drawProceduralWireframeBg(ctx, W, H, S);
    }

    const modalW = 1720;
    const modalH = 798;
    drawCleanModal(ctx, state, (W - modalW) / 2, (H - modalH) / 2, modalW, modalH, S, hitRegions);
    return hitRegions;
  }

  global.RICC_RENDERER = {
    renderScene,
    getDoctorDisplayName,
    loadImage,
    CYAN,
    CYAN_TEXT,
  };
})(window);
