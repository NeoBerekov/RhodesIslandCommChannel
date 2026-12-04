/**
 * Interactive Controller for Fanmade Rhodes Island Communication Channel Generator.
 * Zero official game assets bundled. Supports:
 *   - Clean Detail Modal mode & Standalone Channel Feed Card mode
 *   - Pic. / Text. / Music. post types
 *   - Doctor display mode: "博士" OR "Dr.{username}"
 *   - Full custom username + custom avatar for author, every liker, and every comment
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

  const state = {
    mode: 'clean_modal', // clean_modal | feed_card
    cleanBg: 'transparent', // transparent | light | wireframe
    cardTruncate: true,
    cardShowAuthor: true,
    doctorMode: 'prefix', // 'fallback' ("博士") | 'prefix' ("Dr.{username}")
    doctorUsername: 'Rhodes',
    doctorAvatar: '',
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

  const selectCleanBg = document.getElementById('selectCleanBg');
  const toggleCardTruncate = document.getElementById('toggleCardTruncate');
  const toggleCardShowAuthor = document.getElementById('toggleCardShowAuthor');
  const toggleMusicCardCaption = document.getElementById('toggleMusicCardCaption');

  const filePhotoInput = document.getElementById('filePhotoInput');
  const fileTextCoverInput = document.getElementById('fileTextCoverInput');
  const fileAvatarInput = document.getElementById('fileAvatarInput');
  const fileJsonInput = document.getElementById('fileJsonInput');
  const fileItemAvatarInput = document.getElementById('fileItemAvatarInput');

  let hitRegions = [];
  let renderPending = false;
  let avatarUploadTarget = null; // { cb, title }
  let toastTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function scheduleRender() {
    if (renderPending) return;
    renderPending = true;
    requestAnimationFrame(async () => {
      renderPending = false;
      hitRegions = await RENDERER.renderScene(canvas, state);
      updateStatusBadge();
    });
  }

  function updateStatusBadge() {
    const modeName = state.mode === 'feed_card' ? '频道首页卡片' : '纯净动态弹窗';
    resBadge.textContent = `${canvas.width} × ${canvas.height} · ${modeName}`;
    stageTip.textContent =
      state.mode === 'feed_card'
        ? '提示：首页卡片高度会随内容自适应 · 支持拖拽/Ctrl+V 换图 · 点击点赞图标可切换状态'
        : '提示：支持拖拽图片到画布或按 Ctrl+V 粘贴配图 · 点击画面中的「点赞」可实时切换状态';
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
    blurControlRow.style.display = state.mode === 'clean_modal' ? 'flex' : 'none';

    selectPhotoAspect.value = state.post.photoAspect;
    selectPhotoFit.value = state.post.photoFit;
    rangePhotoZoom.value = state.post.photoZoom;
    valPhotoZoom.textContent = `${Math.round(state.post.photoZoom * 100)}%`;
    rangePhotoPanX.value = state.post.photoPanX;
    valPhotoPanX.textContent = state.post.photoPanX.toFixed(2);
    rangePhotoPanY.value = state.post.photoPanY;
    valPhotoPanY.textContent = state.post.photoPanY.toFixed(2);

    toggleTextCover.checked = state.post.showTextCover !== false;
    inputTextTitle.value = state.post.title || '';
    inputTextCoverColor.value = state.post.textCoverColor || '#23c7c9';

    inputMusicTitle.value = state.post.musicTitle || '';
    inputMusicArtist.value = state.post.musicArtist || '';
    inputMusicAccent.value = state.post.musicAccentColor || '#47d5d9';

    rangeBackdropBlur.value = state.post.backdropBlur;
    valBackdropBlur.textContent = `${state.post.backdropBlur}px`;
    inputPostText.value = state.post.text;

    syncDoctorUI();
    toggleLiked.checked = Boolean(state.post.liked);
    renderCustomLikeList();
    renderCommentEditorList();

    selectCleanBg.value = state.cleanBg;
    toggleCardTruncate.checked = state.cardTruncate !== false;
    toggleCardShowAuthor.checked = Boolean(state.cardShowAuthor);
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

  // Clean Local Templates (Zero Official Game Art)
  function applyPreset(key) {
    if (key === 'pic_modal') {
      state.mode = 'clean_modal';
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
      showToast('已切换为「图文详情弹窗」模板');
    } else if (key === 'text_modal') {
      state.mode = 'clean_modal';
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
      state.mode = 'clean_modal';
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
    } else if (key === 'feed_card_demo') {
      state.mode = 'feed_card';
      showToast('已切换为「频道首页单张卡片」模式');
    }
    syncFormFromState();
  }

  // Export PNG / Copy PNG / Save JSON
  function exportPng() {
    canvas.toBlob((blob) => {
      if (!blob) {
        showToast('导出失败，请重试');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeName = (state.post.authorName || 'RICC').replace(/[\\/:*?"<>|]/g, '_');
      const tag = state.mode === 'feed_card' ? 'card' : 'modal';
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
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('no blob');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast('已复制高清图片到剪贴板！');
    } catch {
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
    // Mode switch
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mode = btn.dataset.mode;
        syncFormFromState();
      });
    });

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

    // Reusable per-item circle avatar upload (Doctor / Liker / Comment)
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
    document.getElementById('btnUploadTextCover').addEventListener('click', () => fileTextCoverInput.click());
    document.getElementById('btnResetTextCover').addEventListener('click', () => {
      state.post.textCoverCustom = '';
      state.post.textCoverColor = '#23c7c9';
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
      });
    });

    document.getElementById('btnClearDrAvatar').addEventListener('click', () => {
      state.doctorAvatar = '';
      syncDoctorUI();
      renderCommentEditorList();
      scheduleRender();
    });

    toggleLiked.addEventListener('change', () => {
      state.post.liked = toggleLiked.checked;
      scheduleRender();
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

    // Appearance & Feed Card options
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

    // Interactive canvas click on Like button
    function canvasPointFromEvent(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * canvas.width,
        y: ((e.clientY - rect.top) / rect.height) * canvas.height,
      };
    }

    canvas.addEventListener('mousemove', (e) => {
      const pt = canvasPointFromEvent(e);
      const hit = hitRegions.find((h) => pt.x >= h.rect.x && pt.x <= h.rect.x + h.rect.w && pt.y >= h.rect.y && pt.y <= h.rect.y + h.rect.h);
      canvas.style.cursor = hit ? 'pointer' : 'default';
    });

    canvas.addEventListener('click', (e) => {
      const pt = canvasPointFromEvent(e);
      const hit = hitRegions.find((h) => pt.x >= h.rect.x && pt.x <= h.rect.x + h.rect.w && pt.y >= h.rect.y && pt.y <= h.rect.y + h.rect.h);
      if (hit && hit.type === 'modal_like') {
        state.post.liked = !state.post.liked;
        toggleLiked.checked = state.post.liked;
        scheduleRender();
      }
    });
  }

  initEmojiBar();
  bindEvents();
  syncFormFromState();
})();
