// 保存先。今はこの端末のブラウザ(localStorage)だけに保存する。
// ユーザー情報や成績をサーバーに集約するときは、これらの関数の中身を差し替える。
const Store = (() => {
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem('mahjong.' + k)) ?? d; } catch { return d; } };
  let frozen = false; // データを入れ替えてから画面を読み込み直すまでの間、前の画面に書かせない
  const write = (k, v) => { if (frozen) return false; try { localStorage.setItem('mahjong.' + k, JSON.stringify(v)); return true; } catch { return false; } };
  // ---- 控えと、最初からのやり直し。扱うのは「mahjong.」のキーだけ ----
  const KEYS = ['game', 'records', 'album', 'settings'], plain = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const snap = ks => ({ app: 'oshipane', v: 1, at: new Date().toISOString(), data: Object.fromEntries(ks.map(k => [k, read(k, null)]).filter(x => x[1] !== null)) });
  // いまのデータを控えに回し、data に入れ替える。途中で書けなくなったら元に戻す
  function swap(data) {
    const old = snap(KEYS), had = read('backup', null), put = d => KEYS.every(k => { localStorage.removeItem('mahjong.' + k); return d[k] === undefined || d[k] === null || write(k, d[k]); });
    try { localStorage.removeItem('mahjong.backup'); if (put(data) && write('backup', old)) { write('home', true); sessionStorage.removeItem('mahjong.joy'); frozen = true; return true; } } catch { /* 保存できない環境 */ }
    try { localStorage.removeItem('mahjong.backup'); put(old.data); if (had) write('backup', had); } catch { /* 保存できない環境 */ }
    return false;
  }
  // ファイルの中身を確かめる。画面に出す文字が混ざるので、記号の入ったものは受け取らない。読めなければ null
  function parse(text) {
    try {
      const x = JSON.parse(text), d = x?.data; if (x?.app !== 'oshipane' || !plain(d) || !plain(d.settings)) return null;
      for (const [k, v] of Object.entries(d.settings)) if (v !== null && (['lesson', 'guard', 'joy', 'dream', 'calm', 'tour', 'came'].includes(k) ? !plain(v) : ['mates', 'fates', 'quips', 'hide', 'greet'].includes(k) ? !Array.isArray(v) : typeof v === 'object')) return null; // 型の違う設定を入れると、画面が開かなくなる
      const out = { settings: d.settings }; if (Array.isArray(d.records)) out.records = d.records.filter(plain).slice(-500); if (plain(d.album)) out.album = d.album;
      return /[<>]/.test(JSON.stringify({ ...out, settings: { ...out.settings, oshi: '' } })) || typeof (d.settings.oshi ?? '') !== 'string' ? null : { at: String(x.at || ''), data: out };
    } catch { return null; }
  }
  return {
    swap, parse, backup: () => { const b = read('backup', null); return plain(b?.data) ? b : null; },
    pack: () => JSON.stringify(snap(['records', 'album', 'settings'])), // 打ちかけの対局は入れない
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
