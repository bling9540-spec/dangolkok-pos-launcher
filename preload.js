'use strict';

/*
 * 단골콕 주문접수 — 떠다니는 아이콘 위젯 preload
 * widget.html 에 안전한 API(window.dangolkok)만 노출한다. (contextIsolation + sandbox)
 */

const { contextBridge, ipcRenderer } = require('electron');

function on(channel, cb) {
  if (typeof cb !== 'function') return;
  ipcRenderer.on(channel, (_event, payload) => {
    try {
      cb(payload);
    } catch (e) {
      /* renderer error is non-fatal */
    }
  });
}

contextBridge.exposeInMainWorld('dangolkok', {
  // 상태(항상 위 / 자동 실행 / 신규 주문 수 / 시리얼 포트 / 버전)
  getState: () => ipcRenderer.invoke('widget:get-state'),
  onState: (cb) => on('widget:state', cb),
  // 신규 주문 배지 (count: number) — IPC 훅: window.dangolkok.setBadge(n)
  onBadge: (cb) => on('widget:badge', cb),
  setBadge: (n) => ipcRenderer.send('order:badge', n),
  // 동작
  openPos: () => ipcRenderer.send('widget:open-pos'),
  showMenu: () => ipcRenderer.send('widget:context-menu'),
  dragStart: () => ipcRenderer.send('widget:drag-start'),
  dragEnd: () => ipcRenderer.send('widget:drag-end')
});
