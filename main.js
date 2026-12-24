'use strict';

/*
 * 단골콕 주문접수 — 윈도우 전용 떠다니는 아이콘 미니 런처 (Electron)
 *
 *  - 항상 위(Always-on-Top) 아이콘 위젯: 드래그 이동(위치 config.json 저장), 클릭 1번 → 단골콕 POS 창
 *  - 신규 주문 대기 시 붉은 숫자 배지 + 깜빡임 (IPC 훅: 'order:badge' / POS DOM #railBadgeOrders 자동 감지)
 *  - 윈도우 부팅 시 자동 실행 (app.setLoginItemSettings) + 우클릭/트레이 메뉴 ON/OFF
 *  - 시스템 트레이 상주 (창을 닫아도 종료되지 않음)
 *  - POS 창 Web Serial(COM1 · 9600) 자동 연결: select-serial-port 로 저장된 포트를 팝업 없이 선택
 *
 *  ⚠ 이 폴더(pos-launcher/) 밖의 파일(pos/, order/ 등)은 건드리지 않는다.
 */

const { app, BrowserWindow, Menu, Tray, ipcMain, screen, session, shell, nativeImage, dialog } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const APP_ID = 'kr.dangolkok.poslauncher';
const DEFAULT_POS_URL = 'https://pickle2-staging.web.app/pos/';
const POS_PARTITION = 'persist:dangolkok-pos'; // POS 로그인·설정 유지용 영구 세션
const WIDGET_WINDOW = 104; // 투명 창(배지·그림자 여백 포함)
const WIDGET_TILE = 88; // 실제 아이콘 타일

const DEFAULT_CONFIG = {
  posUrl: DEFAULT_POS_URL,
  widget: { x: null, y: null }, // 마지막 아이콘 위치(화면 좌표)
  autoLaunch: true, // 시작 시 자동 실행 기본값 ON
  alwaysOnTop: true, // 항상 위 기본값 ON
  serialPort: { portName: 'COM1', baudRate: 9600, portId: null, displayName: null },
  posWindow: { width: 1360, height: 860, maximized: true }
};

let CONFIG = null;
let widgetWin = null;
let posWin = null;
let tray = null;
let isQuitting = false;
let dragTimer = null;
let dragOffset = null;
let badgeCount = 0;
let posProbeTimer = null;
let posSessionConfigured = false;
let configSaveTimer = null;

/* ------------------------------ 설정 (config.json) ------------------------------ */

function configPath() {
  // 패키지(설치) 버전: Program Files 는 쓰기 불가 → 사용자 데이터 폴더에 저장
  // 개발(소스 실행) 버전: pos-launcher/config.json 에 그대로 저장
  if (app.isPackaged) return path.join(app.getPath('userData'), 'config.json');
  return path.join(__dirname, 'config.json');
}

function loadConfig() {
  let raw = {};
  try {
    raw = JSON.parse(fs.readFileSync(configPath(), 'utf8'));
  } catch (_) {
    raw = {};
  }
  const cfg = Object.assign({}, DEFAULT_CONFIG, raw, {
    widget: Object.assign({}, DEFAULT_CONFIG.widget, raw.widget || {}),
    serialPort: Object.assign({}, DEFAULT_CONFIG.serialPort, raw.serialPort || {}),
    posWindow: Object.assign({}, DEFAULT_CONFIG.posWindow, raw.posWindow || {})
  });
  if (!/^https?:\/\//i.test(String(cfg.posUrl || ''))) cfg.posUrl = DEFAULT_POS_URL;
  cfg.autoLaunch = cfg.autoLaunch !== false;
  cfg.alwaysOnTop = cfg.alwaysOnTop !== false;
  cfg.serialPort.baudRate = Number(cfg.serialPort.baudRate) || 9600;
  return cfg;
}

function saveConfigNow() {
  try {
    const p = configPath();
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const tmp = p + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(CONFIG, null, 2), 'utf8');
    fs.renameSync(tmp, p);
  } catch (e) {
    console.error('[config] 저장 실패:', e.message);
  }
}

