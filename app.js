/*
 * Levy Bites – המסכים והניווט.
 * אפליקציית עמוד אחד: כל מסך הוא פונקציה שמחזירה HTML, והניווט לפי ה-# בכתובת.
 */
(function () {
  // ---------- קבועים ----------
  const CATS = { main: 'עיקרית', side: 'תוספת', fish: 'דג', meat: 'בשר', veg: 'ירק', salad: 'סלט', dessert: 'קינוח' };
  const CAT_EMOJI = { all: '🍽️', main: '🍲', side: '🍚', fish: '🐟', meat: '🍗', veg: '🥦', salad: '🥗', dessert: '🍰' };

  // אייקוני קטגוריות: img/categories/category-<שם>.png. כל עוד הקובץ לא קיים – מוצג האימוג'י.
  const CAT_ICON_V = 3;
  const CAT_ICON_FILE = { all: 'all', main: 'main', side: 'sides', fish: 'fish', meat: 'meat', veg: 'vegetables', salad: 'salad', dessert: 'dessert' };
  const catIconOk = {};
  const catIconSrc = (k) => `category-${CAT_ICON_FILE[k] || k}.png?v=${CAT_ICON_V}`;
  /** אייקון הקטגוריה החדש כתמונה – לכל מקום חוץ מאריחי הקטגוריות */
  const catImg = (k, cls = '') => `<img class="cat-img ${cls}" src="${catIconSrc(k)}" alt="" aria-hidden="true">`;
  function catIcon(k) {
    return catIconOk[k]
      ? `<img class="cat-icon" src="${catIconSrc(k)}" alt="" aria-hidden="true">`
      : `<span class="cat-emoji" aria-hidden="true">${CAT_EMOJI[k] || ''}</span>`;
  }
  function probeCatIcons() {
    Object.keys(CAT_EMOJI).forEach((k) => {
      const img = new Image();
      img.onload = () => {
        catIconOk[k] = true;
        document.querySelectorAll(`.cat-tile[data-cat="${k}"] .cat-emoji`).forEach((el) => { el.outerHTML = catIcon(k); });
      };
      img.src = catIconSrc(k);
    });
  }
  const DIFF = { 1: 'קל', 2: 'בינוני', 3: 'מאתגר' };
  const LEVEL = { high: 'גבוהה', medium: 'בינונית', low: 'נמוכה' };
  const RATE = {
    3: { emoji: '😍', label: 'אהבתי מאוד' },
    2: { emoji: '🙂', label: 'בסדר' },
    1: { emoji: '🙁', label: 'לא אהבתי' },
  };
  const RATE_REASONS = ['חריף מדי', 'יבש', 'מתוק מדי', 'מלוח מדי', 'תפל', 'מרקם'];
  const FAIL = {
    dry: { label: 'יבש', fix: 'לקצר את זמן הבישול ב-5–10 דקות, לכסות בנייר כסף או להוסיף מעט נוזל.' },
    runny: { label: 'נוזלי', fix: 'לבשל בלי מכסה עוד כמה דקות בסוף כדי שהנוזלים יתאדו, או להפחית נוזלים ברבע.' },
    salty: { label: 'מלוח מדי', fix: 'להתחיל בחצי מכמות המלח ולטעום לפני ההגשה. רטבים מוכנים ואבקת מרק כבר מלוחים.' },
    burnt: { label: 'שרוף', fix: 'להנמיך את האש או התנור ב-10–20 מעלות ולבדוק 5 דקות לפני הזמן.' },
    tasteless: { label: 'חסר טעם או תיבול', fix: 'לטעום בסוף ולהוסיף מלח, חומצה (לימון) או תבלין. לטגן את התבלינים דקה בשמן לפני הנוזלים.' },
    filling: { label: 'מילוי לא טעים', fix: 'לטעום את המילוי לפני שממלאים ולתקן תיבול. מילוי צריך להיות קצת יותר חזק מהרגיל.' },
    sticky: { label: 'בצק דביק', fix: 'להוסיף קמח בכפות, אחת בכל פעם, ולעבוד עם ידיים משומנות. לתת לבצק לנוח 10 דקות.' },
    other: { label: 'אחר', fix: '' },
  };
  const MEAL_TYPES = {
    weekday: { label: 'אמצע שבוע', slots: ['main', 'side'], optional: ['dessert'] },
    weekend: { label: 'סוף שבוע', slots: ['fish', 'meat', 'veg', 'salad', 'side'], optional: ['dessert'] },
  };
  // מילים שמסמנות שמתכון אינו צמחוני (זיהוי פשוט לפי רכיבים)
  const MEAT_WORDS = ['בשר', 'עוף', 'חזה', 'שוקיים', 'כנפיים', 'פרגית', 'הודו', 'בקר', 'כבש', 'נקניק', 'קבב', 'סלמון', 'דג', 'טונה', 'אמנון', 'לברק', 'דניס', 'שרימפס', 'אנשובי'];

  // ---------- מצב תצוגה (לא נשמר) ----------
  const ui = {
    lib: { q: '', cat: 'all', safeOnly: false, showUnclear: false, sort: 'score', recommended: false, veg: false },
    loginOk: false,
    mealDraft: null,
    editDraft: null,
    finish: null,
    rateSent: null,
    pantry: '',
  };
  let cleanup = [];

  // ---------- עזרים ----------
  const $ = (s, root = document) => root.querySelector(s);
  const h = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const S = () => Store.state;
  const isAdmin = () => (Store.me() || {}).role === 'admin';
  const baseUrl = () => location.href.split('#')[0];
  const go = (hash) => { if (location.hash === hash) render(); else location.hash = hash; };
  const fmtDate = (iso) => new Date(iso).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' });
  const daysAgo = (iso) => (Date.now() - new Date(iso).getTime()) / 86400000;
  const mainCat = (r) => (r.categories || [])[0] || 'main';
  const recipeTitle = (id) => (Store.recipe(id) || { title: 'מתכון שנמחק' }).title;
  const dishNames = (meal) => meal.dishes.map((d) => h(recipeTitle(d.recipeId))).join(' + ');
  const isVeg = (r) => !(r.categories || []).some((c) => c === 'meat' || c === 'fish')
    && !(r.ingredients || []).some((i) => MEAT_WORDS.some((w) => (i.name || '').includes(w)));
  /** ציון משפחתי (1–3) מוצג בסולם 1–5 של כוכבים */
  const stars5 = (avg) => (1 + (avg - 1) * 2).toFixed(1);
  const isFav = (r) => ((Store.me() || {}).favorites || []).includes(r.id);

  /**
   * מפעיל אנימציית כניסה פעם אחת (מסיר ומוסיף את המחלקה כדי שתתחיל מחדש).
   * האנימציות עצמן ב-CSS, ובתנועה מופחתת הן הופכות להופעה רכה בלבד.
   */
  function animateIn(el, cls, ms = 900) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    clearTimeout(el['_anim_' + cls]);
    el['_anim_' + cls] = setTimeout(() => el.classList.remove(cls), ms);
  }
  const motion = { screen: '', cookPos: null };

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /** פתיחת וואטסאפ דרך קישור רגיל (עובד גם בתוך דף מוגן שחוסם window.open) */
  function openWhatsApp(text) {
    const a = document.createElement('a');
    a.href = 'https://wa.me/?text=' + encodeURIComponent(text);
    a.target = '_blank';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  /** חלון אישור בתוך הדף (במקום confirm של הדפדפן, שנחסם בחלק מהמקומות) */
  function askConfirm(msg, okLabel = 'כן') {
    return new Promise((resolve) => {
      const wrap = document.createElement('div');
      wrap.className = 'modal-wrap';
      wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><p>${h(msg)}</p>
        <div class="modal-actions"><button class="btn btn-primary" data-ok>${h(okLabel)}</button><button class="btn btn-ghost" data-cancel>ביטול</button></div></div>`;
      const done = (v) => { wrap.remove(); resolve(v); };
      wrap.addEventListener('click', (e) => {
        if (e.target.closest('[data-ok]')) done(true);
        else if (e.target.closest('[data-cancel]') || e.target === wrap) done(false);
      });
      document.body.appendChild(wrap);
      wrap.querySelector('[data-ok]').focus();
    });
  }

  const LOCAL_NOTE = `<p class="note">${icon('bulb')} כרגע הנתונים שמורים רק במכשיר הזה. קישורים ששולחים יעבדו לכל המשפחה אחרי החיבור למסד נתונים משותף (השלב הבא).</p>`;

  function pendingRatingsFor(me) {
    return S().meals
      .filter((m) => m.status === 'done' && daysAgo(m.date) <= 3)
      .filter((m) => m.dishes.some((d) => !S().ratings.find((r) => r.mealId === m.id && r.recipeId === d.recipeId && r.memberId === me.id)))
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  // ---------- רכיבי תצוגה ----------
  /** גרסת התמונות – מעלים כשמחליפים קבצים בתיקייה, כדי שהטלפון לא יציג תמונה ישנה מהמטמון */
  const IMG_V = 3;
  const imgSrc = (src) => (src && src.startsWith('img/') ? `${src.split('/').pop()}?v=${IMG_V}` : src);

  function recipeImage(r, cls = '') {
    if (r && r.image) return `<img class="rimg ${cls}" src="${imgSrc(r.image)}" alt="">`;
    const c = r ? mainCat(r) : 'main';
    return `<div class="rimg ph ph-${c} ${cls}" aria-hidden="true">${catImg(r ? c : 'all')}</div>`;
  }

  /** אייקון אלרגן בשפת האפליקציה: עיגול בצבע הסמנטי עם סימן לבן (מכיל = פס, לא ברור = !, לא נמצא = וי) */
  const AL_GLYPH = { contains: 'minus', unclear: 'excl', none: 'check' };
  const allergenIcon = (st) => `<span class="al-ic al-ic-${st}" aria-hidden="true">${icon(AL_GLYPH[st])}</span>`;

  function allergenTags(recipe, mode = 'short') {
    const d = Allergens.detect(recipe);
    return Allergens.KEYS.map((k) => {
      const st = d[k].state;
      const txt = (mode === 'short' ? Allergens.SHORT : Allergens.TEXT)[st](Allergens.label(k));
      return `<span class="tag tag-${st}">${allergenIcon(st)}<span>${h(txt)}</span></span>`;
    }).join('');
  }

  /** סימון אלרגן לרכיב בודד: מחלקה לרקע + אייקון + טקסט מפורש (אף פעם לא רק צבע) */
  function ingMark(name) {
    const marks = Allergens.KEYS.map((k) => ({ k, st: Allergens.checkIngredient(name, k).state })).filter((x) => x.st !== 'none');
    const worst = marks.reduce((a, x) => Allergens.worst(a, x.st), 'none');
    if (worst === 'none') return { cls: '', html: '' };
    const txt = marks.map((x) => Allergens.SHORT[x.st](Allergens.label(x.k))).join(' · ');
    return { cls: 'ing-' + worst, html: ` <span class="ing-flag ing-flag-${worst}">${allergenIcon(worst)}<span>${h(txt)}</span></span>` };
  }

  function allergenWhy(recipe) {
    const d = Allergens.detect(recipe);
    const parts = Allergens.KEYS.map((k) => {
      const x = d[k];
      if (x.note) return `<li><b>${Allergens.label(k)}:</b> ${h(x.note)}</li>`;
      if (!x.hits.length) return '';
      const list = x.hits.map((hit) => `<span class="why-hit">${allergenIcon(hit.state)}${h(hit.name)}</span>`).join(' · ');
      return `<li><b>${Allergens.label(k)}:</b> ${list}</li>`;
    }).join('');
    return parts ? `<ul class="why">${parts}</ul>` : '';
  }

  function scoreChip(fs) {
    if (!fs) return `<span class="score score-new">${icon('sparkle')} חדש</span>`;
    return `<span class="score" title="ציון משפחתי: ${fs.avg.toFixed(1)} מתוך 3">${icon('starFill')} ${stars5(fs.avg)}</span>`;
  }

  function relChip(rel) {
    return `<span class="chip rel-${rel.level}" title="${h(rel.reasons.join(' · '))}">אמינות ${LEVEL[rel.level]}</span>`;
  }

  function favBtn(r) {
    const on = isFav(r);
    return `<button class="fav ${on ? 'on' : ''}" data-act="fav" data-id="${r.id}" aria-pressed="${on}" aria-label="${on ? 'הסרה מהמועדפים' : 'הוספה למועדפים'}">${icon(on ? 'heartFill' : 'heart')}</button>`;
  }

  /** צבע המדבקה של כל קטגוריה */
  const CAT_COLOR = { main: 'cat-main', side: 'cat-side', fish: 'cat-fish', meat: 'cat-meat', veg: 'cat-veg', salad: 'cat-salad', dessert: 'cat-dessert' };

  function successPct(r) {
    const st = Scores.cookStats(r.id);
    return st.total ? Math.round((st.ok / st.total) * 100) : null;
  }

  /** שורת נתונים: ציון משפחתי, הצלחה בבישול, זמן, קושי */
  function cardMeta(r, fs) {
    const pct = successPct(r);
    return `<div class="rcard-meta">${scoreChip(fs)}
      ${pct != null ? `<span class="meta-item ${pct < 50 ? 'meta-low' : ''}" title="הצלחה בבישול">${icon('chef')} ${pct}% הצלחה</span>` : ''}
      <span class="meta-item">${icon('clock')} ${r.time ? r.time + ' דק׳' : '?'}</span>
      ${DIFF[r.difficulty] ? `<span class="meta-item">${DIFF[r.difficulty]}</span>` : ''}</div>`;
  }

  /**
   * כרטיס מתכון בסגנון מגזין. כל כרטיס חמישי רחב ועל רקע צבעוני, כדי שהרשת לא תהיה אחידה.
   * הסימון לאלרגנים תמיד טקסט מפורש – המדבקות הן קישוט בלבד.
   */
  function recipeCard(r, i = 1) {
    const fs = Scores.familyScore(r.id);
    const wide = i % 5 === 0;
    const tone = ['yellow', 'green', 'pink'][Math.floor(i / 5) % 3];
    const c = mainCat(r);
    return `<article class="rcard ${wide ? `rcard-wide tone-${tone}` : ''}">
      <div class="rcard-img">${recipeImage(r)}${favBtn(r)}
        <span class="rcard-cat">${Brand.sticker(CATS[c] || '', CAT_COLOR[c] || 'yellow', '', '0')}</span>
        ${fs && fs.avg >= 2.85 ? `<span class="rcard-burst">${Brand.sticker('אין שאריות!', 'pink', 'burst', 'r')}</span>` : ''}
      </div>
      <div class="rcard-body">
        <h3><a class="stretched" href="#/recipe/${r.id}">${h(r.title)}</a></h3>
        ${cardMeta(r, fs)}
        <div class="tags tags-mini">${allergenTags(r)}</div>
      </div></article>`;
  }

  function emptyState(ic, title, text, action = '') {
    const MASCOT_FOR = { '🔍': 'shira-cheeks', '🤷': 'ella', '🔒': 'moti', '📭': 'aya-kiss' };
    return Brand.empty({ mascot: MASCOT_FOR[ic] || 'shira-cheeks', title, text, action });
  }

  function celebrate(title, sub, mascot) {
    if (mascot) return Brand.celebrate({ mascot, title, sub });
    return `<div class="celebrate">
      <div class="burst" aria-hidden="true">
        <div class="check-circle">${icon('check')}</div></div>
      <h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>`;
  }

  /** רכיבים שמוזכרים בטקסט של שלב – כדי להציג כמויות ליד השלב */
  function stepIngredients(recipe, step) {
    const stop = new Set(['של', 'עם', 'או', 'לא', 'חצי', 'קצוץ', 'קצוצה']);
    return (recipe.ingredients || []).filter((ing) => {
      const words = (ing.name || '').replace(/[(),–-]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2);
      return words.some((w) => {
        if (stop.has(w)) return false;
        const stem = w.replace(/(ות|ים|ה|י)$/, '');
        const key = stem.length >= 3 ? stem : w;
        return key.length >= 3 && step.text.includes(key);
      });
    });
  }

  async function resizeImage(file, max = 720) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.78);
    } finally { URL.revokeObjectURL(url); }
  }

  // ---------- טיימרים ----------
  function startTimer(label, minutes) {
    S().timers.push({ id: Store.uid(), label, endAt: Date.now() + minutes * 60000, done: false });
    Store.save();
    tickTimers();
    toast(`⏱ טיימר ${minutes} דקות הופעל`);
  }

  function fmtLeft(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function beep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.4, 0.8].forEach((t) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = 880;
        o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0.3, ctx.currentTime + t);
        o.start(ctx.currentTime + t);
        o.stop(ctx.currentTime + t + 0.25);
      });
    } catch (e) { /* אין שמע */ }
    if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);
  }

  function tickTimers() {
    if (!Store.state) return;
    const bar = $('#timerbar');
    const timers = S().timers;
    let changed = false;
    for (const t of timers) {
      if (!t.done && t.endAt <= Date.now()) {
        t.done = true; changed = true;
        beep();
        toast(`⏰ הטיימר נגמר: ${t.label}`);
      }
    }
    if (changed) Store.save();
    if (!bar) return;
    bar.innerHTML = timers.map((t) => `
      <div class="timer ${t.done ? 'timer-done' : ''}">
        <span class="timer-time">${t.done ? '⏰ נגמר!' : fmtLeft(t.endAt - Date.now())}</span>
        <span class="timer-label">${h(t.label)}</span>
        <button class="icon-btn" data-act="timer-del" data-id="${t.id}" aria-label="סגירת טיימר">${icon('x')}</button>
      </div>`).join('');
    bar.hidden = !timers.length;
  }

  // ---------- מסך דולק בזמן בישול ----------
  let wakeLock = null;
  async function keepAwake() {
    try {
      if ('wakeLock' in navigator && document.visibilityState === 'visible') {
        wakeLock = await navigator.wakeLock.request('screen');
      }
    } catch (e) { /* לא נתמך / נדחה */ }
  }
  function releaseAwake() {
    if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
  }

  // =====================================================================
  //                                מסכים
  // =====================================================================

  // ---------- כניסה ----------

  function viewLogin() {
    const fam = S().family;
    if (!ui.loginOk) {
      return `<div class="login login-welcome">
        ${Brand.logo('family')}
        <p class="sub">מתכונים שמצליחים, בישול צעד אחר צעד, והמשפחה מדרגת.</p>
        <form class="card" data-form="login-code">
          <label for="code">קוד משפחתי</label>
          <input id="code" name="code" autocomplete="off" autocapitalize="characters" required placeholder="למשל LEVY">
          <button class="btn btn-primary btn-big" type="submit">כניסה</button>
        </form>
        ${Store.remote ? '<p class="hint">את הקוד מקבלים מהמנהלת. אפשר גם להיכנס מהקישור האישי.</p>' : `<p class="hint">קוד הדוגמה: <b>${h(fam.code)}</b> (אפשר לשנות במסך "המשפחה")</p>`}
      </div>`;
    }
    return `<div class="login">
      ${Brand.logo('mark')}
      <h1>מי את/ה?</h1>
      <div class="who-grid">
        ${(ui.who || []).map((m) => `<button class="who" data-act="login-as" data-id="${m.id}">
          ${Brand.avatar(m, 'lg')}<span>${h(m.name)}</span></button>`).join('')}
      </div>
    </div>`;
  }

  /** כניסה בקישור אישי. מחזיר Promise<boolean> */
  async function handleJoin(token) {
    let ok = false;
    try { ok = await Store.connect(token); } catch (e) { ok = false; }
    if (ok) { ui.loginOk = false; ui.who = null; location.replace('#/home'); }
    return ok;
  }

  // ---------- בית + ספרייה ----------
  function libraryResults() {
    const L = ui.lib;
    const keys = Store.familyAllergies();
    const q = L.q.trim();
    let hidden = 0;
    let list = S().recipes.filter((r) => r.status === (L.review ? 'review' : 'approved'));
    if (L.cat !== 'all') list = list.filter((r) => (r.categories || []).includes(L.cat));
    if (q) list = list.filter((r) => r.title.includes(q) || (r.ingredients || []).some((i) => (i.name || '').includes(q)));
    if (L.veg) list = list.filter(isVeg);
    if (L.recommended) {
      list = list.filter((r) => {
        const fs = Scores.familyScore(r.id);
        return (fs && fs.avg >= 2.5) || Scores.reliability(r).level === 'high';
      });
    }
    if (L.safeOnly && keys.length) {
      list = list.filter((r) => {
        const st = Allergens.safetyFor(r, keys);
        const ok = st === 'none' || (st === 'unclear' && L.showUnclear);
        if (!ok) hidden++;
        return ok;
      });
    }
    const score = (r) => { const fs = Scores.familyScore(r.id); return fs ? fs.avg : -1; };
    // מיון לפי אלרגיה: בלי אלרגנים ← לא ברור ← מכיל (ובתוך כל קבוצה לפי ציון)
    const SAFE_RANK = { none: 0, unclear: 1, contains: 2 };
    const safety = (r) => (keys.length ? SAFE_RANK[Allergens.safetyFor(r, keys)] : 0);
    const sorters = {
      score: (a, b) => score(b) - score(a),
      allergy: (a, b) => safety(a) - safety(b) || score(b) - score(a),
      difficulty: (a, b) => (a.difficulty || 9) - (b.difficulty || 9),
      time: (a, b) => (a.time || 999) - (b.time || 999),
    };
    list.sort(sorters[L.sort] || sorters.score);
    return { list, hidden };
  }

  function renderLibList() {
    const { list, hidden } = libraryResults();
    const el = $('#lib-list');
    if (!el) return;
    const L = ui.lib;
    const filtered = L.q || L.cat !== 'all' || L.veg || L.recommended;
    const q = L.q.trim();
    // סינונים פעילים (שבבי הסינון) – כמו חיפוש: התוצאות עולות מיד מתחת לשורת הסינון
    const chipNames = [L.safeOnly && 'מתאים לכולן', L.recommended && 'מומלץ', L.veg && 'צמחוני'].filter(Boolean);
    // בזמן חיפוש מסתירים את הבלוקים של דף הבית, כדי שהתוצאות יופיעו מיד מתחת לחיפוש
    document.body.classList.toggle('lib-searching', !!q);
    document.body.classList.toggle('lib-filtering', !q && chipNames.length > 0);
    // שורת תוצאות מעל הרשימה – כדי שיהיה ברור מיד שהחיפוש/הסינון עבד
    const n = list.length;
    const found = n ? `נמצאו <b>${n}</b> ${n === 1 ? 'מתכון' : 'מתכונים'}` : 'לא נמצאו מתכונים';
    const resLine = (q || chipNames.length)
      ? `<p class="search-res" role="status">${found}${q ? ` ל"${h(q)}"` : ''}${chipNames.length ? ` · ${h(chipNames.join(' · '))}` : ''}${L.cat !== 'all' ? ` · ${h(CATS[L.cat] || '')}` : ''}${chipNames.length ? ` <button class="link" data-act="lib-clear">ניקוי סינון</button>` : ''}</p>`
      : '';
    el.innerHTML = resLine + (hidden ? `<p class="hidden-note">${icon('shield')} ${hidden} מתכונים הוסתרו בגלל אלרגנים${L.showUnclear ? '' : ' (כולל "לא ברור")'} · <button class="link" data-act="toggle-unclear">${L.showUnclear ? 'להסתיר "לא ברור"' : 'להציג גם "לא ברור"'}</button></p>` : '')
      + (list.length ? `<div class="grid">${list.map(recipeCard).join('')}</div>`
        : emptyState('🔍', 'לא נמצאו מתכונים', filtered ? 'נסו לשנות את החיפוש או הסינון.' : 'הספרייה עוד ריקה. אפשר להוסיף מתכון או להציע אחד.',
          isAdmin() ? '<a class="btn btn-primary" href="#/edit/new">+ מתכון חדש</a>' : '<a class="btn btn-primary" href="#/suggest">להציע מתכון</a>'));
  }

  // ---------- בלוקים של דף הבית ----------
  /** המנה המומלצת: הציון המשפחתי הכי גבוה (ועדיפות למתכון עם תמונה) */
  function featuredRecipe() {
    const sc = (r) => (Scores.familyScore(r.id) || { avg: 0 }).avg + (r.image ? 0.01 : 0);
    return S().recipes.filter((r) => r.status === 'approved').sort((a, b) => sc(b) - sc(a))[0] || null;
  }

  function featuredBlock(r) {
    if (!r) return '';
    const fs = Scores.familyScore(r.id);
    return `<section class="feature" aria-label="המנה המומלצת">
      <a class="feature-img" href="#/recipe/${r.id}" tabindex="-1" aria-hidden="true">${recipeImage(r)}
        <span class="feature-burst">${Brand.sticker('להיט בבית!', 'pink', 'burst', 'r')}</span></a>
      <div class="feature-body">
        <span class="feature-kicker">מומלץ השבוע</span>
        <h2><a href="#/recipe/${r.id}">${h(r.title)}</a></h2>
        ${cardMeta(r, fs)}
        <div class="tags">${allergenTags(r)}</div>
        <div class="feature-cta">
          <button class="btn btn-primary" data-act="cook-one" data-id="${r.id}">${icon('chef')} יאללה מבשלים!</button>
          <a class="btn btn-ghost" href="#/recipe/${r.id}">למתכון</a>
        </div>
      </div>
    </section>`;
  }

  function favoritesBand() {
    const favs = S().recipes.filter((r) => r.status === 'approved')
      .map((r) => ({ r, fs: Scores.familyScore(r.id) }))
      .filter((x) => x.fs && x.fs.avg >= 2.3)
      .sort((a, b) => b.fs.avg - a.fs.avg).slice(0, 8);
    if (!favs.length) return '';
    return `<section class="band band-pink">
      ${Brand.section('האהובים של המשפחה', Brand.sticker('נטרף שוב ושוב', 'yellow', 'pill', '0'))}
      <div class="hscroll">${favs.map((x, i) => `
        <a class="mini" href="#/recipe/${x.r.id}">
          <div class="mini-img">${recipeImage(x.r)}<span class="mini-rank">#${i + 1}</span></div>
          <b>${h(x.r.title)}</b>
          <span class="mini-meta">${scoreChip(x.fs)} · ${x.r.time ? x.r.time + ' דק׳' : '?'}</span>
          <div class="tags tags-mini">${allergenTags(x.r)}</div>
        </a>`).join('')}</div>
    </section>`;
  }

  /** "מה אפשר לבשל עם מה שיש?" – מתכונים לפי הרכיבים שהקלדת */
  function pantryMatches(q) {
    const toks = q.split(/[,،\n]+/).map((s) => s.trim()).filter((s) => s.length > 1);
    if (!toks.length) return [];
    // התאמה למילה שלמה ("שום" לא יתאים ל"שומשום"), כולל אות שימוש בהתחלה (ו/ה/ב/ל/מ/ש/כ) ורבים (לימון ← לימונים)
    const wordMatch = (w, t) => w === t
      || (w.length === t.length + 1 && 'והבלמשכ'.includes(w[0]) && w.slice(1) === t)
      || (t.length >= 4 && w.startsWith(t) && w.length - t.length <= 2);
    const has = (name, t) => (t.includes(' ') ? name.includes(t) : name.split(/[\s,()–\-/]+/).some((w) => wordMatch(w, t)));
    return S().recipes.filter((r) => r.status === 'approved').map((r) => {
      const ings = r.ingredients || [];
      const have = ings.filter((i) => toks.some((t) => has(i.name || '', t))).length;
      return { r, have, total: ings.length };
    }).filter((x) => x.have)
      .sort((a, b) => (b.have / b.total) - (a.have / a.total) || b.have - a.have).slice(0, 5);
  }

  function renderPantry() {
    const el = $('#pantry-res');
    if (!el) return;
    const q = ui.pantry || '';
    const m = pantryMatches(q);
    el.innerHTML = !q.trim() ? '<p class="pantry-hint">כתבו מה יש במקרר, מופרד בפסיקים.</p>'
      : m.length ? m.map((x) => `<a class="pantry-row" href="#/recipe/${x.r.id}">${recipeImage(x.r, 'thumb')}
          <div><b>${h(x.r.title)}</b><span>יש לך ${x.have} מתוך ${x.total} רכיבים</span>
          <progress max="${x.total}" value="${x.have}" aria-label="${x.have} מתוך ${x.total}"></progress>
          <div class="tags tags-mini">${allergenTags(x.r)}</div></div>${icon('chevronLeft')}</a>`).join('')
        : '<p class="pantry-hint">לא מצאנו מתכון עם הרכיבים האלה. נסו מילה אחרת.</p>';
  }

  function afterHome() { renderLibList(); renderPantry(); }

  function viewHome(args, params) {
    const L = ui.lib;
    L.review = params.review === '1';
    const me = Store.me();
    const cooking = S().meals.filter((m) => m.status === 'cooking');
    const pending = pendingRatingsFor(me);
    const suggested = S().recipes.filter((r) => r.status === 'suggested');
    const review = S().recipes.filter((r) => r.status === 'review');
    const keys = Store.familyAllergies();

    if (L.review) {
      return `<a class="back" href="#/home">${icon('chevronRight')} חזרה</a>
        <h1>מתכונים לבדיקה</h1>
        <p class="note">מתכונים שנכשלו פעמיים לא מוצגים בספרייה עד שתבדקי ותחזירי אותם.</p>
        <div id="lib-list"></div>`;
    }

    const notices = [];
    cooking.forEach((m) => notices.push(`<a class="notice notice-cook" href="#/cook/${m.id}">${icon('flame')}<div><b>בישול בתהליך</b><span>${dishNames(m)}</span></div>${icon('chevronLeft')}</a>`));
    if (pending.length) notices.push(`<a class="notice notice-rate" href="#/ratings">${icon('starFill')}<div><b>מחכה לדירוג שלך</b><span>${dishNames(pending[0])}${pending.length > 1 ? ` ועוד ${pending.length - 1}` : ''}</span></div>${icon('chevronLeft')}</a>`);
    if (isAdmin() && suggested.length) notices.push(`<a class="notice" href="#/suggestions">${icon('bulb')}<div><b>${suggested.length} מתכונים מחכים לאישור</b><span>המלצות המשפחה</span></div>${icon('chevronLeft')}</a>`);
    if (isAdmin() && review.length) notices.push(`<a class="notice notice-warn" href="#/home?review=1">${icon('search')}<div><b>${review.length} מתכונים לבדיקה</b><span>נכשלו פעמיים</span></div>${icon('chevronLeft')}</a>`);

    return `
      <section class="hero-header">
        <div class="hh-top">
          <a class="hh-logo" href="#/home" aria-label="Levy Bites – לדף הבית">${Brand.logo('mark')}</a>
          <a class="hh-avatar" href="#/family" aria-label="המשפחה והחלפת משתמש">${Brand.avatar(me, 'md')}</a>
        </div>
        <div class="hh-text">
          ${Brand.sticker(`היי ${me.name}!`, 'pink', 'pill', '0')}
          <h1>מה מבשלים<br><span class="hh-out">היום?</span><span class="hh-burst" aria-hidden="true">${Brand.sticker('יאמי!', 'pink', 'burst', '0')}</span></h1>
        </div>
        <label class="search hh-search">${icon('search')}<input type="search" placeholder="חפשו מתכון או רכיב..." value="${h(L.q)}" data-input="lib-q" aria-label="חיפוש מתכון"></label>
      </section>

      <div class="filter-chips" role="group" aria-label="סינון">
        ${keys.length ? `<button class="fchip ${L.safeOnly ? 'on' : ''}" data-act="lib-toggle" data-k="safeOnly" aria-pressed="${L.safeOnly}" title="בלי ${h(keys.map((k) => Allergens.label(k)).join(' ו'))}">${icon('shield')} מתאים לכולן</button>` : ''}
        <button class="fchip ${L.recommended ? 'on' : ''}" data-act="lib-toggle" data-k="recommended" aria-pressed="${L.recommended}">${icon('starFill', 'ic-star')} מומלץ</button>
        <button class="fchip ${L.veg ? 'on' : ''}" data-act="lib-toggle" data-k="veg" aria-pressed="${L.veg}">${icon('leaf', 'ic-leaf')} צמחוני</button>
      </div>

      ${notices.length ? `<div class="notices">${notices.join('')}</div>` : ''}

      <div class="home-extras">
        ${featuredBlock(featuredRecipe())}

        <div class="quick">
          <a class="btn btn-primary" href="#/meal/new">${icon('chef')} בונים ארוחה</a>
          ${isAdmin() ? `<a class="btn btn-ghost" href="#/edit/new">${icon('plus')} מתכון חדש</a>` : `<a class="btn btn-ghost" href="#/suggest">${icon('bulb')} להציע מתכון</a>`}
        </div>

        ${favoritesBand()}

        <section class="pantry">
          ${Brand.section('מה אפשר לבשל עם מה שיש?', Brand.sticker('בלי לצאת לסופר!', 'lime', 'pill', '0'))}
          <label class="search pantry-search">${icon('search')}<input type="search" placeholder="למשל: עוף, לימון, אורז" value="${h(ui.pantry || '')}" data-input="pantry-q" aria-label="מה יש לך במקרר"></label>
          <div id="pantry-res" aria-live="polite"></div>
        </section>
      </div>

      ${Brand.section('כל המתכונים', Brand.sticker(`${S().recipes.filter((r) => r.status === 'approved').length} מתכונים לבחירה`, 'yellow', 'pill', '0'), 'sec-all')}
      <div class="cat-row" role="group" aria-label="קטגוריה">
        <button class="cat-tile cat-all ${L.cat === 'all' ? 'on' : ''}" data-act="lib-cat" data-cat="all" aria-pressed="${L.cat === 'all'}">${catIcon('all')}הכל</button>
        ${Object.entries(CATS).map(([k, v]) => `<button class="cat-tile cat-${k} ${L.cat === k ? 'on' : ''}" data-act="lib-cat" data-cat="${k}" aria-pressed="${L.cat === k}">${catIcon(k)}${v}</button>`).join('')}
      </div>
      <div class="list-tools">
        <label class="sort-ctl">${icon('sort')}<span>מיון:</span>
          <select class="sort" data-change="lib-sort" aria-label="מיון המתכונים">
            <option value="score" ${L.sort === 'score' ? 'selected' : ''}>ציון משפחתי</option>
            <option value="difficulty" ${L.sort === 'difficulty' ? 'selected' : ''}>קושי</option>
            <option value="time" ${L.sort === 'time' ? 'selected' : ''}>זמן הכנה</option>
            ${keys.length ? `<option value="allergy" ${L.sort === 'allergy' ? 'selected' : ''}>אלרגיה (בלי אלרגן קודם)</option>` : ''}
          </select>
        </label>
      </div>
      <div id="lib-list"></div>

      <footer class="home-footer">
        <div class="yum-band" aria-hidden="true"><span>יאמי יאמי</span><span>יאמי יאמי</span></div>
        ${Brand.logo('family-negative')}
      </footer>`;
  }

  /** "מה המשפחה אמרה": הדירוגים האחרונים על המנה, עם תמונת פרופיל, אימוג'י והערה */
  function familyFeedback(r) {
    const rs = S().ratings.filter((x) => x.recipeId === r.id && x.value)
      .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
    if (!rs.length) return '';
    return `<section class="feedback">
      ${Brand.section('מה המשפחה אמרה', Brand.sticker(`${rs.length} תגובות`, 'pink', 'pill', '0'))}
      <div class="hscroll">${rs.map((x) => {
        const m = Store.member(x.memberId);
        const txt = x.note || (x.reasons || []).join(' · ') || RATE[x.value].label;
        return `<div class="fb fb-${x.value}">${Brand.avatar(m, 'sm')}
          <span class="fb-emoji" aria-label="${RATE[x.value].label}">${RATE[x.value].emoji}</span>
          <b>${h(m ? m.name : '?')}</b><p>${h(txt)}</p></div>`;
      }).join('')}</div>
    </section>`;
  }

  // ---------- מתכון ----------
  function viewRecipe([id]) {
    const r = Store.recipe(id);
    if (!r) return emptyState('🤷', 'המתכון לא נמצא', '', '<a class="btn" href="#/home">לדף הבית</a>');
    if (!isAdmin() && r.status !== 'approved' && r.suggestedBy !== Store.me().id) {
      return emptyState('🔒', 'המתכון עוד לא אושר', 'הוא יופיע בספרייה אחרי אישור.');
    }
    const fs = Scores.familyScore(r.id);
    const st = Scores.cookStats(r.id);
    const rel = Scores.reliability(r);
    const me = Store.me();
    const mine = S().ratings.filter((x) => x.recipeId === r.id && x.memberId === me.id).sort((a, b) => b.date.localeCompare(a.date))[0];
    const statusBanner = {
      suggested: '<p class="note">המתכון הזה הוצע וממתין לאישור.</p>',
      rejected: '<p class="note note-warn">המתכון לא אושר.</p>',
      review: '<p class="note note-warn">המתכון הועבר לבדיקה אחרי שנכשל פעמיים. הוא לא מוצג בספרייה.</p>',
    }[r.status] || '';

    return `
      <div class="recipe-hero">
        ${recipeImage(r, 'big')}
        <a class="circle-btn back-float" href="#/home" aria-label="חזרה">${icon('chevronRight')}</a>
        ${favBtn(r)}
      </div>
      ${statusBanner}
      <div class="recipe-head">
        <div class="recipe-stickers">${(r.categories || []).map((c, i) => Brand.sticker(CATS[c], CAT_COLOR[c] || 'yellow', '', '0')).join('')}
          ${fs && fs.avg >= 2.85 ? Brand.sticker('אין שאריות!', 'pink', 'pill', '0') : ''}
          ${r.difficulty === 1 ? Brand.sticker('קטן עליך!', 'lime', 'pill', '0') : ''}</div>
        <h1>${h(r.title)}</h1>
        <div class="meta">${scoreChip(fs)}
          <span class="chip">${icon('clock')} ${r.time ? r.time + ' דק׳' : 'זמן לא ידוע'}</span>
          <span class="chip">קושי: ${DIFF[r.difficulty] || '?'}</span>
          ${r.servings ? `<span class="chip">${icon('users')} ${r.servings} מנות</span>` : ''}</div>
      </div>

      <section class="allergy-box" aria-label="אלרגנים">
        <h2>${icon('shield')} אלרגנים</h2>
        <div class="tags tags-big">${allergenTags(r, 'long')}</div>
        ${allergenWhy(r)}
        <p class="disclaimer">הסימון מבוסס על הרכיבים במתכון בלבד. בדקו את התווית על האריזה.</p>
      </section>

      <div class="stats">
        <div class="stat"><div class="stat-label">ציון משפחתי</div><div class="stat-val">${fs ? `${icon('starFill', 'ic-star')} ${stars5(fs.avg)}` : 'חדש'}</div>
          <div class="muted">${fs ? `${fs.count} דירוגים מ-${Scores.LAST_N} הבישולים האחרונים` : 'עוד אין דירוגים'}</div></div>
        <div class="stat"><div class="stat-label">הצלחה בבישול</div><div class="stat-val">${st.total ? `${Math.round((st.ok / st.total) * 100)}%` : '—'}</div>
          <div class="muted">${!st.total ? 'עוד לא בושל' : st.total === 1 ? (st.ok ? 'הצליח בפעם היחידה שבושל' : 'לא הצליח בפעם היחידה שבושל') : `הצליח ${st.ok} מתוך ${st.total} פעמים`}</div></div>
        <div class="stat"><div class="stat-label">אמינות (הערכה)</div><div class="stat-val">${relChip(rel)}</div>
          <div class="muted">${h(rel.reasons.slice(0, 3).join(' · '))}</div></div>
        ${mine ? `<div class="stat"><div class="stat-label">הדירוג שלך</div><div class="stat-val">${RATE[mine.value].emoji}</div><div class="muted">${RATE[mine.value].label}</div></div>` : ''}
      </div>

      ${familyFeedback(r)}

      ${(r.notes || []).length ? `<section class="card notes"><h2>${icon('bulb')} הערות מהבישולים הקודמים</h2>${r.notes.map((n) => `<p>${h(n.text)} <span class="muted">(${fmtDate(n.date)})</span></p>`).join('')}</section>` : ''}

      <div class="two-col">
        <section class="card"><h2>רכיבים</h2>
          ${(r.ingredients || []).length ? `<ul class="ing-list">${r.ingredients.map((i) => {
            const m = ingMark(i.name);
            return `<li class="${m.cls}"><span class="qty">${h(i.qty) || '<span class="missing">כמות?</span>'}</span> <span>${h(i.name)}${m.html}</span></li>`;
          }).join('')}</ul>` : '<p class="missing">אין רכיבים</p>'}
        </section>
        <section class="card"><h2>שלבים</h2>
          ${(r.steps || []).length ? `<ol class="step-list">${r.steps.map((s) => `<li><span>${h(s.text)}${s.timer ? ` <span class="chip">${icon('clock')} ${s.timer} דק׳</span>` : ''}${s.cue ? `<span class="cue-small">${icon('bulb')} ${h(s.cue)}</span>` : ''}</span></li>`).join('')}</ol>` : '<p class="missing">אין שלבים</p>'}
        </section>
      </div>

      ${r.sourceUrl ? `<p><a href="${h(r.sourceUrl)}" target="_blank" rel="noopener">${icon('link')} למקור המתכון</a></p>` : ''}
      ${isAdmin() ? `<div class="admin-bar">
        <a class="btn btn-ghost" href="#/edit/${r.id}">${icon('pencil')} עריכה</a>
        ${r.status === 'approved' ? `<button class="btn btn-ghost" data-act="set-status" data-id="${r.id}" data-status="review">${icon('search')} העבר לבדיקה</button>` : ''}
        ${r.status === 'review' ? `<button class="btn btn-ghost" data-act="set-status" data-id="${r.id}" data-status="approved">${icon('check')} החזר לספרייה</button>` : ''}
      </div>` : ''}

      <div class="actions-sticky">
        <button class="btn btn-primary btn-big" data-act="cook-one" data-id="${r.id}" ${r.status === 'approved' ? '' : 'disabled'}>${icon('chef')} התחל לבשל</button>
        <a class="btn btn-ghost btn-big" href="#/meal/new?add=${r.id}">${icon('plus')} לארוחה</a>
      </div>`;
  }

  // ---------- הבישול שלי: ארוחות בתהליך + בניית ארוחה ----------
  /**
   * Hero של מסך פנימי – בדיוק במבנה של Hero הבית: מקצה לקצה, לוגו ותמונת פרופיל למעלה,
   * כותרת ענקית ב-Karantina עם שורה שנייה בקונטור, מדבקה קטנה מעל ומדבקת "צורה" בתוך הכותרת.
   * tone: green | pink | mint. shape: burst | scallop | bubble | heart
   */
  function pageHero({ tone, line1, line2 = '', pill = '', burst = '' }) {
    const me = Store.me();
    return `<section class="hero-header hh-page ph-tone-${tone}">
      <div class="hh-top">
        <a class="hh-logo" href="#/home" aria-label="Levy Bites – לדף הבית">${Brand.logo('mark')}</a>
        <a class="hh-avatar" href="#/family" aria-label="המשפחה והחלפת משתמש">${Brand.avatar(me, 'md')}</a>
      </div>
      <div class="hh-text">
        ${pill}
        <h1>${h(line1)}${line2 ? `<br><span class="hh-out">${h(line2)}</span>` : ''}${burst ? `<span class="hh-burst" aria-hidden="true">${burst}<span class="spk"></span></span>` : ''}</h1>
      </div>
    </section>`;
  }

  function viewMealNew(params) {
    if (!ui.mealDraft || params.add) {
      ui.mealDraft = ui.mealDraft || { type: 'weekday', picks: {} };
      if (params.add) {
        const r = Store.recipe(params.add);
        if (r) {
          const t = MEAL_TYPES[ui.mealDraft.type];
          const slot = [...t.slots, ...t.optional].find((s) => (r.categories || []).includes(s))
            || (r.categories || []).find((c) => CATS[c]);
          if (slot) ui.mealDraft.picks[slot] = r.id;
        }
        history.replaceState(null, '', '#/meal/new');
      }
    }
    const D = ui.mealDraft;
    const T = MEAL_TYPES[D.type];
    const keys = Store.familyAllergies();
    const slots = [...T.slots, ...T.optional];
    Object.keys(D.picks).forEach((k) => { if (!slots.includes(k)) slots.push(k); });
    const cooking = S().meals.filter((m) => m.status === 'cooking');

    // מתאים לכולן – אותו כלל בדיוק כמו בעמוד הבית: בלי "מכיל", ו"לא ברור" רק אם ביקשו להציג
    const fitsAll = (r) => {
      const st = Allergens.safetyFor(r, keys);
      return st === 'none' || (st === 'unclear' && ui.lib.showUnclear);
    };
    const slotHtml = slots.map((slot) => {
      const options = S().recipes.filter((r) => r.status === 'approved' && (r.categories || []).includes(slot));
      const visible = options.filter((r) => !ui.lib.safeOnly || !keys.length || fitsAll(r) || D.picks[slot] === r.id);
      const picked = D.picks[slot] ? Store.recipe(D.picks[slot]) : null;
      // בורר חזותי: כרטיס קטן לכל מנה (תמונה, שם, סימון אלרגנים). לחיצה בוחרת, לחיצה נוספת מבטלת.
      return `<section class="slot ${picked ? 'slot-on' : ''}" aria-label="${CATS[slot]}">
        <div class="slot-head">
          <span class="slot-ic" aria-hidden="true">${catImg(slot)}</span>
          <h3 class="slot-label">${CATS[slot]}${T.optional.includes(slot) ? ' <span class="muted">(לא חובה)</span>' : ''}</h3>
          ${picked ? `<span class="slot-picked">${icon('check')} ${h(picked.title)}</span>` : ''}
        </div>
        ${visible.length ? `<div class="pick-row" role="group" aria-label="בחירת ${CATS[slot]}">
          ${visible.map((r) => {
            const on = D.picks[slot] === r.id;
            return `<button type="button" class="pick ${on ? 'on' : ''}" data-act="meal-pick" data-slot="${slot}" data-id="${r.id}" aria-pressed="${on}">
              <span class="pick-img">${recipeImage(r)}${on ? `<span class="pick-check" aria-hidden="true">${icon('check')}</span>` : ''}</span>
              <span class="pick-name">${h(r.title)}</span>
              <span class="tags tags-mini">${allergenTags(r)}</span>
            </button>`;
          }).join('')}
        </div>` : `<p class="muted slot-empty">${options.length ? 'אין כאן מנות שמתאימות לכולן' : 'אין עדיין מתכונים בקטגוריה הזו'}</p>`}
      </section>`;
    }).join('');

    const count = Object.values(D.picks).filter(Boolean).length;
    return `
      ${pageHero({ tone: 'green', line1: 'הבישול', line2: 'שלי', pill: Brand.sticker(`${S().recipes.filter((r) => r.status === 'approved').length} מתכונים לבחירה`, 'lime', 'pill', '0'), burst: Brand.sticker('הסיר מחכה!', 'pink', 'ticket', '0') })}
      ${cooking.length ? `<div class="notices">${cooking.map((m) => `<a class="notice notice-cook" href="#/cook/${m.id}">${icon('flame')}<div><b>להמשיך לבשל</b><span>${dishNames(m)}</span></div>${icon('chevronLeft')}</a>`).join('')}</div>` : ''}
      <h2>בונים ארוחה</h2>
      <div class="seg" role="group" aria-label="סוג ארוחה">
        ${Object.entries(MEAL_TYPES).map(([k, v]) => `<button class="seg-btn ${D.type === k ? 'on' : ''}" data-act="meal-type" data-type="${k}">${v.label}</button>`).join('')}
      </div>
      ${keys.length ? `<label class="switch"><input type="checkbox" data-change="lib-safe" ${ui.lib.safeOnly ? 'checked' : ''}><span>${icon('shield')} מתאים לכולן <span class="muted">(בלי ${h(keys.map((k) => Allergens.label(k)).join(' ו'))})</span></span></label>` : ''}
      <div class="slots">${slotHtml}</div>
      <div class="actions-sticky">
        <button class="btn btn-primary btn-big" data-act="meal-start" ${count ? '' : 'disabled'}>${icon('chef')} התחל לבשל (${count === 1 ? 'מנה אחת' : count + ' מנות'})</button>
      </div>`;
  }

  function createMeal(recipeIds) {
    const meal = {
      id: Store.uid(), date: new Date().toISOString(), cookId: Store.me().id, status: 'cooking', pos: 0,
      dishes: recipeIds.map((recipeId) => ({ recipeId, ok: null, failReason: null, failNote: '' })),
    };
    Store.addMeal(meal);
    return meal;
  }

  // ---------- בישול מודרך ----------
  function cookSequence(meal) {
    const seq = [{ kind: 'intro' }];
    meal.dishes.forEach((d, di) => {
      const r = Store.recipe(d.recipeId);
      (r ? r.steps : []).forEach((s, si) => seq.push({ kind: 'step', di, si }));
    });
    return seq;
  }

  function viewCook([id]) {
    const meal = Store.meal(id);
    if (!meal) return emptyState('🤷', 'הארוחה לא נמצאה', '', '<a class="btn" href="#/home">לדף הבית</a>');
    if (meal.status === 'done') { setTimeout(() => go(`#/share/${id}`)); return ''; }
    const seq = cookSequence(meal);
    const pos = Math.min(meal.pos || 0, seq.length - 1);
    const cur = seq[pos];
    const isLast = pos === seq.length - 1;

    let main;
    let aside = '';
    let counter;
    let stepper = '';
    if (cur.kind === 'intro') {
      counter = 'לפני שמתחילים';
      main = `<div class="cook-step">
        <h2 class="cook-text">מוציאים הכל למשטח</h2>
        ${meal.dishes.map((d) => {
          const r = Store.recipe(d.recipeId);
          if (!r) return '';
          return `<div class="intro-dish"><div class="intro-head">${recipeImage(r, 'thumb')}<h3>${h(r.title)}</h3></div>
            <div class="tags">${allergenTags(r, 'long')}</div>
            <ul class="check-list">${r.ingredients.map((i) => { const m = ingMark(i.name); return `<li class="${m.cls}"><label><input type="checkbox"> <span><b>${h(i.qty)}</b> ${h(i.name)}${m.html}</span></label></li>`; }).join('')}</ul></div>`;
        }).join('')}
        <div class="tip">${icon('bulb', 'tip-ic')}<div><b>חשוב לדעת</b><p>הסימון מבוסס על הרכיבים במתכון בלבד. בדקו את התווית על האריזה.</p></div></div>
      </div>`;
    } else {
      const d = meal.dishes[cur.di];
      const r = Store.recipe(d.recipeId);
      const step = r.steps[cur.si];
      const ings = stepIngredients(r, step);
      const timerLabel = `${r.title} – שלב ${cur.si + 1}`;
      const temp = (step.text.match(/(\d{2,3})\s*מעלות/) || [])[1];
      counter = `שלב ${cur.si + 1} מתוך ${r.steps.length}`;
      const firstOfDish = seq.findIndex((x) => x.kind === 'step' && x.di === cur.di);
      stepper = `<ol class="stepper" aria-label="התקדמות">${r.steps.map((s, k) => `
        <li class="${k === cur.si ? 'cur' : k < cur.si ? 'past' : ''}"><button data-act="cook-goto" data-id="${meal.id}" data-pos="${firstOfDish + k}" aria-label="שלב ${k + 1}">${k < cur.si ? icon('check') : k + 1}</button></li>`).join('')}</ol>`;
      main = `<div class="cook-step">
        ${meal.dishes.length > 1 ? `<div class="cook-kicker">${h(r.title)}</div>` : ''}
        <h2 class="cook-text">${h(step.text)}</h2>
        ${temp ? `<div class="temp">${icon('thermo', 'temp-ic')}<span>${temp}°C</span></div>` : ''}
        ${ings.length ? `<div class="step-ings">${ings.map((i) => { const m = ingMark(i.name); return `<span class="ing-chip ${m.cls}"><b>${h(i.qty)}</b> ${h(i.name)}${m.html}</span>`; }).join('')}</div>` : ''}
        ${step.timer ? `<button class="btn-timer" data-act="timer-start" data-label="${h(timerLabel)}" data-min="${step.timer}">${icon('clock')}<span><b>${step.timer} דקות</b><small>הפעלת טיימר</small></span></button>` : ''}
        ${step.cue ? `<div class="tip">${icon('bulb', 'tip-ic')}<div><b>טיפ קטן</b><p>${h(step.cue)}</p></div></div>` : ''}
        ${Brand.cookCheer(cur.si, r.steps.length)}
      </div>`;
      aside = `<details class="drawer" data-drawer>
        <summary>${icon('book')} רכיבים – ${h(r.title)}</summary>
        <ul class="ing-list">${r.ingredients.map((i) => { const m = ingMark(i.name); return `<li class="${m.cls}"><span class="qty">${h(i.qty)}</span> <span>${h(i.name)}${m.html}</span></li>`; }).join('')}</ul>
      </details>`;
    }

    const dishTabs = meal.dishes.length > 1 ? `<div class="dish-tabs">${meal.dishes.map((d, di) => {
      const first = seq.findIndex((x) => x.kind === 'step' && x.di === di);
      return `<button class="pill ${cur.di === di ? 'on' : ''}" data-act="cook-goto" data-id="${meal.id}" data-pos="${first}" ${first < 0 ? 'disabled' : ''}>${h(recipeTitle(d.recipeId))}</button>`;
    }).join('')}</div>` : '';

    return `<div class="cook">
      <div class="cook-top">
        <a class="icon-btn" href="#/home" aria-label="יציאה (הבישול נשמר)">${icon('x')}</a>
        <div class="cook-count">${counter}</div>
        <span class="cook-top-spacer"></span>
      </div>
      ${dishTabs}
      ${stepper}
      <div class="cook-grid">${aside ? `<aside>${aside}</aside>` : ''}<div class="cook-main ${aside ? '' : 'full'}">${main}</div></div>
      <div class="cook-nav">
        ${isLast ? `<a class="btn btn-primary btn-big" href="#/finish/${meal.id}">${icon('check')} סיימתי לבשל</a>`
          : `<button class="btn btn-primary btn-big" data-act="cook-move" data-id="${meal.id}" data-d="1">${pos === 0 ? 'מתחילים' : 'הבא'} ${icon('chevronLeft')}</button>`}
        <button class="btn btn-ghost btn-big" data-act="cook-move" data-id="${meal.id}" data-d="-1" ${pos === 0 ? 'disabled' : ''}>${icon('chevronRight')} קודם</button>
      </div>
    </div>`;
  }

  function afterCook() {
    keepAwake();
    const onVis = () => { if (document.visibilityState === 'visible') keepAwake(); };
    document.addEventListener('visibilitychange', onVis);
    const d = $('[data-drawer]');
    if (d && window.matchMedia('(min-width: 900px)').matches) d.open = true;
    cleanup.push(() => { document.removeEventListener('visibilitychange', onVis); releaseAwake(); });
  }

  // ---------- סיום בישול ----------
  function viewFinish([id]) {
    const meal = Store.meal(id);
    if (!meal) return emptyState('🤷', 'הארוחה לא נמצאה', '');
    if (!ui.finish || ui.finish.mealId !== id) {
      ui.finish = { mealId: id, res: meal.dishes.map((d) => ({ ok: d.ok, reason: d.failReason, note: d.failNote || '' })) };
    }
    const F = ui.finish;
    const allAnswered = F.res.every((x) => x.ok === true || (x.ok === false && x.reason));
    return `
      ${celebrate('הארוחה הסתיימה!', 'כל הכבוד! איך יצא לך?', 'shira-cheer')}
      ${meal.dishes.map((d, i) => {
        const x = F.res[i];
        const r = Store.recipe(d.recipeId);
        return `<div class="card finish-dish">
          <div class="dish-head">${recipeImage(r, 'thumb')}<div><h2>${h(recipeTitle(d.recipeId))}</h2><p class="muted">יצא כמו שהיה אמור?</p></div></div>
          <div class="yesno">
            <button class="choice ${x.ok === true ? 'on' : ''}" data-act="fin-ok" data-i="${i}" data-v="1"><span class="choice-emoji">👍</span>כן, הצליח</button>
            <button class="choice ${x.ok === false ? 'on choice-no' : ''}" data-act="fin-ok" data-i="${i}" data-v="0"><span class="choice-emoji">👎</span>לא ממש</button>
          </div>
          ${x.ok === false ? `<p class="q">מה השתבש?</p><div class="chips-row">${Object.entries(FAIL).map(([k, v]) => `<button class="pill ${x.reason === k ? 'on' : ''}" data-act="fin-reason" data-i="${i}" data-k="${k}">${v.label}</button>`).join('')}</div>
            ${x.reason === 'other' ? `<input class="input" placeholder="מה קרה? (לא חובה)" value="${h(x.note)}" data-input="fin-note" data-i="${i}">` : ''}
            ${x.reason && FAIL[x.reason].fix ? `<div class="tip">${icon('bulb', 'tip-ic')}<div><b>לפעם הבאה</b><p>${FAIL[x.reason].fix}</p></div></div>` : ''}` : ''}
        </div>`;
      }).join('')}
      <div class="actions-sticky">
        <button class="btn btn-primary btn-big" data-act="fin-save" data-id="${id}" ${allAnswered ? '' : 'disabled'}>שמירה ושליחה לדירוג</button>
        <a class="btn btn-ghost btn-big" href="#/cook/${id}">${icon('chevronRight')} חזרה</a>
      </div>`;
  }

  function saveFinish(id) {
    const meal = Store.meal(id);
    const F = ui.finish;
    meal.status = 'done';
    meal.date = new Date().toISOString();
    const movedToReview = [];
    meal.dishes.forEach((d, i) => {
      const x = F.res[i];
      d.ok = x.ok;
      d.failReason = x.ok ? null : x.reason;
      d.failNote = x.ok ? '' : x.note;
    });
    Store.save();
    meal.dishes.forEach((d) => {
      if (d.ok !== false) return;
      const r = Store.recipe(d.recipeId);
      if (!r) return;
      const f = FAIL[d.failReason];
      const text = `נכשל: ${f.label}${d.failNote ? ` (${d.failNote})` : ''}.${f.fix ? ` לפעם הבאה: ${f.fix}` : ''}`;
      r.notes = [...(r.notes || []), { date: meal.date, text }];
      if (Scores.cookStats(r.id).fail >= 2 && r.status === 'approved') {
        r.status = 'review';
        movedToReview.push(r.title);
      }
    });
    S().timers = [];
    Store.save();
    ui.finish = null;
    releaseAwake();
    if (movedToReview.length) toast(`${movedToReview.join(', ')} נכשל פעמיים והועבר לבדיקה`);
    go(`#/share/${id}`);
  }

  // ---------- שליחה לדירוג ----------
  function rateMessage(meal) {
    const names = meal.dishes.map((d) => recipeTitle(d.recipeId)).join(' + ');
    return `🍽️ ${names} – מה חשבתם?\nכל אחד מדרג מהמכשיר שלו, לוקח 10 שניות:\n${baseUrl()}#/rate/${meal.id}`;
  }

  function viewShare([id]) {
    const meal = Store.meal(id);
    if (!meal) return emptyState('🤷', 'הארוחה לא נמצאה', '');
    return `${celebrate('הארוחה נשמרה!', 'עכשיו שולחים לקבוצה כדי שכולם ידרגו', 'liraz-cookies')}
      <div class="stack">
        <button class="btn btn-wa btn-big" data-act="wa-rate" data-id="${id}">שליחה לקבוצת הוואטסאפ</button>
        <a class="btn btn-primary btn-big" href="#/rate/${id}">${icon('star')} לדרג בעצמי</a>
        <a class="btn btn-ghost" href="#/home">לדף הבית</a>
        ${LOCAL_NOTE}
      </div>`;
  }

  // ---------- דירוג ----------
  function viewRate([id]) {
    const meal = Store.meal(id);
    if (!meal) return emptyState('🤷', 'הארוחה לא נמצאה', '', '<a class="btn" href="#/home">לדף הבית</a>');
    const me = Store.me();
    const kid = me.kidMode;
    const mine = (rid) => S().ratings.find((r) => r.mealId === id && r.recipeId === rid && r.memberId === me.id);
    const allDone = meal.dishes.every((d) => mine(d.recipeId));

    if (ui.rateSent === id) {
      return `${celebrate('תודה!', 'הדירוג נשמר והציון המשפחתי עודכן', 'shira-heart')}
        <div class="stack"><a class="btn btn-primary btn-big" href="#/home">לדף הבית</a>
        <button class="btn btn-ghost" data-act="rate-edit">לשנות את הדירוג</button></div>`;
    }

    return `
      ${celebrate('הארוחה הסתיימה!', kid ? 'מה חשבת?' : 'איך היה?')}
      <p class="center-text muted">${fmtDate(meal.date)} · כל אחד רואה רק את הדירוג שלו</p>
      ${meal.dishes.map((d) => {
        const r = Store.recipe(d.recipeId);
        const m = mine(d.recipeId);
        return `<div class="rate-dish ${kid ? 'kid' : ''}">
          ${recipeImage(r, meal.dishes.length > 1 ? 'rate-img small' : 'rate-img')}
          ${meal.dishes.length > 1 || !r ? `<h2>${h(recipeTitle(d.recipeId))}</h2>` : `<h2>${h(r.title)}</h2>`}
          <div class="rate-btns">${[3, 2, 1].map((v) => `
            <button class="rate-btn ${m && m.value === v ? 'on' : ''}" data-act="rate" data-meal="${id}" data-recipe="${d.recipeId}" data-v="${v}" aria-label="${RATE[v].label}" aria-pressed="${!!(m && m.value === v)}">
              <span class="rate-emoji">${RATE[v].emoji}</span>${kid ? '' : `<span class="rate-label">${RATE[v].label}</span>`}</button>`).join('')}
          </div>
          ${m && !kid && m.value < 3 ? `<div class="chips-row reasons">${RATE_REASONS.map((x) => `<button class="pill pill-small ${m.reasons.includes(x) ? 'on' : ''}" data-act="rate-reason" data-meal="${id}" data-recipe="${d.recipeId}" data-reason="${h(x)}">${x}</button>`).join('')}</div>` : ''}
          ${m && !kid ? `<label class="note-input">${icon('pencil')}<input placeholder="הוסיפו הערה (אופציונלי)" value="${h(m.note || '')}" data-input="rate-note" data-meal="${id}" data-recipe="${d.recipeId}"></label>` : ''}
        </div>`;
      }).join('')}
      <div class="actions-sticky">
        <button class="btn btn-primary btn-big" data-act="rate-send" data-id="${id}" ${allDone ? '' : 'disabled'}>שלח דירוג</button>
      </div>`;
  }

  // ---------- הדירוגים ----------
  function viewRatings() {
    const me = Store.me();
    const pending = pendingRatingsFor(me);
    const myRatings = S().ratings.filter((r) => r.memberId === me.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15);
    let html = pageHero({ tone: 'pink', line1: 'הדירוגים', line2: 'שלנו', pill: Brand.sticker(pending.length ? `${pending.length} ${pending.length === 1 ? 'מחכה' : 'מחכים'} לדירוג` : `${S().ratings.filter((r) => r.memberId === me.id).length} דירוגים שלך`, 'navy', 'pill', '0'), burst: Brand.sticker('כל ביס נחשב!', 'yellow', 'circle', '0') });

    html += `<h2>מחכה לדירוג שלך</h2>`;
    html += pending.length ? pending.map((m) => {
      const r = Store.recipe(m.dishes[0].recipeId);
      return `<a class="list-card" href="#/rate/${m.id}">${recipeImage(r, 'thumb')}<div><b>${dishNames(m)}</b><span class="muted">${fmtDate(m.date)}</span></div><span class="btn btn-primary btn-small">לדרג</span></a>`;
    }).join('') : `<div class="all-rated">${Brand.mascot('shira-heart', 'sm')}<div><b>הכל מדורג!</b><span>אין כרגע ארוחות שמחכות לדירוג שלך.</span></div></div>`;

    if (isAdmin()) {
      const recent = S().meals.filter((m) => m.status === 'done' && daysAgo(m.date) <= 3);
      const notRated = recent.map((m) => {
        const raters = new Set(S().ratings.filter((r) => r.mealId === m.id).map((r) => r.memberId));
        return { m, missing: S().members.filter((x) => !raters.has(x.id)) };
      }).filter((x) => x.missing.length);
      if (notRated.length) {
        html += `<h2>מי עוד לא דירג</h2>${notRated.map(({ m, missing }) => `
          <div class="list-card">${recipeImage(Store.recipe(m.dishes[0].recipeId), 'thumb')}<div><b>${dishNames(m)}</b>
          <span class="muted">${missing.map((x) => h(x.name)).join(', ')}</span></div>
          <button class="btn btn-wa btn-small" data-act="wa-remind" data-id="${m.id}">תזכורת</button></div>`).join('')}`;
      }
    }

    html += `<h2>הדירוגים שלי</h2>`;
    html += myRatings.length ? myRatings.map((x) => {
      const r = Store.recipe(x.recipeId);
      return `<a class="list-card" href="#/rate/${x.mealId}">${recipeImage(r, 'thumb')}<div><b>${h(recipeTitle(x.recipeId))}</b><span class="muted">${fmtDate(x.date)}</span></div><span class="big-emoji">${RATE[x.value].emoji}</span></a>`;
    }).join('') : '<p class="muted">עוד לא דירגת.</p>';
    return html;
  }

  // ---------- הצעת מתכון ----------
  function viewSuggest(params) {
    const me = Store.me();
    const mineList = S().recipes.filter((r) => r.suggestedBy === me.id && ['suggested', 'rejected', 'approved'].includes(r.status) && r.source !== 'seed')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const done = params.done ? Store.recipe(params.done) : null;
    const statusLabel = { suggested: `${icon('clock')} ממתין לאישור`, approved: `${icon('check')} אושר ונכנס לספרייה`, rejected: `${icon('x')} לא אושר` };

    let top;
    if (done) {
      const miss = RecipeParser.missingInfo(done);
      top = `${celebrate('ההצעה נשלחה!', `"${h(done.title)}" מחכה לאישור`, 'aya-kiss')}
        <div class="card"><p>זיהינו ${done.ingredients.length} רכיבים ו-${done.steps.length} שלבים.</p>
        <div class="tags">${allergenTags(done)}</div>
        ${miss.length ? `<p class="note">חסר: ${miss.map(h).join(' · ')} – המבשלת תשלים.</p>` : ''}
        <a class="btn btn-ghost" href="#/suggest">להציע עוד מתכון</a></div>`;
    } else {
      top = `<form class="card form" data-form="suggest">
        <label>שם המתכון<input class="input" name="title" required placeholder="למשל: פסטה ברוטב עגבניות"></label>
        <label>קטגוריה<select name="cat">${Object.entries(CATS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
        <label>קישור (אינסטגרם, טיקטוק, אתר)<input class="input" name="url" type="url" inputmode="url" placeholder="https://..."></label>
        <label>טקסט המתכון (אם יש)<textarea class="input" name="raw" rows="8" placeholder="מדביקים כאן את המצרכים ואופן ההכנה"></textarea></label>
        <p class="hint">אפשר רק קישור. המבשלת תשלים כמויות והוראות לפני שהמתכון נכנס לספרייה.</p>
        <button class="btn btn-primary btn-big" type="submit">שליחת ההצעה</button>
      </form>`;
    }
    return `<a class="back" href="#/home">${icon('chevronRight')} חזרה</a><h1 class="page-title">הצעת מתכון</h1>${top}
      ${mineList.length ? `<section><h2>ההצעות שלי</h2>${mineList.map((r) => `
        <div class="list-card">${recipeImage(r, 'thumb')}<div><b>${h(r.title)}</b><span class="muted">${statusLabel[r.status] || ''}</span></div></div>`).join('')}</section>` : ''}`;
  }

  function submitSuggest(form) {
    const fd = new FormData(form);
    const raw = String(fd.get('raw') || '').trim();
    const url = String(fd.get('url') || '').trim();
    if (!raw && !url) { toast('צריך להדביק קישור או טקסט'); return; }
    const parsed = RecipeParser.parse(raw);
    const r = {
      id: Store.uid(), title: String(fd.get('title')).trim(), categories: [fd.get('cat')],
      time: 0, difficulty: 2, servings: 0, source: url ? 'link' : 'family', sourceUrl: url, rawText: raw,
      ingredients: parsed.ingredients, steps: parsed.steps, status: 'suggested',
      ingredientsConfirmed: false, suggestedBy: Store.me().id, createdAt: new Date().toISOString(), notes: [], proven: false,
    };
    Store.upsertRecipe(r);
    go(`#/suggest?done=${r.id}`);
  }

  // ---------- המלצות המשפחה (מנהלת) ----------
  function viewSuggestions() {
    const list = S().recipes.filter((r) => r.status === 'suggested' || r.status === 'rejected')
      .sort((a, b) => (a.status === b.status ? b.createdAt.localeCompare(a.createdAt) : a.status === 'suggested' ? -1 : 1));
    return `<a class="back" href="#/home">${icon('chevronRight')} חזרה</a>
      <div class="page-head"><h1 class="page-title">המלצות המשפחה</h1><a class="btn btn-ghost btn-small" href="#/suggest">${icon('plus')} הצעה</a></div>
      <p class="muted">מתכונים שהוצעו לא מופיעים בספרייה עד שתאשרי אותם.</p>
      ${list.length ? list.map((r) => {
        const miss = RecipeParser.missingInfo(r);
        return `<a class="list-card" href="#/edit/${r.id}">${recipeImage(r, 'thumb')}
          <div><b>${h(r.title)}</b> ${r.status === 'rejected' ? `<span class="chip">${icon('x')} לא אושר</span>` : `<span class="chip chip-new">${icon('clock')} ממתין</span>`}
          <span class="muted">הציע/ה: ${h((Store.member(r.suggestedBy) || {}).name || '?')} · ${fmtDate(r.createdAt)}</span>
          <div class="tags tags-mini">${allergenTags(r)}</div>
          ${miss.length ? `<span class="missing">חסר: ${miss.map(h).join(' · ')}</span>` : ''}</div>${icon('chevronLeft')}</a>`;
      }).join('') : emptyState('📭', 'אין הצעות חדשות', 'כשמישהו במשפחה יציע מתכון, הוא יופיע כאן.')}`;
  }

  // ---------- עורך מתכון (מנהלת) ----------
  function blankRecipe() {
    return {
      id: Store.uid(), title: '', categories: ['main'], time: 30, difficulty: 1, servings: 4, source: 'family', sourceUrl: '',
      rawText: '', image: '', ingredients: [{ qty: '', name: '' }], steps: [{ text: '', timer: 0, cue: '' }], status: 'approved',
      ingredientsConfirmed: true, suggestedBy: Store.me().id, createdAt: new Date().toISOString(), notes: [], proven: false,
    };
  }

  function viewEdit([id]) {
    if (!ui.editDraft || ui.editDraft._for !== id) {
      const base = id === 'new' ? blankRecipe() : Store.recipe(id);
      if (!base) return emptyState('🤷', 'המתכון לא נמצא', '');
      ui.editDraft = { ...JSON.parse(JSON.stringify(base)), _for: id, _confirm: false };
    }
    const r = ui.editDraft;
    const isSuggestion = r.status === 'suggested' || r.status === 'rejected';
    return `
      <a class="back" href="${isSuggestion ? '#/suggestions' : id === 'new' ? '#/home' : '#/recipe/' + r.id}">${icon('chevronRight')} חזרה</a>
      <h1 class="page-title">${id === 'new' ? 'מתכון חדש' : isSuggestion ? 'בדיקת הצעה' : 'עריכת מתכון'}</h1>
      ${isSuggestion ? `<p class="note">הציע/ה: ${h((Store.member(r.suggestedBy) || {}).name || '?')}. בדקי את הרכיבים, השלימי כמויות ושלבים, ואז אשרי.</p>` : ''}
      <div class="edit-grid">
        <div class="card form" id="edit-form">
          <div class="photo-field">
            ${recipeImage(r, 'photo-preview')}
            <div class="photo-actions">
              <label class="btn btn-ghost btn-small">${icon('camera')} ${r.image ? 'החלפת תמונה' : 'הוספת תמונה'}<input type="file" accept="image/*" data-change="ed-image" hidden></label>
              ${r.image ? '<button class="btn btn-ghost btn-small" data-act="ed-image-del">הסרה</button>' : ''}
            </div>
          </div>
          <label>שם<input class="input" data-f="title" value="${h(r.title)}"></label>
          <fieldset><legend>קטגוריות</legend><div class="chips-row">
            ${Object.entries(CATS).map(([k, v]) => `<label class="pill-check"><input type="checkbox" data-cat="${k}" ${r.categories.includes(k) ? 'checked' : ''}> ${catImg(k, 'cat-img-sm')} ${v}</label>`).join('')}
          </div></fieldset>
          <div class="row3">
            <label>זמן (דק׳)<input class="input" type="number" min="0" data-f="time" value="${r.time || ''}"></label>
            <label>קושי<select data-f="difficulty">${[1, 2, 3].map((d) => `<option value="${d}" ${+r.difficulty === d ? 'selected' : ''}>${DIFF[d]}</option>`).join('')}</select></label>
            <label>מנות<input class="input" type="number" min="0" data-f="servings" value="${r.servings || ''}"></label>
          </div>
          <label>קישור למקור<input class="input" data-f="sourceUrl" value="${h(r.sourceUrl)}" placeholder="https://..."></label>

          <h2>רכיבים</h2>
          <div class="ing-rows">${r.ingredients.map((i, k) => `
            <div class="ing-row" data-ing="${k}">
              <input class="input qty" placeholder="כמות" value="${h(i.qty)}" aria-label="כמות">
              <input class="input name" placeholder="רכיב" value="${h(i.name)}" aria-label="רכיב">
              <button class="icon-btn" data-act="ed-del-ing" data-k="${k}" aria-label="מחיקת רכיב">${icon('x')}</button>
            </div>`).join('')}</div>
          <button class="btn btn-ghost btn-small" data-act="ed-add-ing">${icon('plus')} רכיב</button>

          <h2>שלבים</h2>
          <div class="step-rows">${r.steps.map((s, k) => `
            <div class="step-row" data-step="${k}">
              <div class="step-num">${k + 1}</div>
              <textarea class="input text" rows="2" placeholder="מה עושים בשלב הזה">${h(s.text)}</textarea>
              <div class="row2">
                <label>טיימר (דק׳)<input class="input timer" type="number" min="0" value="${s.timer || ''}"></label>
                <label>טיפ: מה רואים / מריחים<input class="input cue" value="${h(s.cue)}" placeholder="למשל: הבצל זהוב"></label>
              </div>
              <button class="icon-btn" data-act="ed-del-step" data-k="${k}" aria-label="מחיקת שלב">${icon('x')}</button>
            </div>`).join('')}</div>
          <button class="btn btn-ghost btn-small" data-act="ed-add-step">${icon('plus')} שלב</button>
        </div>

        <aside class="edit-side">
          <div class="card" id="edit-preview"></div>
          ${r.rawText ? `<div class="card"><h3>הטקסט שהודבק</h3><pre class="raw">${h(r.rawText)}</pre>
            <button class="btn btn-ghost btn-small" data-act="ed-reparse">↻ לפרק שוב מהטקסט</button></div>` : ''}
          ${r.sourceUrl ? `<p><a href="${h(r.sourceUrl)}" target="_blank" rel="noopener">${icon('link')} לפתוח את המקור</a></p>` : ''}
        </aside>
      </div>

      <div class="actions-sticky">
        ${isSuggestion ? `
          <label class="switch confirm"><input type="checkbox" data-change="ed-confirm" ${r._confirm ? 'checked' : ''}><span>בדקתי את רשימת הרכיבים מול המקור</span></label>
          <button class="btn btn-primary btn-big" data-act="ed-approve">${icon('check')} אישור והעברה לספרייה</button>
          ${r.status === 'suggested' ? '<button class="btn btn-ghost btn-big" data-act="ed-reject">לא מאשרת</button>' : ''}`
          : `<button class="btn btn-primary btn-big" data-act="ed-save">שמירה</button>`}
      </div>`;
  }

  function syncEdit() {
    const r = ui.editDraft;
    const form = $('#edit-form');
    if (!r || !form) return;
    form.querySelectorAll('[data-f]').forEach((el) => {
      const f = el.dataset.f;
      r[f] = ['time', 'servings', 'difficulty'].includes(f) ? Number(el.value) || 0 : el.value.trim();
    });
    r.categories = [...form.querySelectorAll('[data-cat]:checked')].map((el) => el.dataset.cat);
    r.ingredients = [...form.querySelectorAll('[data-ing]')].map((row) => ({ qty: $('.qty', row).value.trim(), name: $('.name', row).value.trim() }));
    r.steps = [...form.querySelectorAll('[data-step]')].map((row) => ({ text: $('.text', row).value.trim(), timer: Number($('.timer', row).value) || 0, cue: $('.cue', row).value.trim() }));
  }

  function renderEditPreview() {
    const el = $('#edit-preview');
    const r = ui.editDraft;
    if (!el || !r) return;
    const clean = { ...r, ingredients: r.ingredients.filter((i) => i.name), ingredientsConfirmed: true };
    const miss = RecipeParser.missingInfo(clean);
    el.innerHTML = `<h3>סימון אלרגנים (מתעדכן אוטומטית)</h3>
      <div class="tags tags-big">${allergenTags(clean, 'long')}</div>${allergenWhy(clean)}
      ${miss.length ? `<p class="missing">${icon('excl')} חסר: ${miss.map(h).join(' · ')}</p>` : `<p class="ok">${icon('check')} המתכון שלם</p>`}`;
  }

  function finalizeDraft() {
    syncEdit();
    const r = ui.editDraft;
    if (!r.title) { toast('חסר שם למתכון'); return null; }
    if (!r.categories.length) { toast('צריך לבחור לפחות קטגוריה אחת'); return null; }
    const out = { ...r };
    delete out._for; delete out._confirm;
    out.ingredients = out.ingredients.filter((i) => i.name);
    out.steps = out.steps.filter((s) => s.text);
    return out;
  }

  // ---------- המשפחה ----------
  function viewFamily() {
    const me = Store.me();
    const admin = isAdmin();
    const fam = S().family;
    const memberTags = (m) => Allergens.KEYS.filter((k) => m.allergies && m.allergies[k]).map((k) => `<span class="tag tag-contains">${allergenIcon('contains')}<span>אלרגיה ל${Allergens.label(k)}</span></span>`).join('');

    const cards = S().members.map((m) => {
      const canEdit = admin || m.id === me.id;
      const link = `${baseUrl()}#/join/${m.token}`;
      return `<details class="card member" data-member="${m.id}" ${m.id === me.id ? 'open' : ''}>
        <summary class="member-head">${Brand.avatar(m, 'md')}
          <div><b>${h(m.name)}</b> ${m.role === 'admin' ? '<span class="chip">מנהלת</span>' : ''} ${m.id === me.id ? '<span class="chip chip-me">זה/זו את/ה</span>' : ''}
          <div class="tags">${memberTags(m) || '<span class="muted">אין אלרגיות</span>'}</div></div></summary>
        ${canEdit ? `<div class="form">
          ${admin ? `<label>שם<input class="input" data-mf="name" value="${h(m.name)}"></label>
          <label>דמות<select data-mf="avatar"><option value="">בלי דמות (אות ראשונה)</option>${Object.entries(Brand.AVATARS).map(([k, v]) => `<option value="${k}" ${m.avatar === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <div class="chips-row">${Allergens.KEYS.map((k) => `<label class="pill-check"><input type="checkbox" data-ma="${k}" ${m.allergies && m.allergies[k] ? 'checked' : ''}> אלרגיה ל${Allergens.label(k)}</label>`).join('')}
            <label class="pill-check"><input type="checkbox" data-mf="kidMode" ${m.kidMode ? 'checked' : ''}> דירוג פשוט (אימוג׳ים בלבד)</label>
            <label class="pill-check"><input type="checkbox" data-mf="role" ${m.role === 'admin' ? 'checked' : ''} ${m.id === me.id ? 'disabled' : ''}> מנהל/ת</label></div>` : ''}
          <label>אוהב/ת<input class="input" data-mf="likes" value="${h(m.likes)}" placeholder="למשל: פסטה, עוף"></label>
          <label>לא אוהב/ת<input class="input" data-mf="dislikes" value="${h(m.dislikes)}" placeholder="למשל: חריף, פטריות"></label>
          <button class="btn btn-primary btn-small" data-act="member-save" data-id="${m.id}">שמירה</button>
        </div>` : `${m.likes ? `<p>אוהב/ת: ${h(m.likes)}</p>` : ''}`}
        ${admin ? `<div class="invite"><span class="muted">קישור כניסה אישי:</span>
          <code dir="ltr">${h(link.slice(0, 40))}…</code>
          <button class="btn btn-ghost btn-small" data-act="copy-link" data-link="${h(link)}">העתקה</button>
          <button class="btn btn-wa btn-small" data-act="wa-invite" data-id="${m.id}">וואטסאפ</button>
          <button class="btn btn-ghost btn-small" data-act="member-newlink" data-id="${m.id}">${icon('refresh')} קישור חדש</button></div>` : ''}
      </details>`;
    }).join('');

    return `${pageHero({ tone: 'mint', line1: 'המשפחה', line2: 'שלנו', burst: Brand.sticker('כולם לשולחן!', 'pink', 'heart', '0') })}
      <div class="family-strip">${Brand.mascot('family-table', 'xl')}<button class="btn btn-ghost btn-small" data-act="logout">${icon('user')} החלפת משתמש</button></div>
      ${cards}
      ${admin ? `<div class="card form">
        <h2>הגדרות</h2>
        <label>קוד משפחתי<input class="input" id="fam-code" value="${h(fam.code)}" dir="ltr"></label>
        <div class="chips-row">
          <button class="btn btn-primary btn-small" data-act="fam-code">שמירת הקוד</button>
          <button class="btn btn-ghost btn-small" data-act="member-add">${icon('plus')} בן/בת משפחה</button>
        </div>
        <h2>גיבוי נתונים</h2>
        <p class="muted">הנתונים שמורים כרגע רק במכשיר הזה. כדאי לגבות מדי פעם.</p>
        <div class="chips-row">
          <button class="btn btn-ghost btn-small" data-act="export">⬇️ הורדת גיבוי</button>
          ${Store.remote ? '' : `<label class="btn btn-ghost btn-small">⬆️ טעינת גיבוי<input type="file" accept="application/json" data-change="import" hidden></label>
          <button class="btn btn-ghost btn-small btn-danger" data-act="reset">איפוס לנתוני הדוגמה</button>`}
        </div>
      </div>` : ''}`;
  }

  // =====================================================================
  //                              ניווט
  // =====================================================================
  const ROUTES = {
    home: { view: viewHome, after: afterHome, nav: 'home', noHeader: true },
    library: { view: viewHome, after: afterHome, nav: 'home', noHeader: true },
    recipe: { view: viewRecipe, nav: 'home', noHeader: true },
    meal: { view: (a, p) => viewMealNew(p), nav: 'meal', noHeader: true },
    cook: { view: viewCook, after: afterCook, bare: true },
    finish: { view: viewFinish, nav: 'meal' },
    share: { view: viewShare, nav: 'meal' },
    rate: { view: viewRate, nav: 'ratings' },
    ratings: { view: viewRatings, nav: 'ratings', noHeader: true },
    suggest: { view: (a, p) => viewSuggest(p), nav: 'home' },
    suggestions: { view: viewSuggestions, admin: true, nav: 'home' },
    edit: { view: viewEdit, after: renderEditPreview, admin: true, nav: 'home' },
    family: { view: viewFamily, nav: 'family', noHeader: true },
  };

  function parseHash() {
    const [path, qs] = location.hash.replace(/^#\/?/, '').split('?');
    const parts = path.split('/').filter(Boolean);
    const params = Object.fromEntries(new URLSearchParams(qs || ''));
    return { name: parts[0] || 'home', args: parts.slice(1), params };
  }

  function navHtml(active) {
    const me = Store.me();
    const homeBadge = isAdmin() ? S().recipes.filter((r) => r.status === 'suggested').length : 0;
    const rateBadge = pendingRatingsFor(me).length;
    const items = [
      ['home', '#/home', 'home', 'בית', homeBadge],
      ['meal', '#/meal/new', 'chef', 'הבישול שלי'],
      ['ratings', '#/ratings', 'star', 'הדירוגים', rateBadge],
      ['family', '#/family', 'users', 'המשפחה'],
    ];
    return items.map(([k, href, ic, label, badge]) => `
      <a href="${href}" class="${active === k ? 'on' : ''}" ${active === k ? 'aria-current="page"' : ''}>
        <span class="nav-icon">${icon(ic)}${badge ? `<span class="badge">${badge}</span>` : ''}</span><span>${label}</span></a>`).join('');
  }

  function render() {
    cleanup.forEach((fn) => fn());
    cleanup = [];
    const { name, args, params } = parseHash();
    const app = $('#app');

    if (name === 'join') {
      $('#nav').hidden = true;
      $('#header').hidden = true;
      app.innerHTML = `<div class="login"><p class="sub">נכנסים…</p></div>`;
      handleJoin(args[0]).then((ok) => {
        if (ok || parseHash().name !== 'join') return;
        app.innerHTML = `<div class="login">${emptyState('🔒', 'הקישור לא תקף', 'אולי הוא הוחלף בקישור חדש, או שאין חיבור לאינטרנט. בקשו מהמנהלת קישור עדכני, או היכנסו עם הקוד המשפחתי.', '<a class="btn btn-primary" href="#/login">כניסה עם קוד</a>')}</div>`;
      });
      return;
    }

    const me = Store.me();
    if (!me) {
      if (name !== 'login') { location.replace('#/login'); return; }
      $('#nav').hidden = true;
      $('#header').hidden = true;
      document.body.className = ui.loginOk ? 'page-login' : 'page-login login-dark';
      app.innerHTML = viewLogin();
      const loginKey = `login/${ui.loginOk}`;
      if (loginKey !== motion.screen) animateIn(app, 'screen-enter');
      motion.screen = loginKey;
      return;
    }
    if (name === 'login') { location.replace('#/home'); return; }

    const route = ROUTES[name] || ROUTES.home;
    if (route.admin && !isAdmin()) {
      app.innerHTML = emptyState('🔒', 'המסך הזה למנהלת בלבד', '', '<a class="btn" href="#/home">לדף הבית</a>');
      return;
    }
    $('#header').hidden = !!(route.bare || route.noHeader);
    $('#me-avatar').innerHTML = Brand.avatar(me, 'sm');
    const nav = $('#nav');
    nav.hidden = !!route.bare;
    nav.innerHTML = navHtml(route.nav);
    document.body.className = `page-${name}${route.bare ? ' cooking' : ''}`;
    app.innerHTML = route.view(args, params);
    if (route.after) route.after(args, params);
    // אנימציות: כניסת מסך רק כשעוברים מסך (לא ברינדור מחדש), ובבישול – כיוון המעבר בין שלבים
    const screenKey = `${name}/${args[0] || ''}`;
    if (screenKey !== motion.screen) {
      animateIn(app, 'screen-enter');
      animateIn(nav, 'nav-enter');
      motion.cookPos = null;
    } else if (name === 'cook') {
      const pos = (Store.meal(args[0]) || {}).pos || 0;
      if (motion.cookPos != null && pos !== motion.cookPos) animateIn($('.cook-step'), pos > motion.cookPos ? 'step-fwd' : 'step-back', 600);
    }
    if (name === 'cook') motion.cookPos = (Store.meal(args[0]) || {}).pos || 0;
    motion.screen = screenKey;
    tickTimers();
    if (!render._keepScroll) window.scrollTo(0, 0);
    render._keepScroll = false;
  }
  /** רינדור מחדש בלי לקפוץ לראש העמוד */
  function rerender() { render._keepScroll = true; render(); }

  // =====================================================================
  //                              פעולות
  // =====================================================================
  const ACTS = {
    'login-as': async (el) => {
      if (el.disabled) return;
      el.disabled = true;
      let res;
      try { res = await Store.loginWithCode(ui.loginCode || '', el.dataset.id); } catch (e) { res = { error: 'offline' }; }
      el.disabled = false;
      if (res.ok) { ui.loginOk = false; ui.who = null; ui.loginCode = null; go('#/home'); return; }
      toast({
        admin_needs_link: 'המנהלת נכנסת מהקישור האישי שלה (במסך "המשפחה" במכשיר שכבר מחובר)',
        bad_code: 'הקוד לא נכון. בקשו אותו מהמנהלת.',
        offline: 'אין חיבור לאינטרנט. נסו שוב.',
      }[res.error] || 'הכניסה לא הצליחה. נסו שוב.');
    },
    logout: () => { Store.logout(); ui.loginOk = false; ui.who = null; ui.loginCode = null; go('#/login'); },

    'lib-cat': (el) => { ui.lib.cat = el.dataset.cat; document.querySelectorAll('[data-act="lib-cat"]').forEach((b) => { b.classList.toggle('on', b === el); b.setAttribute('aria-pressed', b === el); }); renderLibList(); animateIn($('#lib-list'), 'list-enter'); },
    'meal-pick': (el) => {
      const P = ui.mealDraft.picks; const slot = el.dataset.slot;
      if (P[slot] === el.dataset.id) delete P[slot]; else P[slot] = el.dataset.id;
      rerender();
    },
    'lib-clear': () => { Object.assign(ui.lib, { safeOnly: false, recommended: false, veg: false }); rerender(); },
    'toggle-unclear': () => { ui.lib.showUnclear = !ui.lib.showUnclear; renderLibList(); },
    'lib-toggle': (el) => {
      const k = el.dataset.k;
      ui.lib[k] = !ui.lib[k];
      el.classList.toggle('on', ui.lib[k]);
      el.setAttribute('aria-pressed', ui.lib[k]);
      renderLibList();
      animateIn($('#lib-list'), 'list-enter');
    },
    fav: (el) => {
      const me = Store.me();
      me.favorites = me.favorites || [];
      const id = el.dataset.id;
      me.favorites = me.favorites.includes(id) ? me.favorites.filter((x) => x !== id) : [...me.favorites, id];
      Store.save();
      const on = me.favorites.includes(id);
      el.classList.toggle('on', on);
      el.setAttribute('aria-pressed', on);
      el.innerHTML = icon(on ? 'heartFill' : 'heart');
      if (on) animateIn(el, 'fav-pop', 500);
    },

    'cook-one': (el) => { const m = createMeal([el.dataset.id]); go(`#/cook/${m.id}`); },
    'meal-type': (el) => { ui.mealDraft.type = el.dataset.type; ui.mealDraft.picks = {}; rerender(); },
    'meal-start': () => {
      const D = ui.mealDraft;
      const T = MEAL_TYPES[D.type];
      const order = [...T.slots, ...T.optional];
      const ids = Object.entries(D.picks).filter(([, v]) => v)
        .sort(([a], [b]) => (order.indexOf(a) + 99) % 99 - (order.indexOf(b) + 99) % 99).map(([, v]) => v);
      const m = createMeal([...new Set(ids)]);
      ui.mealDraft = null;
      go(`#/cook/${m.id}`);
    },
    'cook-move': (el) => {
      const meal = Store.meal(el.dataset.id);
      const max = cookSequence(meal).length - 1;
      meal.pos = Math.max(0, Math.min(max, (meal.pos || 0) + Number(el.dataset.d)));
      Store.save();
      render();
    },
    'cook-goto': (el) => { const meal = Store.meal(el.dataset.id); meal.pos = Number(el.dataset.pos); Store.save(); render(); },
    'timer-start': (el) => startTimer(el.dataset.label, Number(el.dataset.min)),
    'timer-del': (el) => { S().timers = S().timers.filter((t) => t.id !== el.dataset.id); Store.save(); tickTimers(); },

    'fin-ok': (el) => { const x = ui.finish.res[+el.dataset.i]; x.ok = el.dataset.v === '1'; if (x.ok) x.reason = null; rerender(); },
    'fin-reason': (el) => { ui.finish.res[+el.dataset.i].reason = el.dataset.k; rerender(); },
    'fin-save': (el) => saveFinish(el.dataset.id),

    'wa-rate': (el) => openWhatsApp(rateMessage(Store.meal(el.dataset.id))),
    'wa-remind': (el) => {
      const meal = Store.meal(el.dataset.id);
      const raters = new Set(S().ratings.filter((r) => r.mealId === meal.id).map((r) => r.memberId));
      const missing = S().members.filter((m) => !raters.has(m.id)).map((m) => m.name).join(', ');
      openWhatsApp(`⏰ תזכורת קטנה ל${missing}: עוד לא דירגתם את ${meal.dishes.map((d) => recipeTitle(d.recipeId)).join(' + ')} 🙏\n${baseUrl()}#/rate/${meal.id}`);
    },

    rate: (el) => {
      const me = Store.me();
      Store.setRating(el.dataset.meal, el.dataset.recipe, me.id, Number(el.dataset.v), Number(el.dataset.v) === 3 ? [] : null);
      rerender();
    },
    'rate-reason': (el) => {
      const me = Store.me();
      const r = S().ratings.find((x) => x.mealId === el.dataset.meal && x.recipeId === el.dataset.recipe && x.memberId === me.id);
      const reason = el.dataset.reason;
      const reasons = r.reasons.includes(reason) ? r.reasons.filter((x) => x !== reason) : [...r.reasons, reason];
      Store.setRating(r.mealId, r.recipeId, me.id, null, reasons);
      rerender();
    },
    'rate-send': (el) => { ui.rateSent = el.dataset.id; rerender(); window.scrollTo(0, 0); },
    'rate-edit': () => { ui.rateSent = null; rerender(); },

    'set-status': (el) => {
      const r = Store.recipe(el.dataset.id);
      r.status = el.dataset.status;
      Store.save();
      toast(r.status === 'approved' ? 'המתכון חזר לספרייה' : 'המתכון הועבר לבדיקה');
      rerender();
    },

    'ed-add-ing': () => { syncEdit(); ui.editDraft.ingredients.push({ qty: '', name: '' }); rerender(); },
    'ed-del-ing': (el) => { syncEdit(); ui.editDraft.ingredients.splice(+el.dataset.k, 1); rerender(); },
    'ed-add-step': () => { syncEdit(); ui.editDraft.steps.push({ text: '', timer: 0, cue: '' }); rerender(); },
    'ed-del-step': (el) => { syncEdit(); ui.editDraft.steps.splice(+el.dataset.k, 1); rerender(); },
    'ed-image-del': () => { syncEdit(); ui.editDraft.image = ''; rerender(); },
    'ed-reparse': () => {
      syncEdit();
      const p = RecipeParser.parse(ui.editDraft.rawText);
      ui.editDraft.ingredients = p.ingredients.length ? p.ingredients : [{ qty: '', name: '' }];
      ui.editDraft.steps = p.steps.length ? p.steps : [{ text: '', timer: 0, cue: '' }];
      rerender();
      toast('הרכיבים והשלבים פורקו מחדש מהטקסט');
    },
    'ed-save': () => {
      const r = finalizeDraft();
      if (!r) return;
      Store.upsertRecipe(r);
      ui.editDraft = null;
      toast('נשמר');
      go(`#/recipe/${r.id}`);
    },
    'ed-approve': () => {
      if (!ui.editDraft._confirm) { toast('סמני קודם שבדקת את רשימת הרכיבים'); return; }
      const r = finalizeDraft();
      if (!r) return;
      if (!r.ingredients.length || !r.steps.length) { toast('אי אפשר לאשר מתכון בלי רכיבים ושלבים'); return; }
      r.status = 'approved';
      r.ingredientsConfirmed = true;
      Store.upsertRecipe(r);
      ui.editDraft = null;
      toast('המתכון אושר ונכנס לספרייה');
      go('#/suggestions');
    },
    'ed-reject': () => {
      const r = finalizeDraft();
      if (!r) return;
      r.status = 'rejected';
      Store.upsertRecipe(r);
      ui.editDraft = null;
      toast('המתכון סומן "לא אושר"');
      go('#/suggestions');
    },

    'member-save': (el) => {
      const m = Store.member(el.dataset.id);
      const admin = isAdmin();
      // בעלי/ות פרופיל יכולים לערוך רק "אוהב/ת" ו"לא אוהב/ת". אלרגיות, שם, דמות, מצב דירוג ותפקיד – רק המנהלת.
      if (!admin && m.id !== Store.me().id) return;
      const card = el.closest('[data-member]');
      card.querySelectorAll('[data-mf]').forEach((inp) => {
        const f = inp.dataset.mf;
        if (!admin && f !== 'likes' && f !== 'dislikes') return;
        if (f === 'kidMode') m.kidMode = inp.checked;
        else if (f === 'role') { if (!inp.disabled) m.role = inp.checked ? 'admin' : 'member'; }
        else if (f === 'name') m.name = inp.value.trim() || m.name;
        else m[f] = inp.value.trim();
      });
      if (admin) card.querySelectorAll('[data-ma]').forEach((inp) => { m.allergies[inp.dataset.ma] = inp.checked; });
      Store.save();
      toast('נשמר ✓');
      rerender();
    },
    'member-add': () => {
      S().members.push({ id: Store.uid(), name: 'חדש/ה', role: 'member', allergies: { milk: false, sesame: false }, kidMode: false, likes: '', dislikes: '', token: Store.token() });
      Store.save();
      rerender();
    },
    'member-newlink': async (el) => {
      const m = Store.member(el.dataset.id);
      if (!(await askConfirm(`ליצור קישור חדש ל${m.name}? הקישור הקודם יפסיק לעבוד.`, 'ליצור קישור חדש'))) return;
      m.token = Store.token();
      Store.save();
      toast('נוצר קישור חדש');
      rerender();
    },
    'copy-link': async (el) => {
      try { await navigator.clipboard.writeText(el.dataset.link); toast('הקישור הועתק'); }
      catch (e) { toast('לא הצלחנו להעתיק – אפשר לסמן את הקישור ולהעתיק ידנית'); }
    },
    'wa-invite': (el) => {
      const m = Store.member(el.dataset.id);
      openWhatsApp(`היי ${m.name}! זה הקישור האישי שלך ל-Levy Bites 🍳\n${baseUrl()}#/join/${m.token}`);
    },
    'fam-code': () => {
      const v = $('#fam-code').value.trim();
      if (v.length < 4) { toast('הקוד צריך להיות לפחות 4 תווים'); return; }
      S().family.code = v;
      Store.save();
      toast('הקוד עודכן');
    },
    export: () => {
      const blob = new Blob([Store.exportJSON()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `levy-bites-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    },
    reset: async () => {
      if (!(await askConfirm('לאפס את כל הנתונים לנתוני הדוגמה? כל השינויים יימחקו.', 'לאפס'))) return;
      Store.reset();
      Store.logout();
      ui.loginOk = false;
      go('#/login');
    },
  };

  const CHANGES = {
    'lib-safe': (el) => { ui.lib.safeOnly = el.checked; rerender(); },
    'lib-sort': (el) => { ui.lib.sort = el.value; renderLibList(); },
    'ed-confirm': (el) => { ui.editDraft._confirm = el.checked; },
    'ed-image': async (el) => {
      const f = el.files[0];
      if (!f) return;
      try {
        syncEdit();
        ui.editDraft.image = await resizeImage(f);
        rerender();
      } catch (e) { toast('לא הצלחנו לטעון את התמונה'); }
    },
    import: (el) => {
      const f = el.files[0];
      if (!f) return;
      f.text().then((t) => {
        try { Store.importJSON(t); toast('הגיבוי נטען'); rerender(); }
        catch (e) { toast('הקובץ לא תקין – לא נטען דבר'); }
      });
    },
  };

  const INPUTS = {
    'lib-q': (el) => { ui.lib.q = el.value; renderLibList(); },
    'pantry-q': (el) => { ui.pantry = el.value; renderPantry(); },
    'fin-note': (el) => { ui.finish.res[+el.dataset.i].note = el.value; },
    'rate-note': (el) => {
      const r = S().ratings.find((x) => x.mealId === el.dataset.meal && x.recipeId === el.dataset.recipe && x.memberId === Store.me().id);
      if (r) { r.note = el.value; Store.save(); }
    },
  };

  const FORMS = {
    'login-code': async (form) => {
      const code = String(new FormData(form).get('code') || '').trim().toUpperCase();
      const btn = form.querySelector('button');
      if (btn) btn.disabled = true;
      let who = null;
      let offline = false;
      try { who = await Store.who(code); } catch (e) { offline = true; }
      if (btn) btn.disabled = false;
      if (who) { ui.who = who; ui.loginCode = code; ui.loginOk = true; render(); }
      else toast(offline ? 'אין חיבור לאינטרנט. נסו שוב.' : 'הקוד לא נכון. בקשו אותו מהמנהלת.');
    },
    suggest: submitSuggest,
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = ACTS[el.dataset.act];
    if (fn) { e.preventDefault(); e.stopPropagation(); fn(el, e); }
  });
  document.addEventListener('change', (e) => {
    const fn = CHANGES[e.target.dataset && e.target.dataset.change];
    if (fn) fn(e.target);
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    const fn = INPUTS[t.dataset && t.dataset.input];
    if (fn) fn(t);
    if (t.closest && t.closest('#edit-form') && t.type !== 'file') { syncEdit(); renderEditPreview(); }
  });
  document.addEventListener('submit', (e) => {
    const fn = FORMS[e.target.dataset.form];
    if (fn) { e.preventDefault(); fn(e.target); }
  });
  window.addEventListener('store-error', () => toast('אין מספיק מקום במכשיר – נסו תמונה קטנה יותר או הורידו גיבוי'));

  // ---------- סנכרון עם המשפחה (מצב מחובר) ----------
  // נתונים חדשים מהשרת (דירוג של מישהו אחר וכו'): מציגים מחדש, אבל לא באמצע הקלדה או טופס
  window.addEventListener('store-synced', () => {
    const { name } = parseHash();
    if (['edit', 'suggest', 'finish', 'cook', 'join'].includes(name)) return;
    const a = document.activeElement;
    if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT')) return;
    rerender();
  });
  window.addEventListener('store-token-invalid', () => {
    Store.logout();
    ui.loginOk = false;
    toast('הקישור האישי הוחלף. היכנסו שוב עם הקוד או הקישור החדש.');
    go('#/login');
  });
  window.addEventListener('store-rejected', () => toast('חלק מהשינויים דורשים אישור מנהלת ולא נשמרו'));
  let offlineToastShown = false;
  window.addEventListener('store-status', (e) => {
    if (e.detail === 'offline' && !offlineToastShown) { offlineToastShown = true; toast('אין חיבור – השינויים נשמרו במכשיר ויישלחו כשהחיבור יחזור'); }
    if (e.detail === 'ok') offlineToastShown = false;
  });

  // ---------- הפעלה ----------
  Store.load();
  probeCatIcons();
  window.addEventListener('hashchange', render);
  setInterval(tickTimers, 1000);
  render();
})();
