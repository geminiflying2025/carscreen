// Shared HUD controller, fullscreen toggle, persistence & toast helpers

let toastTimer = null;
let sharedToastEl = null;

function ensureToastEl() {
  if (sharedToastEl && document.body.contains(sharedToastEl)) return sharedToastEl;
  const el = document.createElement('div');
  el.className = 'hud-toast';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  document.body.appendChild(el);
  sharedToastEl = el;
  return el;
}

export function showToast(msg, durationMs = 2400) {
  const el = ensureToastEl();
  el.textContent = msg;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
  }, durationMs);
}

export function getParam(key, fallback = '') {
  try {
    const val = new URLSearchParams(window.location.search).get(key);
    return val !== null && val !== '' ? val : fallback;
  } catch {
    return fallback;
  }
}

export function loadState(key, defaults = {}) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { ...defaults };
    const parsed = JSON.parse(raw);
    return { ...defaults, ...parsed };
  } catch {
    return { ...defaults };
  }
}

export function saveState(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function isFullscreenActive() {
  return Boolean(
    document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.msFullscreenElement
  );
}

export async function toggleFullscreen() {
  const docEl = document.documentElement;
  try {
    if (!isFullscreenActive()) {
      const req =
        docEl.requestFullscreen ||
        docEl.webkitRequestFullscreen ||
        docEl.msRequestFullscreen;
      if (!req) {
        showToast('当前浏览器不支持网页全屏，可使用“收起”获纯净画面', 3000);
        return false;
      }
      await req.call(docEl);
      return true;
    } else {
      const exit =
        document.exitFullscreen ||
        document.webkitExitFullscreen ||
        document.msExitFullscreen;
      if (exit) await exit.call(document);
      return false;
    }
  } catch {
    showToast('当前环境暂无法切换全屏，请点击“收起”隐藏控件', 2800);
    return false;
  }
}

export function initHud({
  toolbarEl,
  restoreEl,
  fullscreenBtn,
  hideBtn,
  backLinkEl,
  badgeEl,
  autoDim = true,
  idleDelayMs = 5000,
} = {}) {
  let isHidden = false;
  let idleTimer = null;

  const setIdle = (idle) => {
    const targets = [toolbarEl, backLinkEl, badgeEl].filter(Boolean);
    targets.forEach((el) => el.classList.toggle('hud-idle', idle && !isHidden));
  };

  const resetIdle = () => {
    setIdle(false);
    if (idleTimer) clearTimeout(idleTimer);
    if (autoDim && !isHidden) {
      idleTimer = setTimeout(() => setIdle(true), idleDelayMs);
    }
  };

  const setHidden = (hidden) => {
    isHidden = hidden;
    if (toolbarEl) toolbarEl.classList.toggle('hud-hidden', hidden);
    if (backLinkEl) backLinkEl.classList.toggle('hud-hidden', hidden);
    if (badgeEl) badgeEl.classList.toggle('hud-hidden', hidden);
    if (restoreEl) restoreEl.classList.toggle('hidden', !hidden);
    if (hidden) {
      if (idleTimer) clearTimeout(idleTimer);
    } else {
      resetIdle();
    }
  };

  const updateFullscreenLabel = () => {
    if (!fullscreenBtn) return;
    const active = isFullscreenActive();
    fullscreenBtn.classList.toggle('active', active);
    fullscreenBtn.textContent = active ? '退出全屏' : '全屏';
  };

  if (fullscreenBtn) {
    fullscreenBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFullscreen();
      resetIdle();
    });
  }

  if (hideBtn) {
    hideBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setHidden(true);
      showToast('已收起控制栏，点击右上角“设置”或按 H 恢复', 2200);
    });
  }

  if (restoreEl) {
    restoreEl.addEventListener('click', (e) => {
      e.stopPropagation();
      setHidden(false);
    });
  }

  const onFsChange = () => updateFullscreenLabel();
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);

  const onKeyDown = (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      toggleFullscreen();
    } else if (e.key === 'h' || e.key === 'H') {
      e.preventDefault();
      setHidden(!isHidden);
    }
  };
  document.addEventListener('keydown', onKeyDown);

  const onActivity = () => resetIdle();
  window.addEventListener('pointermove', onActivity, { passive: true });
  window.addEventListener('pointerdown', onActivity, { passive: true });
  window.addEventListener('touchstart', onActivity, { passive: true });
  window.addEventListener('keydown', onActivity, { passive: true });

  resetIdle();
  updateFullscreenLabel();

  return {
    setHidden,
    resetIdle,
    isHidden: () => isHidden,
  };
}

export function createWebGLFallback(container, message = '当前设备浏览器暂不支持 WebGL 3D 渲染，请尝试切换其他场景或更新浏览器。') {
  const wrap = document.createElement('div');
  wrap.className = 'webgl-fallback';
  const title = document.createElement('h2');
  title.style.margin = '0';
  title.style.fontSize = '20px';
  title.textContent = '3D 渲染暂不可用';
  const p = document.createElement('p');
  p.textContent = message;
  const link = document.createElement('a');
  link.href = '/';
  link.textContent = '返回场景列表';
  wrap.append(title, p, link);
  container.appendChild(wrap);
}

export function createModal({ title, fields, onSave }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'hud-modal-backdrop';

  const modal = document.createElement('div');
  modal.className = 'hud-modal';

  const h3 = document.createElement('h3');
  h3.textContent = title;
  modal.appendChild(h3);

  const inputs = {};
  fields.forEach((f) => {
    const wrap = document.createElement('div');
    wrap.className = 'hud-field';
    const label = document.createElement('label');
    label.textContent = f.label;
    const input = document.createElement('input');
    input.type = f.type || 'text';
    input.value = f.value ?? '';
    if (f.placeholder) input.placeholder = f.placeholder;
    if (f.maxLength) input.maxLength = f.maxLength;
    wrap.append(label, input);
    modal.appendChild(wrap);
    inputs[f.name] = input;
  });

  const actions = document.createElement('div');
  actions.className = 'hud-modal-actions';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'hud-btn';
  cancelBtn.textContent = '取消';

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'hud-btn accent';
  saveBtn.textContent = '确定';

  actions.append(cancelBtn, saveBtn);
  modal.appendChild(actions);
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);

  const close = () => backdrop.classList.remove('open');
  const open = (values = {}) => {
    Object.entries(values).forEach(([k, v]) => {
      if (inputs[k]) inputs[k].value = v ?? '';
    });
    backdrop.classList.add('open');
    const first = Object.values(inputs)[0];
    if (first) setTimeout(() => first.focus(), 60);
  };

  cancelBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  const submit = () => {
    const values = {};
    Object.entries(inputs).forEach(([k, el]) => {
      values[k] = el.value.trim();
    });
    onSave(values);
    close();
  };

  saveBtn.addEventListener('click', submit);
  modal.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    } else if (e.key === 'Escape') {
      close();
    }
  });

  return { open, close };
}