function saveConfig() {
  if (configSaveTimer) clearTimeout(configSaveTimer);
  configSaveTimer = setTimeout(() => {
    configSaveTimer = null;
    saveConfigNow();
  }, 120);
}

/* ------------------------------ 공용 유틸 ------------------------------ */

function iconPath() {
  const ico = path.join(__dirname, 'icon.ico');
  const png = path.join(__dirname, 'icon.png');
  if (process.platform === 'win32') return fs.existsSync(ico) ? ico : png;
  return png;
}

function trustedOrigins() {
  const set = new Set(['https://pickle2-staging.web.app']);
  try {
    set.add(new URL(CONFIG.posUrl).origin);
  } catch (_) {
    /* ignore */
  }
  return set;
}

function isTrustedUrl(url) {
  try {
    const u = new URL(String(url || ''));
    if (u.protocol === 'about:' || u.protocol === 'blob:' || u.protocol === 'data:' || u.protocol === 'file:') return true;
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') return true;
    return trustedOrigins().has(u.origin);
  } catch (_) {
    return false;
  }
}

// 저장된 위치가 모니터 밖이면 보이는 곳으로 끌어온다(모니터 구성이 바뀌었을 때 대비)
function clampToWorkArea(x, y) {
  const W = WIDGET_WINDOW;
  const H = WIDGET_WINDOW;
  const displays = screen.getAllDisplays();
  let best = null;
  let bestArea = -1;
  for (const d of displays) {
    const a = d.workArea;
    const ix = Math.max(0, Math.min(x + W, a.x + a.width) - Math.max(x, a.x));
    const iy = Math.max(0, Math.min(y + H, a.y + a.height) - Math.max(y, a.y));
    const area = ix * iy;
    if (area > bestArea) {
      bestArea = area;
      best = a;
    }
  }
  const a = best || screen.getPrimaryDisplay().workArea;
  const margin = Math.round(WIDGET_TILE * 0.3);
  const minX = a.x - margin;
  const maxX = a.x + a.width - W + margin;
  const minY = a.y - margin;
  const maxY = a.y + a.height - H + margin;
  return {
    x: Math.min(Math.max(Math.round(x), minX), maxX),
    y: Math.min(Math.max(Math.round(y), minY), maxY)
  };
}

function defaultWidgetPos() {
  // 기본 위치: 주 화면 오른쪽 위 (배민 '주문접수' 등과 겹치지 않게)
  const a = screen.getPrimaryDisplay().workArea;
  return { x: a.x + a.width - WIDGET_WINDOW - 14, y: a.y + 14 };
}

/* ------------------------------ 떠다니는 아이콘 위젯 ------------------------------ */

function widgetState() {
  return {
    alwaysOnTop: !!CONFIG.alwaysOnTop,
    autoLaunch: !!CONFIG.autoLaunch,
    posUrl: CONFIG.posUrl,
    badge: badgeCount,
    serialPort: CONFIG.serialPort,
    version: app.getVersion(),
    configPath: configPath()
  };
}

function sendWidgetState() {
  if (widgetWin && !widgetWin.isDestroyed()) {
    widgetWin.webContents.send('widget:state', widgetState());
  }
  refreshTrayMenu();
}

function createWidgetWindow() {
  const saved = CONFIG.widget || {};
  const hasSaved = Number.isFinite(saved.x) && Number.isFinite(saved.y);
  const pos = hasSaved ? clampToWorkArea(saved.x, saved.y) : defaultWidgetPos();

  widgetWin = new BrowserWindow({
    width: WIDGET_WINDOW,
    height: WIDGET_WINDOW,
    x: pos.x,
    y: pos.y,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: !!CONFIG.alwaysOnTop,
    show: false,
    title: '단골콕 주문접수',
    icon: iconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
      backgroundThrottling: false
    }
  });

  widgetWin.setMenu(null);
  widgetWin.setAlwaysOnTop(!!CONFIG.alwaysOnTop, 'screen-saver');
  widgetWin.loadFile(path.join(__dirname, 'widget.html'));

  widgetWin.once('ready-to-show', () => {
    if (!widgetWin || widgetWin.isDestroyed()) return;
    widgetWin.showInactive(); // POS 창 포커스를 뺏지 않고 표시
    if (badgeCount > 0) widgetWin.webContents.send('widget:badge', { count: badgeCount });
  });

  // 프레임 없는 위젯이지만 Alt+F4 등으로 닫히면 종료하지 않고 숨김(트레이에 유지)
  widgetWin.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      widgetWin.hide();
      refreshTrayMenu();
    }
  });
  widgetWin.on('closed', () => {
    widgetWin = null;
  });
  widgetWin.webContents.on('did-finish-load', () => sendWidgetState());
  widgetWin.webContents.on('render-process-gone', () => {
    if (!isQuitting && widgetWin && !widgetWin.isDestroyed()) widgetWin.reload();
  });

  if (hasSaved) saveConfig(); // 보정된 위치 저장
}

