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

  // Official easing & keyframe animation helpers (matching cached CSS/JS timings)
  function easeOutExpo(t) {
    return t >= 1 ? 1 : 1 - Math.pow(2, -10 * Math.max(0, t));
  }

  function easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    const x = Math.max(0, Math.min(1, t)) - 1;
    return 1 + c3 * x * x * x + c1 * x * x;
  }

  function easeInOutQuad(t) {
    const x = Math.max(0, Math.min(1, t));
    return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  }

  // Exact official BAUv17 Like-button bounce keyframes (0%:1, 18%:0.85, 55%:1.18, 78%:0.96, 100%:1)
  function evalLikeBounceScale(t) {
    const x = Math.max(0, Math.min(1, t));
    if (x < 0.18) {
      const k = x / 0.18;
      return 1 - 0.15 * (k * k);
    }
    if (x < 0.55) {
      const k = (x - 0.18) / 0.37;
      return 0.85 + 0.33 * (1 - Math.pow(1 - k, 3));
    }
    if (x < 0.78) {
      const k = (x - 0.55) / 0.23;
      return 1.18 - 0.22 * easeInOutQuad(k);
    }
    const k = (x - 0.78) / 0.22;
    return 0.96 + 0.04 * (1 - Math.pow(1 - k, 2));
  }

  // Exact official pUEIEd Unlike press bounce (0%:1, 45%:0.88, 100%:1)
  function evalUnlikeScale(t) {
    const x = Math.max(0, Math.min(1, t));
    if (x < 0.45) return 1 - 0.12 * easeInOutQuad(x / 0.45);
    return 0.88 + 0.12 * easeInOutQuad((x - 0.45) / 0.55);
  }

  // Spring pop for circular / pill buttons on click
  function evalButtonPopScale(now, startMs, dur = 320) {
    if (!startMs || now < startMs) return 1;
    const t = (now - startMs) / dur;
    if (t >= 1) return 1;
    if (t < 0.28) return 1 - 0.09 * (t / 0.28);
    if (t < 0.68) return 0.91 + 0.15 * easeInOutQuad((t - 0.28) / 0.40);
    return 1.06 - 0.06 * easeInOutQuad((t - 0.68) / 0.32);
  }

  /**
   * Procedural circular play button (pure vector) with hover/press/pop & animated 3-bar equalizer.
   */
  function drawPlayButton(ctx, cx, cy, diam, playAnim) {
    const isPlaying = Boolean(playAnim && playAnim.isPlaying);
    const isHover = Boolean(playAnim && playAnim.isHover);
    const isPress = Boolean(playAnim && playAnim.isPress);
    const now = playAnim ? playAnim.now || 0 : 0;
    const popScale = playAnim ? evalButtonPopScale(now, playAnim.pulseMs || 0, 320) : 1;
    const scale = popScale * (isPress ? 0.90 : isHover ? 1.08 : 1.0);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    const r = diam / 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    if (isPlaying) {
      ctx.shadowColor = 'rgba(40, 221, 214, 0.45)';
      ctx.shadowBlur = r * 0.6;
      ctx.fillStyle = CYAN;
    } else {
      ctx.fillStyle = isHover ? 'rgba(216, 220, 226, 0.98)' : 'rgba(195, 198, 204, 0.92)';
    }
    ctx.fill();
    ctx.shadowColor = 'transparent';

    if (isPlaying) {
      // Animated 3-bar equalizer matching official CSS keyframes (ih8u17 / t05VhW / rIcPRY)
      const tSec = now * 0.001;
      const barW = r * 0.21;
      const barGap = r * 0.14;
      const maxH = r * 0.88;
      const h0 = 0.28 + 0.68 * (0.5 + 0.5 * Math.sin(tSec * 7.2 + 0.4));
      const h1 = 0.22 + 0.76 * (0.5 + 0.5 * Math.sin(tSec * 9.1 + 2.1));
      const h2 = 0.30 + 0.66 * (0.5 + 0.5 * Math.sin(tSec * 6.4 + 4.3));
      const heights = [h0, h1, h2];
      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 3; i++) {
        const bh = Math.max(barW, maxH * heights[i]);
        const bx = (i - 1) * (barW + barGap) - barW / 2;
        const by = maxH * 0.48 - bh;
        roundRectPath(ctx, bx, by, barW, bh, barW / 2);
        ctx.fill();
      }
    } else {
      // Rounded play triangle
      const tr = r * 0.44;
      ctx.beginPath();
      ctx.moveTo(-tr * 0.58, -tr * 0.9);
      ctx.lineTo(tr * 1.02, 0);
      ctx.lineTo(-tr * 0.58, tr * 0.9);
      ctx.closePath();
      ctx.fillStyle = '#111315';
      ctx.lineJoin = 'round';
      ctx.lineWidth = r * 0.14;
      ctx.strokeStyle = '#111315';
      ctx.stroke();
      ctx.fill();
    }
    ctx.restore();

    return { x: cx - diam / 2, y: cy - diam / 2, w: diam, h: diam };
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

  // Cached procedural 3D background offscreen canvas (re-rendered on resize or throttled 30fps live motion)
  let cachedBgCanvas = null;
  let cachedBgKey = '';
  let cachedBgLastRenderMs = 0;

  /**
   * Pure procedural Source-Code-Pro-Regular-proportioned monospace 2D polygon outlines
   * (normalized x in [0..w], y in [0..1] where 1.0 = cap-height 0.490; ultra-slender ~0.104 stroke)
   * with crisp low-poly curve faceting matching the official 3D wireframe typography.
   */
  const GLYPH_3D = (function buildGlyphPolys() {
    function arcPts(cx, cy, rx, ry, segs, a0, a1) {
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const a = a0 + ((a1 - a0) * i) / segs;
        pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
      }
      return pts;
    }

    // O: crisp 10-sided low-poly slender oval (w/h = 0.71, slender 0.104 wall, open interior)
    const oOuter = arcPts(0.355, 0.50, 0.355, 0.518, 10, -Math.PI / 2, Math.PI * 1.5).slice(0, -1);
    const oHole = arcPts(0.355, 0.50, 0.250, 0.415, 10, Math.PI * 1.5, -Math.PI / 2).slice(0, -1);

    // C: crisp 8-facet low-poly open right arc (+v downward: 0.54 lower-right -> PI left -> 2PI-0.54 upper-right)
    const cOuter = [
      ...arcPts(0.355, 0.50, 0.350, 0.518, 8, 0.54, Math.PI * 2 - 0.54),
      ...arcPts(0.355, 0.50, 0.246, 0.415, 8, Math.PI * 2 - 0.58, 0.58),
    ];

    // D: slender 0.104 flat left stem + 5-facet low-poly right curve (w/h = 0.68)
    const dOuter = [
      [0, 0],
      [0.27, 0],
      ...arcPts(0.27, 0.50, 0.41, 0.50, 5, -Math.PI / 2, Math.PI / 2),
      [0, 1],
    ];
    const dHole = [
      [0.104, 0.096],
      [0.26, 0.096],
      ...arcPts(0.26, 0.50, 0.305, 0.404, 5, -Math.PI / 2, Math.PI / 2),
      [0.104, 0.904],
    ];

    // R: authentic 2-part Source-Code-Pro variable-font construction (P contour + overlapping diagonal leg)
    const rBowlOut = arcPts(0.33, 0.265, 0.295, 0.265, 5, -Math.PI / 2, Math.PI / 2);
    const rPOuter = [
      [0, 0],
      [0.33, 0],
      ...rBowlOut.slice(1, -1),
      [0.33, 0.535],
      [0.104, 0.535],
      [0.104, 1.0],
      [0, 1.0],
    ];
    const rPHole = [
      [0.104, 0.096],
      [0.32, 0.096],
      ...arcPts(0.32, 0.265, 0.195, 0.168, 5, -Math.PI / 2, Math.PI / 2),
      [0.104, 0.435],
    ];
    const rLeg = [
      [0.24, 0.49],
      [0.365, 0.45],
      [0.66, 1.0],
      [0.535, 1.0],
    ];

    // U: ultra-slender 0.104 vertical stems + 5-facet low-poly bottom curve (w/h = 0.65)
    const uOuter = [
      [0, 0],
      [0.104, 0],
      [0.104, 0.68],
      ...arcPts(0.325, 0.68, 0.221, 0.235, 5, Math.PI, 0),
      [0.546, 0],
      [0.65, 0],
      [0.65, 0.68],
      ...arcPts(0.325, 0.68, 0.325, 0.335, 5, 0, Math.PI),
    ];

    // S: open slender Source-Code-Pro-style low-poly S (0.104 stroke, open diagonal ends)
    const sOuter = [
      [0.62, 0.12], [0.55, 0.20], [0.43, 0.10], [0.24, 0.10], [0.135, 0.19], [0.135, 0.31],
      [0.24, 0.40], [0.49, 0.48], [0.62, 0.59], [0.66, 0.75], [0.59, 0.92], [0.44, 1.015],
      [0.20, 1.015], [0.05, 0.93], [0.00, 0.85], [0.07, 0.77], [0.21, 0.91], [0.43, 0.91],
      [0.54, 0.82], [0.54, 0.69], [0.45, 0.58], [0.18, 0.49], [0.06, 0.39], [0.02, 0.24],
      [0.09, 0.08], [0.23, -0.015], [0.45, -0.015], [0.57, 0.05],
    ];

    // *: sleek 6-arm monospace asterisk (w/h = 0.64, compact upper-centered)
    const starPts = [];
    for (let i = 0; i < 12; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 6;
      const rad = i % 2 === 0 ? 0.32 : 0.092;
      starPts.push([0.32 + Math.cos(a) * rad, 0.36 + Math.sin(a) * rad]);
    }

    return {
      A: {
        w: 0.73,
        loops: [
          [[0.31, 0], [0.42, 0], [0.73, 1], [0.615, 1], [0.525, 0.71], [0.205, 0.71], [0.115, 1], [0, 1]],
          [[0.365, 0.135], [0.24, 0.61], [0.49, 0.61]],
        ],
      },
      C: { w: 0.70, loops: [cOuter] },
      D: { w: 0.68, loops: [dOuter, dHole] },
      E: {
        w: 0.59,
        loops: [[[0, 0], [0.59, 0], [0.59, 0.096], [0.104, 0.096], [0.104, 0.435], [0.52, 0.435], [0.52, 0.531], [0.104, 0.531], [0.104, 0.904], [0.59, 0.904], [0.59, 1], [0, 1]]],
      },
      H: {
        w: 0.64,
        loops: [[[0, 0], [0.104, 0], [0.104, 0.435], [0.536, 0.435], [0.536, 0], [0.64, 0], [0.64, 1], [0.536, 1], [0.536, 0.532], [0.104, 0.532], [0.104, 1], [0, 1]]],
      },
      // Monospace serifed I (matches Source Code Pro Regular I: slender 0.104 stem & 0.096 serifs)
      I: {
        w: 0.58,
        loops: [[[0, 0], [0.58, 0], [0.58, 0.096], [0.342, 0.096], [0.342, 0.904], [0.58, 0.904], [0.58, 1], [0, 1], [0, 0.904], [0.238, 0.904], [0.238, 0.096], [0, 0.096]]],
      },
      L: { w: 0.58, loops: [[[0, 0], [0.104, 0], [0.104, 0.904], [0.58, 0.904], [0.58, 1], [0, 1]]] },
      M: {
        w: 0.72,
        loops: [[[0, 0], [0.125, 0], [0.36, 0.60], [0.595, 0], [0.72, 0], [0.72, 1], [0.616, 1], [0.616, 0.21], [0.405, 0.76], [0.315, 0.76], [0.104, 0.21], [0.104, 1], [0, 1]]],
      },
      N: {
        w: 0.64,
        loops: [[[0, 0], [0.115, 0], [0.536, 0.78], [0.536, 0], [0.64, 0], [0.64, 1], [0.525, 1], [0.104, 0.22], [0.104, 1], [0, 1]]],
      },
      O: { w: 0.71, loops: [oOuter, oHole] },
      R: { w: 0.66, loops: [rPOuter, rPHole, rLeg] },
      S: { w: 0.66, loops: [sOuter] },
      T: {
        w: 0.66,
        loops: [[[0, 0], [0.66, 0], [0.66, 0.096], [0.382, 0.096], [0.382, 1], [0.278, 1], [0.278, 0.096], [0, 0.096]]],
      },
      U: { w: 0.65, loops: [uOuter] },
      // Tall slender diagonal slash matching Source Code Pro Regular
      '/': { w: 0.58, loops: [[[0.47, -0.14], [0.58, -0.14], [0.11, 1.18], [0, 1.18]]] },
      '*': { w: 0.64, loops: [starPts] },
      ' ': { w: 0.64, loops: [] },
    };
  })();

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  /**
   * Procedural 3D wireframe terrain + 3D extruded typography + 3D wireframe chess rook.
   * Built with 100% pure Canvas 2D software 3D perspective projection matching the official
   * camera (fov 37°, pos (4, -1.3, 20) -> lookAt (0, 0, 0)) and 4-octave terrain heightfield.
   */
  function renderProcedural3DBgToCanvas(targetCanvas, W, H, S, includeDecor, bgAnim) {
    targetCanvas.width = W;
    targetCanvas.height = H;
    const ctx = targetCanvas.getContext('2d');

    // 1. Official neutral silver-grey base (#C5C5C5)
    ctx.fillStyle = '#C5C5C5';
    ctx.fillRect(0, 0, W, H);

    // 2. Exact 3D Perspective Camera: fov=37°, base pos=(4, -1.3, 20), lookAt=(0, 0, 0)
    //    + Official 2200ms easeOutQuart entrance swoop & 31s/23s living ambient drift!
    const bgTimeMs = bgAnim ? bgAnim.bgTimeMs || 0 : 0;
    const entranceT = bgAnim && typeof bgAnim.entranceT === 'number' ? Math.max(0, Math.min(1, bgAnim.entranceT)) : 1;
    const isLiveMotion = Boolean(bgAnim && bgAnim.isLive && !bgAnim.isExport);

    let baseCamX = 4.0, baseCamY = -1.3, baseCamZ = 20.0;
    if (entranceT < 1) {
      const l = Math.pow(1 - entranceT, 4);
      const yaw = -0.35 * l;
      const zoom = 1 + 0.9 * l;
      const lift = 7.0 * l;
      const cyw = Math.cos(yaw), syw = Math.sin(yaw);
      const nx = (baseCamX * cyw + baseCamZ * syw) * zoom;
      const ny = baseCamY * zoom + lift;
      const nz = (-baseCamX * syw + baseCamZ * cyw) * zoom;
      baseCamX = nx; baseCamY = ny; baseCamZ = nz;
    }

    const ambientX = bgAnim && bgAnim.motionEnabled ? 0.45 * Math.sin((bgTimeMs / 31000) * Math.PI * 2) : 0;
    const ambientY = bgAnim && bgAnim.motionEnabled ? 1.00 * Math.sin((bgTimeMs / 23000) * Math.PI * 2) : 0;
    const camX = baseCamX + ambientX;
    const camY = baseCamY + ambientY;
    const camZ = baseCamZ;

    const camLen = Math.hypot(camX, camY, camZ);
    const fwdX = -camX / camLen, fwdY = -camY / camLen, fwdZ = -camZ / camLen;
    // right = normalize(cross(fwd, (0,1,0))) = normalize((-fwdZ, 0, fwdX))
    const rLen = Math.hypot(-fwdZ, fwdX);
    const rightX = -fwdZ / rLen, rightY = 0, rightZ = fwdX / rLen;
    // up = cross(right, fwd)
    const upX = rightY * fwdZ - rightZ * fwdY;
    const upY = rightZ * fwdX - rightX * fwdZ;
    const upZ = rightX * fwdY - rightY * fwdX;

    const focal = 1.0 / Math.tan((37 * Math.PI) / 360);
    const aspect = W / H;
    const halfW = W * 0.5;
    const halfH = H * 0.5;
    const scaleX = (focal / aspect) * halfW;
    const scaleY = focal * halfH;

    // Scene root transform (exact normalization parameters of the 3D scene)
    const rootScale = 0.688625;
    const rootCosY = Math.cos(-0.05);
    const rootSinY = Math.sin(-0.05);
    const rootTx = -0.6620;
    const rootTy = -2.3063;
    const rootTz = 2.6006;

    function rootToWorld(lx, ly, lz) {
      const sx = lx * rootScale;
      const sy = ly * rootScale;
      const sz = lz * rootScale;
      return [
        sx * rootCosY + sz * rootSinY + rootTx,
        sy + rootTy,
        -sx * rootSinY + sz * rootCosY + rootTz,
      ];
    }

    function worldToCam(wx, wy, wz) {
      const dx = wx - camX, dy = wy - camY, dz = wz - camZ;
      return [
        dx * rightX + dy * rightY + dz * rightZ,
        dx * upX + dy * upY + dz * upZ,
        dx * fwdX + dy * fwdY + dz * fwdZ,
      ];
    }

    function camToScreen(cx, cy, cz) {
      return [halfW + (cx / cz) * scaleX, halfH - (cy / cz) * scaleY, cz];
    }

    function projectRootPt(lx, ly, lz) {
      const [wx, wy, wz] = rootToWorld(lx, ly, lz);
      const [cx, cy, cz] = worldToCam(wx, wy, wz);
      if (cz <= 0.35) return null;
      return camToScreen(cx, cy, cz);
    }

    // Clip a 3D camera-space segment against near plane z = 0.5 and project to 2D
    function clipAndProjectSeg(a, b) {
      const zNear = 0.5;
      let ax = a[0], ay = a[1], az = a[2];
      let bx = b[0], by = b[1], bz = b[2];
      if (az < zNear && bz < zNear) return null;
      if (az < zNear) {
        const t = (zNear - az) / (bz - az);
        ax += (bx - ax) * t;
        ay += (by - ay) * t;
        az = zNear;
      } else if (bz < zNear) {
        const t = (zNear - bz) / (az - bz);
        bx += (ax - bx) * t;
        by += (ay - by) * t;
        bz = zNear;
      }
      return [
        halfW + (ax / az) * scaleX,
        halfH - (ay / az) * scaleY,
        halfW + (bx / bz) * scaleX,
        halfH - (by / bz) * scaleY,
        (az + bz) * 0.5,
      ];
    }

    // 3. Organic 4-Octave Undulating 3D Quad-Wireframe Terrain (official 114x41 static / 82x30 smooth live)
    ctx.save();
    const gridX = includeDecor ? (isLiveMotion ? 82 : 114) : 68;
    const gridZ = includeDecor ? (isLiveMotion ? 30 : 41) : 28;
    const cellW = 5.2;
    const cellD = 2.9;
    const halfGridZ = (gridZ * cellD) * 0.5;
    const tCosY = Math.cos(-0.18);
    const tSinY = Math.sin(-0.18);
    const tPosY = -1.1032;

    function detJitter(ix, iz, seed) {
      const n = Math.sin(ix * 127.1 + iz * 311.7 + seed * 74.7) * 43758.5453;
      return n - Math.floor(n) - 0.5;
    }

    // Precompute camera-space vertices + border alpha for the terrain mesh
    const tCam = new Array(gridZ + 1);
    const tAlpha = new Array(gridZ + 1);
    for (let iz = 0; iz <= gridZ; iz++) {
      const rowC = new Array(gridX + 1);
      const rowA = new Float32Array(gridX + 1);
      const zNormSlope = (iz / gridZ - 0.5) * 2;
      for (let ix = 0; ix <= gridX; ix++) {
        const bx = (ix - gridX / 2) * cellW;
        const bz = (iz - gridZ / 2) * cellD;
        const isBorder = ix === 0 || ix === gridX || iz === 0 || iz === gridZ;
        const mx = bx + (isBorder ? 0 : detJitter(ix, iz, 1) * cellW * 0.20);
        const mz = bz + (isBorder ? 0 : detJitter(ix, iz, 2) * cellD * 0.06);
        const my =
          (Math.sin(0.08 * mx + 1.3) * Math.cos(0.06 * mz + 0.7) * 1.0 +
           Math.sin(0.15 * mx + 4.1) * Math.cos(0.12 * mz + 2.3) * 0.5 +
           Math.sin(0.30 * mx + 0.5) * Math.cos(0.25 * mz + 5.1) * 0.25 +
           Math.sin(0.60 * mx + 3.7) * Math.cos(0.50 * mz + 1.9) * 0.1) * 1.9 -
          2.2 +
          zNormSlope * -9.6;

        // Terrain local rotation (-0.18 rad Y) & y offset inside root group t
        const lx = mx * tCosY + mz * tSinY;
        const ly = my + tPosY;
        const lz = -mx * tSinY + mz * tCosY;
        const [wx, wy, wz] = rootToWorld(lx, ly, lz);
        rowC[ix] = worldToCam(wx, wy, wz);

        const zRatio = Math.abs(mz) / halfGridZ;
        rowA[ix] = Math.max(0, zRatio < 0.78 ? 1 : 1 - (zRatio - 0.78) / 0.22);
      }
      tCam[iz] = rowC;
      tAlpha[iz] = rowA;
    }

    // Group terrain edges into 6 distance buckets for fast, crisp alpha/thickness rendering
    const BUCKETS = 6;
    const bucketSegs = Array.from({ length: BUCKETS }, () => []);

    function pushTerrainEdge(aCam, bCam, aA, bA) {
      const alphaV = (aA + bA) * 0.5;
      if (alphaV <= 0.01) return;
      const seg = clipAndProjectSeg(aCam, bCam);
      if (!seg) return;
      // Frustum cull loosely
      if ((seg[0] < -40 && seg[2] < -40) || (seg[0] > W + 40 && seg[2] > W + 40)) return;
      if ((seg[1] < -40 && seg[3] < -40) || (seg[1] > H + 40 && seg[3] > H + 40)) return;
      const distT = smoothstep(8, 59, seg[4]);
      const effA = 0.45 * alphaV * (1 - distT * 0.52);
      if (effA < 0.012) return;
      const bi = Math.min(BUCKETS - 1, Math.max(0, Math.floor((effA / 0.45) * BUCKETS)));
      bucketSegs[bi].push(seg[0], seg[1], seg[2], seg[3]);
    }

    for (let iz = 0; iz <= gridZ; iz++) {
      for (let ix = 0; ix <= gridX; ix++) {
        if (ix < gridX) {
          pushTerrainEdge(tCam[iz][ix], tCam[iz][ix + 1], tAlpha[iz][ix], tAlpha[iz][ix + 1]);
        }
        if (iz < gridZ) {
          pushTerrainEdge(tCam[iz][ix], tCam[iz + 1][ix], tAlpha[iz][ix], tAlpha[iz + 1][ix]);
        }
      }
    }

    for (let bi = 0; bi < BUCKETS; bi++) {
      const arr = bucketSegs[bi];
      if (!arr.length) continue;
      const frac = (bi + 0.5) / BUCKETS;
      const a = 0.50 * frac;
      ctx.strokeStyle = `rgba(88, 90, 94, ${a.toFixed(3)})`;
      ctx.lineWidth = Math.max(0.55, (0.48 + frac * 1.02) * S);
      ctx.beginPath();
      for (let k = 0; k < arr.length; k += 4) {
        ctx.moveTo(arr[k], arr[k + 1]);
        ctx.lineTo(arr[k + 2], arr[k + 3]);
      }
      ctx.stroke();
    }
    ctx.restore();

    if (includeDecor) {
      // 4. Hidden-Line 3D Wireframe Pass (Chess Rook + 3D Extruded Typography)
      // Rendered onto an offscreen transparent canvas using back-to-front Painter's Algorithm
      // with `destination-out` polygon occlusion + `#5E5E5E` feature edge strokes, then composited
      // at official opacity 0.46 (replicates Three.js colorWrite:false depthWrite:true occluder).
      const wfCanvas = document.createElement('canvas');
      wfCanvas.width = W;
      wfCanvas.height = H;
      const wctx = wfCanvas.getContext('2d');
      const drawItems = []; // { z, occLoops: [[[x,y],...]], edgeSegs: [[x1,y1,x2,y2],...] }

      // Helper: rotate vector around X axis
      function rotX(x, y, z, cosA, sinA) {
        return [x, y * cosA - z * sinA, y * sinA + z * cosA];
      }

      // 4A. Pure Procedural 3D Wireframe Chess Rook (12-sided rotational lathe + 6 crenellations)
      (function buildProceduralRook() {
        const rScale = 3.3133;
        const rCosX = Math.cos(0.1737), rSinX = Math.sin(0.1737);
        const rTx = 1.3494, rTy = -0.8431, rTz = 0.5329;

        function rookPt(px, py, pz) {
          const [rx, ry, rz] = rotX(px * rScale, py * rScale, pz * rScale, rCosX, rSinX);
          return projectRootPt(rx + rTx, ry + rTy, rz + rTz);
        }

        const profile = [
          [0.00, 0.454],
          [0.10, 0.448],
          [0.18, 0.395],
          [0.25, 0.405],
          [0.34, 0.335],
          [0.42, 0.278],
          [0.72, 0.236],
          [1.04, 0.212],
          [1.13, 0.285],
          [1.20, 0.275],
          [1.26, 0.312],
          [1.41, 0.312],
        ];
        const segs = 12;
        const rings = profile.map(([py, pr]) => {
          const ring = [];
          for (let i = 0; i < segs; i++) {
            const a = (i / segs) * Math.PI * 2 + Math.PI / 12;
            ring.push(rookPt(Math.cos(a) * pr, py, Math.sin(a) * pr));
          }
          return ring;
        });

        for (let r = 0; r < rings.length - 1; r++) {
          for (let i = 0; i < segs; i++) {
            const ni = (i + 1) % segs;
            const p00 = rings[r][i], p01 = rings[r][ni];
            const p11 = rings[r + 1][ni], p10 = rings[r + 1][i];
            if (!p00 || !p01 || !p11 || !p10) continue;
            const z = (p00[2] + p01[2] + p11[2] + p10[2]) * 0.25;
            drawItems.push({
              z,
              occLoops: [[p00, p01, p11, p10]],
              edgeSegs: [
                [p00[0], p00[1], p01[0], p01[1]],
                [p10[0], p10[1], p11[0], p11[1]],
                [p00[0], p00[1], p10[0], p10[1]],
              ],
            });
          }
        }

        // Top inner well floor & 6 crenellated merlon battlements (y = 1.41 .. 1.54)
        const rOut = 0.312, rIn = 0.205, yBot = 1.41, yTop = 1.54;
        const innerRing = [];
        for (let i = 0; i < segs; i++) {
          const a = (i / segs) * Math.PI * 2 + Math.PI / 12;
          innerRing.push(rookPt(Math.cos(a) * rIn, yBot, Math.sin(a) * rIn));
        }
        if (innerRing.every(Boolean)) {
          const cz = innerRing.reduce((acc, p) => acc + p[2], 0) / segs;
          const es = [];
          for (let i = 0; i < segs; i++) {
            const a = innerRing[i], b = innerRing[(i + 1) % segs];
            es.push([a[0], a[1], b[0], b[1]]);
          }
          drawItems.push({ z: cz, occLoops: [innerRing], edgeSegs: es });
        }

        for (let m = 0; m < 6; m++) {
          const i0 = m * 2;
          const i1 = (m * 2 + 1) % segs;
          const a0 = (i0 / segs) * Math.PI * 2 + Math.PI / 12;
          const a1 = (i1 / segs) * Math.PI * 2 + Math.PI / 12;
          const bo0 = rookPt(Math.cos(a0) * rOut, yBot, Math.sin(a0) * rOut);
          const bo1 = rookPt(Math.cos(a1) * rOut, yBot, Math.sin(a1) * rOut);
          const to0 = rookPt(Math.cos(a0) * rOut, yTop, Math.sin(a0) * rOut);
          const to1 = rookPt(Math.cos(a1) * rOut, yTop, Math.sin(a1) * rOut);
          const bi0 = rookPt(Math.cos(a0) * rIn, yBot, Math.sin(a0) * rIn);
          const bi1 = rookPt(Math.cos(a1) * rIn, yBot, Math.sin(a1) * rIn);
          const ti0 = rookPt(Math.cos(a0) * rIn, yTop, Math.sin(a0) * rIn);
          const ti1 = rookPt(Math.cos(a1) * rIn, yTop, Math.sin(a1) * rIn);
          const faces = [
            [bo0, bo1, to1, to0],
            [bi1, bi0, ti0, ti1],
            [to0, to1, ti1, ti0],
            [bo0, to0, ti0, bi0],
            [bo1, bi1, ti1, to1],
          ];
          for (const f of faces) {
            if (!f.every(Boolean)) continue;
            const z = (f[0][2] + f[1][2] + f[2][2] + f[3][2]) * 0.25;
            drawItems.push({
              z,
              occLoops: [f],
              edgeSegs: [
                [f[0][0], f[0][1], f[1][0], f[1][1]],
                [f[1][0], f[1][1], f[2][0], f[2][1]],
                [f[2][0], f[2][1], f[3][0], f[3][1]],
                [f[3][0], f[3][1], f[0][0], f[0][1]],
              ],
            });
          }
        }
      })();

      // 4B. Pure Procedural 3D Extruded Wireframe Typography (exact Source Code Pro monospace grid)
      // Line 1 (above, centered): "///******///"
      // Line 2 (main horizon):    "RHODES ISLAND COMMUNICATION CHANNEL"
      (function buildProcedural3DText() {
        const txtScale = 3.2265;
        const txtCosX = Math.cos(1.3461), txtSinX = Math.sin(1.3461);
        const txtTx = 0.1859, txtTy = 9.2863, txtTz = -9.3186;
        const halfDepth = 0.060; // exact official extrusion depth 0.120 (~2x stroke thickness!)

        function textPt(lx, ly, lz) {
          const [rx, ry, rz] = rotX(lx * txtScale, ly * txtScale, lz * txtScale, txtCosX, txtSinX);
          return projectRootPt(rx + txtTx, ry + txtTy, rz + txtTz);
        }

        // True monospace grid layout: every character occupies fixed cellAdvance, with uniform capH scale
        function emitMonospaceLine(str, zTop, capH, cellAdvance, centerX) {
          const chars = Array.from(str);
          const totalW = chars.length * cellAdvance;
          const startX = centerX - totalW * 0.5;

          chars.forEach((ch, idx) => {
            const g = GLYPH_3D[ch] || GLYPH_3D[' '];
            if (!g.loops.length) return;
            const glyphW = g.w * capH;
            const glyphX = startX + idx * cellAdvance + (cellAdvance - glyphW) * 0.5;

            const frontLoops = [];
            const backLoops = [];
            const frontEdges = [];
            const backEdges = [];
            let fzSum = 0, fzCnt = 0, bzSum = 0, bzCnt = 0;

            for (const loop of g.loops) {
              const fl = [];
              const bl = [];
              for (const [u, v] of loop) {
                const px = glyphX + u * capH;
                const pz = zTop + v * capH;
                const pf = textPt(px, halfDepth, pz);
                const pb = textPt(px, -halfDepth, pz);
                if (!pf || !pb) continue;
                fl.push(pf);
                bl.push(pb);
                fzSum += pf[2]; fzCnt++;
                bzSum += pb[2]; bzCnt++;
              }
              if (fl.length < 3) continue;
              frontLoops.push(fl);
              backLoops.push(bl);

              for (let k = 0; k < fl.length; k++) {
                const nk = (k + 1) % fl.length;
                const f0 = fl[k], f1 = fl[nk];
                const b0 = bl[k], b1 = bl[nk];
                frontEdges.push([f0[0], f0[1], f1[0], f1[1]]);
                backEdges.push([b0[0], b0[1], b1[0], b1[1]]);
                // Extrusion side quad connecting front edge to back edge
                const sz = (f0[2] + f1[2] + b1[2] + b0[2]) * 0.25;
                drawItems.push({
                  z: sz,
                  occLoops: [[f0, f1, b1, b0]],
                  edgeSegs: [
                    [f0[0], f0[1], b0[0], b0[1]],
                    [f0[0], f0[1], f1[0], f1[1]],
                    [b0[0], b0[1], b1[0], b1[1]],
                  ],
                });
              }
            }

            if (backLoops.length && bzCnt > 0) {
              drawItems.push({ z: bzSum / bzCnt + 0.02, occLoops: backLoops, edgeSegs: backEdges });
            }
            if (frontLoops.length && fzCnt > 0) {
              drawItems.push({ z: fzSum / fzCnt - 0.02, occLoops: frontLoops, edgeSegs: frontEdges });
            }
          });
        }

        // Exact official monospace modeling parameters: capH = 0.490, cellAdvance = 0.414, depth = 0.120
        emitMonospaceLine('///******///', -0.46, 0.490, 0.414, 0.0);
        emitMonospaceLine('RHODES ISLAND COMMUNICATION CHANNEL', 0.301, 0.490, 0.414, 0.015);
      })();

      // Back-to-front Painter's Algorithm with hidden-line `destination-out` occlusion
      drawItems.sort((a, b) => b.z - a.z);
      wctx.lineCap = 'round';
      wctx.lineJoin = 'round';
      wctx.lineWidth = Math.max(0.85, 0.95 * S);
      wctx.strokeStyle = '#585A5E';

      for (const item of drawItems) {
        // Occlude any previously-drawn back edges behind this face
        wctx.globalCompositeOperation = 'destination-out';
        wctx.fillStyle = '#000000';
        wctx.beginPath();
        for (const loop of item.occLoops) {
          for (let i = 0; i < loop.length; i++) {
            if (i === 0) wctx.moveTo(loop[i][0], loop[i][1]);
            else wctx.lineTo(loop[i][0], loop[i][1]);
          }
          wctx.closePath();
        }
        wctx.fill('evenodd');

        // Stroke this face's visible wireframe edges
        wctx.globalCompositeOperation = 'source-over';
        wctx.beginPath();
        for (const seg of item.edgeSegs) {
          wctx.moveTo(seg[0], seg[1]);
          wctx.lineTo(seg[2], seg[3]);
        }
        wctx.stroke();
      }

      // Composite hidden-line 3D wireframe layer at official opacity 0.46
      ctx.save();
      ctx.globalAlpha = 0.46;
      ctx.drawImage(wfCanvas, 0, 0);
      ctx.restore();
    }

    // 5. Official subtle top-down dark sky veil shader (`smoothstep(0, 1, vUv.y) * 0.21`)
    const skyVeil = ctx.createLinearGradient(0, 0, 0, H);
    skyVeil.addColorStop(0, 'rgba(0, 0, 0, 0.21)');
    skyVeil.addColorStop(0.5, 'rgba(0, 0, 0, 0.105)');
    skyVeil.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = skyVeil;
    ctx.fillRect(0, 0, W, H);

    if (!includeDecor) return;

    // 6. Decorative orbiting circles + ">:D" motif on lower right (with official -40/+20 parallax)
    ctx.save();
    const orbitPx = -40 * ambientX * S;
    const orbitPy = 20 * ambientY * S;
    const ox = W * 0.5 + 310 * S + orbitPx;
    const oy = H * 0.69 + orbitPy;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = 3.0 * S;
    ctx.beginPath();
    ctx.arc(ox + 165 * S, oy - 30 * S, 82 * S, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(68, 72, 78, 0.42)';
    ctx.lineWidth = 1.5 * S;
    ctx.beginPath();
    ctx.arc(ox + 165 * S, oy - 30 * S, 85 * S, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ox + 295 * S, oy + 125 * S, 200 * S, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = `700 ${Math.round(36 * S)}px ${FONT_MONO}`;
    ctx.lineWidth = 2.5 * S;
    ctx.strokeStyle = 'rgba(48, 52, 58, 0.72)';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.strokeText('>:D', ox + 315 * S, oy - 18 * S);
    ctx.fillText('>:D', ox + 315 * S, oy - 18 * S);
    ctx.restore();

    // 7. Upper-left procedural bifurcated star divider (with official -24/+12 parallax)
    ctx.save();
    ctx.translate(-24 * ambientX * S, 12 * ambientY * S);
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
      ctx.strokeStyle = '#B8BABD';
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
      drawOutlinedStar(ctx, sx, starLineY - 22 * S, starR, '#C8CACD', '#3E4146', 1.6 * S);
      drawOutlinedStar(ctx, sx, starLineY + 22 * S, starR, '#C8CACD', '#3E4146', 1.6 * S);
    }
    for (let i = 1; i <= 4; i++) {
      const t = i / 4.4;
      const ux = xFork + (xEnd - xFork) * t;
      const uy = starLineY + (yUp - starLineY) * t;
      const dy = starLineY + (yDn - starLineY) * t;
      drawOutlinedStar(ctx, ux - 8 * S, uy - 22 * S, starR, '#C8CACD', '#3E4146', 1.6 * S);
      drawOutlinedStar(ctx, ux - 8 * S, dy + 22 * S, starR, '#C8CACD', '#3E4146', 1.6 * S);
    }
    ctx.restore();

    // 8. Bottom-left subtle monospace telemetry watermark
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

  function drawProceduralWireframeBg(ctx, W, H, S, includeDecor = false, anim = null) {
    const isExport = Boolean(anim && anim.isExport);
    const motionOn = Boolean(anim && anim.motionEnabled && !isExport);
    const entranceT = anim && anim.entranceStartMs && !isExport
      ? Math.min(1, Math.max(0, ((anim.now || 0) - anim.entranceStartMs) / 2200))
      : 1;
    const isLive = motionOn || entranceT < 1;
    const baseKey = `${W}x${H}_${S.toFixed(3)}_${includeDecor ? 1 : 0}_${isExport ? 'exp' : 'view'}`;

    const now = anim ? anim.now || 0 : 0;
    const needRedraw =
      !cachedBgCanvas ||
      cachedBgKey !== baseKey ||
      isExport ||
      (isLive && now - cachedBgLastRenderMs >= 32);

    if (needRedraw) {
      if (!cachedBgCanvas) cachedBgCanvas = document.createElement('canvas');
      renderProcedural3DBgToCanvas(cachedBgCanvas, W, H, S, includeDecor, {
        bgTimeMs: anim ? anim.bgTimeMs || 0 : 0,
        entranceT,
        motionEnabled: motionOn,
        isLive,
        isExport,
      });
      cachedBgKey = baseKey;
      cachedBgLastRenderMs = now;
    }
    ctx.drawImage(cachedBgCanvas, 0, 0);
  }

  /**
   * Top-left floating pill header (100% pure vector + open-source SourceCodePro-Medium).
   * Interactive: hover lift, press squish, click spring rebound.
   */
  function drawHeaderPill(ctx, S, anim, hitRegions) {
    const x = 27 * S;
    const y = 14 * S;
    const w = 786 * S;
    const h = 122 * S;
    const r = h / 2;

    const isExport = Boolean(anim && anim.isExport);
    const isHover = !isExport && Boolean(anim && anim.hoverKey === 'header_back');
    const isPress = !isExport && Boolean(anim && anim.pressKey === 'header_back');
    const popScale = !isExport && anim ? evalButtonPopScale(anim.now || 0, anim.headerPressMs || 0, 300) : 1;
    const scale = popScale * (isPress ? 0.965 : isHover ? 1.016 : 1.0);
    const cx = x + w / 2;
    const cy = y + h / 2;

    ctx.save();
    if (scale !== 1) {
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.translate(-cx, -cy);
    }

    ctx.shadowColor = isHover ? 'rgba(0, 0, 0, 0.20)' : 'rgba(0, 0, 0, 0.14)';
    ctx.shadowBlur = (isHover ? 24 : 18) * S;
    ctx.shadowOffsetY = (isPress ? 3 : isHover ? 8 : 6) * S;
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = isHover ? '#F3F5F8' : '#EAECEF';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    const ax = x + (isHover ? 40 : 46) * S;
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

    if (hitRegions) {
      hitRegions.push({ type: 'header_back', rect: { x, y, w, h } });
    }
  }

  /**
   * Bottom-left procedural 3D sphere cluster filter widget + floating pill badge
   * + official frosted glass vertical capsule dropdown menu when clicked.
   */
  function drawFilterWidget(ctx, H, S, filterIcon, label, anim, hitRegions) {
    const cx = 152 * S;
    const cy = H * 0.832;
    const r = 29 * S;
    const gap = 61 * S;

    const isExport = Boolean(anim && anim.isExport);
    const isHover = !isExport && Boolean(anim && anim.hoverKey === 'filter_btn');
    const isPress = !isExport && Boolean(anim && anim.pressKey === 'filter_btn');
    const popScale = !isExport && anim ? evalButtonPopScale(anim.now || 0, anim.filterPopMs || 0, 340) : 1;
    const widgetScale = popScale * (isPress ? 0.91 : isHover ? 1.05 : 1.0);

    // Draw frosted vertical popover menu above the filter widget when open/animating
    const menuP = !isExport && anim ? Math.max(0, Math.min(1, anim.filterMenuProgress || 0)) : 0;
    if (menuP > 0.01) {
      const eased = easeOutExpo(menuP);
      const opts = [
        { key: 'all', label: '全部' },
        { key: 'favorites', label: '我的赞' },
        { key: 'hashtag', label: '标签' },
      ];
      const menuW = 148 * S;
      const itemH = 68 * S;
      const padV = 18 * S;
      const menuH = padV * 2 + opts.length * itemH;
      const menuX = cx - menuW * 0.48;
      const targetBottomY = cy - 92 * S;
      const slideY = (1 - eased) * 28 * S;
      const menuY = targetBottomY - menuH + slideY;

      ctx.save();
      ctx.globalAlpha = eased;
      ctx.translate(menuX + menuW / 2, targetBottomY);
      ctx.scale(0.92 + 0.08 * eased, 0.86 + 0.14 * eased);
      ctx.translate(-(menuX + menuW / 2), -targetBottomY);

      ctx.shadowColor = 'rgba(0, 0, 0, 0.18)';
      ctx.shadowBlur = 24 * S;
      ctx.shadowOffsetY = 8 * S;
      roundRectPath(ctx, menuX, menuY, menuW, menuH, 36 * S);
      ctx.fillStyle = 'rgba(246, 248, 250, 0.88)';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 2 * S;
      ctx.stroke();

      opts.forEach((opt, i) => {
        const iy = menuY + padV + i * itemH;
        const ix = menuX + 12 * S;
        const iw = menuW - 24 * S;
        const ih = itemH - 8 * S;
        const isActive = filterIcon === opt.key;
        const optHover = anim && anim.hoverKey === `filter_opt:${opt.key}`;

        if (isActive || optHover) {
          roundRectPath(ctx, ix, iy + 4 * S, iw, ih, ih / 2);
          ctx.fillStyle = isActive ? CYAN : 'rgba(40, 221, 214, 0.18)';
          ctx.fill();
        }

        // Mini dot indicator
        ctx.beginPath();
        ctx.arc(ix + 22 * S, iy + 4 * S + ih / 2, 5.5 * S, 0, Math.PI * 2);
        ctx.fillStyle = isActive ? '#FFFFFF' : opt.key === 'favorites' ? CYAN_TEXT : '#5C6168';
        ctx.fill();

        ctx.font = `${isActive ? 700 : 500} ${Math.round(23 * S)}px ${FONT_SANS}`;
        ctx.fillStyle = isActive ? '#FFFFFF' : '#23262A';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(opt.label, ix + 36 * S, iy + 4 * S + ih / 2 + 1 * S);

        if (hitRegions && menuP > 0.35) {
          hitRegions.push({
            type: 'filter_option',
            filterIcon: opt.key,
            filterLabel: opt.label,
            rect: { x: ix, y: iy + 4 * S, w: iw, h: ih },
          });
        }
      });
      ctx.restore();
    }

    ctx.save();
    if (widgetScale !== 1) {
      ctx.translate(cx, cy);
      ctx.scale(widgetScale, widgetScale);
      ctx.translate(-cx, -cy);
    }

    // 3D matte charcoal outer brackets (   ) with crisp flat butt ends & extruded bevel shadow
    function drawMatteBracket(arcCx, arcCy, arcR, a0, a1) {
      ctx.save();
      ctx.lineCap = 'butt';
      // Subtle 3D cast & extrusion underside
      ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
      ctx.shadowBlur = 6 * S;
      ctx.shadowOffsetY = 4 * S;
      ctx.strokeStyle = '#363739';
      ctx.lineWidth = 11.5 * S;
      ctx.beginPath();
      ctx.arc(arcCx + 1.5 * S, arcCy + 2.5 * S, arcR, a0, a1);
      ctx.stroke();

      // Matte top-lit front face
      ctx.shadowColor = 'transparent';
      const bGrad = ctx.createLinearGradient(arcCx, arcCy - arcR * 0.6, arcCx, arcCy + arcR * 0.6);
      bGrad.addColorStop(0, '#505153');
      bGrad.addColorStop(0.55, '#464749');
      bGrad.addColorStop(1, '#3B3C3E');
      ctx.strokeStyle = bGrad;
      ctx.lineWidth = 10.5 * S;
      ctx.beginPath();
      ctx.arc(arcCx, arcCy, arcR, a0, a1);
      ctx.stroke();
      ctx.restore();
    }

    drawMatteBracket(cx - 18 * S, cy + 4 * S, 57 * S, Math.PI * 0.78, Math.PI * 1.16);
    drawMatteBracket(cx + 18 * S, cy - 6 * S, 57 * S, -Math.PI * 0.20, Math.PI * 0.18);

    // Matte Lambertian clay / velvet sphere shading (zero plastic glossy hotspot)
    function drawSphere(sx, sy, rad, isDark, hasTail) {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.16)';
      ctx.shadowBlur = 11 * S;
      ctx.shadowOffsetY = 5 * S;
      ctx.beginPath();
      if (hasTail) {
        ctx.arc(sx, sy, rad, Math.PI * 0.44, Math.PI * 2.34);
        ctx.quadraticCurveTo(sx + rad * 0.14, sy + rad * 1.24, sx - rad * 0.26, sy + rad * 1.38);
        ctx.quadraticCurveTo(
          sx - rad * 0.10,
          sy + rad * 1.04,
          sx + Math.cos(Math.PI * 0.44) * rad,
          sy + Math.sin(Math.PI * 0.44) * rad
        );
        ctx.closePath();
      } else {
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      }

      // Soft top-lit diffuse clay gradient sampled directly from official matte shading
      const grad = ctx.createLinearGradient(sx, sy - rad, sx, sy + (hasTail ? rad * 1.25 : rad));
      if (isDark) {
        grad.addColorStop(0.00, '#58595B');
        grad.addColorStop(0.32, '#4D4D4F');
        grad.addColorStop(0.62, '#424345');
        grad.addColorStop(0.84, '#343537');
        grad.addColorStop(1.00, '#2A2B2D');
      } else {
        grad.addColorStop(0.00, '#54DCE6');
        grad.addColorStop(0.24, '#41C8D3');
        grad.addColorStop(0.54, '#32A9B3');
        grad.addColorStop(0.80, '#26848C');
        grad.addColorStop(1.00, '#1E6268');
      }
      ctx.fillStyle = grad;
      ctx.fill();

      // Subtle soft spherical limb falloff (ambient occlusion at edges, completely matte)
      ctx.shadowColor = 'transparent';
      ctx.clip();
      const ao = ctx.createRadialGradient(sx, sy - rad * 0.28, rad * 0.35, sx, sy + rad * 0.12, rad * 1.18);
      if (isDark) {
        ao.addColorStop(0, 'rgba(255, 255, 255, 0.03)');
        ao.addColorStop(0.65, 'rgba(0, 0, 0, 0)');
        ao.addColorStop(1, 'rgba(10, 12, 14, 0.22)');
      } else {
        ao.addColorStop(0, 'rgba(130, 240, 248, 0.06)');
        ao.addColorStop(0.65, 'rgba(0, 0, 0, 0)');
        ao.addColorStop(1, 'rgba(14, 58, 64, 0.20)');
      }
      ctx.fillStyle = ao;
      ctx.fillRect(sx - rad * 1.3, sy - rad * 1.3, rad * 2.6, rad * 2.9);
      ctx.restore();
    }

    if (filterIcon === 'favorites') {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.18)';
      ctx.shadowBlur = 12 * S;
      ctx.shadowOffsetY = 5 * S;
      drawRibbonIcon(ctx, cx - 6 * S, cy + 6 * S, 96 * S, '#32A9B3');
      ctx.restore();
      drawSphere(cx + 30 * S, cy - 30 * S, 19 * S, true, false);
    } else if (filterIcon === 'hashtag') {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.18)';
      ctx.shadowBlur = 12 * S;
      ctx.shadowOffsetY = 5 * S;
      ctx.lineCap = 'round';
      ctx.lineWidth = 18 * S;
      ctx.strokeStyle = '#32A9B3';
      ctx.beginPath();
      ctx.moveTo(cx - 14 * S, cy - 42 * S);
      ctx.lineTo(cx - 26 * S, cy + 42 * S);
      ctx.moveTo(cx + 22 * S, cy - 42 * S);
      ctx.lineTo(cx + 10 * S, cy + 42 * S);
      ctx.moveTo(cx - 42 * S, cy - 16 * S);
      ctx.lineTo(cx + 42 * S, cy - 16 * S);
      ctx.stroke();
      ctx.strokeStyle = '#444547';
      ctx.beginPath();
      ctx.moveTo(cx - 44 * S, cy + 18 * S);
      ctx.lineTo(cx + 40 * S, cy + 18 * S);
      ctx.stroke();
      ctx.restore();
    } else {
      // Classic 2x2 matte sphere cluster with subtle organic diagonal tilt
      drawSphere(cx - gap * 0.49, cy - gap * 0.46, r, false, false);
      drawSphere(cx + gap * 0.49, cy - gap * 0.51, r, false, false);
      drawSphere(cx - gap * 0.49, cy + gap * 0.51, r, false, false);
      drawSphere(cx + gap * 0.49, cy + gap * 0.46, r, true, true);
    }

    // Floating pure white pill badge ("全部" / "我的赞" / custom)
    const tagText = (label || '全部').trim();
    if (tagText) {
      ctx.font = `600 ${Math.round(24 * S)}px ${FONT_SANS}`;
      const tw = ctx.measureText(tagText).width;
      const pillW = Math.max(92 * S, tw + 42 * S);
      const pillH = 48 * S;
      const pillX = cx + 26 * S;
      const pillY = cy - gap * 0.51 - pillH * 0.54;

      ctx.shadowColor = 'rgba(0, 0, 0, 0.10)';
      ctx.shadowBlur = 10 * S;
      ctx.shadowOffsetY = 3 * S;
      roundRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.shadowColor = 'transparent';

      ctx.fillStyle = '#1A1B1D';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagText, pillX + pillW / 2, pillY + pillH / 2 + 1 * S);
    }
    ctx.restore();

    if (hitRegions) {
      hitRegions.push({
        type: 'filter_btn',
        rect: { x: cx - 84 * S, y: cy - 82 * S, w: 205 * S, h: 164 * S },
      });
    }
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
    const gradStrength =
      typeof post.textCoverGradOpacity === 'number' ? Math.max(0, Math.min(1, post.textCoverGradOpacity)) : 0.75;

    if (customImg) {
      drawClippedPhoto(ctx, customImg, x, y, w, h, 0, { fit: 'cover', zoom: 1 });
      if (gradStrength > 0.005) {
        ctx.save();
        ctx.globalAlpha = gradStrength;
        const g = ctx.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, tint + 'F0');
        g.addColorStop(0.55, tint + '99');
        g.addColorStop(1, '#12283088');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
      }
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

    // Subtle procedural ribbon watermark at bottom-right (scales with gradient strength on custom photos)
    const wmAlpha = customImg ? 0.16 * gradStrength : 0.16;
    if (wmAlpha > 0.004) {
      drawRibbonIcon(ctx, x + w - 76 * S, y + h - 78 * S, 110 * S, `rgba(255, 255, 255, ${wmAlpha.toFixed(3)})`);
    }

    // Coordinate Title (e.g. "Rhodes Island") in open-source TeXGyreHeros-Regular
    const title = (post.title !== undefined ? post.title : 'Rhodes Island').trim();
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
  function drawMusicCoverArtwork(ctx, post, x, y, w, h, radius, S, isCompactCard, topOffset = 0, playAnim = null) {
    let playHitBox = null;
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

      playHitBox = drawPlayButton(ctx, infoX + 27 * S, covY + covSize - 30 * S, 54 * S, playAnim);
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
      const prog = playAnim && typeof playAnim.progress === 'number' ? playAnim.progress : 0.34;
      roundRectPath(ctx, barX, barY, barW, 5 * S, 3 * S);
      ctx.fillStyle = 'rgba(30, 34, 40, 0.16)';
      ctx.fill();
      roundRectPath(ctx, barX, barY, barW * Math.max(0.02, Math.min(1, prog)), 5 * S, 3 * S);
      ctx.fillStyle = CYAN;
      ctx.fill();

      playHitBox = drawPlayButton(ctx, x + w / 2, barY + 54 * S, 64 * S, playAnim);
    }
    ctx.restore();
    return playHitBox;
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
  function drawLikeRow(ctx, state, x, cy, circleDiam, isModal, maxW, S, likeAnim = null) {
    ctx.save();
    const r = circleDiam / 2;
    const cx = x + r;
    const likers = collectActiveLikers(state);
    const hasLikes = likers.length > 0;
    const isDoctorLiked = Boolean(state.post.liked);
    const isAvatarOnly = state.likeDisplayMode === 'avatars';
    const fontSize = Math.round((isModal ? 28 : 25) * S);

    // Evaluate official Like click keyframes (BAUv17 + RvA6GH + vVD6xT / pUEIEd)
    let btnScale = 1;
    let fillExpand = 1;
    let ribbonRot = 0;
    let rippleT = -1;
    if (likeAnim && !likeAnim.isExport) {
      const hoverScale = likeAnim.isPress ? 0.88 : likeAnim.isHover ? 1.07 : 1.0;
      btnScale *= hoverScale;
      if (likeAnim.pulse && likeAnim.now >= likeAnim.pulse.startMs) {
        const dt = likeAnim.now - likeAnim.pulse.startMs;
        if (likeAnim.pulse.liked) {
          if (dt < 440) {
            btnScale *= evalLikeBounceScale(dt / 440);
            fillExpand = dt < 34 ? 0.1 : Math.min(1, easeOutExpo((dt - 34) / 160));
            const rotP = Math.min(1, dt / 260);
            ribbonRot = (-18 * Math.PI / 180) * (1 - easeOutBack(rotP));
            rippleT = Math.min(1, dt / 420);
          }
        } else if (dt < 240) {
          btnScale *= evalUnlikeScale(dt / 240);
        }
      }
    }

    // Expanding subtle cyan ripple ring on like pop
    if (rippleT >= 0 && rippleT < 1) {
      ctx.save();
      const ripR = r * (1.0 + rippleT * 0.62);
      ctx.beginPath();
      ctx.arc(cx, cy, ripR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(40, 221, 214, ${(0.52 * (1 - rippleT)).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, 3.2 * S * (1 - rippleT * 0.5));
      ctx.stroke();
      ctx.restore();
    }

    // Main circular ribbon like badge (with bounce scale & ribbon twist)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(btnScale, btnScale);
    if (isDoctorLiked) {
      ctx.beginPath();
      ctx.arc(0, 0, r * fillExpand, 0, Math.PI * 2);
      ctx.fillStyle = CYAN;
      ctx.fill();
      ctx.save();
      ctx.rotate(ribbonRot);
      drawRibbonIcon(ctx, 0, circleDiam * 0.02, circleDiam * 0.56, '#FFFFFF');
      ctx.restore();
    } else if (hasLikes && !isAvatarOnly) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = '#8C929A';
      ctx.fill();
      drawRibbonIcon(ctx, 0, circleDiam * 0.02, circleDiam * 0.56, '#FFFFFF');
    } else {
      const strokeCol = isAvatarOnly ? '#8A8E94' : '#6D7177';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = Math.max(2.2, 3.2 * S);
      ctx.stroke();
      drawRibbonIcon(ctx, 0, circleDiam * 0.02, circleDiam * 0.52, strokeCol);
    }
    ctx.restore();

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
  function drawModalRightColumn(ctx, state, x, y, maxW, maxH, avatarImg, S, hitRegions, anim) {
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

    // 3. Like Row (Doctor + Custom Likers with optional avatars & click bounce animation)
    const likeDiam = 62 * S;
    const likeAnim = anim
      ? {
          now: anim.now || 0,
          isExport: Boolean(anim.isExport),
          isHover: anim.hoverKey === 'modal_like',
          isPress: anim.pressKey === 'modal_like',
          pulse: anim.likePulses ? anim.likePulses.modal : null,
        }
      : null;
    const likeHit = drawLikeRow(ctx, state, x + 4 * S, curY + likeDiam / 2, likeDiam, true, maxW, S, likeAnim);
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
  function drawCleanModal(ctx, state, modalX, modalY, modalW, modalH, S, hitRegions, anim = null) {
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

    // Close button (interactive hover scale + subtle X rotation + press squish)
    const closeR = 19.5 * S;
    const closeCX = modalX + modalW - 28 * S;
    const closeCY = modalY + titleBarH / 2;
    const isExp = Boolean(anim && anim.isExport);
    const closeHover = !isExp && Boolean(anim && anim.hoverKey === 'modal_close');
    const closePress = !isExp && Boolean(anim && anim.pressKey === 'modal_close');
    const closeScale = closePress ? 0.86 : closeHover ? 1.12 : 1.0;

    ctx.save();
    ctx.translate(closeCX, closeCY);
    ctx.scale(closeScale, closeScale);
    ctx.beginPath();
    ctx.arc(0, 0, closeR, 0, Math.PI * 2);
    ctx.fillStyle = closeHover ? '#36EAE3' : CYAN;
    ctx.fill();
    if (closeHover) ctx.rotate((14 * Math.PI) / 180);
    const xr = 8.5 * S;
    ctx.strokeStyle = '#111214';
    ctx.lineWidth = 2.8 * S;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-xr, -xr);
    ctx.lineTo(xr, xr);
    ctx.moveTo(xr, -xr);
    ctx.lineTo(-xr, xr);
    ctx.stroke();
    ctx.restore();

    hitRegions.push({
      type: 'modal_close',
      rect: { x: closeCX - closeR * 1.15, y: closeCY - closeR * 1.15, w: closeR * 2.3, h: closeR * 2.3 },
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
        const playAnim = anim && !anim.isExport
          ? {
              now: anim.now || 0,
              isPlaying: Boolean(anim.musicPlaying && anim.musicPlaying.modal),
              isHover: anim.hoverKey === 'music_play:modal',
              isPress: anim.pressKey === 'music_play:modal',
              pulseMs: anim.musicPlayPulseMs ? anim.musicPlayPulseMs.modal || 0 : 0,
              progress: anim.musicProgress && typeof anim.musicProgress.modal === 'number' ? anim.musicProgress.modal : 0.34,
            }
          : null;
        const playHit = drawMusicCoverArtwork(ctx, post, photoX, photoY, photoW, photoH, 20 * S, S, false, 0, playAnim);
        if (playHit) hitRegions.push({ type: 'music_play', musicKey: 'modal', rect: playHit });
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
      drawModalRightColumn(ctx, state, rightX, bodyY + 38 * S, rightW, bodyH - 70 * S, avatarImg, S, hitRegions, anim);
    } else {
      const contentW = Math.min(modalW * 0.68, 1080 * S);
      const contentX = modalX + (modalW - contentW) / 2;
      drawModalRightColumn(ctx, state, contentX, bodyY + 56 * S, contentW, bodyH - 96 * S, avatarImg, S, hitRegions, anim);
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

  function drawFeedCardBox(ctx, post, likeState, opts, x, y, cardW, S, cardAnim = null) {
    const m = measureFeedCardBox(ctx, post, opts, cardW, S);
    const radius = Math.round(20 * S);
    const hoverP = cardAnim && !cardAnim.isExport ? cardAnim.hoverP || 0 : 0;
    const isPress = Boolean(cardAnim && !cardAnim.isExport && cardAnim.isPress);
    const liftY = -6.5 * S * hoverP;
    const cardScale = isPress ? 0.985 : 1 + 0.006 * hoverP;
    const drawY = y + liftY;

    ctx.save();
    if (cardScale !== 1) {
      const cx = x + cardW / 2;
      const cy = drawY + m.cardH / 2;
      ctx.translate(cx, cy);
      ctx.scale(cardScale, cardScale);
      ctx.translate(-cx, -cy);
    }

    ctx.shadowColor = `rgba(0, 0, 0, ${(0.16 + 0.07 * hoverP).toFixed(3)})`;
    ctx.shadowBlur = (28 + 14 * hoverP) * S;
    ctx.shadowOffsetY = (9 + 6 * hoverP) * S;
    roundRectPath(ctx, x, drawY, cardW, m.cardH, radius);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    roundRectPath(ctx, x, drawY, cardW, m.cardH, radius);
    ctx.clip();

    let curY = drawY;
    let playHitBox = null;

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
      const coverZoomBoost = 1 + 0.028 * hoverP;
      if (m.ptype === 'music') {
        playHitBox = drawMusicCoverArtwork(
          ctx,
          post,
          x,
          coverY,
          cardW,
          m.coverH,
          0,
          S,
          true,
          authorTopOffset,
          cardAnim ? cardAnim.playAnim : null
        );
      } else if (m.ptype === 'text') {
        drawTextCoverArtwork(ctx, post, x, coverY, cardW, m.coverH, 0, S, authorTopOffset);
      } else {
        drawClippedPhoto(ctx, getCachedImage(post.photoData), x, coverY, cardW, m.coverH, 0, {
          fit: post.photoFit || 'cover',
          zoom: (post.photoZoom || 1) * coverZoomBoost,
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
    const likeHit = drawLikeRow(
      ctx,
      likeState,
      x + m.padX,
      likeCenterY,
      m.likeDiam,
      false,
      cardW - m.padX * 2,
      S,
      cardAnim ? cardAnim.likeAnim : null
    );
    ctx.restore();

    return {
      height: m.cardH,
      hitBox: { x, y: drawY, w: cardW, h: m.cardH },
      likeHitBox: likeHit,
      playHitBox,
    };
  }

  /**
   * Draw the 2-column Channel Feed Wall (used in both `feed` and `full_modal` modes).
   * Returns exact logical maxScrollY so inertial scroll & rubber-band overscroll match real content height.
   */
  function drawFeedWall(ctx, state, W, H, S, hitRegions, anim) {
    const colW = Math.min(587 * S, (W - 200 * S) / 2.18);
    const gap = Math.round(colW * 0.104);
    const totalFeedW = colW * 2 + gap;
    const startX = (W - totalFeedW) / 2;

    const cards = Array.isArray(state.feedCards) ? state.feedCards : [];
    const colX = [startX, startX + colW + gap];
    const activeScrollLogical =
      anim && typeof anim.scrollY === 'number' && !anim.isExport ? anim.scrollY : state.feedScrollY || 0;
    const isFeedView = state.mode === 'feed' || (anim && anim.modalTransition && anim.modalTransition.active);
    const scrollOffset = isFeedView ? activeScrollLogical * S : 0;
    const baseTop0 = isFeedView ? 148 * S : -260 * S;
    const baseTop1 = isFeedView ? 148 * S : -180 * S;
    const colY = [baseTop0 - scrollOffset, baseTop1 - scrollOffset];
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
      const musicKey = `card:${idx}`;
      const cardAnim = anim
        ? {
            isExport: Boolean(anim.isExport),
            hoverP: state.mode === 'feed' && anim.cardHover ? anim.cardHover[idx] || 0 : 0,
            isPress: state.mode === 'feed' && anim.pressKey === `card:${idx}`,
            likeAnim: {
              now: anim.now || 0,
              isExport: Boolean(anim.isExport),
              isHover: state.mode === 'feed' && anim.hoverKey === `card_like:${idx}`,
              isPress: state.mode === 'feed' && anim.pressKey === `card_like:${idx}`,
              pulse: anim.likePulses ? anim.likePulses[card.isMainMirror ? 'modal' : `card:${idx}`] : null,
            },
            playAnim: {
              now: anim.now || 0,
              isPlaying: Boolean(anim.musicPlaying && anim.musicPlaying[musicKey]),
              isHover: state.mode === 'feed' && anim.hoverKey === `music_play:${musicKey}`,
              isPress: state.mode === 'feed' && anim.pressKey === `music_play:${musicKey}`,
              pulseMs: anim.musicPlayPulseMs ? anim.musicPlayPulseMs[musicKey] || 0 : 0,
            },
          }
        : null;

      const res = drawFeedCardBox(
        ctx,
        displayPost,
        cardLikeState,
        { truncate: true, showAuthor: state.cardShowAuthor !== false },
        colX[cIdx],
        colY[cIdx],
        colW,
        S,
        cardAnim
      );
      if (state.mode === 'feed') {
        if (res.playHitBox) {
          hitRegions.push({ type: 'music_play', musicKey, rect: res.playHitBox });
        }
        hitRegions.push({ type: 'feed_like', cardIndex: idx, rect: res.likeHitBox });
        hitRegions.push({ type: 'feed_card', cardIndex: idx, rect: res.hitBox });
      }
      colY[cIdx] += res.height + cardGapY;
    });

    const bottomPx = Math.max(colY[0], colY[1]) + scrollOffset + 80 * S;
    return Math.max(0, Math.round((bottomPx - H) / S));
  }

  /**
   * Mode 4: Standalone Channel Feed Card ("首页单张卡片").
   */
  function renderStandaloneFeedCard(canvas, state, hitRegions, anim) {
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
      drawProceduralWireframeBg(ctx, W, H, S * 0.72, false, anim);
    }

    const cardAnim = anim
      ? {
          isExport: Boolean(anim.isExport),
          hoverP: 0,
          isPress: false,
          likeAnim: {
            now: anim.now || 0,
            isExport: Boolean(anim.isExport),
            isHover: anim.hoverKey === 'modal_like',
            isPress: anim.pressKey === 'modal_like',
            pulse: anim.likePulses ? anim.likePulses.modal : null,
          },
          playAnim: {
            now: anim.now || 0,
            isPlaying: Boolean(anim.musicPlaying && anim.musicPlaying.modal),
            isHover: anim.hoverKey === 'music_play:modal',
            isPress: anim.pressKey === 'music_play:modal',
            pulseMs: anim.musicPlayPulseMs ? anim.musicPlayPulseMs.modal || 0 : 0,
          },
        }
      : null;

    const res = drawFeedCardBox(ctx, state.post, state, opts, padCanvas, padCanvas, cardW, S, cardAnim);
    if (res.playHitBox) {
      hitRegions.push({ type: 'music_play', musicKey: 'modal', rect: res.playHitBox });
    }
    hitRegions.push({ type: 'modal_like', rect: res.likeHitBox });
  }

  /**
   * Main scene render entry point (4 modes: full_modal, feed, clean_modal, feed_card).
   * Accepts optional live `anim` object for 3D ambient drift, entrance swoop, inertial scroll,
   * modal transitions, and interactive button animations.
   */
  async function renderScene(canvas, state, anim = null) {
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
    hitRegions.maxScrollY = 0;
    const mode = state.mode || 'full_modal';

    if (mode === 'feed_card') {
      renderStandaloneFeedCard(canvas, state, hitRegions, anim);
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
        drawProceduralWireframeBg(ctx, W, H, S, false, anim);
      }

      const modalW = 1720;
      const modalH = 798;
      drawCleanModal(ctx, state, (W - modalW) / 2, (H - modalH) / 2, modalW, modalH, S, hitRegions, anim);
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

    // 1. Procedural 3D Wireframe Terrain + 3D Extruded Title + Chess Rook + Parallax Decor
    drawProceduralWireframeBg(ctx, W, H, S, true, anim);

    // 2. 2-Column Dynamic Feed Wall
    if (state.showBackgroundFeed !== false || mode === 'feed') {
      hitRegions.maxScrollY = drawFeedWall(ctx, state, W, H, S, hitRegions, anim);
    }

    // 3. Top-left Floating Pill Header & Bottom-left 3D Sphere Filter Widget (+ frosted popover menu)
    //    Push UI hit regions at the FRONT of hitRegions when in feed mode so they take priority over cards underneath
    const uiHits = [];
    drawHeaderPill(ctx, S, anim, uiHits);
    drawFilterWidget(ctx, H, S, state.filterIcon || 'all', state.filterLabel || '全部', anim, uiHits);
    if (mode === 'feed') {
      hitRegions.unshift(...uiHits);
    }

    // 4. Foreground Detail Modal (active in `full_modal` OR while smoothly closing back into `feed`)
    const mt = anim && !anim.isExport && anim.modalTransition && anim.modalTransition.active ? anim.modalTransition : null;
    const showModal = mode === 'full_modal' || (mt && mt.dir === 'close');
    if (showModal) {
      const mProgress = mt ? (mt.dir === 'open' ? easeOutExpo(mt.progress) : 1 - easeInOutQuad(mt.progress)) : 1;
      const dimOpacity = (typeof state.dimOpacity === 'number' ? state.dimOpacity : 0.42) * mProgress;
      if (dimOpacity > 0.002) {
        ctx.fillStyle = `rgba(18, 20, 24, ${dimOpacity.toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);
      }
      const modalW = Math.min(1720 * S, W * 0.86);
      const modalH = 797 * S;
      const modalX = (W - modalW) / 2 + (W >= 2200 * S ? 11 * S : 0);
      const modalY = Math.max(150 * S, (H - modalH) / 2 + 22 * S);

      ctx.save();
      if (mProgress < 0.999) {
        const targetCx = modalX + modalW / 2;
        const targetCy = modalY + modalH / 2;
        let startCx = targetCx;
        let startCy = targetCy + 36 * S;
        let startScale = 0.88;
        if (mt && mt.originRect) {
          startCx = mt.originRect.x + mt.originRect.w / 2;
          startCy = mt.originRect.y + mt.originRect.h / 2;
          startScale = Math.max(0.32, Math.min(0.75, mt.originRect.w / modalW));
        }
        const curCx = startCx + (targetCx - startCx) * mProgress;
        const curCy = startCy + (targetCy - startCy) * mProgress;
        const curScale = startScale + (1 - startScale) * mProgress;
        ctx.globalAlpha = Math.max(0, Math.min(1, mProgress * 1.15));
        ctx.translate(curCx, curCy);
        ctx.scale(curScale, curScale);
        ctx.translate(-targetCx, -targetCy);
      }

      const modalHits = [];
      drawCleanModal(ctx, state, modalX, modalY, modalW, modalH, S, modalHits, anim);
      ctx.restore();

      if (mode === 'full_modal') {
        hitRegions.length = 0;
        // Header pill stays clickable even in full_modal (acts as back-to-feed!)
        hitRegions.push(...modalHits);
        hitRegions.push(...uiHits.filter((h) => h.type === 'header_back'));
        hitRegions.push({ type: 'modal_inside', rect: { x: modalX, y: modalY, w: modalW, h: modalH } });
        hitRegions.push({ type: 'modal_close', rect: { x: 0, y: 0, w: W, h: H } });
      }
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
