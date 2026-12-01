/*
 * Levy Bites – רכיבי מותג.
 * כל השימוש בלוגו ובדמויות המשפחה עובר דרך הקובץ הזה, כדי שהזהות תישאר אחידה.
 *
 * כללים:
 * - הדמויות הן "קמעות", לא לוגו: מופיעות רק במסך פתיחה, מצבים ריקים, עידוד בבישול וסיום.
 * - תמיד על רקע בהיר (קרם/לבן) – הקבצים שקופים חלקית.
 * - לא יותר מדמות אחת בכל מסך (חוץ ממסך הפתיחה).
 */
(function () {
  const DIR = 'img/brand/';
  const BRAND_V = 3; // להעלות כשמחליפים איור באותו שם, אחרת הטלפון יציג את הישן

  /** הדמויות. key = שם הקובץ */
  const MASCOTS = {
    // דמויות בגוף מלא (חצי גוף)
    liraz: 'לירז עם כף עץ',
    moti: 'מוטי בידיים שלובות',
    ella: 'אלה חושבת',
    aya: 'איה קורצת',
    shira: 'שירה מחייכת',
    // הבעות
    'liraz-thumb': 'לירז מרימה אגודל',
    'moti-fist': 'מוטי מעודד',
    'shira-cheer': 'שירה חוגגת',
    'aya-kiss': 'איה שולחת נשיקה',
    'shira-heart': 'שירה מחבקת לב',
    'shira-cheeks': 'שירה מחכה',
    // סצנות
    'kids-cook': 'הבנות מבשלות יחד',
    'moti-cook': 'מוטי מבשל',
    'liraz-cookies': 'לירז עם מגש עוגיות',
    'family-table': 'משפחת לוי במטבח',
  };

  /** דמות ← תמונת פרופיל עגולה */
  const AVATARS = {
    liraz: 'לירז',
    moti: 'מוטי',
    ella: 'אלה',
    aya: 'איה',
    shira: 'שירה',
  };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const Brand = {
    MASCOTS,
    AVATARS,

    /**
     * לוגו. variant: 'mark' (כותרת), 'family' (מסך פתיחה), 'tile' (אייקון),
     * 'family-negative' (נגטיב – רק על רקע כהה: כחול כהה / ירוק / בורדו)
     */
    logo(variant = 'mark') {
      const file = { mark: 'logo-stack', family: 'logo-family', tile: 'app-tile', 'family-negative': 'logo-family-negative' }[variant] || 'logo-stack';
      return `<img class="logo logo-${variant}" src="${DIR}${file}.png?v=${BRAND_V}" alt="Levy Bites – Cooking made delicious">`;
    },

    /** דמות. size: sm | md | lg */
    mascot(name, size = 'md', cls = '') {
      if (!MASCOTS[name]) return '';
      return `<img class="mascot mascot-${size} ${cls}" src="${DIR}${name}.png?v=${BRAND_V}" alt="" aria-hidden="true" loading="lazy">`;
    },

    /** תמונת פרופיל עגולה. אם לבן/בת המשפחה אין דמות – העיגול עם האות הראשונה */
    avatar(member, size = 'md') {
      if (!member) return '';
      if (member.avatar && AVATARS[member.avatar]) {
        return `<span class="avatar avatar-${size}"><img src="${DIR}av-${member.avatar}.png?v=${BRAND_V}" alt=""></span>`;
      }
      return `<span class="avatar avatar-${size} avatar-letter">${esc((member.name || '?').slice(0, 1))}</span>`;
    },

    /** מצב ריק עם דמות */
    empty({ mascot = 'shira-cheeks', title, text = '', action = '' }) {
      return `<div class="empty">${this.mascot(mascot, 'md', 'empty-mascot')}
        <h3>${title}</h3>${text ? `<p>${text}</p>` : ''}${action}</div>`;
    },

    /** חגיגת סיום עם דמות במקום סימן ה-V */
    celebrate({ mascot = 'shira-cheer', title, sub = '' }) {
      return `<div class="celebrate celebrate-mascot">
        <div class="mascot-stage" aria-hidden="true">${this.mascot(mascot, 'lg')}</div>
        <h1>${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>`;
    },

    /**
     * מדבקה (sticker). קישוט בלבד – לעולם לא הסימון היחיד לאלרגנים.
     * color: yellow | pink | lime | green | navy | burgundy | cream
     *        | cat-<קטגוריה> (main, side, fish, meat, veg, salad, dessert) – בדיוק בצבע אריח הקטגוריה
     * shape: '' (תווית) | 'pill' | 'burst' (פיצוץ גרפי)
     * tilt: 'l' | 'r' | '0'
     */
    sticker(text, color = 'yellow', shape = '', tilt = 'l') {
      return `<span class="stk stk-${color} ${shape ? 'stk-' + shape : ''} stk-t${tilt}">${esc(text)}</span>`;
    },

    /** כותרת מדור: כותרת גדולה + מדבקה קטנה לצידה (לא חובה) */
    section(title, sticker = '', cls = '') {
      return `<div class="sec-head ${cls}"><h2>${esc(title)}</h2>${sticker}</div>`;
    },

    /** בועת עידוד קטנה: דמות + משפט */
    cheer(mascot, text) {
      return `<div class="cheer" role="note">${this.mascot(mascot, 'sm')}<p class="cheer-bubble">${text}</p></div>`;
    },

    /**
     * עידוד בזמן בישול – רק ברגעים מסוימים, כדי לא להעמיס:
     * תחילת המנה, אמצע הדרך, השלב האחרון.
     */
    cookCheer(stepIndex, total) {
      if (total < 3) return stepIndex === total - 1 ? this.cheer('moti-fist', 'שלב אחרון – כמעט שם!') : '';
      if (stepIndex === 0) return this.cheer('liraz', 'יאללה, מתחילים! לאט ובביטחון.');
      if (stepIndex === Math.floor((total - 1) / 2)) return this.cheer('liraz-thumb', 'חצי דרך – הולך לך מצוין!');
      if (stepIndex === total - 1) return this.cheer('moti-fist', 'שלב אחרון – כמעט שם!');
      return '';
    },
  };

  window.Brand = Brand;
})();