function showWidget() {
  if (!widgetWin || widgetWin.isDestroyed()) {
    createWidgetWindow();
  } else {
    if (!widgetWin.isVisible()) widgetWin.showInactive();
  }
}

function widgetVisible() {
  return !!(widgetWin && !widgetWin.isDestroyed() && widgetWin.isVisible());
}

function toggleWidget() {
  if (!widgetWin || widgetWin.isDestroyed()) {
    createWidgetWindow();
    return;
  }
  if (widgetWin.isVisible()) widgetWin.hide();
  else widgetWin.showInactive();
  refreshTrayMenu();
}

function showWidgetMenu() {
  if (!widgetWin || widgetWin.isDestroyed()) return;
  const menu = Menu.buildFromTemplate([
    { label: '단골콕 POS 열기', click: () => openPosWindow() },
    { type: 'separator' },
    {
      label: '시작 시 자동 실행',
      type: 'checkbox',
      checked: !!CONFIG.autoLaunch,
      click: (item) => setAutoLaunch(item.checked)
    },
    {
      label: '항상 위 (Always on Top)',
      type: 'checkbox',
      checked: !!CONFIG.alwaysOnTop,
      click: (item) => setAlwaysOnTop(item.checked)
    },
    { type: 'separator' },
    { label: '종료', click: () => quitApp() }
  ]);
  menu.popup({ window: widgetWin });
}

/* 아이콘 드래그: 마우스를 누른 순간의 커서-창 간격을 기억하고,
   메인 프로세스가 커서 위치를 16ms 마다 읽어 창을 따라 움직인다. */
function startWidgetDrag() {
  if (!widgetWin || widgetWin.isDestroyed()) return;
  const [wx, wy] = widgetWin.getPosition();
  const c = screen.getCursorScreenPoint();
  dragOffset = { dx: c.x - wx, dy: c.y - wy };
  if (dragTimer) clearInterval(dragTimer);
  dragTimer = setInterval(() => {
    if (!widgetWin || widgetWin.isDestroyed() || !dragOffset) return;
    const p = screen.getCursorScreenPoint();
    widgetWin.setPosition(Math.round(p.x - dragOffset.dx), Math.round(p.y - dragOffset.dy));
  }, 16);
}

function endWidgetDrag() {
  if (dragTimer) {
    clearInterval(dragTimer);
    dragTimer = null;
  }
  dragOffset = null;
  if (widgetWin && !widgetWin.isDestroyed()) {
    const [x, y] = widgetWin.getPosition();
    const c = clampToWorkArea(x, y);
    if (c.x !== x || c.y !== y) widgetWin.setPosition(c.x, c.y);
    CONFIG.widget = { x: c.x, y: c.y };
    saveConfigNow(); // 마지막 위치 즉시 저장
  }
}

/* ------------------------------ 신규 주문 배지 ------------------------------ */

function setBadge(n) {
  const v = Math.max(0, Math.min(999, parseInt(n, 10) || 0));
  if (v === badgeCount) return;
  badgeCount = v;
  if (widgetWin && !widgetWin.isDestroyed()) {
    widgetWin.webContents.send('widget:badge', { count: badgeCount });
  }
  if (tray) {
    tray.setToolTip(badgeCount > 0 ? '단골콕 주문접수 — 신규 주문 ' + badgeCount + '건!' : '단골콕 주문접수 — 클릭하면 POS 열기');
  }
}

