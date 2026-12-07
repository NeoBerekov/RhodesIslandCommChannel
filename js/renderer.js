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
   * Draw a 5-pointed hollow star (for the upper-left procedural starburst band).
   */
  function drawOutlinedStar(ctx, cx, cy, outerR, fill, stroke, lw) {
    const innerR = outerR * 0.42;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? outerR : innerR;
      const x = cx + Math.cos(ang) * r;
      const y = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  /**
   * Procedural 3D wireframe terrain backdrop.
   * When `includeDecor` is true (full_modal / feed modes), also draws hollow CHANNEL display text,
   * upper-left starburst divider, decorative orbit rings, and bottom telemetry watermark.
   */
  function drawProceduralWireframeBg(ctx, W, H, S, includeDecor = false) {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#BCBEC1');
    bgGrad.addColorStop(0.5, '#C4C6C9');
    bgGrad.addColorStop(1, '#B5B7BA');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    const horizonY = H * 0.50;
    const cols = includeDecor ? 40 : 30;
    const rows = includeDecor ? 24 : 18;
    const vanishX = W * 0.49;
    function project(gx, gz) {
      const depth = Math.pow(gz, 1.82);
      const spread = 0.28 + depth * 2.15;
      const sx = vanishX + gx * W * 0.48 * spread;
      const hill =
        Math.sin(gx * 3.0 + gz * 4.4) * 0.022 +
        Math.cos(gx * 5.0 - gz * 3.1) * 0.014 +
        Math.sin(gx * 1.4 - 0.8) * 0.024 * (1 - gz * 0.5);
      const sy = horizonY + depth * (H - horizonY) * 1.15 - hill * H * (0.25 + depth * 0.88);
      return [sx, sy];
    }
    const grid = [];
    for (let r = 0; r <= rows; r++) {
      const gz = 0.03 + (r / rows) * 0.99;
      const rowPts = [];
      for (let c = 0; c <= cols; c++) {
        rowPts.push(project(-1.6 + (c / cols) * 3.2, gz));
      }
      grid.push({ gz, pts: rowPts });
    }
    for (let r = 0; r <= rows; r++) {
      const { gz, pts } = grid[r];
      ctx.strokeStyle = `rgba(60, 64, 70, ${Math.min(0.40, Math.pow(gz, 1.1) * 0.44).toFixed(3)})`;
      ctx.lineWidth = (0.8 + gz * 1.05) * S;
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
      const grad = ctx.createLinearGradient(0, horizonY, 0, H);
      grad.addColorStop(0, 'rgba(60, 63, 68, 0.04)');
      grad.addColorStop(0.4, 'rgba(60, 63, 68, 0.22)');
      grad.addColorStop(1, 'rgba(55, 58, 63, 0.44)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.1 * S;
      ctx.stroke();
    }
    const mist = ctx.createLinearGradient(0, horizonY - 20 * S, 0, horizonY + 130 * S);
    mist.addColorStop(0, 'rgba(196, 198, 201, 1)');
    mist.addColorStop(0.5, 'rgba(196, 198, 201, 0.55)');
    mist.addColorStop(1, 'rgba(196, 198, 201, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, horizonY - 25 * S, W, 160 * S);
    ctx.restore();

    if (!includeDecor) return;

    // Giant hollow outlined display text across background
    ctx.save();
    ctx.font = `900 ${Math.round(118 * S)}px ${FONT_HERO}, "Arial Black", ${FONT_SANS}`;
    ctx.strokeStyle = 'rgba(78, 82, 88, 0.42)';
    ctx.lineWidth = 2.2 * S;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.strokeText('RHODES ISLAND COMMUNICATION CHANNEL', W * 0.52, H * 0.31);
    ctx.restore();

    // Decorative orbiting circles + ">:D" motif on lower right (pure vector)
    ctx.save();
    const ox = W * 0.80;
    const oy = H * 0.78;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 3.2 * S;
    ctx.beginPath();
    ctx.arc(ox - 110 * S, oy - 85 * S, 78 * S, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(62, 66, 72, 0.45)';
    ctx.lineWidth = 1.6 * S;
    ctx.beginPath();
    ctx.arc(ox - 110 * S, oy - 85 * S, 81 * S, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ox + 20 * S, oy + 72 * S, 195 * S, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = `700 ${Math.round(36 * S)}px ${FONT_MONO}`;
    ctx.lineWidth = 2.5 * S;
    ctx.strokeStyle = 'rgba(48, 52, 58, 0.72)';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.strokeText('>:D', ox + 40 * S, oy - 74 * S);
    ctx.fillText('>:D', ox + 40 * S, oy - 74 * S);
    ctx.restore();

    // Upper-left procedural bifurcated star divider
    ctx.save();
    const starLineY = 194 * S;
    const xStart = 0;
    const xFork = 240 * S;
    const xEnd = 468 * S;
    const yUp = 102 * S;
    const yDn = 278 * S;

    function drawDoubleTrack(x1, y1, x2, y2) {
      ctx.lineWidth = 5.2 * S;
      ctx.strokeStyle = 'rgba(65, 68, 72, 0.74)';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.lineWidth = 2.4 * S;
      ctx.strokeStyle = '#C8CACD';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    drawDoubleTrack(xStart, starLineY, xFork, starLineY);
    drawDoubleTrack(xFork, starLineY, xEnd, yUp);
    drawDoubleTrack(xFork, starLineY, xEnd, yDn);

    const starR = 12.5 * S;
    for (let i = 0; i < 4; i++) {
      const sx = (58 + i * 48) * S;
      drawOutlinedStar(ctx, sx, starLineY - 22 * S, starR, '#D4D6D9', '#3E4146', 1.6 * S);
      drawOutlinedStar(ctx, sx, starLineY + 22 * S, starR, '#D4D6D9', '#3E4146', 1.6 * S);
    }
    for (let i = 1; i <= 4; i++) {
      const t = i / 4.4;
      const ux = xFork + (xEnd - xFork) * t;
      const uy = starLineY + (yUp - starLineY) * t;
      const dy = starLineY + (yDn - starLineY) * t;
      drawOutlinedStar(ctx, ux - 8 * S, uy - 22 * S, starR, '#D4D6D9', '#3E4146', 1.6 * S);
      drawOutlinedStar(ctx, ux - 8 * S, dy + 22 * S, starR, '#D4D6D9', '#3E4146', 1.6 * S);
    }
    ctx.restore();

    // Bottom-left subtle monospace telemetry watermark
    ctx.save();
    ctx.font = `400 ${Math.round(18.5 * S)}px ${FONT_MONO}`;
    ctx.fillStyle = 'rgba(245, 247, 250, 0.38)';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    const footY = H * 0.902;
    const lineGap = 27 * S;
    ctx.fillText('LINK UP AND LIVE REAL.', 48 * S, footY);
    ctx.fillText(
      "INTRODUCING THE RHODES ISLAND COMMUNICATION CHANNEL (RICC): THE ULTIMATE SOLUTION TO OUR OPERATORS' DEMAND FOR SOCIAL CONNECTION.",
      48 * S,
      footY + lineGap
    );
    ctx.fillText('ACCESS NOW', 48 * S, footY + lineGap * 2);
    ctx.restore();
  }

  /**
   * Top-left floating pill header (100% pure vector + open-source SourceCodePro-Medium).
   */
  function drawHeaderPill(ctx, S) {
    ctx.save();
    const x = 27 * S;
    const y = 14 * S;
    const w = 786 * S;
    const h = 122 * S;
    const r = h / 2;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.14)';
    ctx.shadowBlur = 18 * S;
    ctx.shadowOffsetY = 6 * S;
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = '#EAECEF';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    const ax = x + 46 * S;
    const ay = y + h / 2;
    ctx.strokeStyle = '#121315';
    ctx.lineWidth = 4.4 * S;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ax + 78 * S, ay);
    ctx.lineTo(ax, ay);
    ctx.moveTo(ax + 25 * S, ay - 23 * S);
    ctx.lineTo(ax, ay);
    ctx.lineTo(ax + 25 * S, ay + 23 * S);
    ctx.stroke();

    drawRibbonIcon(ctx, x + 250 * S, ay + 2 * S, 70 * S, CYAN);

    ctx.fillStyle = '#151618';
    ctx.font = `400 ${Math.round(33 * S)}px ${FONT_MONO}`;
    ctx.textBaseline = 'middle';
    ctx.fillText('-/', x + 302 * S, ay + 1 * S);

    ctx.font = `400 ${Math.round(28 * S)}px ${FONT_MONO}`;
    ctx.fillStyle = '#141517';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('Rhodes Island', x + 354 * S, y + 55 * S);
    ctx.fillText('Communication Channel.', x + 354 * S, y + 91 * S);
    ctx.restore();
  }

  /**
   * Bottom-left procedural 3D sphere cluster filter widget + floating pill badge.
   */
  function drawFilterWidget(ctx, H, S, filterIcon, label) {
    ctx.save();
    const cx = 148 * S;
    const cy = H * 0.835;
    const r = 27 * S;
    const gap = 58 * S;

    // Outer curved parentheses (   )
    ctx.strokeStyle = '#2B2E32';
    ctx.lineWidth = 10.5 * S;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx - 24 * S, cy - 2 * S, 54 * S, Math.PI * 0.82, Math.PI * 1.18);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 24 * S, cy - 2 * S, 54 * S, -Math.PI * 0.18, Math.PI * 0.18);
    ctx.stroke();

    function drawSphere(sx, sy, rad, isDark, hasTail) {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.24)';
      ctx.shadowBlur = 12 * S;
      ctx.shadowOffsetY = 6 * S;
      ctx.beginPath();
      if (hasTail) {
        ctx.arc(sx, sy, rad, Math.PI * 0.42, Math.PI * 2.34);
        ctx.quadraticCurveTo(sx + rad * 0.12, sy + rad * 1.25, sx - rad * 0.24, sy + rad * 1.38);
        ctx.quadraticCurveTo(
          sx - rad * 0.1,
          sy + rad * 1.05,
          sx + Math.cos(Math.PI * 0.42) * rad,
          sy + Math.sin(Math.PI * 0.42) * rad
        );
        ctx.closePath();
      } else {
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      }
      const grad = ctx.createRadialGradient(sx - rad * 0.3, sy - rad * 0.35, rad * 0.1, sx, sy, rad * 1.15);
      if (isDark) {
        grad.addColorStop(0, '#555A60');
        grad.addColorStop(0.55, '#2E3136');
        grad.addColorStop(1, '#181A1D');
      } else {
        grad.addColorStop(0, '#5AF2EA');
        grad.addColorStop(0.52, '#22C2BE');
        grad.addColorStop(1, '#0F6A6E');
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    }

    if (filterIcon === 'favorites') {
      // Procedural 3D-shaded ribbon + dark dot
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.24)';
      ctx.shadowBlur = 14 * S;
      ctx.shadowOffsetY = 6 * S;
      drawRibbonIcon(ctx, cx - 6 * S, cy + 6 * S, 96 * S, '#24C7C3');
      ctx.restore();
      drawSphere(cx + 30 * S, cy - 30 * S, 19 * S, true, false);
    } else if (filterIcon === 'hashtag') {
      // Procedural 3D-styled cyan/dark "#" bars
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.24)';
      ctx.shadowBlur = 12 * S;
      ctx.shadowOffsetY = 6 * S;
      ctx.lineCap = 'round';
      ctx.lineWidth = 18 * S;
      ctx.strokeStyle = '#24C7C3';
      ctx.beginPath();
      ctx.moveTo(cx - 14 * S, cy - 42 * S);
      ctx.lineTo(cx - 26 * S, cy + 42 * S);
      ctx.moveTo(cx + 22 * S, cy - 42 * S);
      ctx.lineTo(cx + 10 * S, cy + 42 * S);
      ctx.moveTo(cx - 42 * S, cy - 16 * S);
      ctx.lineTo(cx + 42 * S, cy - 16 * S);
      ctx.stroke();
      ctx.strokeStyle = '#2E3136';
      ctx.beginPath();
      ctx.moveTo(cx - 44 * S, cy + 18 * S);
      ctx.lineTo(cx + 40 * S, cy + 18 * S);
      ctx.stroke();
      ctx.restore();
    } else {
      // Classic 2x2 sphere cluster
      drawSphere(cx - gap * 0.48, cy - gap * 0.48, r, false, false);
      drawSphere(cx + gap * 0.48, cy - gap * 0.48, r, false, false);
      drawSphere(cx - gap * 0.48, cy + gap * 0.48, r, false, false);
      drawSphere(cx + gap * 0.48, cy + gap * 0.48, r, true, true);
    }

    // Floating white pill badge ("全部" / "我的赞" / custom)
    const tagText = (label || '全部').trim();
    if (tagText) {
      ctx.font = `600 ${Math.round(23 * S)}px ${FONT_SANS}`;
      const tw = ctx.measureText(tagText).width;
      const pillW = Math.max(78 * S, tw + 34 * S);
      const pillH = 44 * S;
      const pillX = cx + 22 * S;
      const pillY = cy - gap * 0.48 - pillH * 0.65;

      ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
      ctx.shadowBlur = 10 * S;
      ctx.shadowOffsetY = 3 * S;
      roundRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
      ctx.fillStyle = '#ECEEEF';
      ctx.fill();
      ctx.shadowColor = 'transparent';

      ctx.fillStyle = '#18191B';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagText, pillX + pillW / 2, pillY + pillH / 2 + 1 * S);
    }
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
        isDoctor: true,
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
        isDoctor: false,
        name: name || '匿名用户',
        avatar: item.avatar || '',
        isCyan: Boolean(item.isCyan),
      });
    }
    return list;
  }

  /**
   * Draw Like Row in either "text" mode (names + optional mini avatars) or "avatars" mode (Like + "点赞" + overlapping avatar stack).
   */
  function drawLikeRow(ctx, state, x, cy, circleDiam, isModal, maxW, S) {
    ctx.save();
    const r = circleDiam / 2;
    const cx = x + r;
    const likers = collectActiveLikers(state);
    const hasLikes = likers.length > 0;
    const isDoctorLiked = Boolean(state.post.liked);
    const isAvatarOnly = state.likeDisplayMode === 'avatars';
    const fontSize = Math.round((isModal ? 28 : 25) * S);

    // Main circular ribbon like badge
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    if (isDoctorLiked) {
      ctx.fillStyle = CYAN;
      ctx.fill();
      drawRibbonIcon(ctx, cx, cy + circleDiam * 0.02, circleDiam * 0.56, '#FFFFFF');
    } else if (hasLikes && !isAvatarOnly) {
      ctx.fillStyle = '#8C929A';
      ctx.fill();
      drawRibbonIcon(ctx, cx, cy + circleDiam * 0.02, circleDiam * 0.56, '#FFFFFF');
    } else {
      const strokeCol = isAvatarOnly ? '#8A8E94' : '#6D7177';
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = Math.max(2.2, 3.2 * S);
      ctx.stroke();
      drawRibbonIcon(ctx, cx, cy + circleDiam * 0.02, circleDiam * 0.52, strokeCol);
    }

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    if (isAvatarOnly) {
      let curX = x + circleDiam + Math.round(circleDiam * 0.30);
      ctx.font = `500 ${fontSize}px ${FONT_SANS}`;
      ctx.fillStyle = isDoctorLiked ? CYAN_TEXT : '#8E939A';
      ctx.fillText('点赞', curX, cy + 1 * S);
      const labelEndX = curX + ctx.measureText('点赞').width;

      if (hasLikes) {
        const avDiam = Math.round(circleDiam * 0.92);
        const step = avDiam * 0.62;
        const stackStartX = labelEndX + Math.round(circleDiam * 0.68);
        const availW = Math.max(avDiam, x + maxW - stackStartX);
        const maxSlots = Math.max(1, Math.floor((availW - avDiam) / step) + 1);
        const overflow = likers.length > maxSlots;
        const drawCount = overflow ? Math.max(1, maxSlots - 1) : likers.length;

        for (let i = 0; i < drawCount; i++) {
          const lk = likers[i];
          const avCx = stackStartX + avDiam / 2 + i * step;
          if (lk.isDoctor && !lk.avatar) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(avCx, cy, avDiam / 2, 0, Math.PI * 2);
            ctx.fillStyle = CYAN;
            ctx.fill();
            drawRibbonIcon(ctx, avCx, cy + avDiam * 0.02, avDiam * 0.54, '#FFFFFF');
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
            ctx.lineWidth = Math.max(1.5, avDiam * 0.042);
            ctx.stroke();
            ctx.restore();
          } else {
            drawCircularAvatar(ctx, getCachedImage(lk.avatar), avCx, cy, avDiam, lk.name, 'rgba(255, 255, 255, 0.9)');
          }
        }

        if (overflow) {
          const remain = likers.length - drawCount;
          const badgeCx = stackStartX + avDiam / 2 + drawCount * step;
          ctx.save();
          ctx.beginPath();
          ctx.arc(badgeCx, cy, avDiam / 2, 0, Math.PI * 2);
          ctx.fillStyle = '#E6E9ED';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.lineWidth = Math.max(1.5, avDiam * 0.042);
          ctx.stroke();
          ctx.fillStyle = '#60666F';
          ctx.font = `700 ${Math.round(avDiam * 0.36)}px ${FONT_SANS}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`+${remain}`, badgeCx, cy + 1 * S);
          ctx.restore();
        }
      }

      ctx.restore();
      return { x, y: cy - r, w: Math.max(circleDiam + 60 * S, labelEndX - x + 8 * S), h: circleDiam };
    }

    let curX = x + circleDiam + 14 * S;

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

    hitRegions.push({
      type: 'modal_close',
      rect: { x: closeCX - closeR, y: closeCY - closeR, w: closeR * 2, h: closeR * 2 },
    });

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
   * Measure & render a single Feed Card box at (x, y, cardW).
   * Shared by BOTH standalone `feed_card` mode AND the 2-column `feed` / `full_modal` wall!
   */
  function measureFeedCardBox(ctx, post, opts, cardW, S) {
    const ptype = post.postType || 'pic';
    const padX = Math.round(28 * S);
    const hasVisualCover =
      ptype === 'pic' ||
      ptype === 'music' ||
      (ptype === 'text' && post.showTextCover !== false);

    const titleBarH = hasVisualCover ? Math.round(35 * S) : 0;
    const defaultTitle = ptype === 'music' ? 'Music.' : ptype === 'text' ? 'Text.' : 'Pic.';

    let coverH = 0;
    if (hasVisualCover) {
      if (ptype === 'music' || ptype === 'text') {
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
          coverH = Math.round(cardW * (post.cardPhotoRatio || 1.38));
        }
      }
    }

    const fontSize = Math.round(25 * S);
    const lineHeight = Math.round(fontSize * 1.48);
    ctx.font = `500 ${fontSize}px ${FONT_SANS}`;
    const textMaxW = cardW - padX * 2;
    const maxLines = opts.truncate !== false ? 2 : 14;
    const lines =
      ptype === 'music' && !post.showMusicCardCaption
        ? []
        : layoutRichText(ctx, post.text || '', fontSize, textMaxW, maxLines, '#1F2124');
    const textBlockH = lines.length > 0 ? lines.length * lineHeight : 0;

    const showAuthor = opts.showAuthor !== false;
    const inlineAuthorH = !hasVisualCover && showAuthor ? Math.round(68 * S) : 0;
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

    return {
      ptype,
      padX,
      hasVisualCover,
      titleBarH,
      defaultTitle,
      coverH,
      fontSize,
      lineHeight,
      lines,
      textBlockH,
      showAuthor,
      inlineAuthorH,
      captionTopPad,
      likeTopGap,
      likeDiam,
      cardH,
    };
  }

  function drawFeedCardBox(ctx, post, likeState, opts, x, y, cardW, S) {
    const m = measureFeedCardBox(ctx, post, opts, cardW, S);
    const radius = Math.round(20 * S);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
    ctx.shadowBlur = 28 * S;
    ctx.shadowOffsetY = 9 * S;
    roundRectPath(ctx, x, y, cardW, m.cardH, radius);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    roundRectPath(ctx, x, y, cardW, m.cardH, radius);
    ctx.clip();

    let curY = y;

    if (m.hasVisualCover) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, curY, cardW, m.titleBarH);
      ctx.fillStyle = '#7D8187';
      ctx.font = `400 ${Math.round(18 * S)}px ${FONT_MONO}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(post.windowTitle || m.defaultTitle, x + 18 * S, curY + m.titleBarH / 2 + 1 * S);
      curY += m.titleBarH;

      const coverY = curY;
      const authorTopOffset = m.showAuthor ? Math.round(86 * S) : 0;
      if (m.ptype === 'music') {
        drawMusicCoverArtwork(ctx, post, x, coverY, cardW, m.coverH, 0, S, true, authorTopOffset);
      } else if (m.ptype === 'text') {
        drawTextCoverArtwork(ctx, post, x, coverY, cardW, m.coverH, 0, S, authorTopOffset);
      } else {
        drawClippedPhoto(ctx, getCachedImage(post.photoData), x, coverY, cardW, m.coverH, 0, {
          fit: post.photoFit || 'cover',
          zoom: post.photoZoom || 1,
          panX: post.photoPanX || 0,
          panY: post.photoPanY || 0,
        });
      }

      // Smooth white bottom gradient fade
      const fadeH = Math.round(Math.min(m.coverH * 0.24, 96 * S));
      const fadeY = coverY + m.coverH - fadeH;
      const whiteFade = ctx.createLinearGradient(0, fadeY, 0, coverY + m.coverH + 2);
      whiteFade.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
      whiteFade.addColorStop(0.24, 'rgba(255, 255, 255, 0.14)');
      whiteFade.addColorStop(0.52, 'rgba(255, 255, 255, 0.46)');
      whiteFade.addColorStop(0.78, 'rgba(255, 255, 255, 0.82)');
      whiteFade.addColorStop(0.95, 'rgba(255, 255, 255, 0.98)');
      whiteFade.addColorStop(1.0, 'rgba(255, 255, 255, 1)');
      ctx.fillStyle = whiteFade;
      ctx.fillRect(x, fadeY, cardW, fadeH + 2);

      if (m.showAuthor) {
        const avD = Math.round(62 * S);
        const avX = x + 28 * S;
        const avY = coverY + 24 * S;
        const useDarkText = m.ptype === 'music';

        if (!useDarkText && m.ptype === 'pic') {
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
      curY += m.coverH;
    } else if (m.showAuthor) {
      const avD = Math.round(48 * S);
      const avCy = curY + m.inlineAuthorH * 0.58;
      drawCircularAvatar(ctx, getCachedImage(post.authorAvatar), x + m.padX + avD / 2, avCy, avD, post.authorName);
      ctx.fillStyle = '#33363B';
      ctx.font = `600 ${Math.round(24 * S)}px ${FONT_SANS}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(post.authorName || '未命名作者', x + m.padX + avD + 12 * S, avCy + 1 * S);
      curY += m.inlineAuthorH;
    }

    if (m.lines.length > 0) {
      curY += m.captionTopPad;
      ctx.font = `500 ${m.fontSize}px ${FONT_SANS}`;
      drawRichTextLines(ctx, m.lines, x + m.padX, curY, m.fontSize, m.lineHeight, '#1F2124');

      const lastLine = m.lines[m.lines.length - 1];
      const isTruncated = lastLine && lastLine.length > 0 && lastLine[lastLine.length - 1].text === '…';
      if (isTruncated) {
        const tFadeH = m.lineHeight * 1.05;
        const tFadeY = curY + m.textBlockH - tFadeH;
        const fg = ctx.createLinearGradient(0, tFadeY, 0, tFadeY + tFadeH);
        fg.addColorStop(0, 'rgba(255, 255, 255, 0)');
        fg.addColorStop(1, 'rgba(255, 255, 255, 0.78)');
        ctx.fillStyle = fg;
        ctx.fillRect(x, tFadeY, cardW, tFadeH + 4 * S);
      }
      curY += m.textBlockH;
    }

    const likeCenterY = curY + m.likeTopGap + m.likeDiam / 2;
    const likeHit = drawLikeRow(ctx, likeState, x + m.padX, likeCenterY, m.likeDiam, false, cardW - m.padX * 2, S);
    ctx.restore();

    return {
      height: m.cardH,
      hitBox: { x, y, w: cardW, h: m.cardH },
      likeHitBox: likeHit,
    };
  }

  /**
   * Draw the 2-column Channel Feed Wall (used in both `feed` and `full_modal` modes).
   */
  function drawFeedWall(ctx, state, W, H, S, hitRegions) {
    const colW = Math.min(587 * S, (W - 200 * S) / 2.18);
    const gap = Math.round(colW * 0.104);
    const totalFeedW = colW * 2 + gap;
    const startX = (W - totalFeedW) / 2;

    const cards = Array.isArray(state.feedCards) ? state.feedCards : [];
    const colX = [startX, startX + colW + gap];
    const scrollOffset = state.mode === 'feed' ? (state.feedScrollY || 0) * S : 0;
    const colY = [
      (state.mode === 'feed' ? 148 * S : -260 * S) - scrollOffset,
      (state.mode === 'feed' ? 148 * S : -180 * S) - scrollOffset,
    ];
    const cardGapY = 38 * S;

    cards.forEach((card, idx) => {
      const displayPost = card.isMainMirror
        ? { ...state.post, cardPhotoRatio: 1.32 }
        : card;

      const cardLikeState = card.isMainMirror
        ? state
        : {
            doctorMode: state.doctorMode,
            doctorUsername: state.doctorUsername,
            doctorAvatar: state.doctorAvatar,
            likeDisplayMode: state.likeDisplayMode,
            post: {
              liked: Boolean(displayPost.liked),
              customLikes: Array.isArray(displayPost.customLikes) ? displayPost.customLikes : [],
            },
          };

      const cIdx = typeof card.column === 'number' ? card.column % 2 : colY[0] <= colY[1] ? 0 : 1;
      const res = drawFeedCardBox(
        ctx,
        displayPost,
        cardLikeState,
        { truncate: true, showAuthor: state.cardShowAuthor !== false },
        colX[cIdx],
        colY[cIdx],
        colW,
        S
      );
      if (state.mode === 'feed') {
        hitRegions.push({ type: 'feed_like', cardIndex: idx, rect: res.likeHitBox });
        hitRegions.push({ type: 'feed_card', cardIndex: idx, rect: res.hitBox });
      }
      colY[cIdx] += res.height + cardGapY;
    });
  }

  /**
   * Mode 4: Standalone Channel Feed Card ("首页单张卡片").
   */
  function renderStandaloneFeedCard(canvas, state, hitRegions) {
    const S = 1.65;
    const padCanvas = Math.round(64 * S);
    const cardW = Math.round(587 * S);
    const opts = { truncate: state.cardTruncate !== false, showAuthor: state.cardShowAuthor !== false };
    const m = measureFeedCardBox(canvas.getContext('2d'), state.post, opts, cardW, S);

    const W = cardW + padCanvas * 2;
    const H = m.cardH + padCanvas * 2;
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);

    if (state.cleanBg === 'light') {
      ctx.fillStyle = '#D8DADF';
      ctx.fillRect(0, 0, W, H);
    } else if (state.cleanBg === 'wireframe') {
      drawProceduralWireframeBg(ctx, W, H, S * 0.72, false);
    }

    const res = drawFeedCardBox(ctx, state.post, state, opts, padCanvas, padCanvas, cardW, S);
    hitRegions.push({ type: 'modal_like', rect: res.likeHitBox });
  }

  /**
   * Main scene render entry point (4 modes: full_modal, feed, clean_modal, feed_card).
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
    if (Array.isArray(state.feedCards)) {
      for (const fc of state.feedCards) {
        if (fc && fc.photoData) srcs.add(fc.photoData);
        if (fc && fc.authorAvatar) srcs.add(fc.authorAvatar);
        if (fc && fc.textCoverCustom) srcs.add(fc.textCoverCustom);
      }
    }
    await Promise.all(Array.from(srcs).map(loadImage));

    const hitRegions = [];
    const mode = state.mode || 'full_modal';

    if (mode === 'feed_card') {
      renderStandaloneFeedCard(canvas, state, hitRegions);
      return hitRegions;
    }

    if (mode === 'clean_modal') {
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
        drawProceduralWireframeBg(ctx, W, H, S, false);
      }

      const modalW = 1720;
      const modalH = 798;
      drawCleanModal(ctx, state, (W - modalW) / 2, (H - modalH) / 2, modalW, modalH, S, hitRegions);
      return hitRegions;
    }

    // Full-Screen Shell Modes: `full_modal` (详情全屏截图) and `feed` (频道首页动态流)
    const W = state.canvasWidth || 2412;
    const H = state.canvasHeight || 1080;
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    const S = H / 1080;

    // 1. Procedural 3D Wireframe Terrain + Hollow Display Title + Starburst + Orbit + Watermarks
    drawProceduralWireframeBg(ctx, W, H, S, true);

    // 2. 2-Column Dynamic Feed Wall
    if (state.showBackgroundFeed !== false || mode === 'feed') {
      drawFeedWall(ctx, state, W, H, S, hitRegions);
    }

    // 3. Top-left Floating Pill Header & Bottom-left 3D Sphere Filter Widget
    drawHeaderPill(ctx, S);
    drawFilterWidget(ctx, H, S, state.filterIcon || 'all', state.filterLabel || '全部');

    // 4. Foreground Detail Modal (if full_modal)
    if (mode === 'full_modal') {
      const dimOpacity = typeof state.dimOpacity === 'number' ? state.dimOpacity : 0.42;
      if (dimOpacity > 0) {
        ctx.fillStyle = `rgba(18, 20, 24, ${dimOpacity})`;
        ctx.fillRect(0, 0, W, H);
      }
      const modalW = Math.min(1720 * S, W * 0.86);
      const modalH = 797 * S;
      const modalX = (W - modalW) / 2 + (W >= 2200 * S ? 11 * S : 0);
      const modalY = Math.max(150 * S, (H - modalH) / 2 + 22 * S);
      drawCleanModal(ctx, state, modalX, modalY, modalW, modalH, S, hitRegions);
      hitRegions.push({ type: 'modal_inside', rect: { x: modalX, y: modalY, w: modalW, h: modalH } });
      hitRegions.push({ type: 'modal_close', rect: { x: 0, y: 0, w: W, h: H } });
    }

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
