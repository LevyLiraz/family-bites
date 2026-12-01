/*
 * Levy Bites – שכבת הנתונים.
 * כל הגישה לנתונים עוברת דרך הקובץ הזה בלבד.
 *
 * שני מצבים:
 *  - מחובר (REMOTE מוגדר): הנתונים המשותפים יושבים ב-Supabase. במכשיר נשמר עותק (מטמון),
 *    כדי שהאפליקציה תיפתח מיד ותמשיך לעבוד גם בלי רשת. שינויים נשלחים ברקע.
 *    ההרשאות (מי משנה אלרגיות, רכיבים, דירוגים) נאכפות בשרת, בפונקציות lb_* במסד.
 *  - מקומי (בלי REMOTE, או עם ‎?local=1 בכתובת): הכל ב-localStorage של המכשיר, כמו קודם.
 */
(function () {
  const REMOTE = {
    url: 'https://rqnbfjbgxbhjlvlmrqfp.supabase.co',
    // מפתח ציבורי (publishable) – מותר שיהיה בקוד. הוא לא נותן גישה לטבלאות, רק לפונקציות lb_*.
    key: 'sb_publishable_C5hDNzL7wlHRONKbcSXp9g_zYnLV59_',
  };
  const KEY = 'levybites:data:v1';
  const ME_KEY = 'levybites:me';
  const TOKEN_KEY = 'levybites:token';
  const CACHE_KEY = 'levybites:cache:v1';
  const TIMERS_KEY = 'levybites:timers';

  // אחסון בטוח: אם הדפדפן חוסם localStorage (למשל בדף מוגן), עובדים בזיכרון עד סגירת הדף
  const mem = {};
  const localStorage = {
    getItem(k) { try { return window.localStorage.getItem(k); } catch (e) { return k in mem ? mem[k] : null; } },
    setItem(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { if (e && e.name === 'QuotaExceededError') throw e; mem[k] = String(v); } },
    removeItem(k) { try { window.localStorage.removeItem(k); } catch (e) { delete mem[k]; } },
  };

  let forceLocal = false;
  try { forceLocal = new URLSearchParams(location.search).has('local'); } catch (e) { /* */ }
  const remote = !!(REMOTE.url && REMOTE.key) && !forceLocal;

  async function rpc(fn, args) {
    const res = await fetch(`${REMOTE.url}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: REMOTE.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    if (!res.ok) throw new Error(`rpc ${fn} ${res.status}`);
    return res.json();
  }

  const emptyState = () => ({ version: 1, family: { name: '', code: '' }, members: [], recipes: [], meals: [], ratings: [], timers: [] });
  const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));

  /** כל הפריטים שנשמרים בשרת, כמפה "סוג:מזהה" → JSON */
  function snapshotOf(st) {
    const snap = {};
    if (!st) return snap;
    snap['family:1'] = JSON.stringify(st.family || {});
    (st.members || []).forEach((x) => { snap[`member:${x.id}`] = JSON.stringify(x); });
    (st.recipes || []).forEach((x) => { snap[`recipe:${x.id}`] = JSON.stringify(x); });
    (st.meals || []).forEach((x) => { snap[`meal:${x.id}`] = JSON.stringify(x); });
    (st.ratings || []).forEach((x) => { snap[`rating:${x.id}`] = JSON.stringify(x); });
    return snap;
  }

  const Store = {
    state: null,
    remote,
    /** 'ok' | 'offline' | 'syncing' – למצב החיבור במסך */
    status: 'ok',
    _synced: {},
    _flushTimer: null,
    _flushing: null,

    load() {
      if (!remote) return this._loadLocal();
      const token = localStorage.getItem(TOKEN_KEY);
      let cached = null;
      if (token) { try { cached = JSON.parse(localStorage.getItem(CACHE_KEY)); } catch (e) { cached = null; } }
      this.state = cached && cached.version === 1 ? cached : emptyState();
      this.state.timers = this._loadTimers();
      this._synced = (cached && cached._synced) || snapshotOf(this.state);
      delete this.state._synced;
      if (token) {
        this.refresh();
        window.addEventListener('focus', () => this.refresh());
        document.addEventListener('visibilitychange', () => { if (!document.hidden) this.refresh(); });
        setInterval(() => { if (!document.hidden) this.refresh(); }, 60000);
      }
      return this.state;
    },

    _loadLocal() {
      try { this.state = JSON.parse(localStorage.getItem(KEY)); } catch (e) { this.state = null; }
      if (!this.state || this.state.version !== 1) {
        this.state = Seed.create();
        this.save();
      }
      this.migrate();
      return this.state;
    },
    /** עדכון נתונים ישנים (מצב מקומי): שמות זמניים ← שמות המשפחה + דמות לכל אחד */
    migrate() {
      const MAP = {
        m_mom: ['אמא', 'לירז', 'liraz'], m_dad: ['אבא', 'מוטי', 'moti'],
        m_t1: ['תאומה א׳', 'אלה', 'ella'], m_t2: ['תאומה ב׳', 'איה', 'aya'], m_kid: ['הקטנה', 'שירה', 'shira'],
      };
      let changed = false;
      this.state.members.forEach((m) => {
        const x = MAP[m.id];
        if (!x) return;
        if (m.name === x[0]) { m.name = x[1]; changed = true; }
        if (m.avatar === undefined) { m.avatar = x[2]; changed = true; }
      });
      // תמונות מנות לנתונים קיימים – פעם אחת, ובלי לדרוס תמונה שהועלתה
      if (!this.state.dishImagesV1) {
        this.state.recipes.forEach((r) => { if (!r.image && Seed.dishImage(r.id)) r.image = Seed.dishImage(r.id); });
        this.state.dishImagesV1 = true;
        changed = true;
      }
      if (changed) this.save();
    },

    _loadTimers() { try { return JSON.parse(localStorage.getItem(TIMERS_KEY)) || []; } catch (e) { return []; } },

    save() {
      try {
        if (!remote) {
          localStorage.setItem(KEY, JSON.stringify(this.state));
          return true;
        }
        // טיימרים שייכים למכשיר הזה בלבד
        localStorage.setItem(TIMERS_KEY, JSON.stringify(this.state.timers || []));
        this._writeCache();
        this._scheduleFlush();
        return true;
      } catch (e) {
        // בדרך כלל: אין מקום (תמונות גדולות מדי)
        emit('store-error');
        return false;
      }
    },
    _writeCache() {
      if (!localStorage.getItem(TOKEN_KEY)) return;
      const { timers, ...rest } = this.state;
      localStorage.setItem(CACHE_KEY, JSON.stringify({ ...rest, _synced: this._synced }));
    },

    // --- סנכרון עם השרת ---
    _pending() {
      const now = snapshotOf(this.state);
      const changes = [];
      for (const [key, json] of Object.entries(now)) {
        if (this._synced[key] === json) continue;
        const i = key.indexOf(':');
        const kind = key.slice(0, i);
        const id = key.slice(i + 1);
        changes.push({ kind, id, data: JSON.parse(json), key, json });
      }
      return changes;
    },
    _scheduleFlush() {
      clearTimeout(this._flushTimer);
      this._flushTimer = setTimeout(() => this.flush(), 400);
    },
    async flush() {
      if (!remote) return true;
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token) return true;
      if (this._flushing) return this._flushing;
      const changes = this._pending();
      if (!changes.length) return true;
      this._flushing = (async () => {
        this._setStatus('syncing');
        try {
          const res = await rpc('lb_save', { p_token: token, p_changes: changes.map(({ kind, id, data }) => ({ kind, id, data })) });
          if (!res || res.error) throw new Error((res && res.error) || 'save failed');
          changes.forEach((c) => { this._synced[c.key] = c.json; });
          this._writeCache();
          this._setStatus('ok');
          // משהו נדחה (אין הרשאה) – טוענים מחדש מהשרת כדי שהמסך יציג את מה שבאמת נשמר
          if (res.rejected && res.rejected.length) { emit('store-rejected', res.rejected); this._flushing = null; await this.refresh(true); }
          return true;
        } catch (e) {
          this._setStatus('offline');
          return false;
        } finally {
          this._flushing = null;
          if (this._pending().length && this.status === 'ok') this._scheduleFlush();
        }
      })();
      return this._flushing;
    },
    async refresh(force) {
      if (!remote) return false;
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token) return false;
      // שינויים שעוד לא נשלחו – קודם שולחים, כדי לא לדרוס אותם
      if (this._pending().length && !(await this.flush())) return false;
      if (this._pending().length && !force) return false;
      try {
        const data = await rpc('lb_state', { p_token: token });
        if (!data) { emit('store-token-invalid'); return false; }
        const before = JSON.stringify(snapshotOf(this.state));
        this._apply(data);
        this._setStatus('ok');
        if (JSON.stringify(snapshotOf(this.state)) !== before) emit('store-synced');
        return true;
      } catch (e) {
        this._setStatus('offline');
        return false;
      }
    },
    _apply(data) {
      const timers = (this.state && this.state.timers) || this._loadTimers();
      this.state = {
        version: 1,
        meId: data.meId,
        family: data.family || { name: '', code: '' },
        members: data.members || [],
        recipes: data.recipes || [],
        meals: data.meals || [],
        ratings: data.ratings || [],
        timers,
      };
      this._synced = snapshotOf(this.state);
      this._writeCache();
    },
    _setStatus(s) {
      if (this.status === s) return;
      this.status = s;
      emit('store-status', s);
    },

    // --- כניסה (מצב מחובר) ---
    /** אריחי "מי את/ה?" לפי קוד משפחתי. null = קוד לא נכון */
    async who(code) {
      if (!remote) {
        return code.toUpperCase() === this.state.family.code.toUpperCase()
          ? this.state.members.map(({ id, name, avatar, role }) => ({ id, name, avatar, role })) : null;
      }
      return rpc('lb_who', { p_code: code });
    },
    /** כניסה בקוד + בחירת בן/בת משפחה. מחזיר {ok} או {error} */
    async loginWithCode(code, memberId) {
      if (!remote) { this.login(memberId); return { ok: true }; }
      const res = await rpc('lb_login', { p_code: code, p_member: memberId });
      if (!res || res.error) return { error: (res && res.error) || 'failed' };
      return (await this.connect(res.token)) ? { ok: true } : { error: 'failed' };
    },
    /** כניסה בקישור אישי (טוקן) */
    async connect(token) {
      if (!remote) {
        const m = this.state.members.find((x) => x.token === token);
        if (m) this.login(m.id);
        return !!m;
      }
      const data = await rpc('lb_state', { p_token: token });
      if (!data) return false;
      localStorage.setItem(TOKEN_KEY, token);
      this._apply(data);
      return true;
    },

    reset() {
      if (remote) throw new Error('לא זמין במצב מחובר');
      this.state = Seed.create(); this.save();
    },
    importJSON(text) {
      if (remote) throw new Error('לא זמין במצב מחובר');
      const data = JSON.parse(text);
      if (!data || data.version !== 1 || !Array.isArray(data.recipes)) throw new Error('bad file');
      this.state = data;
      this.save();
    },
    exportJSON() { return JSON.stringify(this.state, null, 2); },

    uid() { return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); },
    token() {
      const a = new Uint8Array(16);
      crypto.getRandomValues(a);
      return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
    },

    // --- כניסה ---
    me() {
      if (remote) {
        if (!localStorage.getItem(TOKEN_KEY)) return null;
        return this.state.members.find((m) => m.id === this.state.meId) || null;
      }
      const id = localStorage.getItem(ME_KEY);
      return this.state.members.find((m) => m.id === id) || null;
    },
    login(memberId) { localStorage.setItem(ME_KEY, memberId); },
    logout() {
      localStorage.removeItem(ME_KEY);
      if (remote) {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(CACHE_KEY);
        const timers = this.state.timers;
        this.state = emptyState();
        this.state.timers = timers;
        this._synced = snapshotOf(this.state);
      }
    },

    // --- שליפות ---
    member(id) { return this.state.members.find((m) => m.id === id); },
    recipe(id) { return this.state.recipes.find((r) => r.id === id); },
    meal(id) { return this.state.meals.find((m) => m.id === id); },
    /** האלרגנים שמישהו במשפחה רגיש אליהם */
    familyAllergies() {
      return Allergens.KEYS.filter((k) => this.state.members.some((m) => m.allergies && m.allergies[k]));
    },

    // --- עדכונים ---
    upsertRecipe(r) {
      const i = this.state.recipes.findIndex((x) => x.id === r.id);
      if (i >= 0) this.state.recipes[i] = r; else this.state.recipes.push(r);
      this.save();
    },
    addMeal(meal) { this.state.meals.push(meal); this.save(); },
    setRating(mealId, recipeId, memberId, value, reasons) {
      let r = this.state.ratings.find((x) => x.mealId === mealId && x.recipeId === recipeId && x.memberId === memberId);
      if (!r) {
        r = { id: this.uid(), mealId, recipeId, memberId, value, reasons: [], date: new Date().toISOString() };
        this.state.ratings.push(r);
      }
      if (value != null) r.value = value;
      if (reasons) r.reasons = reasons;
      this.save();
      return r;
    },
  };

  window.Store = Store;
})();