// 단골콕 POS 화면의 좌측 레일 신규 주문 배지(#railBadgeOrders)를 읽어 아이콘 배지로 반영.
// (POS 화면을 수정하지 않고 읽기만 한다. POS 화면이 바뀌어도 IPC 훅은 그대로 동작한다.)
const BADGE_PROBE_JS =
  "(() => { try {" +
  " const sels = ['#railBadgeOrders', '#orderBadge', '[data-order-badge]'];" +
  " for (const s of sels) {" +
  "  const el = document.querySelector(s);" +
  "  if (!el) continue;" +
  "  const hidden = el.hidden || el.getAttribute('aria-hidden') === 'true' || getComputedStyle(el).display === 'none' || getComputedStyle(el).visibility === 'hidden';" +
  "  const n = parseInt(String(el.textContent || '').trim(), 10);" +
  "  return (hidden || isNaN(n)) ? 0 : n;" +
  " }" +
  " return 0;" +
  "} catch (e) { return 0; } })()";

function startBadgeProbe() {
  stopBadgeProbe();
  const tick = () => {
    if (!posWin || posWin.isDestroyed()) return;
    const wc = posWin.webContents;
    if (wc.isDestroyed() || wc.isLoading()) return;
    // about:blank / 로컬 오류 페이지에서는 읽지 않음
    if (!/^https?:/i.test(wc.getURL())) return;
    wc.executeJavaScript(BADGE_PROBE_JS, true)
      .then((n) => setBadge(n))
      .catch(() => {});
  };
  tick();
  posProbeTimer = setInterval(tick, 1500);
}

function stopBadgeProbe() {
  if (posProbeTimer) {
    clearInterval(posProbeTimer);
    posProbeTimer = null;
  }
}

/* ------------------------------ 자동 실행 / 항상 위 ------------------------------ */

function applyLoginItem(enabled) {
  try {
    if (process.platform !== 'win32' && process.platform !== 'darwin') return;
    // 포터블(.exe 하나) 버전은 실제 파일 경로가 임시 폴더가 아닌 원본을 가리켜야 한다
    const portable = process.env.PORTABLE_EXECUTABLE_FILE;
    const exePath = portable || process.execPath;
    const args = app.isPackaged || portable ? ['--autostart'] : [path.resolve(app.getAppPath()), '--autostart'];
    app.setLoginItemSettings({ openAtLogin: !!enabled, path: exePath, args });
  } catch (e) {
    console.error('[autoLaunch] 설정 실패:', e.message);
  }
}

function setAutoLaunch(enabled) {
  CONFIG.autoLaunch = !!enabled;
  saveConfig();
  applyLoginItem(CONFIG.autoLaunch);
  sendWidgetState();
}

function setAlwaysOnTop(enabled) {
  CONFIG.alwaysOnTop = !!enabled;
  saveConfig();
  if (widgetWin && !widgetWin.isDestroyed()) {
    widgetWin.setAlwaysOnTop(!!CONFIG.alwaysOnTop, 'screen-saver');
  }
  sendWidgetState();
}

/* ------------------------------ 시스템 트레이 ------------------------------ */

function createTray() {
  let img = nativeImage.createFromPath(iconPath());
  if (process.platform === 'win32') img = img.resize({ width: 16, height: 16 });
  tray = new Tray(img);
  tray.setToolTip('단골콕 주문접수 — 클릭하면 POS 열기');
  refreshTrayMenu();
  tray.on('click', () => openPosWindow());
  tray.on('double-click', () => openPosWindow());
}

function refreshTrayMenu() {
  if (!tray) return;
  const menu = Menu.buildFromTemplate([
    { label: '단골콕 POS 열기', click: () => openPosWindow() },
    { label: widgetVisible() ? '떠다니는 아이콘 숨기기' : '떠다니는 아이콘 보이기', click: () => toggleWidget() },
    { type: 'separator' },
    {
      label: '시작 시 자동 실행',
      type: 'checkbox',
      checked: !!CONFIG.autoLaunch,
      click: (item) => setAutoLaunch(item.checked)
    },
    {
      label: '항상 위 (Always on Top)',
      type: 'checkbox',
      checked: !!CONFIG.alwaysOnTop,
      click: (item) => setAlwaysOnTop(item.checked)
    },
    { type: 'separator' },
    {
      label: '프린터 포트: ' + (CONFIG.serialPort.portName || 'COM1') + ' · ' + (CONFIG.serialPort.baudRate || 9600) + ' bps (자동 연결)',
      enabled: false
    },
    { type: 'separator' },
    { label: '종료', click: () => quitApp() }
  ]);
  tray.setContextMenu(menu);
}

