/* Continuous Quran player: full-surah files from MP3Quran, surah after surah to the end */
(() => {
  const $ = (s) => document.querySelector(s);
  const LUHAIDAN = { id: 'luhaidan', name: 'Al-Luhaidan', server: 'https://server8.mp3quran.net/lhdan/' };
  
  const ICON = { play: '<path d="M7 4v16l13-8z"/>', pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>' };
  const btn = $('#pBtn'), sel = $('#pRec'), audio = new Audio();
  let reciters, surah = 0, tries = 0, wanted = false;

  const icon = (k) => {
    btn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">${ICON[k]}</svg>`;
    btn.setAttribute('aria-label', k === 'play' ? 'Play Quran' : 'Pause Quran');
  };
  const label = (t) => { $('#pInfo').textContent = t; };
  const chosen = () => reciters.find((r) => String(r.id) === sel.value) || LUHAIDAN;

  const API = 'https://api.quran.com/api/v4';
  const TIMED = 'https://cdn.jsdelivr.net/gh/its3li/quran-word-timings@v1.0.0/data/muhammad-al-luhaidan/quran-com/';
  let timed = [LUHAIDAN], plain = [];
  const get = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const pad = (n) => String(n).padStart(3, '0');
  /* only complete Quran + word highlight; qid = Quran.com chapter reciter */
  reciters = [LUHAIDAN,
    { id: 'q7', qid: 7, name: 'Alafasy' },
    { id: 'q3', qid: 3, name: 'As-Sudais' },
    { id: 'q6', qid: 6, name: 'Al-Husary' }];
  function fill() {
    sel.replaceChildren(...reciters.map((r) => new Option(r.name, r.id)));
    sel.value = 'luhaidan';
  }

  /* one surah: audio url + word times [{k, w, a, b}] */
  const memo = new Map();
  function source(r, n) {
    const id = `${r.id}:${n}`;
    if (!memo.has(id)) memo.set(id, (async () => {
      let url, verses = [];
      if (r.id === 'luhaidan') {
        const d = await get(`${TIMED}${pad(n)}.json`); url = d.audio_url; verses = d.verse_timings;
      } else if (r.qid) {
        const d = await get(`${API}/chapter_recitations/${r.qid}/${n}?segments=true`);
        url = d.audio_file.audio_url; verses = d.audio_file.timestamps || [];
      } else url = `${r.server}${pad(n)}.mp3`;
      const segs = verses.flatMap((v) => (v.segments || []).filter((s) => s.length >= 3).map(([w, a, b]) => ({ k: v.verse_key, w, a, b })));
      return { url, segs: segs.sort((x, y) => x.a - y.a) };
    })().catch((e) => {
      memo.delete(id);
      if (r.server) return { url: `${r.server}${pad(n)}.mp3`, segs: [] }; // Luhaidan: sound still plays without highlight
      throw e;
    }));
    return memo.get(id);
  }

  /* highlight the word being recited and keep it on screen */
  let segs = [], shown = '', timer = null, holdUntil = 0, run = 0;
  const hold = () => { holdUntil = Date.now() + 4000; }; // user is scrolling by hand
  addEventListener('wheel', hold, { passive: true });
  addEventListener('touchmove', hold, { passive: true });
  const clear = () => { shown = ''; document.querySelectorAll('#qText .rec').forEach((e) => e.classList.remove('rec')); };
  async function follow() {
    const ms = audio.currentTime * 1000;
    let s = null;
    for (const x of segs) { if (x.a > ms) break; s = x; }
    if (!s) return;
    const key = `${s.k}:${s.w}`;
    if (key === shown) return;
    clear(); shown = key;
    try { await window.amShow(s.k); } catch { shown = ''; return; }
    if (shown !== key) return;
    const el = $(`#qText [data-k="${s.k}"][data-w="${s.w}"]`);
    if (!el) return;
    el.classList.add('rec');
    const r = el.getBoundingClientRect();
    if (Date.now() > holdUntil && (r.top < 130 || r.bottom > innerHeight - 90)) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  async function start(n, at = 0) {
    if (!window.amEnough?.()) return;
    surah = n; wanted = true;
    const id = ++run, r = chosen();
    audio.dataset.r = String(r.id); segs = []; clear(); audio.pause(); audio.removeAttribute('src');
    label('Loading…');
    let src;
    try { src = await source(r, n); } catch { if (id === run) { wanted = false; icon('play'); label('Audio could not load'); } return; }
    if (id !== run || !wanted) return;
    segs = src.segs;
    audio.src = src.url;
    if (at) audio.addEventListener('loadedmetadata', () => { audio.currentTime = at; }, { once: true });
    resume();
    if (n < 114) source(r, n + 1).catch(() => {});
  }
  function resume() {
    if (!window.amEnough?.()) return;
    wanted = true;
    window.amStopWord?.();
    label('Loading…');
    audio.play().catch((e) => { if (e.name !== 'AbortError') { icon('play'); label('Tap play again'); } });
  }
  window.amPausePlayer = () => { wanted = false; audio.pause(); };


  /* In a group session the leader's play, pause, Surah and reciter reach everyone */
  let optOut = false, last = null;
  const share = (on) => window.amShare?.({ surah, r: sel.value, t: audio.currentTime || 0, on });
  window.amSync = (a) => {
    if (!a) { last = null; optOut = false; return; }
    last = { ...a, got: Date.now() };
    if (optOut) return;
    if (sel.value !== a.r) sel.value = a.r;
    const same = surah === a.surah && audio.dataset.r === a.r && audio.getAttribute('src');
    if (!a.on) { if (a.fresh) window.amPausePlayer(); return; }
    if (!same) start(a.surah, a.t);
    else { if (Math.abs(audio.currentTime - a.t) > 2.5) audio.currentTime = a.t; if (audio.paused && a.fresh) resume(); }
  };
  window.amMute = (m) => { audio.muted = m; };

  btn.onclick = () => {
    if (!window.amLeads?.()) { // listener: join or leave the shared audio on this device
      optOut = !audio.paused;
      if (optOut) window.amPausePlayer();
      else if (last?.on) { const a = last; surah = 0; window.amSync({ ...a, t: a.t + (Date.now() - a.got) / 1000 }); }
      else label('Waiting for the reader to play');
      return;
    }
    const playing = !audio.paused;
    if (!audio.paused) window.amPausePlayer();
    else if (surah && audio.getAttribute('src') && !audio.error) resume();
    else start(surah || Number($('#qSurah').value) || 1);
    share(!playing);
  };
  audio.onplaying = () => { tries = 0; icon('pause'); label(''); clearInterval(timer); timer = setInterval(follow, 80); };
  audio.onpause = () => { clearInterval(timer); icon('play'); };
  audio.onended = () => {
    if (surah < 114) start(surah + 1);
    else { surah = 0; wanted = false; label('Complete'); }
  };
  audio.onerror = () => { // weak internet: retry from the same place
    if (!wanted) return;
    if (++tries > 3) { wanted = false; icon('play'); label('Audio could not load'); return; }
    const n = surah, at = audio.currentTime;
    setTimeout(() => { if (wanted && surah === n) start(n, at); }, 2000);
  };
  sel.onchange = () => { clear(); if (surah && wanted && window.amLeads?.() !== false) { start(surah); window.amShare?.({ surah, r: sel.value, t: 0, on: true }); return; } run++; audio.removeAttribute('src'); surah = 0; source(chosen(), Number($('#qSurah').value) || 1).catch(() => {}); };
  window.amPlaySurah = (n) => { start(n); window.amShare?.({ surah: n, r: sel.value, t: 0, on: true }); };
  fill();
  icon('play');
  source(LUHAIDAN, 1).catch(() => {}); // ready before the first tap
})();
