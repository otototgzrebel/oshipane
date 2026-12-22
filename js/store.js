// 保存先。今はこの端末のブラウザ(localStorage)だけに保存する。
// ユーザー情報や成績をサーバーに集約するときは、この4つの関数の中身を差し替える。
const Store = (() => {
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem('mahjong.' + k)) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem('mahjong.' + k, JSON.stringify(v)); return true; } catch { return false; } };
  return {
    async loadGame() { return read('game', null); },
    async saveGame(g) { return write('game', g); },
    async records() { return read('records', []); },
    async addRecord(r) { return write('records', [...read('records', []), r].slice(-500)); },
    settings: d => ({ ...d, ...read('settings', {}) }),
    saveSettings: s => write('settings', s),
  };
})();