/* ------------------------------ POS 창 + Web Serial ------------------------------ */

function configurePosSession() {
  if (posSessionConfigured) return;
  posSessionConfigured = true;
  const ses = session.fromPartition(POS_PARTITION);

  // 권한: 시리얼(Web Serial)은 단골콕 POS 출처에서만 허용, 그 밖의 기본 권한은 기본값대로 허용
  ses.setPermissionCheckHandler((webContents, permission, requestingOrigin, details) => {
    if (permission === 'serial') {
      const origin =
        requestingOrigin ||
        (details && (details.requestingUrl || details.securityOrigin)) ||
        (webContents && webContents.getURL()) ||
        '';
      return isTrustedUrl(origin);
    }
    return true;
  });

  ses.setPermissionRequestHandler((webContents, permission, callback, details) => {
    if (permission === 'serial') {
      const origin = (details && details.requestingUrl) || (webContents && webContents.getURL()) || '';
      return callback(isTrustedUrl(origin));
    }
    return callback(true);
  });

  // Web Serial: navigator.serial.requestPort() 가 호출되면 선택 팝업 대신
  // 저장된 포트(기본 COM1)를 자동으로 골라 즉시 넘겨준다.
  ses.on('select-serial-port', (event, portList, webContents, callback) => {
    event.preventDefault();
    let done = false;
    const finish = (id) => {
      if (done) return;
      done = true;
      callback(id || '');
    };
    if (webContents && typeof webContents.once === 'function') {
      webContents.once('destroyed', () => finish(''));
    }
    try {
      const saved = CONFIG.serialPort || {};
      const up = (s) => String(s || '').toUpperCase();
      const list = Array.isArray(portList) ? portList : [];
      const pick =
        list.find((p) => saved.portId && p.portId === saved.portId) ||
        list.find((p) => saved.portName && up(p.portName) === up(saved.portName)) ||
        list.find((p) => /posbank|receipt|printer|프린터|내장/i.test(String(p.displayName || ''))) ||
        list.find((p) => up(p.portName) === 'COM1') ||
        list[0];
      if (!pick) {
        console.warn('[serial] 사용할 수 있는 시리얼 포트가 없습니다.');
        return finish('');
      }
      CONFIG.serialPort = Object.assign({}, saved, {
        portId: pick.portId || saved.portId || null,
        portName: pick.portName || saved.portName || 'COM1',
        displayName: pick.displayName || saved.displayName || null,
        baudRate: Number(saved.baudRate) || 9600
      });
      saveConfig();
      console.log('[serial] 자동 선택:', pick.portName || '?', '|', pick.displayName || '');
      finish(pick.portId);
    } catch (e) {
      console.error('[serial] select-serial-port 처리 실패:', e && e.message);
      finish('');
    }
  });

  ses.on('serial-port-added', (event, port) => {
    console.log('[serial] 포트 감지:', port && port.portName, port && port.displayName);
  });
  ses.on('serial-port-removed', (event, port) => {
    console.log('[serial] 포트 제거:', port && port.portName);
  });
  ses.on('serial-port-revoked', (event, details) => {
    console.log('[serial] 권한 해제:', details && (details.deviceInstanceId || details.deviceId));
  });
}

