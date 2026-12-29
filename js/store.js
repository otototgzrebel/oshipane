// 保存先。今はこの端末のブラウザ(localStorage)だけに保存する。
// ユーザー情報や成績をサーバーに集約するときは、これらの関数の中身を差し替える。
const Store = (() => {
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem('mahjong.' + k)) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem('mahjong.' + k, JSON.stringify(v)); return true; } catch { return false; } };
  return {
    async loadGame() { return read('game', null); },
    async saveGame(g) { return write('game', g); },
    game: () => read('game', null),
    // 「推しとごほうび麻雀」は、窓を閉じるまでだけ覚えておく
    joy: () => { try { return JSON.parse(sessionStorage.getItem('mahjong.joy')); } catch { return null; } },
    saveJoy(g) { try { if (g) sessionStorage.setItem('mahjong.joy', JSON.stringify(g)); else sessionStorage.removeItem('mahjong.joy'); } catch { /* 保存できない環境 */ } },
    async setAside() { try { localStorage.setItem('mahjong.game.broken', localStorage.getItem('mahjong.game')); localStorage.removeItem('mahjong.game'); } catch { /* 保存できない環境 */ } },
    async records() { const r = read('records', []); return Array.isArray(r) ? r : []; },
    async addRecord(r) { return write('records', [...await this.records(), r].slice(-500)); },
    // 役の一覧とトロフィー。和了ったその場で書くので、待たずに読み書きする
    album: () => read('album', null),
    saveAlbum: a => write('album', a),
    home: () => read('home', false) === true,
    setHome: v => write('home', v),
    settings: d => ({ ...d, ...read('settings', {}) }),
    saveSettings: s => write('settings', s),
  };
})();
