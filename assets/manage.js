/* ============================================================
   מפת המדדים להערכת תפקוד המחלקה לשירותים חברתיים — ממשק הניהול

   ארבעה מסכים בדף אחד, מאחורי כניסה אחת:
     ראשי          — מדדי-על ושני גרפים
     מדדים         — «אינדיקטורים», «הערות ודיון», «יומן שינויים»
     פוטנציאל מדדים — «מדדים פוטנציאליים», «הערות מדדים פוטנציאליים».
                      הסטטוס של כל מדד פוטנציאלי הוא המשימה שלו — אין טבלת משימות נפרדת.
     הסברי נושאים  — «הסברי נושאים»
   כל הלשוניות מוקמות ב-tools/apps-script/Manage.gs. הכתובת היא אותה נקודת
   קליטה של הסדנה — נקראת מ-collect.js כדי שלא יהיה לה עותק שני.

   כל בקשה נושאת את סיסמת הניהול ואת שם המבצע. השרת דוחה בקשה בלי סיסמה
   נכונה, ולכן גם הקריאה אינה חשופה למי שסתם הגיע לכתובת.
   ============================================================ */
(function (w, d) {
  'use strict';

  var STORE = 'kyd_molsa_admin_v1';

  /* data.js מגדיר את הנתונים ב-const. קבוע ברמה העליונה אינו נעשה תכונה של
     window, ולכן מגיעים אליו בשם ולא דרך w — בדיוק כמו ב-concept.js. */
  var DATA_IND = (typeof INDICATORS !== 'undefined') ? INDICATORS : [];
  var DATA_THEMES = (typeof THEMES !== 'undefined') ? THEMES : [];

  var S = {
    who: '', pass: '',
    ind: [], cmt: [], chg: [], lists: {}, score: {},
    pot: [], pcmt: [],
    exp: [],         /* שורות לשונית «הסברי נושאים» */
    expDraft: {},    /* נוסח שנערך ועוד לא נשמר, לפי expKey — שורד בנייה מחדש של המסך */
    expRen: null,    /* expKey של הנושא או תת הנושא ששמו בעריכה */
    expAdd: null,    /* שם הנושא שטופס «תת נושא חדש» פתוח בו */
    expFocus: false, /* להעביר את המיקוד לתיבה שנפתחה זה עתה */
    screen: 'home', view: 'ind', pview: 'pot',
    sel: null,       /* { kind, id } של הפריט הפתוח בחלונית; id ריק = חדש */
    popenOnly: false,
    allF: { theme: [], sub: [], kind: [], st: [] },  /* בחירות הסלייסרים במבט המשולב */
    allSort: { k: '', dir: 1 },                      /* מיון לפי עמודה; k ריק = סדר ברירת המחדל */
    allOpen: null,                                   /* הסלייסר שהחלונית שלו פתוחה */
    reply: null      /* מזהה ההערה שתיבת התגובה פתוחה עליה */
  };

  /* ---------- הגדרת השדות ----------
     h = הכותרת בגיליון. שדות שאינם ברשימה נשארים בגיליון ואינם נשלחים
     בשמירה — כלומר הערך הקיים שלהם נשמר כפי שהוא.
     combo עם also — ההצעות נאספות גם מעמודה אחרת בלשונית המדדים. */
  var IND_FIELDS = [
    { h: 'מזהה', t: 'text', lock: 1 },
    { h: 'שם המדד', t: 'text', wide: 1 },
    { h: 'שם מקוצר', t: 'text', wide: 1 },
    { h: 'נושא', t: 'list', src: 'themes' },
    { h: 'תת נושא', t: 'list', src: 'subs' },
    { h: 'הסבר על המדד', t: 'area', wide: 1 },
    { h: 'ישות מדידה', t: 'combo' },
    { h: 'יחידת מידה', t: 'combo' },
    { h: 'מקור המידע', t: 'combo' },
    { h: 'תדירות', t: 'combo' },
    { h: 'כיוון רצוי', t: 'sel', opts: [['1', 'ערך גבוה = טוב'], ['0', 'ערך נמוך = טוב']] },
    { h: 'סטטוס', t: 'list', src: 'סטטוס' },
    { h: 'אחראי', t: 'text' },
    { h: 'במפה', t: 'toggle', on: 'מוצג במפת המדידה', off: 'אינו מוצג במפה' }
  ];

  /* כל שדה של מדד רגיל קיים גם כאן — במעבר למדדים שום נתון לא הולך לאיבוד.
     «במיקוד», «מדד ראשי» ו«סדר» נשמרים בגיליון ועוברים איתו, אבל אינם בחלונית —
     בדיוק כמו במדדים. */
  var POT_FIELDS = [
    { h: 'מזהה זמני', t: 'text', lock: 1, ph: 'ריק = POT-### הפנוי הבא' },
    { h: 'שם מדד', t: 'text', wide: 1 },
    { h: 'שם מקוצר', t: 'text', wide: 1 },
    { h: 'הסבר על שיטת המדידה', t: 'area', wide: 1 },
    { h: 'נושא', t: 'list', src: 'themes' },
    { h: 'תת נושא', t: 'list', src: 'subs' },
    { h: 'סטטוס', t: 'list', src: 'סטטוס פוטנציאל', wide: 1, lab: 'סטטוס — המשימה הבאה של המדד' },
    { sep: 'פרמטרים אנליטיים' },
    { h: 'אופן חישוב', t: 'area', wide: 1 },
    { h: 'מונה', t: 'text' },
    { h: 'מכנה', t: 'text' },
    { h: 'ישות מדידה', t: 'combo', also: 'ישות מדידה' },
    { h: 'יחידת מידה', t: 'combo', also: 'יחידת מידה' },
    { h: 'מקור הנתונים', t: 'combo', also: 'מקור המידע' },
    { h: 'תדירות', t: 'combo', also: 'תדירות' },
    { h: 'כיוון רצוי', t: 'sel', opts: [['1', 'ערך גבוה = טוב'], ['0', 'ערך נמוך = טוב']] },
    { h: 'אחראי', t: 'text' },
    { sep: 'הקישור למדדים' },
    { h: 'מזהה מדד', t: 'text', lab: 'מזהה המדד בלשונית המדדים',
      ph: 'ריק = המזהה הפנוי הבא, בעת המעבר' },
    { h: 'במפה', t: 'toggle', on: 'יוצג במפה כשיעבור למדדים', off: 'לא יוצג במפה כשיעבור' }
  ];

  /* ברירות המחדל של הרשימות, אם השרת עוד לא פורסם מחדש ואינו מחזיר אותן */
  var DEF_LISTS = {
    'סטטוס': ['פעיל', 'חדש', 'בבחינת תקינות', 'בתהליך תיקון', 'תוקן', 'בבחינה להוריד', 'ירד'],
    'סטטוס טיפול': ['פתוח', 'בבדיקה', 'טופל', 'נדחה', 'סגור'],
    'סטטוס פוטנציאל': ['ממתינים לבחינה עקרונית', 'אושרו עקרונית, ממתינים להגדרת שליפה',
                       'בתהליך שליפה', 'בבדיקת נתוני השליפה', 'ממתינים לאישור עסקי',
                       'פעיל — עובר למדדים', 'לא זמין', 'נדחה']
  };

  /* הסטטוס שבו מדד פוטנציאלי נעשה פעיל: בשמירה השרת מעביר אותו ללשונית המדדים */
  var POT_PROMOTE = 'פעיל — עובר למדדים';

  /* סטטוסים שבהם למדד הפוטנציאלי אין עוד משימה פתוחה. «אושר» — הנוסח הישן. */
  var POT_DONE = { 'פעיל — עובר למדדים': 1, 'אושר': 1, 'לא זמין': 1, 'נדחה': 1 };
  var POT_WAIT_PULL = 'אושרו עקרונית, ממתינים להגדרת שליפה';
  function potOpen(r) { return !POT_DONE[String(r['סטטוס'] || '').trim()]; }

  /**
   * שתי הישויות שהחלונית יודעת לערוך.
   *   thread  — תחום ההערות (ind / pot), או null כשאין לישות שרשור הערות
   *   reason  — האם סיבת השינוי חובה
   */
  var ENT = {
    ind: {
      fields: IND_FIELDS, idCol: 'מזהה', nameCol: 'שם המדד', rows: function () { return S.ind; },
      /* מדד חדש נפתח כמוצג במפה — אחרת הוא נשמר ומיד נעלם מאחורי מסנן ברירת המחדל */
      defs: { 'במפה': '1', 'סטטוס': 'חדש' },
      thread: 'ind', reason: false, noun: 'מדד', fresh: 'מדד חדש', add: 'הוספת מדד'
    },
    pot: {
      fields: POT_FIELDS, idCol: 'מזהה זמני', nameCol: 'שם מדד', rows: function () { return S.pot; },
      defs: { 'סטטוס': 'ממתינים לבחינה עקרונית' },
      thread: 'pot', reason: true, noun: 'מדד פוטנציאלי', fresh: 'מדד פוטנציאלי חדש', add: 'הוספת מדד פוטנציאלי',
      del: true
    }
  };

  /* עמודות טבלת המדדים. def = מוצגת כברירת מחדל; הבחירה של המשתמש נשמרת בדפדפן.
     הסדר כאן הוא סדר העמודות בטבלה, בכל בחירה. */
  function mutCell(k) { return function (r) { return '<td class="mut">' + esc(r[k]) + '</td>'; }; }
  var IND_COLS = [
    { k: 'מזהה', cell: function (r) { return '<td class="id">' + esc(r['מזהה']) + '</td>'; } },
    { k: 'שם המדד', def: 1, cell: function (r) {
        return '<td class="nm">' + esc(r['שם המדד']) +
          (r['שם מקוצר'] && r['שם מקוצר'] !== r['שם המדד']
            ? '<span class="sb">' + esc(r['שם מקוצר']) + '</span>' : '') + '</td>';
      } },
    { k: 'נושא', cell: mutCell('נושא') },
    { k: 'תת נושא', cell: mutCell('תת נושא') },
    { k: 'הסבר על המדד', cell: function (r) { return '<td class="mut long">' + esc(r['הסבר על המדד']) + '</td>'; } },
    { k: 'אופן חישוב', cell: function (r) { return '<td class="mut long">' + esc(r['אופן חישוב']) + '</td>'; } },
    { k: 'מונה', cell: mutCell('מונה') },
    { k: 'מכנה', cell: mutCell('מכנה') },
    { k: 'ישות מדידה', cell: mutCell('ישות מדידה') },
    { k: 'יחידת מידה', cell: mutCell('יחידת מידה') },
    { k: 'מקור המידע', def: 1, cell: mutCell('מקור המידע') },
    { k: 'תדירות', cell: mutCell('תדירות') },
    { k: 'כיוון רצוי', cell: function (r) {
        var v = String(r['כיוון רצוי']).trim();
        return '<td class="mut">' + (v === '1' ? 'גבוה = טוב' : v === '0' ? 'נמוך = טוב' : '') + '</td>';
      } },
    { k: 'סטטוס', def: 1, cell: function (r) { return '<td>' + stPill(r['סטטוס']) + '</td>'; } },
    { k: 'אחראי', cell: mutCell('אחראי') },
    { k: 'במפה', cell: function (r) {
        return '<td><span class="mp' + (inMap(r) === '1' ? ' on' : '') + '">' + inMap(r) + '</span></td>';
      } },
    { k: 'גרסה', cell: mutCell('גרסה') },
    { k: 'מזהה פוטנציאלי', cell: mutCell('מזהה פוטנציאלי') },
    { k: 'ציון ממוצע', cell: function (r) { return scoreCell(r['מזהה']); } },
    { k: 'הערות פתוחות', def: 1, cell: function (r) {
        var n = openCount(r['מזהה']);
        return '<td><span class="oc' + (n ? '' : ' zero') + '">' + (n || '—') + '</span></td>';
      } },
    { k: 'סיבת שינוי אחרונה', cell: mutCell('סיבת שינוי אחרונה') },
    { k: 'עודכן בתאריך', lab: 'עודכן', cell: mutCell('עודכן בתאריך') }
  ];
  var COLS_KEY = 'mg.indCols';

  function shownCols() {
    var saved = null;
    try { saved = JSON.parse(w.localStorage.getItem(COLS_KEY) || 'null'); } catch (e) {}
    var on = IND_COLS.filter(function (c) { return saved ? saved.indexOf(c.k) >= 0 : c.def; });
    return on.length ? on : IND_COLS.filter(function (c) { return c.def; });
  }
  function saveCols(keys) {
    try {
      if (keys) w.localStorage.setItem(COLS_KEY, JSON.stringify(keys));
      else w.localStorage.removeItem(COLS_KEY);
    } catch (e) {}
  }

  /* «יורד» — הנוסח הישן של «ירד»; נשאר כאן כדי ששורות ישנות יוצגו נכון */
  var ST_DOWN = { 'ירד': 1, 'יורד': 1 };

  var ST_CLASS = {
    'פעיל': 'st-active', 'חדש': 'st-new', 'ירד': 'st-down', 'בתהליך תיקון': 'st-check', 'תוקן': 'st-reword',
    'בבחינת תקינות': 'st-new', 'בבחינה להוריד': 'st-down',
    'בבחינה': 'st-check', 'בתהליך פיתוח': 'st-new', 'יורד': 'st-down',
    'בחינה ראשונית': 'st-reword', 'בבדיקה מול יחידת הדאטה': 'st-new', 'בתהליך שליפה': 'st-new',
    'בתהליך בדיקה של שליפות הנתונים': 'st-new', 'מחכה לאישור עסקי': 'st-check', 'אושר': 'st-active',
    'ממתינים לבחינה עקרונית': 'st-reword', 'אושרו עקרונית, ממתינים להגדרת שליפה': 'st-check',
    'בבדיקת נתוני השליפה': 'st-new', 'ממתינים לאישור עסקי': 'st-check',
    'פעיל — עובר למדדים': 'st-active', 'לא זמין': 'st-down', 'נדחה': 'st-down'
  };
  var CMT_CLASS = { 'פתוח': 'open', 'בבדיקה': 'check', 'טופל': 'done', 'נדחה': 'rej', 'סגור': 'rej' };

  var SCREENS = {
    home: { title: 'ניהול — מסך ראשי', tag: 'תמונת מצב של המדדים ושל המדדים הפוטנציאליים — והמשימה שכל אחד מהם ממתין לה.' },
    ind: { title: 'ניהול מדדים', tag: 'המדדים, ההערות והחלטות הצוות — כולם בגיליון אחד. כל שינוי נרשם ביומן עם השם, המועד והסיבה.' },
    pot: { title: 'ניהול פוטנציאל מדדים', tag: 'מדדים שנבחנים לפני כניסה למפה. הסטטוס של כל מדד הוא המשימה שלו — מהבחינה העקרונית, דרך הגדרת השליפה ועד האישור. הערות, החלטות ויומן כמו במדדים.' },
    all: { title: 'מבט משולב — מדדים קיימים ופוטנציאליים', tag: 'כל המדדים של נושא או תת נושא במקום אחד: הקיימים לצד הפוטנציאליים. לחיצה על מדד פותחת אותו במסך צד, ליד הרשימה.' },
    exp: { title: 'הסברי נושאים ותתי נושאים', tag: 'ההסברים העסקיים שמוצגים ב-i ובמסך ההסברים המתודולוגיים. נשמרים בלשונית «הסברי נושאים», וכל שינוי נרשם ביומן עם הנוסח הקודם.' }
  };

  /* ---------- עזרים ---------- */

  function $(id) { return d.getElementById(id); }

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/[&<>"]/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
      });
  }

  function today() {
    var t = new Date();
    return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2);
  }

  function list(name) { return S.lists[name] || DEF_LISTS[name] || []; }

  var toastTimer = null;
  function toast(msg, bad) {
    var el = $('toast');
    el.textContent = msg;
    el.className = 'toast on' + (bad ? ' bad' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'toast'; }, bad ? 5200 : 2600);
  }

  /* מה מוצג בשכבת הטעינה, לפי הפעולה שרצה */
  var LOADING = {
    bootstrap: 'טוען נתונים…',
    seed: 'מאתחל את רשימת המדדים…',
    saveIndicator: 'שומר…',
    saveRow: 'שומר…',
    retireIndicator: 'מוריד מדד…',
    deleteRow: 'מוחק…',
    addComment: 'שומר הערה…',
    updateComment: 'מעדכן הערה…',
    ingest: 'מושך הערות מהסדנה…',
    'export': 'מייצא…',
    saveExplanation: 'שומר הסבר…',
    addSubtopic: 'מוסיף תת נושא…',
    renameTopic: 'מעדכן את השם בגיליון…'
  };

  function busy(on, msg) {
    var box = $('load');
    if (on && msg) $('loadTx').textContent = msg;
    box.hidden = !on;
  }

  /** ערכים ייחודיים של עמודה בשורות נתונות, בתוספת ערכים קבועים */
  function values(rows, field, extra) {
    var seen = {}, out = [];
    function add(v) { v = String(v || '').trim(); if (v && !seen[v]) { seen[v] = 1; out.push(v); } }
    (extra || []).forEach(add);
    rows.forEach(function (r) { add(r[field]); });
    return out.sort(function (a, b) { return a.localeCompare(b, 'he'); });
  }

  function themeNames() {
    return DATA_THEMES.map(function (t) { return t.name; });
  }
  function subNames() {
    var out = [];
    DATA_THEMES.forEach(function (t) { out = out.concat(t.subs || []); });
    return out;
  }

  /** הצעות לשדה combo: מהישות עצמה, ומעמודה מקבילה בלשונית המדדים אם הוגדרה */
  function suggest(kind, f) {
    var extra = f.also ? values(S.ind, f.also, []) : [];
    return values(ENT[kind].rows(), f.h, extra);
  }

  /** ערכי הרשימה הסגורה של שדה — מ-data.js לנושאים, מהשרת לסטטוסים */
  function listFor(src) {
    if (src === 'themes') return themeNames();
    if (src === 'subs') return subNames();
    return list(src);
  }

  /** תתי הנושאים של נושא נתון. נושא ריק — כל תתי הנושאים. */
  function subsOf(theme) {
    if (!theme) return subNames();
    for (var i = 0; i < DATA_THEMES.length; i++) {
      if (DATA_THEMES[i].name === theme) return (DATA_THEMES[i].subs || []).slice();
    }
    return subNames();
  }

  /** אלמנט של שדה בחלונית לפי הכותרת שלו */
  function fEl(kind, h) {
    var fs = ENT[kind].fields;
    for (var i = 0; i < fs.length; i++) if (fs[i].h === h) return $('f_' + i);
    return null;
  }

  /** ממלא select בערכים, ושומר ערך קיים שאינו ברשימה כדי לא לאבד נתון */
  function fillList(sel, items, cur) {
    var opts = ['<option value=""></option>'];
    var seen = false;
    items.forEach(function (v) {
      if (v === cur) seen = true;
      opts.push('<option' + (v === cur ? ' selected' : '') + '>' + esc(v) + '</option>');
    });
    if (cur && !seen) opts.push('<option selected>' + esc(cur) + '</option>');
    sel.innerHTML = opts.join('');
  }

  /** select של מסנן: תווית «הכול» ואחריה הערכים, בלי לאבד את הבחירה הנוכחית */
  function fillSel(id, label, items) {
    var sel = $(id);
    if (!sel) return;
    var cur = sel.value;
    sel.innerHTML = '<option value="">' + esc(label) + '</option>' +
      items.map(function (v) {
        var val = Array.isArray(v) ? v[0] : v, tx = Array.isArray(v) ? v[1] : v;
        return '<option value="' + esc(val) + '"' + (val === cur ? ' selected' : '') + '>' + esc(tx) + '</option>';
      }).join('');
  }

  function stPill(v) {
    return '<span class="st ' + (ST_CLASS[v] || 'st-new') + '">' + esc(v || '—') + '</span>';
  }

  function byKey(rows, col, id) {
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][col]) === String(id)) return rows[i];
    }
    return null;
  }
  function byId(id) { return byKey(S.ind, 'מזהה', id); }

  function hay(r, cols) {
    return cols.map(function (c) { return r[c] || ''; }).join(' ').toLowerCase();
  }

  /* ---------- שיחה עם השרת ---------- */

  function api(action, extra) {
    var url = w.KYD && w.KYD.collect && w.KYD.collect.url && w.KYD.collect.url();
    if (!url) return Promise.reject(new Error('לא מוגדרת כתובת נקודת קליטה ב-assets/collect.js.'));

    var body = { action: action, pass: S.pass, who: S.who };
    for (var k in extra) body[k] = extra[k];

    /* text/plain הוא simple request — בלי preflight, ש-Apps Script אינו עונה לו */
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.text();
    }).then(function (txt) {
      var j;
      try { j = JSON.parse(txt); }
      catch (e) { throw new Error('תשובה לא צפויה מהשרת: ' + txt.slice(0, 160)); }
      if (j.ok === false) throw new Error(j.error || 'שגיאה לא ידועה');
      return j;
    });
  }

  /** מריצה פעולה, מרעננת מה שחזר ומדווחת למשתמש */
  function run(action, extra, okMsg) {
    busy(true, LOADING[action] || 'טוען…');
    return api(action, extra).then(function (r) {
      if (r.indicators) S.ind = r.indicators;
      if (r.comments) S.cmt = r.comments;
      if (r.potentials) S.pot = r.potentials;
      if (r.potComments) S.pcmt = r.potComments;
      if (r.explanations) S.exp = r.explanations;
      if (r.explanation) mergeExp(r.explanation);
      if (r.explanations || r.explanation) syncTaxonomy();
      if (r.scores) S.score = r.scores;
      if (r.changes) S.chg = r.changes;
      if (r.lists) S.lists = r.lists;
      if (r.indicator) merge('ind', r.indicator);
      if (r.kind && r.row) merge(r.kind, r.row);
      if (okMsg) toast(okMsg);
      afterData();
      return r;
    }).catch(function (err) {
      toast(err.message, true);
      throw err;
    }).finally(function () { busy(false); });
  }

  /** מחליף שורה יחידה ברשימה בלי טעינה מלאה מחדש */
  function merge(kind, row) {
    var e = ENT[kind], rows = e.rows();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][e.idCol]) === String(row[e.idCol])) { rows[i] = row; return; }
    }
    rows.push(row);
  }

  /* ---------- כניסה ---------- */

  function saveAuth() {
    try { sessionStorage.setItem(STORE, JSON.stringify({ who: S.who, pass: S.pass })); } catch (e) {}
  }
  function loadAuth() {
    try {
      var a = JSON.parse(sessionStorage.getItem(STORE));
      if (a && a.pass) { S.who = a.who || ''; S.pass = a.pass; return true; }
    } catch (e) {}
    return false;
  }
  function clearAuth() {
    try { sessionStorage.removeItem(STORE); } catch (e) {}
  }

  /* נעילת הדף מאחורי השער: טשטוש (body.locked), ו-inert על כל מה שמחוץ לשער — כדי שלא
     יהיה אפשר להגיע אליו גם ב-Tab, ולא רק בעכבר. הנעילה כאן היא חוויית שימוש בלבד: לפני
     הכניסה אין בדף נתונים מהגיליון, וכל בקשה לשרת בלי הסיסמה נדחית ב-manageApi. */
  function lockPage(on) {
    d.body.classList.toggle('locked', on);
    Array.prototype.forEach.call(d.body.children, function (el) {
      if (el.id !== 'gate' && el.id !== 'toast') el.inert = on;
    });
  }

  function enter() {
    lockPage(false);
    $('gate').classList.remove('on');
    $('navUser').innerHTML =
      '<span class="nm">' + esc(S.who) + '</span><span class="dv">ניהול</span>' +
      '<button type="button" id="outBtn">יציאה</button>';
    $('outBtn').addEventListener('click', function () {
      clearAuth();
      w.location.reload();
    });
  }

  function bootstrap() {
    return run('bootstrap').then(function (r) {
      enter();
      var g = r.ingested || {};
      if (g.added || g.updated) {
        toast('נמשכו מהסדנה: ' + (g.added || 0) + ' הערות חדשות, ' + (g.updated || 0) + ' עודכנו');
      }
      if (!r.potentials) {
        toast('השרת עדיין בגרסה הקודמת — פרסמו מחדש את ה-Web App כדי להפעיל את פוטנציאל המדדים.', true);
      }
    });
  }

  /* השער מכסה את כל הדף, כולל פס הניווט, ובלי סיסמה אין כאן מה לעשות. «חזרה» (או Esc)
     מחזירה לדף באתר שממנו הגיעו, ומי שפתח את המסך ישירות — לדף הבית. */
  function leave() {
    var fromSite = d.referrer && d.referrer.indexOf(w.location.origin + '/') === 0;
    if (fromSite && w.history.length > 1) w.history.back();
    else w.location.href = 'index.html';
  }

  function gate() {
    lockPage(true);
    $('gate').classList.add('on');
    $('gName').value = S.who || '';
    setTimeout(function () { ($('gName').value ? $('gPass') : $('gName')).focus(); }, 40);
  }

  /* ---------- ציון והתייחסות ---------- */

  /** הציון הממוצע שנאסף עד כה למדד, או null אם טרם דירגו אותו */
  function scoreOf(id) {
    var s = S.score[String(id)];
    return s && s.n ? s : null;
  }

  /* חמישה כוכבים במילוי חלקי לפי הממוצע — הכוכב האחרון נחתך בחלקו, כדי
     ש-3.4 ייראה שונה מ-3.8 ולא ייעגל לאותה תמונה. */
  function starBar(avg) {
    var pc = Math.max(0, Math.min(100, (avg / 5) * 100));
    return '<span class="sbar"><span class="on" style="width:' + pc.toFixed(1) + '%">★★★★★</span>' +
      '<span class="off">★★★★★</span></span>';
  }

  /** תא הציון בטבלה: ממוצע, כוכבים ומספר המדרגים */
  function scoreCell(id) {
    var s = scoreOf(id);
    if (!s) return '<td><span class="sc zero">—</span></td>';
    return '<td><span class="sc" title="' + s.n + ' מדרגים">' +
      '<b>' + s.avg.toFixed(1) + '</b>' + starBar(s.avg) +
      '<i>' + s.n + '</i></span></td>';
  }

  function cmtsOf(scope) { return scope === 'pot' ? S.pcmt : S.cmt; }

  function isReply(c) { return !!String(c['בתגובה להערה'] || '').trim(); }

  /** הערות פתוחות של פריט — רק הערות-אם, לא תגובות */
  function openCount(id, scope) {
    return cmtsOf(scope || 'ind').filter(function (c) {
      return String(c['מזהה מדד']) === String(id) && !isReply(c) &&
             String(c['סטטוס טיפול'] || '').trim() === 'פתוח';
    }).length;
  }

  /** ערך «במפה» מנורמל: ריק נחשב «לא במפה» */
  function inMap(r) { return String(r['במפה']).trim() === '1' ? '1' : '0'; }

  function live(r) { return !ST_DOWN[String(r['סטטוס']).trim()]; }

  /** מדד שאיש לא התייחס אליו: אין לו דירוג ואין עליו אף הערה */
  function noRef(r) {
    var id = String(r['מזהה']);
    if (scoreOf(id)) return false;
    return !S.cmt.some(function (c) { return String(c['מזהה מדד']) === id && !isReply(c); });
  }

  /* ---------- מסך ראשי ---------- */

  /* בלי go — מדד-על לקריאה בלבד, שאין מאחוריו מסך מסונן */
  function kpi(v, label, sub, go) {
    var tag = go ? 'button' : 'div';
    return '<' + tag + (go ? ' type="button" data-go="' + esc(go) + '"' : '') + ' class="kpi mg-kpi">' +
      '<div class="v">' + v + '</div><div class="l">' + esc(label) + '</div>' +
      '<div class="s">' + sub + '</div></' + tag + '>';
  }

  /**
   * שורות של גרף עמודות אופקי, בעיצוב .bars של מסך תפיסת המדידה — סדרה אחת,
   * צבע אחד. ריחוף מציג את הפירוט ב-title, ולחיצה עוברת למסך המסונן.
   */
  function barsHtml(items, kind) {
    var max = 0;
    items.forEach(function (it) { max = Math.max(max, it.n); });
    if (!max) return '<div class="empty">אין עדיין נתונים</div>';
    return items.map(function (it) {
      var pc = it.n ? Math.max(2, (it.n / max) * 100) : 0;
      return '<button type="button" class="bar mg-bar" data-kind="' + kind + '" data-val="' + esc(it.key) +
        '" title="' + esc(it.tip || '') + '">' +
        '<span class="lb">' + esc(it.label) + '</span>' +
        '<span class="tr"><span class="fl" style="width:' + pc.toFixed(1) + '%"></span>' +
        '<span class="vl">' + it.n + '</span>' + (it.note ? '<span class="nt">' + esc(it.note) + '</span>' : '') +
        '</span></button>';
    }).join('');
  }

  function renderHome() {
    var liveInd = S.ind.filter(live);
    var onMap = liveInd.filter(function (r) { return inMap(r) === '1'; });
    var noRefN = onMap.filter(noRef).length;
    var open = S.pot.filter(potOpen);
    var waitPull = S.pot.filter(function (p) { return String(p['סטטוס']).trim() === POT_WAIT_PULL; }).length;

    $('homeKpis').innerHTML =
      kpi(liveInd.length, 'מדדים במערכת', onMap.length + ' מוצגים במפה', 'ind') +
      kpi(noRefN, 'מדדים ללא התייחסות', 'מתוך ' + onMap.length + ' שבמפה — בלי דירוג ובלי הערה') +
      kpi(S.pot.length, 'מדדים פוטנציאליים', open.length + ' עם משימה פתוחה', 'pot') +
      kpi(waitPull, 'ממתינים להגדרת שליפה', 'אושרו עקרונית — המשימה הבאה היא הגדרת השליפה', 'pull');

    /* מדדים פוטנציאליים לפי נושא — כל חמשת הנושאים, גם מה שעוד ריק */
    var byTheme = {}, statuses = {};
    S.pot.forEach(function (p) {
      var t = String(p['נושא'] || '').trim() || '';
      byTheme[t] = (byTheme[t] || 0) + 1;
      statuses[t] = statuses[t] || {};
      var st = String(p['סטטוס'] || '').trim() || 'ללא סטטוס';
      statuses[t][st] = (statuses[t][st] || 0) + 1;
    });
    var themes = themeNames();
    Object.keys(byTheme).forEach(function (t) { if (t && themes.indexOf(t) < 0) themes.push(t); });
    var tItems = themes.map(function (t) {
      return { key: t, label: t, n: byTheme[t] || 0, tip: tipOf(statuses[t]) };
    });
    if (byTheme['']) tItems.push({ key: '__none', label: 'ללא נושא', n: byTheme[''], tip: tipOf(statuses['']) });
    $('potBars').innerHTML = barsHtml(tItems, 'pot');

    /* מדדים פוטנציאליים לפי סטטוס — כלומר לפי המשימה שהם ממתינים לה, בסדר ההתקדמות */
    var bySt = {};
    S.pot.forEach(function (p) {
      var st = String(p['סטטוס'] || '').trim();
      bySt[st] = (bySt[st] || 0) + 1;
    });
    var order = list('סטטוס פוטנציאל').slice();
    Object.keys(bySt).forEach(function (k) { if (k && order.indexOf(k) < 0) order.push(k); });
    var sItems = order.filter(function (k) { return bySt[k]; }).map(function (k) {
      return { key: k, label: k, n: bySt[k], tip: bySt[k] + ' מדדים' };
    });
    if (bySt['']) sItems.push({ key: '__none', label: 'ללא סטטוס', n: bySt[''] });
    $('stBars').innerHTML = sItems.length ? barsHtml(sItems, 'st')
      : '<div class="empty">עדיין אין מדדים פוטנציאליים</div>';
  }

  function tipOf(m) {
    if (!m) return '';
    return Object.keys(m).map(function (k) { return m[k] + ' ' + k; }).join(' · ');
  }

  /* ---------- מסך המדדים ---------- */

  function matches(r) {
    var q = $('q').value.trim().toLowerCase();
    var mp = $('fMap').value;
    if (mp !== '' && inMap(r) !== mp) return false;
    var pairs = [['fTheme', 'נושא'], ['fSub', 'תת נושא'], ['fStatus', 'סטטוס'], ['fSource', 'מקור המידע']];
    for (var i = 0; i < pairs.length; i++) {
      var v = $(pairs[i][0]).value;
      if (v && String(r[pairs[i][1]] || '') !== v) return false;
    }
    if (q && hay(r, ['מזהה', 'שם המדד', 'שם מקוצר', 'נושא', 'תת נושא']).indexOf(q) < 0) return false;
    return true;
  }

  function renderInd() {
    var cols = shownCols();
    $('indHead').innerHTML = '<tr>' +
      cols.map(function (c) { return '<th>' + esc(c.lab || c.k) + '</th>'; }).join('') + '</tr>';

    var rows = S.ind.filter(matches).sort(function (a, b) {
      return String(a['נושא']).localeCompare(String(b['נושא']), 'he') ||
             String(a['תת נושא']).localeCompare(String(b['תת נושא']), 'he') ||
             String(a['שם המדד']).localeCompare(String(b['שם המדד']), 'he');
    });

    var span = cols.length;
    if (!rows.length) {
      $('indBody').innerHTML = '<tr><td colspan="' + span + '" class="empty">אין מדדים תואמים</td></tr>';
      return;
    }

    $('indBody').innerHTML = rows.map(function (r) {
      return '<tr data-kind="ind" data-id="' + esc(r['מזהה']) + '">' +
        cols.map(function (c) { return c.cell(r); }).join('') + '</tr>';
    }).join('');
  }

  /* בוחר העמודות: תיבות סימון לכל עמודה אפשרית, ו«ברירת מחדל» שמחזירה את הבחירה המקורית */
  function renderColPick() {
    var on = {};
    shownCols().forEach(function (c) { on[c.k] = 1; });
    $('colPickList').innerHTML = IND_COLS.map(function (c) {
      return '<label><input type="checkbox" value="' + esc(c.k) + '"' + (on[c.k] ? ' checked' : '') + '> ' +
        esc(c.k) + (c.def ? ' <i>ברירת מחדל</i>' : '') + '</label>';
    }).join('');
  }

  function wireColPick() {
    var box = $('colPick');
    $('colBtn').addEventListener('click', function (e) {
      e.stopPropagation();
      if (box.hidden) renderColPick();
      box.hidden = !box.hidden;
      $('colBtn').classList.toggle('on', !box.hidden);
    });
    box.addEventListener('click', function (e) { e.stopPropagation(); });
    d.addEventListener('click', function () {
      if (!box.hidden) { box.hidden = true; $('colBtn').classList.remove('on'); }
    });
    $('colPickList').addEventListener('change', function () {
      var keys = [].slice.call($('colPickList').querySelectorAll('input:checked'))
        .map(function (i) { return i.value; });
      if (!keys.length) { toast('צריך להשאיר לפחות עמודה אחת', true); renderColPick(); return; }
      saveCols(keys);
      renderInd();
    });
    $('colReset').addEventListener('click', function () { saveCols(null); renderColPick(); renderInd(); });
  }

  function renderSeed() {
    var box = $('seedBox');
    if (S.ind.length) { box.innerHTML = ''; return; }
    var n = DATA_IND.length;
    box.innerHTML =
      '<div class="mg-seed"><div class="tx"><b>לשונית האינדיקטורים ריקה.</b> אפשר לאתחל אותה ' +
      'מרשימת המדדים שבקוד הכלי (' + n + ' מדדים ב-assets/data.js). האתחול אפשרי פעם אחת בלבד — ' +
      'מרגע שיש שורות בלשונית, היא מקור האמת.</div>' +
      '<button class="btn-primary" id="seedBtn" type="button">אתחול מ-data.js</button></div>';
    $('seedBtn').addEventListener('click', function () {
      if (!n) return toast('לא נטענו מדדים מ-data.js', true);
      run('seed', { indicators: DATA_IND }, 'אותחלו ' + n + ' מדדים').catch(function () {});
    });
  }

  /* ---------- מסך פוטנציאל המדדים ---------- */

  function potMatches(r) {
    var q = $('pq').value.trim().toLowerCase();
    if ($('pStatus').value === '__open' && !potOpen(r)) return false;
    var pairs = [['pTheme', 'נושא'], ['pSub', 'תת נושא'], ['pStatus', 'סטטוס'], ['pSource', 'מקור הנתונים']];
    for (var i = 0; i < pairs.length; i++) {
      if (pairs[i][0] === 'pStatus' && $('pStatus').value === '__open') continue;
      var v = $(pairs[i][0]).value;
      if (v === '__none') { if (String(r[pairs[i][1]] || '').trim()) return false; continue; }
      if (v && String(r[pairs[i][1]] || '') !== v) return false;
    }
    if (S.popenOnly && !openCount(r['מזהה זמני'], 'pot')) return false;
    if (q && hay(r, ['מזהה זמני', 'שם מדד', 'הסבר על שיטת המדידה', 'נושא', 'תת נושא']).indexOf(q) < 0) return false;
    return true;
  }

  function renderPot() {
    var theme = $('pTheme').value, status = $('pStatus').value;
    fillSel('pTheme', 'כל הנושאים', values(S.pot, 'נושא', themeNames()));
    if (theme === '__none') $('pTheme').insertAdjacentHTML('beforeend', '<option value="__none" selected>ללא נושא</option>');
    fillSel('pSub', 'כל תתי הנושאים', values(S.pot, 'תת נושא', subsOf($('pTheme').value === '__none' ? '' : $('pTheme').value)));
    fillSel('pStatus', 'כל הסטטוסים', [['__open', 'כל המשימות הפתוחות']].concat(potStatuses()));
    if (status === '__none') $('pStatus').insertAdjacentHTML('beforeend', '<option value="__none" selected>ללא סטטוס</option>');
    fillSel('pSource', 'כל מקורות הנתונים', values(S.pot, 'מקור הנתונים', []));

    var order = list('סטטוס פוטנציאל');
    var rows = S.pot.filter(potMatches).sort(function (a, b) {
      return potKey(order, a) - potKey(order, b) ||
             String(a['נושא']).localeCompare(String(b['נושא']), 'he') ||
             String(a['תת נושא']).localeCompare(String(b['תת נושא']), 'he') ||
             String(a['שם מדד']).localeCompare(String(b['שם מדד']), 'he');
    });

    if (!rows.length) {
      $('potBody').innerHTML = '<tr><td colspan="8" class="empty">' +
        (S.pot.length ? 'אין מדדים פוטנציאליים תואמים' : 'עדיין אין מדדים פוטנציאליים. «+ מדד פוטנציאלי» מוסיף את הראשון.') +
        '</td></tr>';
      return;
    }
    $('potBody').innerHTML = rows.map(function (r) {
      var n = openCount(r['מזהה זמני'], 'pot');
      return '<tr data-kind="pot" data-id="' + esc(r['מזהה זמני']) + '">' +
        '<td class="id">' + esc(r['מזהה זמני']) +
          (String(r['מזהה מדד'] || '').trim()
            ? '<span class="lk" title="המזהה שהמדד יקבל בלשונית המדדים">← מדד ' + esc(r['מזהה מדד']) + '</span>' : '') +
          '</td>' +
        '<td class="nm">' + esc(r['שם מדד'] || '(ללא שם)') +
          (r['הסבר על שיטת המדידה'] ? '<span class="sb">' + esc(clip(r['הסבר על שיטת המדידה'], 90)) + '</span>' : '') + '</td>' +
        '<td class="task">' + stPill(r['סטטוס']) + '</td>' +
        '<td class="mut">' + esc(r['נושא']) + '</td>' +
        '<td class="mut">' + esc(r['תת נושא']) + '</td>' +
        '<td class="mut">' + esc(r['מקור הנתונים']) + '</td>' +
        '<td><span class="oc' + (n ? '' : ' zero') + '">' + (n || '—') + '</span></td>' +
        '<td class="mut">' + esc(r['עודכן בתאריך']) + '</td>' +
        '</tr>';
    }).join('');
  }

  /** סטטוסי המדדים הפוטנציאליים בסדר ההתקדמות, ואחריהם ערכים ישנים שעוד נמצאים בגיליון */
  function potStatuses() {
    var out = list('סטטוס פוטנציאל').slice();
    values(S.pot, 'סטטוס', []).forEach(function (v) { if (out.indexOf(v) < 0) out.push(v); });
    return out;
  }

  /** מקום בסדר ההתקדמות; סטטוס שאינו ברשימה — בסוף */
  function rank(order, v) {
    var i = order.indexOf(String(v || '').trim());
    return i < 0 ? order.length : i;
  }

  /* סדר הטבלה: קודם משימות פתוחות, מהמתקדמת ביותר (הכי קרובה לכניסה למפה);
     אחריהן מדדים שאין להם עוד משימה — אושר, לא זמין, נדחה */
  function potKey(order, r) {
    var k = rank(order, r['סטטוס']);
    return potOpen(r) ? -k : 100 + k;
  }

  function clip(s, n) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }

  /* ---------- מבט משולב ----------
     מדדים קיימים ופוטנציאליים בטבלה אחת. מדד פוטנציאלי שכבר עבר למדדים אינו מוצג —
     הוא מופיע כמדד הקיים. הסטטוס של מדד פוטנציאלי הוא המשימה שלו. */

  function allRows() {
    var out = S.ind.map(function (r) {
      return { kind: 'ind', id: r['מזהה'], name: r['שם המדד'], st: r['סטטוס'],
               theme: r['נושא'], sub: r['תת נושא'], src: r['מקור המידע'], short: r['שם מקוצר'] };
    });
    S.pot.forEach(function (r) {
      if (String(r['סטטוס'] || '').trim() === POT_PROMOTE) return;
      out.push({ kind: 'pot', id: r['מזהה זמני'], name: r['שם מדד'], st: r['סטטוס'],
                 theme: r['נושא'], sub: r['תת נושא'], src: r['מקור הנתונים'], short: '' });
    });
    return out;
  }

  var KIND_LAB = { ind: 'קיים', pot: 'פוטנציאלי' };

  /** הערכים של סלייסר — רק מה שמופיע בפועל במדדים, כך שנושא או תת נושא שנשארו
      ריקים אחרי איחוד או שינוי שם אינם מוצגים. תת נושא מצטמצם לנושאים שנבחרו. */
  function slicerOpts(f, all) {
    var F = S.allF, src = all;
    if (f === 'sub' && F.theme.length) src = all.filter(function (x) { return F.theme.indexOf(String(x.theme || '')) >= 0; });
    var n = {};
    src.forEach(function (x) { var v = String(x[f] || '').trim(); if (v) n[v] = (n[v] || 0) + 1; });
    var keys = Object.keys(n);
    if (f === 'kind') keys.sort(function (a, b) { return a === 'ind' ? -1 : b === 'ind' ? 1 : 0; });
    else if (f === 'st') {
      var oi = list('סטטוס'), op = list('סטטוס פוטנציאל');
      var rk = function (v) { var i = oi.indexOf(v); if (i >= 0) return i; i = op.indexOf(v); return i >= 0 ? 50 + i : 99; };
      keys.sort(function (a, b) { return rk(a) - rk(b) || a.localeCompare(b, 'he'); });
    } else keys.sort(function (a, b) { return a.localeCompare(b, 'he'); });
    return keys.map(function (k) { return { v: k, t: f === 'kind' ? KIND_LAB[k] : k, n: n[k] }; });
  }

  /** מקום בסדר הסטטוסים: קודם סטטוסי המדדים, אחריהם משימות הפוטנציאליים */
  function stRank(x) {
    var L = x.kind === 'ind' ? list('סטטוס') : list('סטטוס פוטנציאל');
    return (x.kind === 'ind' ? 0 : 100) + rank(L, x.st);
  }

  function allCmp(a, b) {
    var he = function (x, y) { return String(x || '').localeCompare(String(y || ''), 'he'); };
    var base = he(a.theme, b.theme) || he(a.sub, b.sub) ||
      (a.kind === b.kind ? 0 : a.kind === 'ind' ? -1 : 1) || stRank(a) - stRank(b) || he(a.name, b.name);
    var k = S.allSort.k;
    if (!k) return base;
    var c = k === 'st' ? stRank(a) - stRank(b)
          : k === 'kind' ? (a.kind === b.kind ? 0 : a.kind === 'ind' ? -1 : 1)
          : he(a[k], b[k]);
    /* ערך ריק תמיד בסוף, בכל כיוון מיון */
    if (k !== 'st' && k !== 'kind') {
      var ea = !String(a[k] || '').trim(), eb = !String(b[k] || '').trim();
      if (ea !== eb) return ea ? 1 : -1;
    }
    return c * S.allSort.dir || base;
  }

  function sliceLabel(f, opts) {
    var sel = S.allF[f];
    if (!sel.length) return 'הכל';
    if (sel.length === 1) {
      var o = opts.filter(function (x) { return x.v === sel[0]; })[0];
      return o ? o.t : sel[0];
    }
    return sel.length + ' נבחרו';
  }

  /** בונה את כפתורי הסלייסרים. חלונית פתוחה נבנית מחדש רק כשצריך — כדי לא לאבד את החיפוש */
  function renderSlicers(all) {
    $('scr_all').querySelectorAll('.msl').forEach(function (box) {
      var f = box.getAttribute('data-f'), opts = slicerOpts(f, all);
      /* בחירה שכבר אינה אפשרית (למשל תת נושא של נושא שהוסר) — יוצאת מהסינון */
      var avail = opts.map(function (o) { return o.v; });
      S.allF[f] = S.allF[f].filter(function (v) { return avail.indexOf(v) >= 0; });
      if (!box.firstChild) {
        box.innerHTML = '<button type="button" aria-haspopup="true"><span class="l">' + esc(box.getAttribute('data-lab')) +
          ':</span><span class="v"></span></button>' +
          '<div class="pop" hidden><input type="search" placeholder="חיפוש…" aria-label="חיפוש ב' +
          esc(box.getAttribute('data-lab')) + '"><div class="ph"><button type="button" data-a="all">בחירת הכל</button>' +
          '<button type="button" data-a="none">ניקוי</button></div><div class="ls"></div></div>';
      }
      box.querySelector('.v').textContent = sliceLabel(f, opts);
      box.classList.toggle('has', S.allF[f].length > 0);
      var pop = box.querySelector('.pop');
      if (!pop.hidden && S.allOpen === f && box.getAttribute('data-built') === '1') return;
      box.querySelector('.ls').innerHTML = opts.length ? opts.map(function (o) {
        return '<label data-t="' + esc(String(o.t).toLowerCase()) + '"><input type="checkbox" value="' + esc(o.v) + '"' +
          (S.allF[f].indexOf(o.v) >= 0 ? ' checked' : '') + '><span>' + esc(o.t) + '</span><i>' + o.n + '</i></label>';
      }).join('') : '<div class="none">אין ערכים</div>';
      box.setAttribute('data-built', pop.hidden ? '0' : '1');
      filterSlicer(box);
    });
    var any = Object.keys(S.allF).some(function (k) { return S.allF[k].length; }) || $('aq').value.trim();
    $('aClear').hidden = !any;
  }

  function filterSlicer(box) {
    var q = box.querySelector('.pop input[type=search]').value.trim().toLowerCase();
    box.querySelectorAll('.ls label').forEach(function (l) {
      l.hidden = q && l.getAttribute('data-t').indexOf(q) < 0;
    });
  }

  function closeSlicers() {
    S.allOpen = null;
    $('scr_all').querySelectorAll('.msl').forEach(function (box) {
      box.classList.remove('open');
      box.querySelector('.pop') && (box.querySelector('.pop').hidden = true);
    });
  }

  function wireSlicers() {
    var root = $('scr_all');
    root.addEventListener('click', function (e) {
      var box = e.target.closest('.msl');
      if (!box) return;
      e.stopPropagation();
      var f = box.getAttribute('data-f'), pop = box.querySelector('.pop');
      if (e.target.closest('.msl > button')) {
        var wasOpen = !pop.hidden;
        closeSlicers();
        if (!wasOpen) {
          S.allOpen = f;
          box.setAttribute('data-built', '0');
          pop.hidden = false;
          box.classList.add('open');
          renderSlicers(allRows());
          box.setAttribute('data-built', '1');
          pop.querySelector('input[type=search]').value = '';
          filterSlicer(box);
          pop.querySelector('input[type=search]').focus();
        }
        return;
      }
      var a = e.target.closest('.ph button');
      if (a) {
        if (a.getAttribute('data-a') === 'none') S.allF[f] = [];
        else S.allF[f] = [].slice.call(box.querySelectorAll('.ls label:not([hidden]) input')).map(function (i) { return i.value; });
        box.querySelectorAll('.ls input').forEach(function (i) { i.checked = S.allF[f].indexOf(i.value) >= 0; });
        renderAll();
      }
    });
    root.addEventListener('change', function (e) {
      var box = e.target.closest('.msl');
      if (!box || e.target.type !== 'checkbox') return;
      var f = box.getAttribute('data-f');
      S.allF[f] = [].slice.call(box.querySelectorAll('.ls input:checked')).map(function (i) { return i.value; });
      renderAll();
    });
    root.addEventListener('input', function (e) {
      var box = e.target.closest('.msl');
      if (box && e.target.type === 'search') filterSlicer(box);
    });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && S.allOpen) { e.stopPropagation(); closeSlicers(); }
    });
    d.addEventListener('click', function () { if (S.allOpen) closeSlicers(); });

    root.querySelector('thead').addEventListener('click', function (e) {
      var th = e.target.closest('th[data-k]');
      if (!th) return;
      var k = th.getAttribute('data-k');
      /* לחיצה ראשונה — עולה, שנייה — יורד, שלישית — חזרה לסדר ברירת המחדל */
      if (S.allSort.k !== k) S.allSort = { k: k, dir: 1 };
      else if (S.allSort.dir === 1) S.allSort.dir = -1;
      else S.allSort = { k: '', dir: 1 };
      renderAll();
    });
    $('aq').addEventListener('input', renderAll);
    $('aClear').addEventListener('click', function () {
      Object.keys(S.allF).forEach(function (k) { S.allF[k] = []; });
      $('aq').value = '';
      renderAll();
    });
  }

  function renderAll() {
    var all = allRows();
    renderSlicers(all);
    var F = S.allF;
    var q = $('aq').value.trim().toLowerCase();
    var hit = function (f, x) { return !F[f].length || F[f].indexOf(String(x[f] || '').trim()) >= 0; };
    var rows = all.filter(function (x) {
      if (!hit('theme', x) || !hit('sub', x) || !hit('kind', x) || !hit('st', x)) return false;
      if (q && [x.id, x.name, x.short, x.theme, x.sub, x.src].join(' ').toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(allCmp);

    $('scr_all').querySelectorAll('th[data-k]').forEach(function (th) {
      var on = th.getAttribute('data-k') === S.allSort.k;
      th.classList.toggle('asc', on && S.allSort.dir === 1);
      th.classList.toggle('desc', on && S.allSort.dir === -1);
      th.setAttribute('aria-sort', on ? (S.allSort.dir === 1 ? 'ascending' : 'descending') : 'none');
    });

    var ni = rows.filter(function (x) { return x.kind === 'ind'; }).length;
    $('aCount').textContent = rows.length + ' מדדים · ' + ni + ' קיימים · ' + (rows.length - ni) + ' פוטנציאליים';

    if (!rows.length) {
      $('allBody').innerHTML = '<tr><td colspan="6" class="empty">אין מדדים תואמים</td></tr>';
      return;
    }
    var sel = S.sel || {};
    $('allBody').innerHTML = rows.map(function (x) {
      var on = sel.kind === x.kind && String(sel.id) === String(x.id);
      return '<tr data-kind="' + x.kind + '" data-id="' + esc(x.id) + '"' + (on ? ' class="sel"' : '') + '>' +
        '<td class="nm">' + esc(x.name || '(ללא שם)') +
          (x.short && x.short !== x.name ? '<span class="sb">' + esc(x.short) + '</span>' : '') + '</td>' +
        '<td><span class="typ ' + x.kind + '">' + KIND_LAB[x.kind] + '</span></td>' +
        '<td>' + (x.st ? '<span class="sdot ' + (ST_CLASS[x.st] || 'st-new') + '">' + esc(x.st) + '</span>' : '<span class="mut">—</span>') + '</td>' +
        '<td class="mut">' + esc(x.theme) + '</td>' +
        '<td class="mut">' + esc(x.sub) + '</td>' +
        '<td class="mut">' + esc(x.src) + '</td>' +
        '</tr>';
    }).join('');
  }

  /** מסמן בטבלת המבט המשולב את השורה שפתוחה בחלונית */
  function markSel() {
    var sel = S.sel || {};
    $('allBody').querySelectorAll('tr[data-id]').forEach(function (tr) {
      tr.classList.toggle('sel', tr.getAttribute('data-kind') === sel.kind &&
        tr.getAttribute('data-id') === String(sel.id));
    });
  }

  /* ---------- חלונית העריכה ---------- */

  function field(kind, f, i, val, isNew) {
    if (f.sep) return '<div class="mg-sep">' + esc(f.sep) + '</div>';
    var id = 'f_' + i;
    var cls = 'mg-f' + (f.wide ? ' wide' : '');
    var head = '<label class="' + cls + '"><span>' + esc(f.lab || f.h) + '</span>';

    if (f.t === 'area') {
      return head + '<textarea id="' + id + '">' + esc(val) + '</textarea></label>';
    }
    if (f.t === 'date') {
      return head + '<input type="date" id="' + id + '" value="' + esc(val) + '"></label>';
    }
    if (f.t === 'sel') {
      var o = f.opts.map(function (p) {
        return '<option value="' + esc(p[0]) + '"' +
               (String(val) === p[0] ? ' selected' : '') + '>' + esc(p[1]) + '</option>';
      }).join('');
      return head + '<select id="' + id + '"><option value=""></option>' + o + '</select></label>';
    }
    if (f.t === 'toggle') {
      var on = String(val).trim() === '1';
      return head + '<button type="button" class="toggle' + (on ? ' on' : '') + '" id="' + id +
             '" data-v="' + (on ? '1' : '0') + '" aria-pressed="' + on + '">' +
             '<span class="sw" aria-hidden="true"></span>' +
             '<span class="tx">' + esc(on ? f.on : f.off) + '</span></button>';
    }
    if (f.t === 'list') {
      /* הרשימה עצמה נבנית אחרי ההצגה — «תת נושא» תלוי בנושא שנבחר */
      return head + '<select id="' + id + '"></select></label>';
    }
    if (f.t === 'combo') {
      var lid = 'dl_' + id;
      var opts = suggest(kind, f).map(function (v) { return '<option value="' + esc(v) + '">'; }).join('');
      return head + '<input id="' + id + '" list="' + lid + '" value="' + esc(val) + '">' +
             '<datalist id="' + lid + '">' + opts + '</datalist></label>';
    }
    if (f.lock) {
      return head + '<input id="' + id + '" value="' + esc(val) + '"' +
             (isNew ? ' placeholder="' + esc(f.ph || 'ריק = המספר הפנוי הבא') + '"' : ' readonly class="lock"') + '></label>';
    }
    return head + '<input id="' + id + '" value="' + esc(val) + '"></label>';
  }

  function histOf(id) {
    return S.chg.filter(function (c) {
      return String(c['מזהה מדד']) === String(id) && String(c['סוג פעולה']) !== 'הערה';
    });
  }

  function openDrawer(kind, id) {
    var e = ENT[kind];
    var isNew = !id;
    var r = isNew ? {} : (byKey(e.rows(), e.idCol, id) || {});
    if (isNew) {
      for (var k in e.defs) r[k] = e.defs[k];
    }
    S.sel = { kind: kind, id: id || '' };
    S.reply = null;

    var name = r[e.nameCol] || '(ללא שם)';
    var head = isNew ? e.fresh : esc(name);
    var bc = isNew ? 'הוספה' : esc(e.noun) + ' · ' + esc(r[e.idCol]) +
      (kind === 'ind' ? ' · גרסה ' + esc(r['גרסה'] || '1.0') : '');

    var html =
      '<div class="dh"><div><div class="bc">' + bc + '</div><h3>' + head + '</h3></div>' +
      '<button class="x" type="button" id="dClose" aria-label="סגירה">✕</button></div>' +
      '<div class="db">' +
        '<div class="mg-grid">' +
          e.fields.map(function (f, i) { return field(kind, f, i, r[f.h] || '', isNew); }).join('') +
          '<label class="mg-f wide' + (e.reason ? ' req' : '') + '"><span>' +
          (e.reason ? 'סיבת השינוי — נרשמת ביומן' : 'סיבת השינוי — לא חובה, נרשמת ביומן') + '</span>' +
          '<input id="f_reason" placeholder="' + (kind === 'pot' ? 'למשל: השליפה הוגדרה מול יחידת הדאטה'
            : 'למשל: אוחד עם מדד 1042 בעקבות הערות הסדנה') + '"></label>' +
        '</div>';

    if (!isNew && kind === 'ind') {
      var sc = scoreOf(r['מזהה']);
      html += '<div class="msec"><h4>ציון ממוצע עד כה</h4>' +
        (sc
          ? '<div class="scbig"><b>' + sc.avg.toFixed(1) + '</b><span class="of">מתוך 5</span>' +
            starBar(sc.avg) + '<span class="n">' + sc.n + ' מדרגים</span></div>'
          : '<div class="mg-note">טרם דורג. הציון נאסף מתיבת ההערכה שבתחתית פירוט המדד במסך «סקירת מדדים».</div>') +
        '</div>';
    }
    if (!isNew && e.thread) {
      html += '<div class="msec" id="dThread"><h4>הערות ודיון</h4>' +
                threadHtml(r[e.idCol], name, e.thread) + '</div>';
    }
    if (!isNew) {
      html += '<div class="msec"><h4>היסטוריית שינויים</h4>' + histHtml(histOf(r[e.idCol])) + '</div>';
    }

    html += '</div><div class="df">' +
      '<button class="btn-primary" type="button" id="dSave">' + (isNew ? e.add : 'שמירה') + '</button>' +
      (!isNew && kind === 'ind' ? '<button class="btn-ghost" type="button" id="dRetire">הורדת מדד</button>' : '') +
      (!isNew && e.del ? '<button class="btn-ghost mg-del" type="button" id="dDelete">מחיקה</button>' : '') +
      '<span class="spacer"></span><button class="btn-ghost" type="button" id="dCancel">סגירה</button></div>';

    var dr = $('drawer');
    dr.innerHTML = html;
    dr.classList.add('on');
    /* במבט המשולב החלונית היא מסך צד לצד הרשימה */
    d.body.classList.toggle('split', S.screen === 'all');
    if (S.screen === 'all') markSel();

    e.fields.forEach(function (f) {
      if (f.t === 'list' && f.src !== 'subs') fillList(fEl(kind, f.h), listFor(f.src), r[f.h] || '');
      if (f.t !== 'toggle') return;
      var b = fEl(kind, f.h);
      b.addEventListener('click', function () {
        var next = b.getAttribute('data-v') === '1' ? '0' : '1';
        b.setAttribute('data-v', next);
        b.setAttribute('aria-pressed', next === '1');
        b.classList.toggle('on', next === '1');
        b.querySelector('.tx').textContent = next === '1' ? f.on : f.off;
      });
    });

    /* «תת נושא» נגזר מהנושא שנבחר, כדי שלא ייווצר צירוף שאינו קיים בעץ */
    var th = fEl(kind, 'נושא'), sb = fEl(kind, 'תת נושא');
    if (th && sb) {
      fillList(sb, subsOf(th.value), r['תת נושא'] || '');
      th.addEventListener('change', function () { fillList(sb, subsOf(th.value), ''); });
    }

    $('dClose').addEventListener('click', closeDrawer);
    $('dCancel').addEventListener('click', closeDrawer);
    $('dSave').addEventListener('click', function () { saveDrawer(kind, isNew ? '' : r[e.idCol]); });
    if (!isNew && kind === 'ind') $('dRetire').addEventListener('click', function () { retire(r); });
    if (!isNew && e.del) $('dDelete').addEventListener('click', function () { remove(kind, r); });
    if (!isNew && e.thread) bindThread($('dThread'), r[e.idCol], name, refreshThread, e.thread);
  }

  /**
   * בונה מחדש רק את מקטע ההערות שבחלונית. הטופס עצמו אינו נוגע — אחרת כל
   * תגובה או שינוי סטטוס היו מוחקים שדות שהמשתמש כבר הקליד ולא שמר.
   */
  function refreshThread() {
    var box = $('dThread');
    if (!box || !S.sel || !S.sel.id) return;
    var e = ENT[S.sel.kind];
    if (!e.thread) return;
    var r = byKey(e.rows(), e.idCol, S.sel.id) || {};
    box.innerHTML = '<h4>הערות ודיון</h4>' + threadHtml(S.sel.id, r[e.nameCol], e.thread);
    bindThread(box, S.sel.id, r[e.nameCol], refreshThread, e.thread);
  }

  /** אחרי כל שינוי נתונים: המסכים נבנים מחדש, והחלונית מתעדכנת בהערות בלבד */
  function afterData() {
    render();
    refreshThread();
  }

  function closeDrawer() {
    S.sel = null;
    S.reply = null;
    $('drawer').classList.remove('on');
    $('drawer').innerHTML = '';
    d.body.classList.remove('split');
    if (S.screen === 'all') markSel();
  }

  function saveDrawer(kind, id) {
    var e = ENT[kind];
    var data = {};
    var cur = id ? (byKey(e.rows(), e.idCol, id) || {}) : {};
    e.fields.forEach(function (f, i) {
      if (f.sep) return;
      var el = $('f_' + i);
      if (!el) return;
      data[f.h] = (f.t === 'toggle') ? el.getAttribute('data-v') : el.value.trim();
      /* מתג שלא נגעו בו על תא ריק — לא שולחים, כדי שהיומן לא ירשום «ריק ← 0» */
      if (f.t === 'toggle' && data[f.h] === '0' && !String(cur[f.h] || '').trim()) delete data[f.h];
    });
    if (id) data[e.idCol] = id;
    var reason = $('f_reason').value.trim();
    if (!String(data[e.nameCol] || '').trim()) return toast('«' + e.nameCol + '» חסר', true);
    if (e.reason && !reason) return toast('מלאו את סיבת השינוי — היא נרשמת ביומן', true);

    var was = cur['סטטוס'] || '';
    if (kind === 'pot' && data['סטטוס'] === POT_PROMOTE && was !== POT_PROMOTE &&
        !w.confirm('«' + data[e.nameCol] + '» יעבור עכשיו ללשונית המדדים, בסטטוס «פעיל»' +
          (data['מזהה מדד'] ? ' ובמזהה ' + data['מזהה מדד'] : ' ובמזהה הפנוי הבא') + '.\n' +
          'השורה תצא מהמדדים הפוטנציאליים, וההערות עליו יועתקו להערות של המדד. להמשיך?')) return;

    var p = kind === 'ind'
      ? run('saveIndicator', { indicator: data, reason: reason }, 'נשמר')
      : run('saveRow', { kind: kind, row: data, reason: reason }, 'נשמר');
    p.then(function (r) {
      if (r.promoted) toast('המדד עבר ללשונית המדדים, במזהה ' + r.promoted.to);
      else if (r.unchanged) toast('לא היה מה לשמור — שום שדה לא השתנה');
      closeDrawer();
    }).catch(function () {});
  }

  function retire(r) {
    var reason = $('f_reason').value.trim();
    if (!w.confirm('להוריד את «' + r['שם המדד'] + '»?\nהשורה נשמרת בגיליון והסטטוס משתנה ל«ירד».')) return;
    run('retireIndicator', { id: r['מזהה'], reason: reason }, 'המדד ירד').then(closeDrawer).catch(function () {});
  }

  /**
   * מחיקה של ממש — השורה יוצאת מהגיליון. השרת שומר את כל תוכנה ביומן
   * השינויים, ולכן גם כאן הסיבה חובה: היא מה שיסביר את המחיקה בדיעבד.
   */
  function remove(kind, r) {
    var e = ENT[kind];
    var reason = $('f_reason').value.trim();
    if (!reason) return toast('מלאו את סיבת המחיקה — היא נרשמת ביומן', true);
    if (!w.confirm('למחוק את «' + (r[e.nameCol] || r[e.idCol]) + '»?\n' +
        'השורה תימחק מהגיליון. תוכנה נשמר ביומן השינויים, וההערות עליו נשארות.')) return;
    run('deleteRow', { kind: kind, id: r[e.idCol], reason: reason }, 'נמחק').then(closeDrawer).catch(function () {});
  }

  /* ---------- הערות ---------- */

  function roots(id, scope) {
    return cmtsOf(scope).filter(function (c) {
      return String(c['מזהה מדד']) === String(id) && !isReply(c);
    });
  }
  function repliesOf(cid, scope) {
    return cmtsOf(scope).filter(function (c) {
      return String(c['בתגובה להערה'] || '').trim() === String(cid);
    });
  }
  function cmtById(cid, scope) { return byKey(cmtsOf(scope), 'מזהה הערה', cid); }

  function cmtCard(c, reply) {
    var st = String(c['סטטוס טיפול'] || '').trim();
    var cls = 'cmt ' + (reply ? 'reply' : (CMT_CLASS[st] || ''));
    var h = '<div class="' + cls + '" data-cid="' + esc(c['מזהה הערה']) + '">' +
      '<div class="meta"><b>' + esc(c['ממי התקבל'] || '—') + '</b>' +
      '<span>' + esc(c['תאריך']) + '</span>' +
      '<span class="src">' + esc(c['מקור'] || 'ידני') + '</span>' +
      (c['סוג הערה'] ? '<span>' + esc(c['סוג הערה']) + '</span>' : '') +
      (st ? '<span class="st ' + (st === 'טופל' ? 'st-active' : st === 'נדחה' ? 'st-down' : st === 'סגור' ? 'st-reword' :
            st === 'בבדיקה' ? 'st-new' : 'st-check') + '">' + esc(st) + '</span>' : '') +
      '</div><div class="tx">' + esc(c['תוכן ההערה']) + '</div>';

    if (c['החלטה/פתרון']) {
      h += '<div class="dec"><b>החלטה:</b> ' + esc(c['החלטה/פתרון']) +
           (c['מי טיפל'] ? ' · ' + esc(c['מי טיפל']) : '') + '</div>';
    }

    if (!reply) {
      h += '<div class="acts">' +
        '<select class="cst" data-cid="' + esc(c['מזהה הערה']) + '">' +
        list('סטטוס טיפול').map(function (v) {
          return '<option' + (v === st ? ' selected' : '') + '>' + esc(v) + '</option>';
        }).join('') + '</select>' +
        '<input class="cdec" data-cid="' + esc(c['מזהה הערה']) + '" placeholder="החלטה / פתרון" ' +
        'value="' + esc(c['החלטה/פתרון'] || '') + '">' +
        '<button type="button" class="csave" data-cid="' + esc(c['מזהה הערה']) + '">עדכון</button>' +
        '<button type="button" class="creply" data-cid="' + esc(c['מזהה הערה']) + '">תגובה</button>' +
        '</div>';

      if (S.reply === String(c['מזהה הערה'])) {
        h += '<div class="newcmt reply-box">' +
          '<textarea class="replyTx" placeholder="תגובה להערה…"></textarea>' +
          '<div class="row"><button class="btn-primary replySend" type="button">שליחה</button>' +
          '<button class="btn-ghost replyCancel" type="button">ביטול</button></div></div>';
      }
    }
    return h + '</div>';
  }

  function threadHtml(id, name, scope) {
    var rs = roots(id, scope);
    var h = '';
    if (!rs.length) h += '<p class="mg-note">אין עדיין הערות על הפריט הזה.</p>';
    rs.forEach(function (c) {
      h += cmtCard(c, false);
      repliesOf(c['מזהה הערה'], scope).forEach(function (rp) { h += cmtCard(rp, true); });
    });
    h += '<div class="newcmt new-box">' +
      '<textarea class="newTx" placeholder="הערה חדשה…"></textarea>' +
      '<div class="row"><select class="fsel newKind">' +
      (S.lists['סוג הערה'] || ['כללי']).map(function (v) {
        return '<option' + (v === 'כללי' ? ' selected' : '') + '>' + esc(v) + '</option>';
      }).join('') + '</select>' +
      '<button class="btn-primary newSend" type="button">הוספת הערה</button></div></div>';
    return h;
  }

  /** מחבר את כפתורי ההערות בתוך אלמנט נתון (החלונית או מסך ההערות) */
  function bindThread(root, id, name, refresh, scope) {
    root.querySelectorAll('.csave').forEach(function (b) {
      b.addEventListener('click', function () {
        var cid = b.getAttribute('data-cid');
        var st = root.querySelector('.cst[data-cid="' + cid + '"]').value;
        var dec = root.querySelector('.cdec[data-cid="' + cid + '"]').value.trim();
        run('updateComment', { scope: scope, id: cid, patch: { 'סטטוס טיפול': st, 'החלטה/פתרון': dec } },
            'ההערה עודכנה').catch(function () {});
      });
    });

    root.querySelectorAll('.creply').forEach(function (b) {
      b.addEventListener('click', function () {
        var cid = b.getAttribute('data-cid');
        S.reply = (S.reply === cid) ? null : cid;
        refresh();
      });
    });

    var send = root.querySelector('.replySend');
    if (send) {
      send.addEventListener('click', function () {
        var tx = root.querySelector('.replyTx').value.trim();
        if (!tx) return toast('התגובה ריקה', true);
        var parent = S.reply;
        var src = cmtById(parent, scope) || {};
        S.reply = null;
        run('addComment', {
          scope: scope,
          comment: {
            'מזהה מדד': src['מזהה מדד'] || id || '',
            'שם המדד': src['שם המדד'] || name || '',
            'תוכן ההערה': tx, 'בתגובה להערה': parent, 'סוג הערה': 'תגובה'
          }
        }, 'התגובה נוספה').catch(function () {});
      });
      root.querySelector('.replyCancel').addEventListener('click', function () {
        S.reply = null;
        refresh();
      });
      root.querySelector('.replyTx').focus();
    }

    var add = root.querySelector('.newSend');
    if (add) {
      add.addEventListener('click', function () {
        var tx = root.querySelector('.newTx').value.trim();
        if (!tx) return toast('ההערה ריקה', true);
        run('addComment', {
          scope: scope,
          comment: {
            'מזהה מדד': id || '', 'שם המדד': name || '',
            'תוכן ההערה': tx, 'סוג הערה': root.querySelector('.newKind').value
          }
        }, 'ההערה נוספה').catch(function () {});
      });
    }
  }

  /* ---------- מסכי ההערות ----------
     אותו מסך לשני התחומים; האלמנטים של תחום pot מתחילים ב-p (pcq, pcStatus…). */

  function cmtIds(scope) {
    var p = scope === 'pot' ? 'p' : '';
    return { q: p + 'cq', st: p + 'cStatus', src: p + 'cSource', note: p + 'cmtNote', list: p + 'cmtList' };
  }

  function renderCmt(scope) {
    var ids = cmtIds(scope), all = cmtsOf(scope);
    var e = ENT[scope];
    fillSel(ids.st, 'כל הסטטוסים', list('סטטוס טיפול'));
    fillSel(ids.src, 'כל המקורות', ['סדנה', 'ידני']);

    var q = $(ids.q).value.trim().toLowerCase();
    var stv = $(ids.st).value, srcv = $(ids.src) ? $(ids.src).value : '';
    function ok(c) {
      if (stv && String(c['סטטוס טיפול'] || '') !== stv) return false;
      if (srcv && String(c['מקור'] || '') !== srcv) return false;
      return !q || hay(c, ['תוכן ההערה', 'שם המדד', 'ממי התקבל', 'מזהה מדד']).indexOf(q) >= 0;
    }

    var open = all.filter(function (c) { return !isReply(c) && String(c['סטטוס טיפול']) === 'פתוח'; }).length;
    $(ids.note).innerHTML = 'סך הכול <b>' + all.length + '</b> הערות, מתוכן <b>' + open + '</b> פתוחות.' +
      (scope === 'ind' ? ' הערות המשתתפים נמשכות מלשוניות הסדנה בכל טעינה של המסך.' : '');

    /* קיבוץ לפי פריט; הערות בלי שיוך — בקבוצה אחת בסוף */
    var groups = {}, order = [];
    all.forEach(function (c) {
      if (isReply(c) || !ok(c)) return;   /* תגובות נתלות בהערת-האם */
      var k = String(c['מזהה מדד'] || '');
      if (!groups[k]) { groups[k] = { name: c['שם המדד'] || '', items: [] }; order.push(k); }
      groups[k].items.push(c);
    });
    order.sort(function (a, b) { return (a === '' ? 1 : 0) - (b === '' ? 1 : 0); });

    if (!order.length) {
      $(ids.list).innerHTML = '<div class="empty">אין הערות תואמות</div>';
      return;
    }

    $(ids.list).innerHTML = order.map(function (k) {
      var g = groups[k];
      var row = k ? byKey(e.rows(), e.idCol, k) : null;
      var title = k ? (row ? row[e.nameCol] : g.name) : 'הערות כלליות מהסדנה';
      var h = '<div class="thread"><div class="th">' +
        (k ? '<a data-open="' + esc(k) + '">' + esc(title) + '</a><span class="id">' + esc(k) + '</span>'
           : '<span>' + esc(title) + '</span>') +
        '<span class="id">' + g.items.length + ' הערות</span></div>';
      g.items.forEach(function (c) {
        h += cmtCard(c, false);
        repliesOf(c['מזהה הערה'], scope).forEach(function (rp) { h += cmtCard(rp, true); });
      });
      return h + '</div>';
    }).join('');

    bindThread($(ids.list), '', '', function () { renderCmt(scope); }, scope);
    $(ids.list).querySelectorAll('[data-open]').forEach(function (a) {
      a.addEventListener('click', function () { openDrawer(scope, a.getAttribute('data-open')); });
    });
  }

  /* ---------- יומן ---------- */

  function histHtml(rows) {
    if (!rows.length) return '<p class="mg-note">אין עדיין שינויים מתועדים.</p>';
    return '<div class="hist">' + rows.map(function (c) {
      return '<div class="h"><span class="d">' + esc(String(c['תאריך']).slice(0, 16)) + '</span>' +
        '<span class="w">' + esc(c['מי ביצע']) + '</span>' +
        '<span class="f">' + esc(c['סוג פעולה']) + (c['שדה שהשתנה'] && c['שדה שהשתנה'] !== '—'
          ? ' · ' + esc(c['שדה שהשתנה']) : '') + '</span>' +
        (c['ערך קודם'] ? '<span class="old">' + esc(c['ערך קודם']) + '</span>' : '') +
        (c['ערך חדש'] ? '<span class="new">' + esc(c['ערך חדש']) + '</span>' : '') +
        (c['סיבה'] ? '<span class="w">— ' + esc(c['סיבה']) + '</span>' : '') +
        '</div>';
    }).join('') + '</div>';
  }

  function renderChg() {
    if (!S.chg.length) {
      $('chgBody').innerHTML = '<tr><td colspan="8" class="empty">היומן ריק</td></tr>';
      return;
    }
    $('chgBody').innerHTML = S.chg.map(function (c) {
      return '<tr><td class="id">' + esc(String(c['תאריך']).slice(0, 16)) + '</td>' +
        '<td class="mut">' + esc(c['מי ביצע']) + '</td>' +
        '<td>' + esc(c['סוג פעולה']) + '</td>' +
        '<td class="id">' + esc(c['מזהה מדד']) + '</td>' +
        '<td class="mut">' + esc(c['שדה שהשתנה']) + '</td>' +
        /* במחיקה «ערך קודם» הוא כל השורה כ-JSON — מקוצר כאן, המלא בריחוף */
        '<td class="mut" title="' + esc(c['ערך קודם']) + '">' + esc(clip(c['ערך קודם'], 80)) + '</td>' +
        '<td>' + esc(c['ערך חדש']) + '</td>' +
        '<td class="mut">' + esc(c['סיבה']) + '</td></tr>';
    }).join('');
  }

  /* ---------- רינדור ראשי ---------- */

  function render() {
    var sc = SCREENS[S.screen];
    $('pgTitle').textContent = sc.title;
    $('pgTag').textContent = sc.tag;
    d.title = 'מפת המדדים להערכת תפקוד המחלקה לשירותים חברתיים — ' + sc.title;
    $('screenTabs').querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-s') === S.screen);
    });
    $('exportBtn').hidden = S.screen !== 'ind';

    $('cInd').textContent = S.ind.length || '';
    $('cCmt').textContent = S.cmt.length || '';
    $('cChg').textContent = S.chg.length || '';
    $('cPot').textContent = S.pot.length || '';
    $('cPcmt').textContent = S.pcmt.length || '';

    /* במבט המשולב החלונית נפתחת משמאל, והטבלה נשארת מימין */
    d.body.classList.toggle('allscr', S.screen === 'all');
    ['home', 'ind', 'pot', 'all', 'exp'].forEach(function (s) {
      $('scr_' + s).hidden = S.screen !== s;
    });

    if (S.screen === 'exp') renderExp();

    if (S.screen === 'home') renderHome();

    if (S.screen === 'all') renderAll();

    if (S.screen === 'ind') {
      $('viewInd').hidden = S.view !== 'ind';
      $('viewCmt').hidden = S.view !== 'cmt';
      $('viewChg').hidden = S.view !== 'chg';
      if (S.view === 'ind') {
        renderSeed();
        fillSel('fTheme', 'כל הנושאים', values(S.ind, 'נושא', []));
        fillSel('fSub', 'כל תתי הנושאים', values(S.ind, 'תת נושא', []));
        fillSel('fStatus', 'כל הסטטוסים', values(S.ind, 'סטטוס', list('סטטוס')));
        fillSel('fSource', 'כל המקורות', values(S.ind, 'מקור המידע', []));
        renderInd();
      } else {
        $('seedBox').innerHTML = '';
      }
      if (S.view === 'cmt') renderCmt('ind');
      if (S.view === 'chg') renderChg();
    }

    if (S.screen === 'pot') {
      $('viewPot').hidden = S.pview !== 'pot';
      $('viewPcmt').hidden = S.pview !== 'cmt';
      if (S.pview === 'pot') renderPot();
      else renderCmt('pot');
    }
  }

  /* ---------- הסברי נושאים ותתי נושאים ----------
     פריט לכל נושא ולכל תת נושא שבמפה (THEMES שב-data.js). הנוסח הוא השורה בגיליון,
     ואם אין עדיין שורה — נוסח ברירת המחדל מ-assets/themes_info.js, עם סימון. */

  function expKey(theme, sub) { return theme + '§' + (sub || ''); }

  function expRow(theme, sub) {
    for (var i = 0; i < S.exp.length; i++) {
      var r = S.exp[i];
      if (String(r['נושא']).trim() === theme && String(r['תת נושא']).trim() === (sub || '')) return r;
    }
    return null;
  }

  /** הנוסח השמור: מהגיליון, ואם אין — מ-themes_info.js */
  function expSaved(theme, sub) {
    var r = expRow(theme, sub);
    if (r && String(r['הסבר']).trim()) return String(r['הסבר']);
    return typeof themeDesc === 'function' ? themeDesc(theme, sub || null) : '';
  }

  function mergeExp(row) {
    var t = String(row['נושא']).trim(), s = String(row['תת נושא']).trim();
    for (var i = 0; i < S.exp.length; i++) {
      if (String(S.exp[i]['נושא']).trim() === t && String(S.exp[i]['תת נושא']).trim() === s) { S.exp[i] = row; return; }
    }
    S.exp.push(row);
  }

  function expItem(theme, sub) {
    var key = expKey(theme, sub), saved = expSaved(theme, sub), r = expRow(theme, sub);
    var cur = S.expDraft.hasOwnProperty(key) ? S.expDraft[key] : saved;
    var dirty = cur !== saved;
    var meta = r
      ? 'עודכן על ידי ' + esc(r['עודכן על ידי'] || '—') + ' · ' + esc(r['עודכן בתאריך'] || '')
      : '<span class="exp-def">טרם נשמר בגיליון · מוצג נוסח ברירת המחדל</span>';
    var rows = Math.max(3, Math.min(14, Math.ceil(cur.length / 95) + 1));
    return '<div class="exp-item' + (dirty ? ' dirty' : '') + '" data-t="' + esc(theme) + '" data-s="' + esc(sub || '') + '">' +
      '<textarea class="exp-tx" rows="' + rows + '" maxlength="5000" aria-label="הסבר: ' + esc(sub || theme) + '">' +
      esc(cur) + '</textarea>' +
      '<div class="exp-foot"><span class="exp-meta">' + meta + '</span>' +
      '<button type="button" class="btn-ghost exp-undo"' + (dirty ? '' : ' hidden') + '>ביטול השינוי</button>' +
      '<button type="button" class="btn-primary exp-save"' + (dirty ? '' : ' disabled') + '>שמירה</button></div></div>';
  }

  /** מפת הנושאים מהגיליון (S.exp) אל THEMES ו-THEME_INFO — כל המסך עובד לפיה מכאן */
  function syncTaxonomy() {
    if (typeof applyThemeRows !== 'function') return;
    applyThemeRows(S.exp.map(function (r) {
      return { theme: r['נושא'], sub: r['תת נושא'], desc: r['הסבר'] };
    }));
  }

  /** כמה מדדים ומדדים פוטנציאליים משויכים לנושא (או לתת נושא בו) — לפני שינוי שם */
  function linkedCount(theme, sub) {
    var hit = function (r) {
      return String(r['נושא']).trim() === theme && (!sub || String(r['תת נושא']).trim() === sub);
    };
    return { ind: S.ind.filter(hit).length, pot: S.pot.filter(hit).length };
  }

  /** כותרת של נושא או תת נושא, עם «שינוי שם» — או, כשהיא בעריכה, תיבת השם החדש */
  function expHead(tag, theme, sub, extra) {
    var name = sub || theme, attrs = ' data-t="' + esc(theme) + '" data-s="' + esc(sub || '') + '"';
    if (S.expRen !== expKey(theme, sub)) {
      return '<' + tag + ' class="exp-head">' + esc(name) + (extra || '') +
        '<button type="button" class="exp-link exp-ren"' + attrs + '>שינוי שם</button></' + tag + '>';
    }
    var c = linkedCount(theme, sub);
    return '<div class="exp-renbox"' + attrs + '>' +
      '<input type="text" class="exp-renin" maxlength="150" value="' + esc(name) + '" aria-label="שם חדש ל' + esc(name) + '">' +
      '<button type="button" class="btn-primary exp-rensave">שמירת השם</button>' +
      '<button type="button" class="btn-ghost exp-rencancel">ביטול</button>' +
      '<p class="exp-renhint">השם יתעדכן בכל המסכים. בגיליון יעודכנו גם ' + c.ind + ' מדדים ו-' + c.pot +
      ' מדדים פוטנציאליים ש' + (sub ? 'משויכים לתת הנושא' : 'משויכים לנושא') + '.</p></div>';
  }

  function expAddBox(theme) {
    if (S.expAdd !== theme) {
      return '<button type="button" class="btn-ghost exp-add" data-t="' + esc(theme) + '">+ תת נושא חדש</button>';
    }
    return '<div class="exp-addbox" data-t="' + esc(theme) + '"><h3>תת נושא חדש ב' + esc(theme) + '</h3>' +
      '<input type="text" class="exp-addname" maxlength="150" placeholder="שם תת הנושא" aria-label="שם תת הנושא">' +
      '<textarea class="exp-tx exp-adddesc" rows="3" maxlength="5000" placeholder="הסבר (אפשר להוסיף גם אחר כך)" aria-label="הסבר לתת הנושא"></textarea>' +
      '<div class="exp-foot"><span class="exp-meta">תת הנושא יתווסף בסוף הנושא, בגיליון ובכל המסכים.</span>' +
      '<button type="button" class="btn-ghost exp-addcancel">ביטול</button>' +
      '<button type="button" class="btn-primary exp-addsave">הוספה</button></div></div>';
  }

  function renderExp() {
    var box = $('expList');
    if (!DATA_THEMES.length) { box.innerHTML = '<p class="lead">לא נמצאה מפת הנושאים.</p>'; return; }
    box.innerHTML = DATA_THEMES.map(function (t) {
      return '<section class="card exp-theme">' +
        expHead('h2', t.name, '', '<span class="hint">נושא · ' + (t.subs || []).length + ' תתי נושאים</span>') +
        expItem(t.name, '') +
        (t.subs || []).map(function (s) {
          return '<div class="exp-sub">' + expHead('h3', t.name, s) + expItem(t.name, s) + '</div>';
        }).join('') +
        '<div class="exp-addrow">' + expAddBox(t.name) + '</div></section>';
    }).join('');
    var f = box.querySelector('.exp-renin') || box.querySelector('.exp-addname');
    if (f && S.expFocus) { f.focus(); if (f.select) f.select(); S.expFocus = false; }
  }

  /** טיוטות שנכתבו תחת השם הישן — עוברות לשם החדש */
  function rekeyDrafts(theme, sub, name) {
    Object.keys(S.expDraft).forEach(function (k) {
      var p = k.split('§'), t = p[0], s = p[1];
      if (t !== theme || (sub && s !== sub)) return;
      var nk = sub ? expKey(t, name) : expKey(name, s);
      S.expDraft[nk] = S.expDraft[k];
      delete S.expDraft[k];
    });
  }

  function saveRename(rb) {
    var t = rb.getAttribute('data-t'), s = rb.getAttribute('data-s');
    var name = $q(rb, '.exp-renin').value.trim(), old = s || t;
    if (!name) { toast('צריך לתת שם.', true); return; }
    if (name === old) { S.expRen = null; render(); return; }
    run('renameTopic', { topic: { theme: t, sub: s, name: name } }).then(function (r) {
      rekeyDrafts(t, s, name);
      S.expRen = null;
      var m = r.moved || {};
      toast('השם עודכן' + ((m.indicators || m.potentials)
        ? ' · עודכנו ' + (m.indicators || 0) + ' מדדים ו-' + (m.potentials || 0) + ' מדדים פוטנציאליים' : ''));
      render();
    }).catch(function () { /* ההודעה הוצגה ב-run; תיבת השם נשארת פתוחה */ });
  }

  function saveAdd(ab) {
    var t = ab.getAttribute('data-t');
    var name = $q(ab, '.exp-addname').value.trim(), desc = $q(ab, '.exp-adddesc').value.trim();
    if (!name) { toast('צריך לתת שם לתת הנושא.', true); return; }
    run('addSubtopic', { subtopic: { theme: t, sub: name, desc: desc } }, 'תת הנושא נוסף').then(function () {
      S.expAdd = null;
      render();
    }).catch(function () { /* ההודעה הוצגה ב-run; הטופס נשאר פתוח */ });
  }

  /** מצב «נערך» של פריט אחד, בלי לבנות את המסך מחדש (כדי לא לאבד את הסמן) */
  function expSync(item) {
    var t = item.getAttribute('data-t'), s = item.getAttribute('data-s');
    var key = expKey(t, s), v = $q(item, '.exp-tx').value, dirty = v !== expSaved(t, s);
    if (dirty) S.expDraft[key] = v; else delete S.expDraft[key];
    item.classList.toggle('dirty', dirty);
    $q(item, '.exp-save').disabled = !dirty;
    $q(item, '.exp-undo').hidden = !dirty;
  }

  function $q(root, sel) { return root.querySelector(sel); }

  function wireExp() {
    var box = $('expList');
    box.addEventListener('input', function (e) {
      var item = e.target.closest('.exp-item');
      if (item && e.target.classList.contains('exp-tx')) expSync(item);
    });
    box.addEventListener('keydown', function (e) {
      var rb = e.target.classList.contains('exp-renin') && e.target.closest('.exp-renbox');
      if (rb && e.key === 'Enter') { e.preventDefault(); saveRename(rb); }
      if (rb && e.key === 'Escape') { S.expRen = null; render(); }
      var ab = e.target.classList.contains('exp-addname') && e.target.closest('.exp-addbox');
      if (ab && e.key === 'Enter') { e.preventDefault(); $q(ab, '.exp-adddesc').focus(); }
      if (ab && e.key === 'Escape') { S.expAdd = null; render(); }
    });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.classList.contains('exp-ren')) {
        S.expRen = expKey(b.getAttribute('data-t'), b.getAttribute('data-s'));
        S.expFocus = true; render(); return;
      }
      if (b.classList.contains('exp-rencancel')) { S.expRen = null; render(); return; }
      if (b.classList.contains('exp-rensave')) { saveRename(b.closest('.exp-renbox')); return; }
      if (b.classList.contains('exp-add')) { S.expAdd = b.getAttribute('data-t'); S.expFocus = true; render(); return; }
      if (b.classList.contains('exp-addcancel')) { S.expAdd = null; render(); return; }
      if (b.classList.contains('exp-addsave')) { saveAdd(b.closest('.exp-addbox')); return; }

      var item = e.target.closest('.exp-item');
      if (!item) return;
      var t = item.getAttribute('data-t'), s = item.getAttribute('data-s'), key = expKey(t, s);
      if (e.target.closest('.exp-undo')) {
        $q(item, '.exp-tx').value = expSaved(t, s);
        expSync(item);
        return;
      }
      if (!e.target.closest('.exp-save')) return;
      var desc = $q(item, '.exp-tx').value.trim();
      if (!desc) { toast('צריך לכתוב הסבר.', true); return; }
      run('saveExplanation', { explanation: { theme: t, sub: s, desc: desc } }, 'ההסבר נשמר').then(function () {
        delete S.expDraft[key];
        render();
      }).catch(function () { /* ההודעה כבר הוצגה ב-run; הנוסח נשאר בתיבה */ });
    });
    /* נוסח שלא נשמר — אזהרה לפני עזיבת הדף */
    w.addEventListener('beforeunload', function (e) {
      if (Object.keys(S.expDraft).length) { e.preventDefault(); e.returnValue = ''; }
    });
  }

  /** מעבר מסך. ה-hash נשמר כדי שרענון הדף יחזיר לאותו מסך. */
  function go(screen) {
    if (!SCREENS[screen]) screen = 'home';
    S.screen = screen;
    if (w.location.hash !== '#' + screen) {
      try { history.replaceState(null, '', '#' + screen); } catch (e) { w.location.hash = screen; }
    }
    closeDrawer();
    render();
    w.scrollTo(0, 0);
  }

  function setTabs(groupId, attr, val) {
    $(groupId).querySelectorAll('button').forEach(function (x) {
      x.classList.toggle('on', x.getAttribute(attr) === val);
    });
  }

  /** מאפס את מסנני מסך, כדי שמעבר מהמסך הראשי יציג בדיוק את מה שנלחץ */
  function clearFilters(ids) {
    ids.forEach(function (id) { $(id).value = ''; });
  }

  /* ---------- ייצוא ---------- */

  function exportInd() {
    busy(true, LOADING['export']);
    api('export').then(function (r) {
      var txt = JSON.stringify(r.indicators, null, 1);
      var blob = new Blob([txt], { type: 'application/json;charset=utf-8' });
      var a = d.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'indicators.json';
      d.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
      toast('יוצאו ' + r.indicators.length + ' מדדים בפורמט של data.js');
    }).catch(function (e) { toast(e.message, true); }).finally(function () { busy(false); });
  }

  /* ---------- חיווט ---------- */

  function wireInputs(ids, fn) {
    ids.forEach(function (id) {
      $(id).addEventListener('input', fn);
      $(id).addEventListener('change', fn);
    });
  }

  function chip(id, key, fn) {
    $(id).addEventListener('click', function () {
      S[key] = !S[key];
      $(id).classList.toggle('on', S[key]);
      fn();
    });
  }

  function wire() {
    $('gateForm').addEventListener('submit', function (e) {
      e.preventDefault();
      S.who = $('gName').value.trim();
      S.pass = $('gPass').value;
      if (!S.who || !S.pass) return;
      $('gErr').textContent = '';
      $('gBtn').disabled = true;
      bootstrap().then(function () {
        saveAuth();
      }).catch(function (err) {
        $('gErr').textContent = err.message;
      }).finally(function () { $('gBtn').disabled = false; });
    });
    $('gBack').addEventListener('click', leave);
    $('gate').addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && $('gate').classList.contains('on')) leave();
    });

    $('screenTabs').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-s]');
      if (b) go(b.getAttribute('data-s'));
    });

    wireExp();

    $('viewTabs').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-v]');
      if (!b) return;
      S.view = b.getAttribute('data-v');
      setTabs('viewTabs', 'data-v', S.view);
      render();
    });
    $('potTabs').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-v]');
      if (!b) return;
      S.pview = b.getAttribute('data-v');
      setTabs('potTabs', 'data-v', S.pview);
      render();
    });

    /* המסך הראשי: כל מדד-על וכל עמודה מובילים למסך המסונן שמאחוריהם */
    $('scr_home').addEventListener('click', function (e) {
      var k = e.target.closest('[data-go]');
      if (k) {
        var to = k.getAttribute('data-go');
        if (to === 'ind') {
          S.view = 'ind';
          setTabs('viewTabs', 'data-v', 'ind');
          clearFilters(['q', 'fTheme', 'fSub', 'fStatus', 'fSource']);
          $('fMap').value = '';
          go('ind');
        } else if (to === 'pot' || to === 'pull') {
          openPot('pTheme', '', to === 'pull' ? POT_WAIT_PULL : '');
        }
        return;
      }
      var b = e.target.closest('.mg-bar');
      if (!b) return;
      var val = b.getAttribute('data-val');
      if (b.getAttribute('data-kind') === 'pot') openPot('pTheme', val);
      else openPot('pStatus', val);
    });

    /* פותח את רשימת המדדים הפוטנציאליים מסוננת לפי ערך אחד (נושא או סטטוס).
       הערך נקבע אחרי go — הרשימות הנפתחות נבנות רק ברינדור של המסך. */
    function openPot(sel, val, status) {
      S.pview = 'pot';
      setTabs('potTabs', 'data-v', 'pot');
      clearFilters(['pq', 'pTheme', 'pSub', 'pStatus', 'pSource']);
      go('pot');
      if (val === '__none') $(sel).insertAdjacentHTML('beforeend', '<option value="__none">' +
        (sel === 'pTheme' ? 'ללא נושא' : 'ללא סטטוס') + '</option>');
      if (val) $(sel).value = val;
      if (status) $('pStatus').value = status;
      renderPot();
    }

    wireInputs(['q', 'fTheme', 'fSub', 'fStatus', 'fSource', 'fMap'], renderInd);
    wireColPick();
    wireInputs(['cq', 'cStatus', 'cSource'], function () { renderCmt('ind'); });
    wireInputs(['pq', 'pTheme', 'pSub', 'pStatus', 'pSource'], renderPot);
    wireInputs(['pcq', 'pcStatus'], function () { renderCmt('pot'); });

    chip('popenOnly', 'popenOnly', renderPot);

    wireSlicers();

    ['indBody', 'potBody', 'allBody'].forEach(function (id) {
      $(id).addEventListener('click', function (e) {
        var tr = e.target.closest('tr[data-id]');
        if (tr) openDrawer(tr.getAttribute('data-kind'), tr.getAttribute('data-id'));
      });
    });

    $('newBtn').addEventListener('click', function () { openDrawer('ind', null); });
    $('newPotBtn').addEventListener('click', function () { openDrawer('pot', null); });

    $('reloadBtn').addEventListener('click', function () {
      run('bootstrap', null, 'רוענן').catch(function () {});
    });
    $('exportBtn').addEventListener('click', exportInd);

    d.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && S.sel !== null) closeDrawer();
    });
    w.addEventListener('hashchange', function () {
      var h = w.location.hash.slice(1);
      if (h !== S.screen) go(h);
    });
  }

  /* ---------- אתחול ---------- */

  wire();
  var start = w.location.hash.slice(1);
  S.screen = SCREENS[start] ? start : 'home';
  render();
  if (loadAuth()) {
    bootstrap().catch(function (err) {
      clearAuth();
      $('gErr').textContent = err.message;
      gate();
    });
  } else {
    gate();
  }

})(window, document);