function createPosWindow() {
  const wa = screen.getPrimaryDisplay().workArea;
  const width = Math.min(CONFIG.posWindow.width || 1360, wa.width);
  const height = Math.min(CONFIG.posWindow.height || 860, wa.height);

  posWin = new BrowserWindow({
    width,
    height,
    x: wa.x + Math.max(0, Math.round((wa.width - width) / 2)),
    y: wa.y + Math.max(0, Math.round((wa.height - height) / 2)),
    minWidth: Math.min(1024, wa.width),
    minHeight: Math.min(680, wa.height),
    show: false,
    backgroundColor: '#F3F7F8',
    title: '단골콕 사장님 POS',
    icon: iconPath(),
    autoHideMenuBar: true,
    webPreferences: {
      partition: POS_PARTITION,
      preload: path.join(__dirname, 'pos-preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
      backgroundThrottling: false, // 다른 창 뒤에 있어도 주문 알림음·폴링이 멈추지 않게
      webSecurity: true
    }
  });
  posWin.setMenuBarVisibility(false);

  posWin.once('ready-to-show', () => {
    if (!posWin || posWin.isDestroyed()) return;
    if (CONFIG.posWindow.maximized) posWin.maximize();
    posWin.show();
    posWin.focus();
  });

  // POS 창 X → POS 창만 닫힘. 런처(트레이 + 떠다니는 아이콘)는 계속 상주하고, 아이콘 클릭 시 다시 열린다.
  posWin.on('closed', () => {
    posWin = null;
    stopBadgeProbe();
    setBadge(0);
  });

  // 인쇄 미리보기(window.open('', '_blank'))·같은 출처 팝업은 앱 안에서 허용, 외부 링크는 기본 브라우저로
  posWin.webContents.setWindowOpenHandler(({ url }) => {
    if (!url || url === 'about:blank' || url.startsWith('blob:') || isTrustedUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          autoHideMenuBar: true,
          width: 480,
          height: 760,
          backgroundColor: '#ffffff',
          webPreferences: {
            partition: POS_PARTITION,
            contextIsolation: true,
            sandbox: true,
            nodeIntegration: false
          }
        }
      };
    }
    shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });

  posWin.webContents.on('did-fail-load', (e, code, desc, validatedURL, isMainFrame) => {
    if (!isMainFrame) return;
    if (code === -3) return; // ERR_ABORTED (정상적인 취소/리다이렉트)
    console.warn('[pos] 로드 실패:', code, desc, validatedURL);
    if (posWin && !posWin.isDestroyed()) {
      stopBadgeProbe();
      posWin.loadFile(path.join(__dirname, 'offline.html'), {
        query: { url: CONFIG.posUrl, code: String(code), desc: String(desc || '') }
      });
    }
  });

  posWin.webContents.on('did-finish-load', () => {
    if (!posWin || posWin.isDestroyed()) return;
    if (/^https?:/i.test(posWin.webContents.getURL())) startBadgeProbe();
  });

  posWin.webContents.on('render-process-gone', () => {
    if (!isQuitting && posWin && !posWin.isDestroyed()) posWin.reload();
  });

  posWin.loadURL(CONFIG.posUrl);
}

function openPosWindow() {
  if (posWin && !posWin.isDestroyed()) {
    if (posWin.isMinimized()) posWin.restore();
    if (!posWin.isVisible()) posWin.show();
    posWin.moveTop();
    posWin.focus();
    return;
  }
  configurePosSession();
  createPosWindow();
}

/* ------------------------------ 앱 메뉴(복사·붙여넣기 단축키) ------------------------------ */

