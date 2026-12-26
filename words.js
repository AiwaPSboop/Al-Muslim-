/* Word popup: meaning + recitation (by word / by ayah) */
(() => {
  const API = 'https://api.quran.com/api/v4';
  const LUHAIDAN = 'https://cdn.jsdelivr.net/gh/its3li/quran-word-timings@v1.0.0/data/muhammad-al-luhaidan/quran-com/';
  /* id = Quran.com ayah-by-ayah recitation id */
  const RECITERS = {
    luhaidan: { label: 'Al-Luhaidan' },
    alafasy: { label: 'Mishary Alafasy', id: 7 },
    sudais: { label: 'As-Sudais', id: 3 },
    shuraim: { label: 'Ash-Shuraim', id: 10 },
    basit: { label: 'Abdul Basit', id: 2 },
    husary: { label: 'Al-Husary', id: 6 },
    minshawi: { label: 'Al-Minshawi', id: 9 },
    shatri: { label: 'Ash-Shatri', id: 4 }
  };
  const $ = (s) => document.querySelector(s);
  const memo = new Map();
  const json = (url) => {
    if (!memo.has(url)) memo.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((e) => { memo.delete(url); throw e; }));
    return memo.get(url);
  };
  const pad = (n) => String(n).padStart(3, '0');
  const pref = { speed: 1 };
  try { Object.assign(pref, JSON.parse(localStorage.getItem('am:word'))); } catch {}

  let reciter = 'luhaidan'; // always the default when the app opens

  const box = document.createElement('div');
  box.id = 'wp'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Word meaning');
  box.innerHTML = `<div class="wh" title="Drag to move. Double tap to dock right."><span>⠿ Word</span><button id="wpX" class="chip" type="button" aria-label="Close">×</button></div>
    <b id="wpWord" lang="ar" dir="rtl"></b><p id="wpMean" aria-live="polite" dir="ltr"></p>
    <div class="wr"><select id="wpRec" aria-label="Reciter">${Object.entries(RECITERS).map(([k, r]) => `<option value="${k}">${r.label}</option>`).join('')}</select>
    <select id="wpSpeed" aria-label="Speed"><option value="0.5">0.5×</option><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option></select></div>
    <div class="wr"><button id="wpOne" class="chip" type="button">▶ Word</button><button id="wpAyah" class="chip" type="button">▶ Ayah</button><button id="wpStop" class="chip" type="button">■ Stop</button></div>
    <p id="wpNote" role="status"></p>`;
  document.body.append(box);

  const audio = new Audio(); window.amMuteWord = (m) => { audio.muted = m; };
  audio.preservesPitch = true;
  let cur = null, stopAt = Infinity, timer = null, run = 0;
  const note = (t) => { $('#wpNote').textContent = t; };
  function stop() { run++; clearInterval(timer); audio.pause(); }

  async function meaning() {
    const at = cur;
    $('#wpMean').textContent = '…';
    try {
      const d = await json(`${API}/verses/by_key/${at.s}:${at.a}?words=true&word_translation_language=en&word_fields=text_qpc_hafs`);
      const w = d.verse.words.find((x) => x.position === at.p);
      if (at !== cur) return;
      at.wordAudio = w?.audio_url ? `https://audio.qurancdn.com/${w.audio_url}` : '';
      $('#wpMean').textContent = w?.translation?.text || 'Meaning not available.';
    } catch { if (at === cur) $('#wpMean').textContent = 'Meaning could not load.'; }
  }

  /* Returns { url, ayah:[from,to], word:[from,to] | null } in milliseconds */
  async function track(key, s, a, p) {
    if (key === 'luhaidan') {
      const d = await json(`${LUHAIDAN}${pad(s)}.json`);
      const v = d.verse_timings.find((x) => x.verse_key === `${s}:${a}`);
      const w = v.segments.find((x) => x[0] === p);
      return { url: d.audio_url, ayah: [v.timestamp_from, v.timestamp_to], word: w ? [w[1], w[2]] : null };
    }
    const d = await json(`${API}/verses/by_key/${s}:${a}?audio=${RECITERS[key].id}`);
    const au = d.verse.audio;
    if (!au?.url) throw new Error('missing');
    const url = /^https?:/.test(au.url) ? au.url : au.url.startsWith('//') ? `https:${au.url}` : `https://verses.quran.com/${au.url}`;
    // segment: [from, to, start, end] (word indexes) or [word, start, end]
    const g = (au.segments || []).find((x) => (x.length > 3 ? x[0] < p && p <= x[1] : x[0] === p));
    return { url, ayah: [0, null], word: g ? g.slice(-2) : null };
  }

  async function playRange(url, from, to) {
    const id = run;
    if (audio.dataset.url !== url) {
      audio.dataset.url = url; audio.src = url;
      await new Promise((ok, no) => { audio.onloadedmetadata = ok; audio.onerror = () => { delete audio.dataset.url; no(new Error('audio')); }; });
    }
    if (id !== run) return;
    audio.currentTime = from / 1000;
    audio.playbackRate = pref.speed;
    stopAt = to === null ? Infinity : to / 1000;
    await audio.play();
    timer = setInterval(() => { if (audio.currentTime >= stopAt || audio.ended) { clearInterval(timer); audio.pause(); note(''); } }, 30);
  }

  window.amStopWord = () => { stop(); note(''); };
  async function play(kind) {
    if (!window.amEnough?.()) { note('Recitation needs at least 2 people.'); return; }
    window.amPausePlayer?.();
    stop();
    const id = run, at = cur, key = reciter;
    note('Loading…');
    try {
      let t = null;
      try { t = await track(key, at.s, at.a, at.p); } catch {}
      if (id !== run) return;
      const range = t && (kind === 'ayah' ? t.ayah : t.word);
      if (range) { note(`${RECITERS[key].label}`); await playRange(t.url, range[0], range[1]); return; }
      if (kind === 'word' && at.wordAudio) {
        note(`${RECITERS[key].label}: word audio not available. Playing Quran.com standard voice.`);
        audio.dataset.url = at.wordAudio; audio.src = at.wordAudio; audio.playbackRate = pref.speed;
        await audio.play(); return;
      }
      note(`${RECITERS[key].label}: ayah audio could not load.`);
    } catch { if (id === run) note('Audio could not play. Tap again.'); }
  }

  /* Docked as a right sidebar until the user drags it; position is remembered */
  let pos = null, grip = null;
  try { pos = JSON.parse(localStorage.getItem('am:wpos')); } catch {}
  function place() {
    box.classList.toggle('float', !!pos);
    document.body.classList.toggle('wp-dock', !pos && !box.hidden);
    if (!pos) { box.style.left = box.style.top = ''; return; }
    box.style.left = `${Math.max(0, Math.min(pos.x, innerWidth - box.offsetWidth))}px`;
    box.style.top = `${Math.max(0, Math.min(pos.y, innerHeight - box.offsetHeight))}px`;
  }
  const keep = () => { try { localStorage.setItem('am:wpos', JSON.stringify(pos)); } catch {} };
  const head = box.querySelector('.wh');
  head.onpointerdown = (e) => {
    if (e.target.closest('button')) return;
    const r = box.getBoundingClientRect();
    grip = { dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY };
    head.setPointerCapture(e.pointerId);
  };
  head.onpointermove = (e) => {
    if (!grip || (!pos && Math.hypot(e.clientX - grip.x, e.clientY - grip.y) < 5)) return;
    pos = { x: e.clientX - grip.dx, y: e.clientY - grip.dy };
    place();
  };
  head.onpointerup = head.onpointercancel = () => { if (grip) keep(); grip = null; };
  head.ondblclick = () => { pos = null; keep(); place(); };
  addEventListener('resize', () => { if (!box.hidden) place(); });

  window.amWord = (s, a, p, text) => {
    stop(); note('');
    cur = { s, a, p, wordAudio: '' };
    $('#wpWord').textContent = text;
    box.hidden = false;
    place();
    meaning();
    track(reciter, s, a, p).catch(() => {}); // warm up
  };
  $('#wpRec').value = reciter; $('#wpSpeed').value = pref.speed;
  const save = () => { try { localStorage.setItem('am:word', JSON.stringify(pref)); } catch {} };
  $('#wpRec').onchange = (e) => { reciter = e.target.value; stop(); note(''); };
  $('#wpSpeed').onchange = (e) => { pref.speed = Number(e.target.value); audio.playbackRate = pref.speed; save(); };
  $('#wpOne').onclick = () => play('word');
  $('#wpAyah').onclick = () => play('ayah');
  $('#wpStop').onclick = () => { stop(); note(''); };
  const close = () => { stop(); box.hidden = true; document.body.classList.remove('wp-dock'); };
  $('#wpX').onclick = close;
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
})();
