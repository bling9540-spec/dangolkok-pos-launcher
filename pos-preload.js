'use strict';

/*
 * 단골콕 주문접수 — POS 창 preload (선택 훅)
 *
 * POS 웹 화면은 수정하지 않는다. 다만 나중에 POS 화면에서 신규 주문 수를
 * 직접 런처로 보내고 싶을 때 바로 쓸 수 있는 IPC 훅만 열어 둔다.
 *
 *   window.dangolkokLauncher.setBadge(3)   // 아이콘에 붉은 배지 "3" + 깜빡임
 *   window.dangolkokLauncher.setBadge(0)   // 배지 지우기
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dangolkokLauncher', {
  isLauncher: true,
  setBadge: (count) => ipcRenderer.send('order:badge', count),
  openPos: () => ipcRenderer.send('widget:open-pos'),
  getInfo: () => ipcRenderer.invoke('widget:get-state')
});
