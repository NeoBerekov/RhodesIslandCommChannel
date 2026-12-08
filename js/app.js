/**
 * Interactive Controller for Fanmade Rhodes Island Communication Channel Generator.
 * 100% pure procedural Canvas 2D rendering + open-source fonts (zero official game assets).
 * Supports 4 output modes:
 *   - full_modal: Full-screen game UI shell + 2-column feed backdrop + foreground detail modal
 *   - feed: Full-screen 2-column dynamic feed wall
 *   - clean_modal: Standalone detail modal (transparent / light / wireframe)
 *   - feed_card: Standalone channel feed card (exact official proportions)
 */
(function () {
  const EMOJIS = window.RICC_EMOJIS;
  const CROPPER = window.RICC_CROPPER;
  const RENDERER = window.RICC_RENDERER;

  // Keep raw uncropped originals in memory so user can click "重新裁剪" anytime without re-uploading
  const rawSources = {
    authorAvatar: '',
    photo: '',
  };

  function makeDefaultFeedCards() {
    return [
      {
        id: 'fc_text_1',
        column: 0,
        postType: 'text',
        windowTitle: 'Text.',
        authorName: '工程部值班员',
        authorAvatar: '',
        showTextCover: true,
        title: 'Rhodes Island',
        textCoverColor: '#23c7c9',
        textCoverCustom: '',
        textCoverGradOpacity: 0.75,
        text: '动态频道维护完成啦[开心]！大家可以在这里分享日常趣事，也可以用 [c=#5e5e5e]@好友代号[/c] 互相提醒哦[星星]',
        liked: true,
        customLikes: [{ id: 'flk_1', name: '后勤部代表', avatar: '', isCyan: false }],
        comments: [],
      },
      {
        id: 'fc_music_1',
        column: 1,
        postType: 'music',
        windowTitle: 'Music.',
        authorName: '音乐推送站',
        authorAvatar: '',
        musicTitle: '星海回响',
        musicArtist: 'MSR',
        musicAccentColor: '#47d5d9',
        photoData: '',
        showMusicCardCaption: false,
        text: '今日循环歌单推荐！[c=#5e5e5e]#夜间甲板电台[/c] [音符]',
        liked: true,
        customLikes: [{ id: 'flk_2', name: '值班干员', avatar: '', isCyan: false }],
        comments: [
          { id: 'fc_c1', isDoctor: false, author: '听众甲', avatar: '', text: '前奏太好听了！循环了一整晚[星星]' },
        ],
      },
      {
        id: 'fc_main',
        column: 0,
        isMainMirror: true,
        postType: 'pic',
        windowTitle: 'Pic.',
        authorName: '罗德岛干员',
        authorAvatar: '',
        photoData: '',
        photoAspect: 'portrait',
        text: '今天在甲板上发现了一台超好玩的大头贴机器…… [闪电] [闪电] [闪电]',
        liked: true,
        customLikes: [],
        comments: [],
      },
      {
        id: 'fc_pic_2',
        column: 1,
        postType: 'pic',
        windowTitle: 'Pic.',
        authorName: '罗德岛摄影社',
        authorAvatar: '',
        photoData: '',
        photoAspect: 'portrait',
        photoFit: 'cover',
        photoZoom: 1,
        photoPanX: 0,
        photoPanY: 0,
        text: '傍晚的甲板晚霞特别好看，顺手拍了一张留念[开心][闪光]',
        liked: false,
        customLikes: [{ id: 'flk_3', name: '甲板巡逻员', avatar: '', isCyan: false }],
        comments: [],
      },
    ];
  }

  const state = {
    mode: 'full_modal', // full_modal | feed | clean_modal | feed_card
    canvasWidth: 2412,
    canvasHeight: 1080,
    showBackgroundFeed: true,
    dimOpacity: 0.42,
    feedScrollY: 0,
    filterIcon: 'all', // all | favorites | hashtag
    filterLabel: '全部',
    cleanBg: 'transparent', // transparent | light | wireframe
    cardTruncate: true,
    cardShowAuthor: true,
    doctorMode: 'prefix', // 'fallback' ("博士") | 'prefix' ("Dr.{username}")
    doctorUsername: 'Rhodes',
    doctorAvatar: '',
    likeDisplayMode: 'text', // 'text' (名称列表) | 'avatars' (仅显示头像重叠列)
    post: {
      postType: 'pic', // pic | text | music
      authorName: '罗德岛干员',
      authorAvatar: '',
      windowTitle: 'Pic.',
      photoData: '',
      photoAspect: 'portrait',
      photoFit: 'cover',
      photoZoom: 1,
      photoPanX: 0,
      photoPanY: 0,
      showTextCover: true,
      title: 'Rhodes Island',
      textCoverColor: '#23c7c9',
      textCoverCustom: '',
      textCoverGradOpacity: 0.75,
      musicTitle: '星海回响',
      musicArtist: 'MSR',
      musicAccentColor: '#47d5d9',
      showMusicCardCaption: false,
      backdropBlur: 34,
      text: '今天在甲板上发现了一台超好玩的大头贴机器…… [闪电] [闪电] [闪电]',
      liked: true,
      customLikes: [], // [{ id, name, avatar, isCyan }]
      comments: [], // [{ id, isDoctor, author, avatar, text }]
    },
    feedCards: makeDefaultFeedCards(),
  };

  // DOM References
  const canvas = document.getElementById('previewCanvas');
  const stageWrap = document.getElementById('stageWrap');
  const resBadge = document.getElementById('resBadge');
  const stageTip = document.getElementById('stageTip');
  const toastEl = document.getElementById('toast');

  const authorAvatarBox = document.getElementById('authorAvatarBox');
  const btnRecropAvatar = document.getElementById('btnRecropAvatar');
  const btnRecropPhoto = document.getElementById('btnRecropPhoto');
  const inputAuthorName = document.getElementById('inputAuthorName');
  const inputWindowTitle = document.getElementById('inputWindowTitle');
  const picControlsWrap = document.getElementById('picControlsWrap');
  const textControlsWrap = document.getElementById('textControlsWrap');
  const musicControlsWrap = document.getElementById('musicControlsWrap');
  const blurControlRow = document.getElementById('blurControlRow');
  const photoDropzone = document.getElementById('photoDropzone');
  const musicCoverDropzone = document.getElementById('musicCoverDropzone');
  const selectPhotoAspect = document.getElementById('selectPhotoAspect');
  const selectPhotoFit = document.getElementById('selectPhotoFit');
  const rangePhotoZoom = document.getElementById('rangePhotoZoom');
  const rangePhotoPanX = document.getElementById('rangePhotoPanX');
  const rangePhotoPanY = document.getElementById('rangePhotoPanY');
  const toggleTextCover = document.getElementById('toggleTextCover');
  const inputTextTitle = document.getElementById('inputTextTitle');
  const inputTextCoverColor = document.getElementById('inputTextCoverColor');
  const rangeTextCoverGrad = document.getElementById('rangeTextCoverGrad');
  const valTextCoverGrad = document.getElementById('valTextCoverGrad');
  const inputMusicTitle = document.getElementById('inputMusicTitle');
  const inputMusicArtist = document.getElementById('inputMusicArtist');
  const inputMusicAccent = document.getElementById('inputMusicAccent');
  const rangeBackdropBlur = document.getElementById('rangeBackdropBlur');
  const valPhotoZoom = document.getElementById('valPhotoZoom');
  const valPhotoPanX = document.getElementById('valPhotoPanX');
  const valPhotoPanY = document.getElementById('valPhotoPanY');
  const valBackdropBlur = document.getElementById('valBackdropBlur');
  const inputPostText = document.getElementById('inputPostText');
  const emojiBar = document.getElementById('emojiBar');

  const doctorUsernameRow = document.getElementById('doctorUsernameRow');
  const inputDoctorUsername = document.getElementById('inputDoctorUsername');
  const btnDoctorAvatar = document.getElementById('btnDoctorAvatar');
  const doctorLikeLabel = document.getElementById('doctorLikeLabel');
  const toggleLiked = document.getElementById('toggleLiked');
  const customLikeList = document.getElementById('customLikeList');
  const commentList = document.getElementById('commentList');

  const toggleBgFeed = document.getElementById('toggleBgFeed');
  const rangeDimOpacity = document.getElementById('rangeDimOpacity');
  const valDimOpacity = document.getElementById('valDimOpacity');
  const rangeFeedScroll = document.getElementById('rangeFeedScroll');
  const valFeedScroll = document.getElementById('valFeedScroll');
  const feedCardList = document.getElementById('feedCardList');

  const selectResolution = document.getElementById('selectResolution');
  const customResRow = document.getElementById('customResRow');
  const inputCanvasW = document.getElementById('inputCanvasW');
  const inputCanvasH = document.getElementById('inputCanvasH');
  const selectFilterIcon = document.getElementById('selectFilterIcon');
  const inputFilterLabel = document.getElementById('inputFilterLabel');
  const selectCleanBg = document.getElementById('selectCleanBg');
  const toggleCardTruncate = document.getElementById('toggleCardTruncate');
  const toggleCardShowAuthor = document.getElementById('toggleCardShowAuthor');
  const toggleMusicCardCaption = document.getElementById('toggleMusicCardCaption');

  const filePhotoInput = document.getElementById('filePhotoInput');
  const fileTextCoverInput = document.getElementById('fileTextCoverInput');
  const fileAvatarInput = document.getElementById('fileAvatarInput');
  const fileJsonInput = document.getElementById('fileJsonInput');
  const fileItemAvatarInput = document.getElementById('fileItemAvatarInput');
  const fileCardPhotoInput = document.getElementById('fileCardPhotoInput');
  const btnToggleMotion = document.getElementById('btnToggleMotion');
  const btnReplayEntrance = document.getElementById('btnReplayEntrance');

  let hitRegions = [];
  let renderPending = false;
  let renderingNow = false;
  let rafLoopId = 0;
  let avatarUploadTarget = null; // { cb, title }
  let cardMediaUploadTarget = null; // { cb, cropOpts }
  let toastTimer = null;

  const prefersReduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Live animation & interactive physics state (driven at 60fps when active, 0% CPU when idle)
  const anim = {
    now: performance.now(),
    lastTickMs: 0,
    motionEnabled: !prefersReduced,
    bgTimeMs: 0,
    entranceStartMs: prefersReduced ? 0 : performance.now(),
    isExport: false,
    // Smooth inertial feed scrolling
    scrollY: 0,
    targetScrollY: 0,
    scrollVel: 0,
    maxScrollY: 600,
    isDraggingFeed: false,
    // Interactive hover/press/pop states
    hoverKey: null,
    pressKey: null,
    cardHover: {},
    likePulses: {},
    headerPressMs: 0,
    filterPopMs: 0,
    filterMenuOpen: false,
    filterMenuProgress: 0,
    modalTransition: {
      active: false,
      dir: 'open',
      startMs: 0,
      dur: 340,
      progress: 1,
      originRect: null,
    },
    musicPlaying: {},
    musicPlayPulseMs: {},
    musicProgress: { modal: 0.34 },
  };

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function hasActiveAnimation(now) {
    const mode = state.mode || 'full_modal';
    const has3DBg = mode === 'full_modal' || mode === 'feed' || state.cleanBg === 'wireframe';
    if (anim.motionEnabled && has3DBg) return true;
    if (anim.entranceStartMs && now - anim.entranceStartMs < 2260) return true;
    if (anim.modalTransition.active) return true;
    const menuTarget = anim.filterMenuOpen ? 1 : 0;
    if (Math.abs(anim.filterMenuProgress - menuTarget) > 0.004) return true;
    if (anim.isDraggingFeed) return true;
    if (Math.abs(anim.scrollVel) > 0.15) return true;
    if (Math.abs(anim.targetScrollY - anim.scrollY) > 0.25) return true;
    if (anim.scrollY < -0.25 || anim.scrollY > anim.maxScrollY + 0.25) return true;
    if (anim.headerPressMs && now - anim.headerPressMs < 340) return true;
    if (anim.filterPopMs && now - anim.filterPopMs < 380) return true;
    for (const k in anim.likePulses) {
      if (now - anim.likePulses[k].startMs < 480) return true;
    }
    for (const k in anim.musicPlayPulseMs) {
      if (now - anim.musicPlayPulseMs[k] < 360) return true;
    }
    for (const k in anim.musicPlaying) {
      if (anim.musicPlaying[k]) return true;
    }
    for (const k in anim.cardHover) {
      const target = anim.hoverKey === `card:${k}` || anim.hoverKey === `card_like:${k}` || anim.hoverKey === `music_play:card:${k}` ? 1 : 0;
      if (Math.abs((anim.cardHover[k] || 0) - target) > 0.01) return true;
    }
    return false;
  }

  function stepAnimations(now) {
    const dt = anim.lastTickMs ? Math.min(48, Math.max(0, now - anim.lastTickMs)) : 16;
    anim.lastTickMs = now;
    anim.now = now;

    // 1. Living 3D ambient camera clock
    if (anim.motionEnabled) {
      anim.bgTimeMs += dt;
    }

    // 2. Modal open/close transition
    if (anim.modalTransition.active) {
      const mt = anim.modalTransition;
      mt.progress = Math.min(1, (now - mt.startMs) / mt.dur);
      if (mt.progress >= 1) {
        mt.active = false;
      }
    }

    // 3. Filter popover menu spring
    const menuTarget = anim.filterMenuOpen ? 1 : 0;
    const menuLerp = 1 - Math.exp(-dt * 0.018);
    anim.filterMenuProgress += (menuTarget - anim.filterMenuProgress) * menuLerp;
    if (Math.abs(menuTarget - anim.filterMenuProgress) < 0.003) {
      anim.filterMenuProgress = menuTarget;
    }

    // 4. Smooth inertial & rubber-band feed scroll
    if (state.mode === 'feed') {
      if (!anim.isDraggingFeed) {
        if (Math.abs(anim.scrollVel) > 0.08) {
          anim.scrollY += anim.scrollVel * (dt / 16.67);
          anim.targetScrollY = anim.scrollY;
          const friction = anim.scrollY < 0 || anim.scrollY > anim.maxScrollY ? 0.72 : 0.91;
          anim.scrollVel *= Math.pow(friction, dt / 16.67);
          if (Math.abs(anim.scrollVel) < 0.12) anim.scrollVel = 0;
        }
        // Elastic rubber-band clamp back to [0 .. maxScrollY]
        const clampedTarget = Math.max(0, Math.min(anim.maxScrollY, anim.targetScrollY));
        anim.targetScrollY = clampedTarget;
        const scrollLerp = 1 - Math.exp(-dt * 0.014);
        anim.scrollY += (clampedTarget - anim.scrollY) * scrollLerp;
        if (Math.abs(clampedTarget - anim.scrollY) < 0.2 && Math.abs(anim.scrollVel) < 0.12) {
          anim.scrollY = clampedTarget;
        }
        const rounded = Math.max(0, Math.round(anim.scrollY));
        if (state.feedScrollY !== rounded) {
          state.feedScrollY = rounded;
          rangeFeedScroll.max = String(Math.max(400, anim.maxScrollY));
          rangeFeedScroll.value = String(Math.min(parseInt(rangeFeedScroll.max, 10), rounded));
          valFeedScroll.textContent = `${rounded}px`;
        }
      }
    }

    // 5. Smooth card hover lift interpolation
    const cardCount = Array.isArray(state.feedCards) ? state.feedCards.length : 0;
    const hoverLerp = 1 - Math.exp(-dt * 0.016);
    for (let i = 0; i < cardCount; i++) {
      const hovered =
        state.mode === 'feed' &&
        !anim.isDraggingFeed &&
        (anim.hoverKey === `card:${i}` || anim.hoverKey === `card_like:${i}` || anim.hoverKey === `music_play:card:${i}`);
      const target = hovered ? 1 : 0;
      const cur = anim.cardHover[i] || 0;
      const next = cur + (target - cur) * hoverLerp;
      anim.cardHover[i] = Math.abs(target - next) < 0.005 ? target : next;
    }

    // 6. Live music playback progress
    for (const k in anim.musicPlaying) {
      if (anim.musicPlaying[k]) {
        const curP = typeof anim.musicProgress[k] === 'number' ? anim.musicProgress[k] : 0.34;
        anim.musicProgress[k] = (curP + dt * 0.000018) % 1;
      }
    }
  }

  function ensureAnimLoop() {
    if (rafLoopId) return;
    anim.lastTickMs = performance.now();
    rafLoopId = requestAnimationFrame(runAnimFrame);
  }

  async function runAnimFrame(now) {
    rafLoopId = 0;
    stepAnimations(now);
    if (!renderingNow) {
      renderingNow = true;
      try {
        hitRegions = await RENDERER.renderScene(canvas, state, anim);
        if (typeof hitRegions.maxScrollY === 'number') {
          anim.maxScrollY = hitRegions.maxScrollY;
        }
        updateStatusBadge();
      } finally {
        renderingNow = false;
      }
    }
    if (hasActiveAnimation(performance.now()) || renderPending) {
      renderPending = false;
      rafLoopId = requestAnimationFrame(runAnimFrame);
    }
  }

  function scheduleRender() {
    renderPending = true;
    ensureAnimLoop();
  }

  function triggerModalOpen(originRect) {
    anim.filterMenuOpen = false;
    anim.modalTransition = {
      active: true,
      dir: 'open',
      startMs: performance.now(),
      dur: 340,
      progress: 0,
      originRect: originRect ? { ...originRect } : null,
    };
    scheduleRender();
  }

  function triggerModalClose() {
    anim.modalTransition = {
      active: true,
      dir: 'close',
      startMs: performance.now(),
      dur: 220,
      progress: 0,
      originRect: anim.modalTransition.originRect || null,
    };
    state.mode = 'feed';
    syncFormFromState();
  }

  function triggerLikePulse(key, liked) {
    anim.likePulses[key] = { startMs: performance.now(), liked: Boolean(liked) };
    scheduleRender();
  }

  function replayEntrance() {
    anim.entranceStartMs = performance.now();
    if (state.mode !== 'full_modal' && state.mode !== 'feed') {
      state.mode = 'full_modal';
      syncFormFromState();
    }
    scheduleRender();
    showToast('正在播放原版 3D 镜头入场动效');
  }

  function updateStatusBadge() {
    const modeNames = {
      full_modal: '全屏详情截图',
      feed: '频道动态流',
      clean_modal: '纯净动态弹窗',
      feed_card: '单张卡片',
    };
    const modeName = modeNames[state.mode] || '全屏详情截图';
    resBadge.textContent = `${canvas.width} × ${canvas.height} · ${modeName}`;
    if (state.mode === 'feed') {
      stageTip.textContent =
        '提示：滚轮或拖拽可惯性滑动动态流 · 点击卡片流畅展开详情 · 点击左下角筛选球可展开菜单';
    } else if (state.mode === 'full_modal') {
      stageTip.textContent =
        '提示：拖拽/Ctrl+V 换图 · 点击左上返回条或暗区退回动态流 · 点击点赞/播放键体验原版交互动效';
    } else if (state.mode === 'feed_card') {
      stageTip.textContent =
        '提示：首页卡片高度随内容自适应 · 支持拖拽/Ctrl+V 换图 · 点击点赞/播放图标体验交互动效';
    } else {
      stageTip.textContent =
        '提示：支持拖拽图片到画布或按 Ctrl+V 粘贴配图 · 点击画面中的「点赞」或「播放」体验原版动效';
    }
  }

  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function setAvatarBoxContent(el, imgUrl, fallbackText) {
    el.innerHTML = '';
    if (imgUrl) {
      const img = document.createElement('img');
      img.src = imgUrl;
      img.alt = fallbackText || '';
      el.appendChild(img);
    } else {
      el.textContent = (fallbackText || '访').slice(0, 1);
    }
  }

  function syncDoctorUI() {
    document.querySelectorAll('[data-doctor-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.doctorMode === state.doctorMode);
    });
    doctorUsernameRow.style.display = state.doctorMode === 'prefix' ? 'flex' : 'none';
    inputDoctorUsername.value = state.doctorUsername;
    const drDisplay = RENDERER.getDoctorDisplayName(state);
    doctorLikeLabel.textContent = `${drDisplay} 已点赞`;
    setAvatarBoxContent(btnDoctorAvatar, state.doctorAvatar, 'Dr');
  }

  function syncFormFromState() {
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === state.mode);
    });

    const ptype = state.post.postType || 'pic';
    setAvatarBoxContent(authorAvatarBox, state.post.authorAvatar, state.post.authorName);
    btnRecropAvatar.style.display = state.post.authorAvatar ? '' : 'none';
    btnRecropPhoto.style.display = state.post.photoData ? '' : 'none';
    inputAuthorName.value = state.post.authorName;
    inputWindowTitle.value = state.post.windowTitle;

    document.querySelectorAll('[data-post-type]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.postType === ptype);
    });
    picControlsWrap.style.display = ptype === 'pic' ? 'flex' : 'none';
    textControlsWrap.style.display = ptype === 'text' ? 'flex' : 'none';
    musicControlsWrap.style.display = ptype === 'music' ? 'flex' : 'none';
    blurControlRow.style.display =
      state.mode === 'full_modal' || state.mode === 'clean_modal' ? 'flex' : 'none';

    selectPhotoAspect.value = state.post.photoAspect || 'portrait';
    selectPhotoFit.value = state.post.photoFit || 'cover';
    rangePhotoZoom.value = state.post.photoZoom ?? 1;
    valPhotoZoom.textContent = `${Math.round((state.post.photoZoom ?? 1) * 100)}%`;
    rangePhotoPanX.value = state.post.photoPanX ?? 0;
    valPhotoPanX.textContent = (state.post.photoPanX ?? 0).toFixed(2);
    rangePhotoPanY.value = state.post.photoPanY ?? 0;
    valPhotoPanY.textContent = (state.post.photoPanY ?? 0).toFixed(2);

    toggleTextCover.checked = state.post.showTextCover !== false;
    inputTextTitle.value = state.post.title ?? '';
    inputTextCoverColor.value = state.post.textCoverColor || '#23c7c9';
    const gradOp = typeof state.post.textCoverGradOpacity === 'number' ? state.post.textCoverGradOpacity : 0.75;
    rangeTextCoverGrad.value = gradOp;
    valTextCoverGrad.textContent = `${Math.round(gradOp * 100)}%`;

    inputMusicTitle.value = state.post.musicTitle || '';
    inputMusicArtist.value = state.post.musicArtist || '';
    inputMusicAccent.value = state.post.musicAccentColor || '#47d5d9';

    rangeBackdropBlur.value = state.post.backdropBlur ?? 34;
    valBackdropBlur.textContent = `${state.post.backdropBlur ?? 34}px`;
    inputPostText.value = state.post.text || '';

    syncDoctorUI();
    toggleLiked.checked = Boolean(state.post.liked);
    document.querySelectorAll('[data-like-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.likeMode === (state.likeDisplayMode || 'text'));
    });
    renderCustomLikeList();
    renderCommentEditorList();

    // Tab 3: Feed Wall controls
    toggleBgFeed.checked = state.showBackgroundFeed !== false;
    rangeDimOpacity.value = state.dimOpacity ?? 0.42;
    valDimOpacity.textContent = `${Math.round((state.dimOpacity ?? 0.42) * 100)}%`;
    rangeFeedScroll.value = state.feedScrollY ?? 0;
    valFeedScroll.textContent = `${Math.round(state.feedScrollY ?? 0)}px`;
    renderFeedCardEditorList();

    // Tab 4: Canvas & Appearance controls
    const resKey = `${state.canvasWidth}x${state.canvasHeight}`;
    const presets = ['2412x1080', '1920x1080', '2560x1440'];
    selectResolution.value = presets.includes(resKey) ? resKey : 'custom';
    customResRow.style.display = selectResolution.value === 'custom' ? 'flex' : 'none';
    inputCanvasW.value = state.canvasWidth;
    inputCanvasH.value = state.canvasHeight;
    selectFilterIcon.value = state.filterIcon || 'all';
    inputFilterLabel.value = state.filterLabel ?? '全部';

    selectCleanBg.value = state.cleanBg;
    toggleCardTruncate.checked = state.cardTruncate !== false;
    toggleCardShowAuthor.checked = state.cardShowAuthor !== false;
    toggleMusicCardCaption.checked = Boolean(state.post.showMusicCardCaption);

    scheduleRender();
  }

  // Build Original Procedural Vector Emoji Toolbar
  function initEmojiBar() {
    emojiBar.innerHTML = '';
    for (const def of EMOJIS.defs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'emoji-btn';
      btn.title = `插入 ${def.tag}`;
      const c = document.createElement('canvas');
      c.width = 40;
      c.height = 40;
      def.draw(c.getContext('2d'), 2, 2, 36);
      const span = document.createElement('span');
      span.textContent = def.label;
      btn.appendChild(c);
      btn.appendChild(span);
      btn.addEventListener('click', () => insertAtCursor(inputPostText, def.tag));
      emojiBar.appendChild(btn);
    }
    const mentionBtn = document.createElement('button');
    mentionBtn.type = 'button';
    mentionBtn.className = 'emoji-btn';
    mentionBtn.textContent = '@彩色提及';
    mentionBtn.title = '插入灰色 @提及 标签';
    mentionBtn.addEventListener('click', () => insertAtCursor(inputPostText, '[c=#5e5e5e]@好友代号[/c]'));
    emojiBar.appendChild(mentionBtn);

    for (const uni of ['✨', '📸', '🎮', '☕', '🎵', '🔥', '😂']) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'emoji-btn';
      btn.textContent = uni;
      btn.addEventListener('click', () => insertAtCursor(inputPostText, uni));
      emojiBar.appendChild(btn);
    }
  }

  function insertAtCursor(textarea, text) {
    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? textarea.value.length;
    textarea.value = textarea.value.slice(0, start) + text + textarea.value.slice(end);
    textarea.focus();
    const pos = start + text.length;
    textarea.setSelectionRange(pos, pos);
    state.post.text = textarea.value;
    scheduleRender();
  }

  function requestItemAvatarUpload(cb, title = '裁剪头像') {
    avatarUploadTarget = { cb, title };
    fileItemAvatarInput.click();
  }

  function requestCardMediaUpload(cb, cropOpts) {
    cardMediaUploadTarget = { cb, cropOpts };
    fileCardPhotoInput.click();
  }

  async function cropAndApplyAuthorAvatar(rawUrl) {
    const res = await CROPPER.open({
      imageSrc: rawUrl,
      shape: 'circle',
      title: '裁剪作者头像',
      outMaxSize: 320,
    });
    if (!res) return;
    rawSources.authorAvatar = rawUrl;
    state.post.authorAvatar = res.dataUrl;
    syncFormFromState();
    showToast('已更新作者头像');
  }

  async function cropAndApplyPostMedia(rawUrl) {
    const ptype = state.post.postType || 'pic';
    if (ptype === 'text') {
      const res = await CROPPER.open({
        imageSrc: rawUrl,
        shape: 'rect',
        ratio: 1.456,
        title: '裁剪文字封面底图',
        outMaxSize: 1200,
      });
      if (!res) return;
      state.post.textCoverCustom = res.dataUrl;
      syncFormFromState();
      showToast('已更新文字封面底图');
      return;
    }

    if (ptype === 'music') {
      const res = await CROPPER.open({
        imageSrc: rawUrl,
        shape: 'rect',
        ratio: 1,
        title: '裁剪专辑封面',
        outMaxSize: 900,
      });
      if (!res) return;
      rawSources.photo = rawUrl;
      state.post.photoData = res.dataUrl;
      syncFormFromState();
      showToast('已更新专辑封面');
      return;
    }

    // Pic. photo with live aspect ratio switching inside cropper
    const res = await CROPPER.open({
      imageSrc: rawUrl,
      shape: 'rect',
      aspectKey: state.post.photoAspect || 'portrait',
      allowAspectSwitch: true,
      title: '裁剪动态配图',
      outMaxSize: 1200,
    });
    if (!res) return;
    rawSources.photo = rawUrl;
    state.post.photoData = res.dataUrl;
    if (res.aspectKey) state.post.photoAspect = res.aspectKey;
    state.post.photoZoom = 1;
    state.post.photoPanX = 0;
    state.post.photoPanY = 0;
    syncFormFromState();
    showToast('已更新动态配图');
  }

  // Copy active state.post fields onto a feed card (used when switching active card from feed wall)
  function snapshotPostIntoCard(card) {
    const p = state.post;
    card.postType = p.postType || 'pic';
    card.windowTitle = p.windowTitle || 'Pic.';
    card.authorName = p.authorName || '';
    card.authorAvatar = p.authorAvatar || '';
    card.photoData = p.photoData || '';
    card.photoAspect = p.photoAspect || 'portrait';
    card.photoFit = p.photoFit || 'cover';
    card.photoZoom = p.photoZoom ?? 1;
    card.photoPanX = p.photoPanX ?? 0;
    card.photoPanY = p.photoPanY ?? 0;
    card.showTextCover = p.showTextCover !== false;
    card.title = p.title ?? '';
    card.textCoverColor = p.textCoverColor || '#23c7c9';
    card.textCoverCustom = p.textCoverCustom || '';
    card.textCoverGradOpacity = typeof p.textCoverGradOpacity === 'number' ? p.textCoverGradOpacity : 0.75;
    card.musicTitle = p.musicTitle || '星海回响';
    card.musicArtist = p.musicArtist || 'MSR';
    card.musicAccentColor = p.musicAccentColor || '#47d5d9';
    card.showMusicCardCaption = Boolean(p.showMusicCardCaption);
    card.text = p.text || '';
    card.liked = Boolean(p.liked);
    card.customLikes = Array.isArray(p.customLikes) ? p.customLikes.map((x) => ({ ...x })) : [];
    card.comments = Array.isArray(p.comments) ? p.comments.map((x) => ({ ...x })) : [];
  }

  function loadCardIntoMainPost(cardIndex) {
    const card = state.feedCards[cardIndex];
    if (!card) return;
    if (!card.isMainMirror) {
      const prevMirror = state.feedCards.find((fc) => fc.isMainMirror);
      if (prevMirror) {
        snapshotPostIntoCard(prevMirror);
        prevMirror.isMainMirror = false;
      }
      card.isMainMirror = true;
      state.post = {
        ...state.post,
        postType: card.postType || 'pic',
        windowTitle: card.windowTitle || (card.postType === 'text' ? 'Text.' : card.postType === 'music' ? 'Music.' : 'Pic.'),
        authorName: card.authorName || '罗德岛干员',
        authorAvatar: card.authorAvatar || '',
        photoData: card.photoData || '',
        photoAspect: card.photoAspect || 'portrait',
        photoFit: card.photoFit || 'cover',
        photoZoom: card.photoZoom ?? 1,
        photoPanX: card.photoPanX ?? 0,
        photoPanY: card.photoPanY ?? 0,
        showTextCover: card.showTextCover !== false,
        title: card.title ?? 'Rhodes Island',
        textCoverColor: card.textCoverColor || '#23c7c9',
        textCoverCustom: card.textCoverCustom || '',
        textCoverGradOpacity: typeof card.textCoverGradOpacity === 'number' ? card.textCoverGradOpacity : 0.75,
        musicTitle: card.musicTitle || '星海回响',
        musicArtist: card.musicArtist || 'MSR',
        musicAccentColor: card.musicAccentColor || '#47d5d9',
        showMusicCardCaption: Boolean(card.showMusicCardCaption),
        text: card.text || '',
        liked: Boolean(card.liked),
        customLikes: Array.isArray(card.customLikes) ? card.customLikes.map((x) => ({ ...x })) : [],
        comments: Array.isArray(card.comments) ? card.comments.map((x) => ({ ...x })) : [],
      };
      rawSources.authorAvatar = '';
      rawSources.photo = '';
    }
    state.mode = 'full_modal';
    syncFormFromState();
  }

  // Custom Likes Editor List (every liker has custom username + custom avatar + cyan highlight toggle)
  function renderCustomLikeList() {
    customLikeList.innerHTML = '';
    const likes = state.post.customLikes || [];
    if (!likes.length) {
      const empty = document.createElement('div');
      empty.style.cssText = 'font-size:12px;color:#858c96;text-align:center;padding:8px 0;';
      empty.textContent = '暂无额外点赞者（点击右上角可添加并自定义用户名与头像）';
      customLikeList.appendChild(empty);
      return;
    }

    likes.forEach((lk, idx) => {
      const box = document.createElement('div');
      box.className = 'list-item';

      const head = document.createElement('div');
      head.className = 'list-item-head';

      const avBtn = document.createElement('button');
      avBtn.type = 'button';
      avBtn.className = 'mini-avatar-btn' + (lk.isCyan ? ' is-cyan' : '');
      avBtn.title = '点击上传该点赞用户的头像';
      setAvatarBoxContent(avBtn, lk.avatar, lk.name);
      avBtn.addEventListener('click', () => {
        requestItemAvatarUpload((dataUrl) => {
          lk.avatar = dataUrl;
          renderCustomLikeList();
          scheduleRender();
        });
      });
      head.appendChild(avBtn);

      const nameIn = document.createElement('input');
      nameIn.type = 'text';
      nameIn.value = lk.name || '';
      nameIn.placeholder = '点赞用户名';
      nameIn.style.flex = '1';
      nameIn.addEventListener('input', () => {
        lk.name = nameIn.value;
        if (!lk.avatar) setAvatarBoxContent(avBtn, '', lk.name);
        scheduleRender();
      });
      head.appendChild(nameIn);

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'btn btn-sm';
      upBtn.textContent = lk.avatar ? '换头像' : '传头像';
      upBtn.addEventListener('click', () => {
        requestItemAvatarUpload((dataUrl) => {
          lk.avatar = dataUrl;
          renderCustomLikeList();
          scheduleRender();
        });
      });
      head.appendChild(upBtn);

      if (lk.avatar) {
        const clrBtn = document.createElement('button');
        clrBtn.type = 'button';
        clrBtn.className = 'btn btn-sm';
        clrBtn.textContent = '清';
        clrBtn.title = '清除头像';
        clrBtn.addEventListener('click', () => {
          lk.avatar = '';
          renderCustomLikeList();
          scheduleRender();
        });
        head.appendChild(clrBtn);
      }

      const hiBtn = document.createElement('button');
      hiBtn.type = 'button';
      hiBtn.className = 'btn btn-sm';
      hiBtn.textContent = '青色';
      hiBtn.title = '切换名字青色高亮';
      hiBtn.style.color = lk.isCyan ? '#1ea8b0' : '';
      hiBtn.style.borderColor = lk.isCyan ? '#28ddd6' : '';
      hiBtn.addEventListener('click', () => {
        lk.isCyan = !lk.isCyan;
        renderCustomLikeList();
        scheduleRender();
      });
      head.appendChild(hiBtn);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-sm btn-danger';
      delBtn.textContent = '删';
      delBtn.addEventListener('click', () => {
        likes.splice(idx, 1);
        renderCustomLikeList();
        scheduleRender();
      });
      head.appendChild(delBtn);

      box.appendChild(head);
      customLikeList.appendChild(box);
    });
  }

  // Custom Comments Editor List (every comment has custom username + custom avatar)
  function renderCommentEditorList() {
    commentList.innerHTML = '';
    const comments = state.post.comments || [];
    if (!comments.length) {
      const empty = document.createElement('div');
      empty.style.cssText = 'font-size:12px;color:#858c96;text-align:center;padding:8px 0;';
      empty.textContent = '暂无评论（点击上方按钮可添加，每条均可自定义用户名与头像）';
      commentList.appendChild(empty);
      return;
    }

    comments.forEach((c, idx) => {
      const box = document.createElement('div');
      box.className = 'list-item';

      const head = document.createElement('div');
      head.className = 'list-item-head';

      const avBtn = document.createElement('button');
      avBtn.type = 'button';
      avBtn.className = 'mini-avatar-btn' + (c.isDoctor ? ' is-cyan' : '');
      avBtn.title = '点击上传该评论用户的头像';
      const displayLabel = c.isDoctor ? RENDERER.getDoctorDisplayName(state) : (c.author || '评');
      setAvatarBoxContent(avBtn, c.avatar || (c.isDoctor ? state.doctorAvatar : ''), c.isDoctor ? 'Dr' : displayLabel);
      avBtn.addEventListener('click', () => {
        requestItemAvatarUpload((dataUrl) => {
          c.avatar = dataUrl;
          renderCommentEditorList();
          scheduleRender();
        });
      });
      head.appendChild(avBtn);

      const nameIn = document.createElement('input');
      nameIn.type = 'text';
      nameIn.value = c.isDoctor ? RENDERER.getDoctorDisplayName(state) : (c.author || '');
      nameIn.disabled = Boolean(c.isDoctor);
      nameIn.placeholder = '评论用户名';
      nameIn.style.flex = '1';
      nameIn.addEventListener('input', () => {
        c.author = nameIn.value;
        if (!c.avatar) setAvatarBoxContent(avBtn, '', c.author);
        scheduleRender();
      });
      head.appendChild(nameIn);

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'btn btn-sm';
      upBtn.textContent = c.avatar ? '换头像' : '传头像';
      upBtn.addEventListener('click', () => {
        requestItemAvatarUpload((dataUrl) => {
          c.avatar = dataUrl;
          renderCommentEditorList();
          scheduleRender();
        });
      });
      head.appendChild(upBtn);

      if (c.avatar) {
        const clrBtn = document.createElement('button');
        clrBtn.type = 'button';
        clrBtn.className = 'btn btn-sm';
        clrBtn.textContent = '清';
        clrBtn.title = '清除头像';
        clrBtn.addEventListener('click', () => {
          c.avatar = '';
          renderCommentEditorList();
          scheduleRender();
        });
        head.appendChild(clrBtn);
      }

      const drBtn = document.createElement('button');
      drBtn.type = 'button';
      drBtn.className = 'btn btn-sm';
      drBtn.textContent = c.isDoctor ? '博士' : '普通';
      drBtn.title = '切换为博士身份（同步上方博士称呼与青色高亮）';
      drBtn.style.color = c.isDoctor ? '#1ea8b0' : '';
      drBtn.style.borderColor = c.isDoctor ? '#28ddd6' : '';
      drBtn.addEventListener('click', () => {
        c.isDoctor = !c.isDoctor;
        if (!c.isDoctor && !c.author) c.author = '访客干员';
        renderCommentEditorList();
        scheduleRender();
      });
      head.appendChild(drBtn);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-sm btn-danger';
      delBtn.textContent = '删';
      delBtn.addEventListener('click', () => {
        comments.splice(idx, 1);
        renderCommentEditorList();
        scheduleRender();
      });
      head.appendChild(delBtn);

      const textIn = document.createElement('input');
      textIn.type = 'text';
      textIn.value = c.text || '';
      textIn.placeholder = '评论内容（支持 [闪电] [猫猫] [c=#5e5e5e]@提及[/c]）';
      textIn.addEventListener('input', () => {
        c.text = textIn.value;
        scheduleRender();
      });

      box.appendChild(head);
      box.appendChild(textIn);
      commentList.appendChild(box);
    });
  }

  // Feed Wall Card Editor List (Tab 3)
  function renderFeedCardEditorList() {
    feedCardList.innerHTML = '';
    const cards = state.feedCards || [];
    if (!cards.length) {
      const empty = document.createElement('div');
      empty.style.cssText = 'font-size:12px;color:#858c96;text-align:center;padding:8px 0;';
      empty.textContent = '暂无动态流卡片（点击右上角「+ 新增卡片」添加）';
      feedCardList.appendChild(empty);
      return;
    }

    cards.forEach((card, idx) => {
      const box = document.createElement('div');
      box.className = 'list-item';

      if (card.isMainMirror) {
        const head = document.createElement('div');
        head.className = 'list-item-head';

        const avBtn = document.createElement('div');
        avBtn.className = 'mini-avatar-btn is-cyan';
        setAvatarBoxContent(avBtn, state.post.authorAvatar, state.post.authorName);
        head.appendChild(avBtn);

        const info = document.createElement('div');
        info.style.cssText = 'flex:1;min-width:0;';
        info.innerHTML = `<div style="font-size:12px;font-weight:700;color:#1ea8b0;">当前主动态（实时同步）</div>
          <div style="font-size:11px;color:#7a828c;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${state.post.windowTitle || 'Pic.'} · ${state.post.authorName || '未命名'}</div>`;
        head.appendChild(info);

        const colBtn = document.createElement('button');
        colBtn.type = 'button';
        colBtn.className = 'btn btn-sm';
        colBtn.textContent = (card.column ?? 0) % 2 === 0 ? '左列' : '右列';
        colBtn.title = '切换所在列';
        colBtn.addEventListener('click', () => {
          card.column = ((card.column ?? 0) + 1) % 2;
          renderFeedCardEditorList();
          scheduleRender();
        });
        head.appendChild(colBtn);

        const goBtn = document.createElement('button');
        goBtn.type = 'button';
        goBtn.className = 'btn btn-sm';
        goBtn.textContent = '去编辑';
        goBtn.addEventListener('click', () => {
          document.querySelector('.tab-btn[data-tab="post"]')?.click();
        });
        head.appendChild(goBtn);

        box.appendChild(head);
        feedCardList.appendChild(box);
        return;
      }

      const ptype = card.postType || 'pic';
      const head = document.createElement('div');
      head.className = 'list-item-head';

      const avBtn = document.createElement('button');
      avBtn.type = 'button';
      avBtn.className = 'mini-avatar-btn';
      avBtn.title = '点击上传卡片作者头像';
      setAvatarBoxContent(avBtn, card.authorAvatar, card.authorName);
      avBtn.addEventListener('click', () => {
        requestItemAvatarUpload((dataUrl) => {
          card.authorAvatar = dataUrl;
          renderFeedCardEditorList();
          scheduleRender();
        }, '裁剪卡片作者头像');
      });
      head.appendChild(avBtn);

      const nameIn = document.createElement('input');
      nameIn.type = 'text';
      nameIn.value = card.authorName || '';
      nameIn.placeholder = '作者名';
      nameIn.style.flex = '1';
      nameIn.addEventListener('input', () => {
        card.authorName = nameIn.value;
        if (!card.authorAvatar) setAvatarBoxContent(avBtn, '', card.authorName);
        scheduleRender();
      });
      head.appendChild(nameIn);

      const typeSel = document.createElement('select');
      typeSel.style.width = '76px';
      typeSel.innerHTML = '<option value="pic">Pic.</option><option value="text">Text.</option><option value="music">Music.</option>';
      typeSel.value = ptype;
      typeSel.addEventListener('change', () => {
        card.postType = typeSel.value;
        card.windowTitle = typeSel.value === 'text' ? 'Text.' : typeSel.value === 'music' ? 'Music.' : 'Pic.';
        if (typeSel.value === 'text' && !card.title) card.title = 'Rhodes Island';
        if (typeSel.value === 'music' && !card.musicTitle) {
          card.musicTitle = '星海回响';
          card.musicArtist = 'MSR';
        }
        renderFeedCardEditorList();
        scheduleRender();
      });
      head.appendChild(typeSel);

      const colBtn = document.createElement('button');
      colBtn.type = 'button';
      colBtn.className = 'btn btn-sm';
      colBtn.textContent = (card.column ?? 0) % 2 === 0 ? '左列' : '右列';
      colBtn.addEventListener('click', () => {
        card.column = ((card.column ?? 0) + 1) % 2;
        renderFeedCardEditorList();
        scheduleRender();
      });
      head.appendChild(colBtn);

      const likeBtn = document.createElement('button');
      likeBtn.type = 'button';
      likeBtn.className = 'btn btn-sm';
      likeBtn.textContent = card.liked ? '已赞' : '未赞';
      likeBtn.style.color = card.liked ? '#1ea8b0' : '';
      likeBtn.style.borderColor = card.liked ? '#28ddd6' : '';
      likeBtn.addEventListener('click', () => {
        card.liked = !card.liked;
        renderFeedCardEditorList();
        scheduleRender();
      });
      head.appendChild(likeBtn);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-sm btn-danger';
      delBtn.textContent = '删';
      delBtn.addEventListener('click', () => {
        cards.splice(idx, 1);
        renderFeedCardEditorList();
        scheduleRender();
      });
      head.appendChild(delBtn);

      box.appendChild(head);

      // Type-specific media / cover controls
      const mediaRow = document.createElement('div');
      mediaRow.className = 'field-row';

      if (ptype === 'pic') {
        const upPhotoBtn = document.createElement('button');
        upPhotoBtn.type = 'button';
        upPhotoBtn.className = 'btn btn-sm';
        upPhotoBtn.style.flex = '1';
        upPhotoBtn.textContent = card.photoData ? '更换/裁剪配图' : '上传配图';
        upPhotoBtn.addEventListener('click', () => {
          requestCardMediaUpload(
            (res) => {
              card.photoData = res.dataUrl;
              renderFeedCardEditorList();
              scheduleRender();
              showToast('已更新卡片配图');
            },
            { shape: 'rect', ratio: 1 / 1.38, title: '裁剪卡片配图', outMaxSize: 960 }
          );
        });
        mediaRow.appendChild(upPhotoBtn);

        if (card.photoData) {
          const clrPhoto = document.createElement('button');
          clrPhoto.type = 'button';
          clrPhoto.className = 'btn btn-sm';
          clrPhoto.textContent = '清图';
          clrPhoto.addEventListener('click', () => {
            card.photoData = '';
            renderFeedCardEditorList();
            scheduleRender();
          });
          mediaRow.appendChild(clrPhoto);
        }
      } else if (ptype === 'text') {
        const titleIn = document.createElement('input');
        titleIn.type = 'text';
        titleIn.value = card.title ?? 'Rhodes Island';
        titleIn.placeholder = '封面标题（留空则隐藏）';
        titleIn.style.flex = '1';
        titleIn.addEventListener('input', () => {
          card.title = titleIn.value;
          scheduleRender();
        });
        mediaRow.appendChild(titleIn);

        const colIn = document.createElement('input');
        colIn.type = 'color';
        colIn.value = card.textCoverColor || '#23c7c9';
        colIn.style.cssText = 'width:40px;height:32px;padding:2px;cursor:pointer;';
        colIn.addEventListener('input', () => {
          card.textCoverColor = colIn.value;
          scheduleRender();
        });
        mediaRow.appendChild(colIn);

        const upCover = document.createElement('button');
        upCover.type = 'button';
        upCover.className = 'btn btn-sm';
        upCover.textContent = card.textCoverCustom ? '换底图' : '传底图';
        upCover.addEventListener('click', () => {
          requestCardMediaUpload(
            (res) => {
              card.textCoverCustom = res.dataUrl;
              renderFeedCardEditorList();
              scheduleRender();
            },
            { shape: 'rect', ratio: 1.456, title: '裁剪文字封面底图', outMaxSize: 960 }
          );
        });
        mediaRow.appendChild(upCover);

        if (card.textCoverCustom) {
          const clrCover = document.createElement('button');
          clrCover.type = 'button';
          clrCover.className = 'btn btn-sm';
          clrCover.textContent = '清';
          clrCover.title = '恢复默认渐变底图';
          clrCover.addEventListener('click', () => {
            card.textCoverCustom = '';
            renderFeedCardEditorList();
            scheduleRender();
          });
          mediaRow.appendChild(clrCover);
        }
      } else if (ptype === 'music') {
        const mTitle = document.createElement('input');
        mTitle.type = 'text';
        mTitle.value = card.musicTitle || '';
        mTitle.placeholder = '曲名';
        mTitle.style.flex = '1';
        mTitle.addEventListener('input', () => {
          card.musicTitle = mTitle.value;
          scheduleRender();
        });
        mediaRow.appendChild(mTitle);

        const mArtist = document.createElement('input');
        mArtist.type = 'text';
        mArtist.value = card.musicArtist || '';
        mArtist.placeholder = '音乐人';
        mArtist.style.width = '88px';
        mArtist.addEventListener('input', () => {
          card.musicArtist = mArtist.value;
          scheduleRender();
        });
        mediaRow.appendChild(mArtist);

        const upAlbum = document.createElement('button');
        upAlbum.type = 'button';
        upAlbum.className = 'btn btn-sm';
        upAlbum.textContent = card.photoData ? '换封面' : '传封面';
        upAlbum.addEventListener('click', () => {
          requestCardMediaUpload(
            (res) => {
              card.photoData = res.dataUrl;
              renderFeedCardEditorList();
              scheduleRender();
            },
            { shape: 'rect', ratio: 1, title: '裁剪专辑封面', outMaxSize: 720 }
          );
        });
        mediaRow.appendChild(upAlbum);
      }

      box.appendChild(mediaRow);

      if (ptype === 'text' && card.textCoverCustom) {
        const gradRow = document.createElement('div');
        gradRow.className = 'field-row';
        gradRow.style.alignItems = 'center';
        const gLab = document.createElement('span');
        const gVal = typeof card.textCoverGradOpacity === 'number' ? card.textCoverGradOpacity : 0.75;
        gLab.style.cssText = 'font-size:11px;color:#6c737d;white-space:nowrap;';
        gLab.textContent = `渐变 ${Math.round(gVal * 100)}%`;
        const gRange = document.createElement('input');
        gRange.type = 'range';
        gRange.min = '0';
        gRange.max = '1';
        gRange.step = '0.01';
        gRange.value = String(gVal);
        gRange.style.flex = '1';
        gRange.addEventListener('input', () => {
          card.textCoverGradOpacity = parseFloat(gRange.value);
          gLab.textContent = `渐变 ${Math.round(card.textCoverGradOpacity * 100)}%`;
          scheduleRender();
        });
        gradRow.appendChild(gLab);
        gradRow.appendChild(gRange);
        box.appendChild(gradRow);
      }

      const textIn = document.createElement('input');
      textIn.type = 'text';
      textIn.value = card.text || '';
      textIn.placeholder = '卡片文案（支持 [闪电] [开心] 等矢量表情）';
      textIn.addEventListener('input', () => {
        card.text = textIn.value;
        scheduleRender();
      });
      box.appendChild(textIn);

      feedCardList.appendChild(box);
    });
  }

  // Clean Local Templates (Zero Official Game Art)
  function applyPreset(key) {
    if (key === 'pic_full') {
      state.mode = 'full_modal';
      state.post = {
        ...state.post,
        postType: 'pic',
        windowTitle: 'Pic.',
        authorName: '罗德岛干员',
        photoAspect: 'portrait',
        text: '今天在甲板上发现了一台超好玩的大头贴机器…… [闪电] [闪电] [闪电]',
        liked: true,
        customLikes: [],
        comments: [],
      };
      showToast('已切换为「全屏图文详情」模板');
    } else if (key === 'text_modal') {
      state.mode = 'full_modal';
      state.post = {
        ...state.post,
        postType: 'text',
        windowTitle: 'Text.',
        authorName: '工程部值班员',
        showTextCover: true,
        title: 'Rhodes Island',
        textCoverColor: '#23c7c9',
        text: '动态频道维护完成啦[开心]！大家可以在这里分享日常趣事，也可以用 [c=#5e5e5e]@好友代号[/c] 互相提醒哦[星星]',
        liked: true,
        customLikes: [{ id: 'lk_1', name: '后勤部代表', avatar: '', isCyan: false }],
        comments: [],
      };
      showToast('已切换为「纯文公告弹窗」模板');
    } else if (key === 'music_modal') {
      state.mode = 'full_modal';
      state.post = {
        ...state.post,
        postType: 'music',
        windowTitle: 'Music.',
        authorName: '音乐推送站',
        musicTitle: '星海回响',
        musicArtist: 'MSR',
        musicAccentColor: '#47d5d9',
        text: '今日循环歌单推荐！[c=#5e5e5e]#夜间甲板电台[/c] [音符]',
        liked: true,
        customLikes: [{ id: 'lk_2', name: '值班干员', avatar: '', isCyan: false }],
        comments: [
          { id: 'c_1', isDoctor: false, author: '听众甲', avatar: '', text: '前奏太好听了！循环了一整晚[星星]' },
          { id: 'c_2', isDoctor: true, author: '', avatar: '', text: '已加入舰桥晚间播放列表[开心]' },
        ],
      };
      showToast('已切换为「音乐分享弹窗」模板');
    } else if (key === 'feed_wall') {
      state.mode = 'feed';
      state.feedScrollY = 0;
      anim.scrollY = 0;
      anim.targetScrollY = 0;
      anim.scrollVel = 0;
      showToast('已切换为「频道首页动态流」全景模式');
    }
    syncFormFromState();
  }

  // Export PNG / Copy PNG / Save JSON (always render a crisp static full-res frame before capture)
  async function renderCleanExportFrame() {
    await RENDERER.renderScene(canvas, state, {
      ...anim,
      isExport: true,
      scrollY: state.feedScrollY || 0,
    });
  }

  async function exportPng() {
    await renderCleanExportFrame();
    canvas.toBlob((blob) => {
      scheduleRender();
      if (!blob) {
        showToast('导出失败，请重试');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeName = (state.post.authorName || 'RICC').replace(/[\\/:*?"<>|]/g, '_');
      const tags = {
        full_modal: 'full',
        feed: 'feed',
        clean_modal: 'modal',
        feed_card: 'card',
      };
      const tag = tags[state.mode] || 'full';
      const ts = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
      a.href = url;
      a.download = `RICC_${tag}_${safeName}_${ts}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(`已导出高清 PNG (${canvas.width} × ${canvas.height})`);
    }, 'image/png');
  }

  async function copyPng() {
    try {
      await renderCleanExportFrame();
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      scheduleRender();
      if (!blob) throw new Error('no blob');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast('已复制高清图片到剪贴板！');
    } catch {
      scheduleRender();
      showToast('当前环境不支持直接写入剪贴板，请使用「导出 PNG」');
    }
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `RICC_project_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast('已保存工程 JSON 文件');
  }

  function bindEvents() {
    // Mode switch (with smooth modal open/close transitions between feed <-> full_modal)
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prevMode = state.mode;
        const nextMode = btn.dataset.mode;
        if (prevMode === nextMode) return;
        anim.filterMenuOpen = false;
        if (prevMode === 'feed' && nextMode === 'full_modal') {
          state.mode = nextMode;
          triggerModalOpen(null);
          syncFormFromState();
        } else if (prevMode === 'full_modal' && nextMode === 'feed') {
          triggerModalClose();
        } else {
          state.mode = nextMode;
          syncFormFromState();
        }
      });
    });

    // Motion toggle & Replay 3D entrance controls
    if (btnToggleMotion) {
      btnToggleMotion.classList.toggle('active', anim.motionEnabled);
      btnToggleMotion.textContent = anim.motionEnabled ? '动效: 开' : '动效: 关';
      btnToggleMotion.addEventListener('click', () => {
        anim.motionEnabled = !anim.motionEnabled;
        btnToggleMotion.classList.toggle('active', anim.motionEnabled);
        btnToggleMotion.textContent = anim.motionEnabled ? '动效: 开' : '动效: 关';
        scheduleRender();
        showToast(anim.motionEnabled ? '已开启背景 3D 动效与交互动画' : '已暂停背景 3D 持续漂移动效');
      });
    }
    if (btnReplayEntrance) {
      btnReplayEntrance.addEventListener('click', replayEntrance);
    }

    // Editor tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tab}`));
      });
    });

    // Topbar actions
    document.getElementById('btnExportPng').addEventListener('click', exportPng);
    document.getElementById('btnCopyPng').addEventListener('click', copyPng);
    document.getElementById('btnExportJson').addEventListener('click', exportJson);
    document.getElementById('btnImportJson').addEventListener('click', () => fileJsonInput.click());

    fileJsonInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const loaded = JSON.parse(await file.text());
        Object.assign(state, loaded);
        if (loaded.post) state.post = { ...state.post, ...loaded.post };
        if (!Array.isArray(state.feedCards) || !state.feedCards.length) {
          state.feedCards = makeDefaultFeedCards();
        }
        syncFormFromState();
        showToast('已成功导入工程配置');
      } catch {
        showToast('JSON 工程文件格式有误');
      }
      fileJsonInput.value = '';
    });

    // Author controls
    inputAuthorName.addEventListener('input', () => {
      state.post.authorName = inputAuthorName.value;
      if (!state.post.authorAvatar) {
        setAvatarBoxContent(authorAvatarBox, '', state.post.authorName);
      }
      renderFeedCardEditorList();
      scheduleRender();
    });
    authorAvatarBox.addEventListener('click', () => fileAvatarInput.click());
    document.getElementById('btnUploadAvatar').addEventListener('click', () => fileAvatarInput.click());
    btnRecropAvatar.addEventListener('click', () => {
      const src = rawSources.authorAvatar || state.post.authorAvatar;
      if (src) cropAndApplyAuthorAvatar(src);
    });
    document.getElementById('btnClearAvatar').addEventListener('click', () => {
      rawSources.authorAvatar = '';
      state.post.authorAvatar = '';
      syncFormFromState();
    });
    fileAvatarInput.addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const rawUrl = await readFileAsDataURL(f);
      fileAvatarInput.value = '';
      await cropAndApplyAuthorAvatar(rawUrl);
    });

    // Reusable per-item circle avatar upload (Doctor / Liker / Comment / Feed Card Author)
    fileItemAvatarInput.addEventListener('change', async (e) => {
      const f = e.target.files[0];
      const target = avatarUploadTarget;
      avatarUploadTarget = null;
      fileItemAvatarInput.value = '';
      if (f && target) {
        const rawUrl = await readFileAsDataURL(f);
        const res = await CROPPER.open({
          imageSrc: rawUrl,
          shape: 'circle',
          title: target.title || '裁剪头像',
          outMaxSize: 320,
        });
        if (res) target.cb(res.dataUrl);
      }
    });

    // Reusable per-card media upload (Feed Card Pic / Text Cover / Album Cover)
    fileCardPhotoInput.addEventListener('change', async (e) => {
      const f = e.target.files[0];
      const target = cardMediaUploadTarget;
      cardMediaUploadTarget = null;
      fileCardPhotoInput.value = '';
      if (f && target) {
        const rawUrl = await readFileAsDataURL(f);
        const res = await CROPPER.open({
          imageSrc: rawUrl,
          ...(target.cropOpts || { shape: 'rect', ratio: 1 / 1.38, title: '裁剪图片', outMaxSize: 960 }),
        });
        if (res) target.cb(res);
      }
    });

    // Post type switcher
    const defaultTitles = { pic: 'Pic.', text: 'Text.', music: 'Music.' };
    document.querySelectorAll('[data-post-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextType = btn.dataset.postType;
        state.post.postType = nextType;
        if (Object.values(defaultTitles).includes(state.post.windowTitle)) {
          state.post.windowTitle = defaultTitles[nextType];
        }
        syncFormFromState();
      });
    });

    inputWindowTitle.addEventListener('input', () => {
      state.post.windowTitle = inputWindowTitle.value;
      renderFeedCardEditorList();
      scheduleRender();
    });

    // Photo & Music cover upload + re-crop
    photoDropzone.addEventListener('click', () => filePhotoInput.click());
    musicCoverDropzone.addEventListener('click', () => filePhotoInput.click());
    btnRecropPhoto.addEventListener('click', () => {
      const src = rawSources.photo || state.post.photoData;
      if (src) cropAndApplyPostMedia(src);
    });
    document.getElementById('btnClearPhoto').addEventListener('click', () => {
      rawSources.photo = '';
      state.post.photoData = '';
      syncFormFromState();
      showToast('已清空配图');
    });
    filePhotoInput.addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const rawUrl = await readFileAsDataURL(f);
      filePhotoInput.value = '';
      if (state.post.postType === 'text') state.post.postType = 'pic';
      await cropAndApplyPostMedia(rawUrl);
    });

    // Text cover controls
    toggleTextCover.addEventListener('change', () => {
      state.post.showTextCover = toggleTextCover.checked;
      scheduleRender();
    });
    inputTextTitle.addEventListener('input', () => {
      state.post.title = inputTextTitle.value;
      scheduleRender();
    });
    inputTextCoverColor.addEventListener('input', () => {
      state.post.textCoverColor = inputTextCoverColor.value;
      scheduleRender();
    });
    rangeTextCoverGrad.addEventListener('input', () => {
      state.post.textCoverGradOpacity = parseFloat(rangeTextCoverGrad.value);
      valTextCoverGrad.textContent = `${Math.round(state.post.textCoverGradOpacity * 100)}%`;
      scheduleRender();
    });
    document.getElementById('btnUploadTextCover').addEventListener('click', () => fileTextCoverInput.click());
    document.getElementById('btnResetTextCover').addEventListener('click', () => {
      state.post.textCoverCustom = '';
      state.post.textCoverColor = '#23c7c9';
      state.post.textCoverGradOpacity = 0.75;
      syncFormFromState();
      showToast('已恢复默认渐变封面');
    });
    fileTextCoverInput.addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const rawUrl = await readFileAsDataURL(f);
      fileTextCoverInput.value = '';
      const res = await CROPPER.open({
        imageSrc: rawUrl,
        shape: 'rect',
        ratio: 1.456,
        title: '裁剪文字封面底图',
        outMaxSize: 1200,
      });
      if (!res) return;
      state.post.textCoverCustom = res.dataUrl;
      scheduleRender();
      showToast('已更新文字封面底图');
    });

    // Music controls
    inputMusicTitle.addEventListener('input', () => {
      state.post.musicTitle = inputMusicTitle.value;
      scheduleRender();
    });
    inputMusicArtist.addEventListener('input', () => {
      state.post.musicArtist = inputMusicArtist.value;
      scheduleRender();
    });
    inputMusicAccent.addEventListener('input', () => {
      state.post.musicAccentColor = inputMusicAccent.value;
      scheduleRender();
    });

    // Framing controls
    selectPhotoAspect.addEventListener('change', () => {
      state.post.photoAspect = selectPhotoAspect.value;
      scheduleRender();
    });
    selectPhotoFit.addEventListener('change', () => {
      state.post.photoFit = selectPhotoFit.value;
      scheduleRender();
    });
    rangePhotoZoom.addEventListener('input', () => {
      state.post.photoZoom = parseFloat(rangePhotoZoom.value);
      valPhotoZoom.textContent = `${Math.round(state.post.photoZoom * 100)}%`;
      scheduleRender();
    });
    rangePhotoPanX.addEventListener('input', () => {
      state.post.photoPanX = parseFloat(rangePhotoPanX.value);
      valPhotoPanX.textContent = state.post.photoPanX.toFixed(2);
      scheduleRender();
    });
    rangePhotoPanY.addEventListener('input', () => {
      state.post.photoPanY = parseFloat(rangePhotoPanY.value);
      valPhotoPanY.textContent = state.post.photoPanY.toFixed(2);
      scheduleRender();
    });
    rangeBackdropBlur.addEventListener('input', () => {
      state.post.backdropBlur = parseInt(rangeBackdropBlur.value, 10);
      valBackdropBlur.textContent = `${state.post.backdropBlur}px`;
      scheduleRender();
    });

    inputPostText.addEventListener('input', () => {
      state.post.text = inputPostText.value;
      scheduleRender();
    });

    // Doctor Mode ("博士" vs "Dr.{username}") + Doctor Avatar + Liked Toggle
    document.querySelectorAll('[data-doctor-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.doctorMode = btn.dataset.doctorMode;
        syncDoctorUI();
        renderCommentEditorList();
        scheduleRender();
      });
    });

    inputDoctorUsername.addEventListener('input', () => {
      state.doctorUsername = inputDoctorUsername.value;
      doctorLikeLabel.textContent = `${RENDERER.getDoctorDisplayName(state)} 已点赞`;
      renderCommentEditorList();
      scheduleRender();
    });

    btnDoctorAvatar.addEventListener('click', () => {
      requestItemAvatarUpload((dataUrl) => {
        state.doctorAvatar = dataUrl;
        syncDoctorUI();
        renderCommentEditorList();
        scheduleRender();
      }, '裁剪博士头像');
    });

    document.getElementById('btnClearDrAvatar').addEventListener('click', () => {
      state.doctorAvatar = '';
      syncDoctorUI();
      renderCommentEditorList();
      scheduleRender();
    });

    toggleLiked.addEventListener('change', () => {
      state.post.liked = toggleLiked.checked;
      triggerLikePulse('modal', state.post.liked);
    });

    // Like list display mode ("text" vs "avatars")
    document.querySelectorAll('[data-like-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.likeDisplayMode = btn.dataset.likeMode;
        document.querySelectorAll('[data-like-mode]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        scheduleRender();
      });
    });

    // Custom Likes Add
    document.getElementById('btnAddLike').addEventListener('click', () => {
      state.post.customLikes.push({
        id: 'lk_' + Date.now(),
        name: `好友${state.post.customLikes.length + 1}`,
        avatar: '',
        isCyan: false,
      });
      renderCustomLikeList();
      scheduleRender();
    });

    // Custom Comments Add
    document.getElementById('btnAddCustomComment').addEventListener('click', () => {
      state.post.comments.push({
        id: 'c_' + Date.now(),
        isDoctor: false,
        author: `访客${state.post.comments.length + 1}`,
        avatar: '',
        text: '看起来真不错呢！[开心]',
      });
      renderCommentEditorList();
      scheduleRender();
    });

    document.getElementById('btnAddDrComment').addEventListener('click', () => {
      state.post.comments.push({
        id: 'c_' + Date.now(),
        isDoctor: true,
        author: '',
        avatar: '',
        text: '辛苦大家了，回头请喝饮料[星星]',
      });
      renderCommentEditorList();
      scheduleRender();
    });

    // Tab 3: Feed Wall controls
    toggleBgFeed.addEventListener('change', () => {
      state.showBackgroundFeed = toggleBgFeed.checked;
      scheduleRender();
    });
    rangeDimOpacity.addEventListener('input', () => {
      state.dimOpacity = parseFloat(rangeDimOpacity.value);
      valDimOpacity.textContent = `${Math.round(state.dimOpacity * 100)}%`;
      scheduleRender();
    });
    rangeFeedScroll.addEventListener('input', () => {
      const val = parseInt(rangeFeedScroll.value, 10);
      state.feedScrollY = val;
      anim.scrollY = val;
      anim.targetScrollY = val;
      anim.scrollVel = 0;
      valFeedScroll.textContent = `${val}px`;
      scheduleRender();
    });
    document.getElementById('btnAddFeedCard').addEventListener('click', () => {
      const nextCol = state.feedCards.length % 2;
      state.feedCards.push({
        id: 'fc_' + Date.now(),
        column: nextCol,
        postType: 'pic',
        windowTitle: 'Pic.',
        authorName: `干员${state.feedCards.length + 1}`,
        authorAvatar: '',
        photoData: '',
        photoAspect: 'portrait',
        photoFit: 'cover',
        photoZoom: 1,
        photoPanX: 0,
        photoPanY: 0,
        text: '分享一张新的日常记录！[星星]',
        liked: false,
        customLikes: [],
        comments: [],
      });
      renderFeedCardEditorList();
      scheduleRender();
      showToast('已添加新卡片到动态流墙');
    });

    // Tab 4: Canvas Resolution, Filter Widget, Appearance & Feed Card options
    selectResolution.addEventListener('change', () => {
      const v = selectResolution.value;
      if (v === 'custom') {
        customResRow.style.display = 'flex';
      } else {
        customResRow.style.display = 'none';
        const [w, h] = v.split('x').map((n) => parseInt(n, 10));
        state.canvasWidth = w;
        state.canvasHeight = h;
        inputCanvasW.value = w;
        inputCanvasH.value = h;
        scheduleRender();
      }
    });
    const onCustomResChange = () => {
      const w = Math.max(960, Math.min(3840, parseInt(inputCanvasW.value, 10) || 2412));
      const h = Math.max(540, Math.min(2160, parseInt(inputCanvasH.value, 10) || 1080));
      state.canvasWidth = w;
      state.canvasHeight = h;
      scheduleRender();
    };
    inputCanvasW.addEventListener('change', onCustomResChange);
    inputCanvasH.addEventListener('change', onCustomResChange);

    selectFilterIcon.addEventListener('change', () => {
      state.filterIcon = selectFilterIcon.value;
      const defaultLabels = { all: '全部', favorites: '我的赞', hashtag: '标签' };
      if (Object.values(defaultLabels).includes(state.filterLabel)) {
        state.filterLabel = defaultLabels[state.filterIcon];
        inputFilterLabel.value = state.filterLabel;
      }
      scheduleRender();
    });
    inputFilterLabel.addEventListener('input', () => {
      state.filterLabel = inputFilterLabel.value;
      scheduleRender();
    });

    selectCleanBg.addEventListener('change', () => {
      state.cleanBg = selectCleanBg.value;
      scheduleRender();
    });
    toggleCardTruncate.addEventListener('change', () => {
      state.cardTruncate = toggleCardTruncate.checked;
      scheduleRender();
    });
    toggleCardShowAuthor.addEventListener('change', () => {
      state.cardShowAuthor = toggleCardShowAuthor.checked;
      scheduleRender();
    });
    toggleMusicCardCaption.addEventListener('change', () => {
      state.post.showMusicCardCaption = toggleMusicCardCaption.checked;
      scheduleRender();
    });

    document.querySelectorAll('.preset-card').forEach((btn) => {
      btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
    });

    // Drag & Drop image onto preview stage
    ['dragenter', 'dragover'].forEach((evt) => {
      stageWrap.addEventListener(evt, (e) => {
        e.preventDefault();
        stageWrap.classList.add('drag-over');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      stageWrap.addEventListener(evt, (e) => {
        e.preventDefault();
        stageWrap.classList.remove('drag-over');
      });
    });
    stageWrap.addEventListener('drop', async (e) => {
      const file = e.dataTransfer?.files?.[0];
      if (file && file.type.startsWith('image/')) {
        const rawUrl = await readFileAsDataURL(file);
        await cropAndApplyPostMedia(rawUrl);
      }
    });

    // Global Paste (Ctrl+V)
    window.addEventListener('paste', async (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            const rawUrl = await readFileAsDataURL(file);
            await cropAndApplyPostMedia(rawUrl);
            break;
          }
        }
      }
    });

    // Interactive canvas hit-testing, inertial drag-to-scroll, hover states & button click springs
    function canvasPointFromEvent(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * canvas.width,
        y: ((e.clientY - rect.top) / rect.height) * canvas.height,
      };
    }

    function findHit(pt) {
      return hitRegions.find(
        (h) => pt.x >= h.rect.x && pt.x <= h.rect.x + h.rect.w && pt.y >= h.rect.y && pt.y <= h.rect.y + h.rect.h
      );
    }

    function hitToKey(hit) {
      if (!hit || hit.type === 'modal_inside') return null;
      if (hit.type === 'header_back') return 'header_back';
      if (hit.type === 'filter_btn') return 'filter_btn';
      if (hit.type === 'filter_option') return `filter_opt:${hit.filterIcon}`;
      if (hit.type === 'modal_close') return 'modal_close';
      if (hit.type === 'modal_like') return 'modal_like';
      if (hit.type === 'music_play') return `music_play:${hit.musicKey}`;
      if (hit.type === 'feed_like') return `card_like:${hit.cardIndex}`;
      if (hit.type === 'feed_card') return `card:${hit.cardIndex}`;
      return null;
    }

    let pointerActive = false;
    let pointerId = null;
    let downClientX = 0;
    let downClientY = 0;
    let lastClientY = 0;
    let lastMoveTime = 0;
    let didDragScroll = false;

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const pt = canvasPointFromEvent(e);
      const hit = findHit(pt);
      const key = hitToKey(hit);
      anim.pressKey = key;
      pointerActive = true;
      pointerId = e.pointerId;
      downClientX = e.clientX;
      downClientY = e.clientY;
      lastClientY = e.clientY;
      lastMoveTime = performance.now();
      didDragScroll = false;
      anim.scrollVel = 0;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {}
      scheduleRender();
    });

    canvas.addEventListener('pointermove', (e) => {
      const pt = canvasPointFromEvent(e);
      if (pointerActive && state.mode === 'feed') {
        const totalMove = Math.hypot(e.clientX - downClientX, e.clientY - downClientY);
        if (!didDragScroll && totalMove > 7) {
          didDragScroll = true;
          anim.isDraggingFeed = true;
          anim.pressKey = null;
          anim.filterMenuOpen = false;
          canvas.style.cursor = 'grabbing';
        }
        if (didDragScroll) {
          const rect = canvas.getBoundingClientRect();
          const logicalPerCssPx = 1080 / Math.max(1, rect.height);
          const dyCss = e.clientY - lastClientY;
          let dyLogical = -dyCss * logicalPerCssPx;
          // Rubber-band resistance when dragging past top/bottom limits
          if (anim.scrollY < 0 || anim.scrollY > anim.maxScrollY) {
            dyLogical *= 0.35;
          }
          anim.scrollY = Math.max(-110, Math.min(anim.maxScrollY + 110, anim.scrollY + dyLogical));
          anim.targetScrollY = anim.scrollY;
          const now = performance.now();
          const dtMove = Math.max(4, now - lastMoveTime);
          anim.scrollVel = (dyLogical / dtMove) * 16.67;
          lastClientY = e.clientY;
          lastMoveTime = now;
          scheduleRender();
          return;
        }
      }

      const hit = findHit(pt);
      const nextHover = hitToKey(hit);
      if (anim.hoverKey !== nextHover) {
        anim.hoverKey = nextHover;
        scheduleRender();
      }
      canvas.style.cursor = nextHover ? 'pointer' : state.mode === 'feed' ? 'grab' : 'default';
    });

    function finishPointer(e, isCancel) {
      if (!pointerActive) return;
      const wasDrag = didDragScroll;
      pointerActive = false;
      didDragScroll = false;
      anim.isDraggingFeed = false;
      anim.pressKey = null;
      try {
        if (pointerId !== null) canvas.releasePointerCapture(pointerId);
      } catch {}
      pointerId = null;

      if (wasDrag) {
        // Snap target back into valid bounds while letting momentum carry smoothly
        anim.targetScrollY = Math.max(0, Math.min(anim.maxScrollY, anim.scrollY));
        canvas.style.cursor = state.mode === 'feed' ? 'grab' : 'default';
        scheduleRender();
        return;
      }

      if (isCancel) {
        scheduleRender();
        return;
      }

      // Handle crisp button / card clicks
      const pt = canvasPointFromEvent(e);
      const hit = findHit(pt);
      if (!hit || hit.type === 'modal_inside') {
        if (anim.filterMenuOpen) {
          anim.filterMenuOpen = false;
          scheduleRender();
        }
        return;
      }

      if (hit.type === 'filter_btn') {
        anim.filterPopMs = performance.now();
        anim.filterMenuOpen = !anim.filterMenuOpen;
        scheduleRender();
      } else if (hit.type === 'filter_option') {
        state.filterIcon = hit.filterIcon;
        state.filterLabel = hit.filterLabel;
        selectFilterIcon.value = hit.filterIcon;
        inputFilterLabel.value = hit.filterLabel;
        anim.filterPopMs = performance.now();
        anim.filterMenuOpen = false;
        scheduleRender();
        showToast(`已切换筛选：${hit.filterLabel}`);
      } else if (hit.type === 'header_back') {
        anim.headerPressMs = performance.now();
        anim.filterMenuOpen = false;
        if (state.mode === 'full_modal') {
          triggerModalClose();
        } else {
          replayEntrance();
        }
      } else if (hit.type === 'music_play') {
        const k = hit.musicKey || 'modal';
        anim.musicPlaying[k] = !anim.musicPlaying[k];
        anim.musicPlayPulseMs[k] = performance.now();
        scheduleRender();
      } else if (hit.type === 'modal_like') {
        state.post.liked = !state.post.liked;
        toggleLiked.checked = state.post.liked;
        triggerLikePulse('modal', state.post.liked);
      } else if (hit.type === 'modal_close') {
        triggerModalClose();
      } else if (hit.type === 'feed_like') {
        anim.filterMenuOpen = false;
        const card = state.feedCards[hit.cardIndex];
        if (!card) return;
        if (card.isMainMirror) {
          state.post.liked = !state.post.liked;
          toggleLiked.checked = state.post.liked;
          triggerLikePulse('modal', state.post.liked);
        } else {
          card.liked = !card.liked;
          renderFeedCardEditorList();
          triggerLikePulse(`card:${hit.cardIndex}`, card.liked);
        }
      } else if (hit.type === 'feed_card') {
        if (anim.filterMenuOpen) {
          anim.filterMenuOpen = false;
          scheduleRender();
          return;
        }
        loadCardIntoMainPost(hit.cardIndex);
        triggerModalOpen(hit.rect);
      }
    }

    canvas.addEventListener('pointerup', (e) => finishPointer(e, false));
    canvas.addEventListener('pointercancel', (e) => finishPointer(e, true));
    canvas.addEventListener('pointerleave', () => {
      if (!pointerActive && anim.hoverKey !== null) {
        anim.hoverKey = null;
        scheduleRender();
      }
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        if (state.mode !== 'feed') return;
        e.preventDefault();
        anim.filterMenuOpen = false;
        const impulse = e.deltaY * 0.72;
        anim.scrollVel = 0;
        anim.targetScrollY = Math.max(-45, Math.min(anim.maxScrollY + 45, anim.targetScrollY + impulse));
        scheduleRender();
      },
      { passive: false }
    );
  }

  initEmojiBar();
  bindEvents();
  syncFormFromState();
})();