function buildAppMenu() {
  const template = [
    {
      label: '편집',
      submenu: [
        { role: 'undo', label: '실행 취소' },
        { role: 'redo', label: '다시 실행' },
        { type: 'separator' },
        { role: 'cut', label: '잘라내기' },
        { role: 'copy', label: '복사' },
        { role: 'paste', label: '붙여넣기' },
        { role: 'selectAll', label: '모두 선택' }
      ]
    },
    {
      label: '보기',
      submenu: [
        { role: 'reload', label: '새로고침' },
        { role: 'toggleDevTools', label: '개발자 도구' },
        { type: 'separator' },
        { role: 'resetZoom', label: '기본 크기' },
        { role: 'zoomIn', label: '확대' },
        { role: 'zoomOut', label: '축소' },
        { role: 'togglefullscreen', label: '전체 화면' }
      ]
    },
    {
      label: '도움말',
      submenu: [
        { label: '단골콕 POS 열기', click: () => openPosWindow() },
        {
          label: '버전 정보',
          click: () => {
            dialog.showMessageBox({
              type: 'info',
              title: '단골콕 주문접수',
              message: '단골콕 주문접수 v' + app.getVersion(),
              detail:
                'POS 주소: ' +
                CONFIG.posUrl +
                '\n프린터: ' +
                (CONFIG.serialPort.portName || 'COM1') +
                ' · ' +
                (CONFIG.serialPort.baudRate || 9600) +
                ' bps\n설정 파일: ' +
                configPath()
            });
          }
        }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ------------------------------ 종료 ------------------------------ */

function quitApp() {
  isQuitting = true;
  stopBadgeProbe();
  if (dragTimer) {
    clearInterval(dragTimer);
    dragTimer = null;
  }
  if (configSaveTimer) {
    clearTimeout(configSaveTimer);
    configSaveTimer = null;
  }
  saveConfigNow();
  try {
    if (posWin && !posWin.isDestroyed()) posWin.destroy();
  } catch (_) {
    /* ignore */
  }
  try {
    if (widgetWin && !widgetWin.isDestroyed()) widgetWin.destroy();
  } catch (_) {
    /* ignore */
  }
  if (tray) {
    try {
      tray.destroy();
    } catch (_) {
      /* ignore */
    }
    tray = null;
  }
  app.quit();
}

/* ------------------------------ IPC (preload 훅) ------------------------------ */

ipcMain.handle('widget:get-state', () => widgetState());
ipcMain.on('widget:open-pos', () => openPosWindow());
ipcMain.on('widget:context-menu', () => showWidgetMenu());
ipcMain.on('widget:drag-start', () => startWidgetDrag());
ipcMain.on('widget:drag-end', () => endWidgetDrag());

// 신규 주문 배지 IPC 훅 — 위젯 또는 POS 창(pos-preload.js) 어디서든 호출 가능
//   window.dangolkok.setBadge(n) / window.dangolkokLauncher.setBadge(n)
ipcMain.on('order:badge', (event, n) => {
  const sender = event.sender;
  const fromOurWindow =
    (widgetWin && !widgetWin.isDestroyed() && sender === widgetWin.webContents) ||
    (posWin && !posWin.isDestroyed() && sender === posWin.webContents);
  if (!fromOurWindow) return;
  setBadge(n);
});

/* ------------------------------ 앱 수명 주기 ------------------------------ */

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  // 이미 실행 중이면 새로 뜨지 않고 기존 창을 앞으로
  app.quit();
} else {
  app.on('second-instance', () => {
    showWidget();
    openPosWindow();
  });

  app.whenReady().then(() => {
    try {
      app.setAppUserModelId(APP_ID);
    } catch (_) {
      /* ignore */
    }
    CONFIG = loadConfig();
    configurePosSession();
    buildAppMenu();
    createWidgetWindow();
    createTray();
    applyLoginItem(CONFIG.autoLaunch); // 첫 실행에도 자동 실행 기본값 ON 반영

    // 모니터 구성이 바뀌면 아이콘이 화면 밖으로 나가지 않게 보정
    screen.on('display-removed', () => {
      if (!widgetWin || widgetWin.isDestroyed()) return;
      const [x, y] = widgetWin.getPosition();
      const c = clampToWorkArea(x, y);
      if (c.x !== x || c.y !== y) widgetWin.setPosition(c.x, c.y);
    });
    screen.on('display-metrics-changed', () => {
      if (!widgetWin || widgetWin.isDestroyed()) return;
      const [x, y] = widgetWin.getPosition();
      const c = clampToWorkArea(x, y);
      if (c.x !== x || c.y !== y) widgetWin.setPosition(c.x, c.y);
    });

    // 부팅 자동 실행(--autostart) 때는 아이콘·트레이만 조용히 시작, 직접 실행했을 때는 POS 창도 함께 연다
    const autostart = process.argv.includes('--autostart');
    if (!autostart) openPosWindow();
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });

  // 창을 모두 닫아도 종료하지 않는다 — 트레이 + 떠다니는 아이콘 상주
  app.on('window-all-closed', () => {
    /* keep running in tray */
  });

  app.on('activate', () => {
    showWidget();
  });
}
