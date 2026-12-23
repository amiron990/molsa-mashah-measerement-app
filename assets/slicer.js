/* ==========================================================================
   מפת המדדים להערכת תפקוד המחלקה לשירותים חברתיים — סלייסר
   הופך <select> של מסנן לסלייסר עם חיפוש בתוך הרשימה ובחירה מרובה.

   ה-select נשאר מקור האמת: הוא מקבל multiple ומוסתר, כל בחירה מסמנת בו את
   ה-option ומפעילה עליו 'change' — כך שהקוד הקיים ממשיך להאזין לו כרגיל.
   - option עם value ריק הוא תווית «הכול» (נבחר כשאין בחירה) ואינו מוצג ברשימה.
   - data-lab על ה-select — שם הסלייסר שעל הכפתור («נושא: …»).
   - data-n על option — מספר שמוצג לצד הערך (לא חובה).
   - בנייה מחדש של ה-options (innerHTML) מתעדכנת בסלייסר מעצמה. שינוי בחירה
     מהקוד (sel.value = …) — יש לקרוא אחריו ל-refresh או ל-refreshAll.

   KYD.slicer.enhance(sel) · vals(sel) · set(sel, arr) · refresh(sel) · refreshAll()
   ========================================================================== */
(function (w, d) {
  'use strict';

  var K = w.KYD = w.KYD || {};
  var ALL = [];
  var open = null;

  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function opts(sel) {
    return [].filter.call(sel.options, function (o) { return o.value !== ''; });
  }

  /** הערכים שנבחרו; מערך ריק = הכול */
  function vals(sel) {
    if (!sel) return [];
    return opts(sel).filter(function (o) { return o.selected; }).map(function (o) { return o.value; });
  }

  function set(sel, arr) {
    arr = arr || [];
    [].forEach.call(sel.options, function (o) { o.selected = o.value !== '' && arr.indexOf(o.value) >= 0; });
    refresh(sel);
  }

  function label(sel) {
    var v = opts(sel).filter(function (o) { return o.selected; });
    if (!v.length) return 'הכל';
    if (v.length === 1) return v[0].textContent;
    return v.length + ' נבחרו';
  }

  function filterList(box) {
    var q = box.querySelector('.pop input').value.trim().toLowerCase();
    box.querySelectorAll('.ls label').forEach(function (l) {
      l.hidden = !!q && l.getAttribute('data-t').indexOf(q) < 0;
    });
  }

  function refresh(sel) {
    var box = sel && sel._msl;
    if (!box) return;
    var on = vals(sel);
    box.querySelector('.v').textContent = label(sel);
    box.classList.toggle('has', on.length > 0);
    box.querySelector('.ls').innerHTML = opts(sel).length ? opts(sel).map(function (o) {
      var n = o.getAttribute('data-n');
      return '<label data-t="' + esc(o.textContent.toLowerCase()) + '"><input type="checkbox" value="' + esc(o.value) + '"' +
        (o.selected ? ' checked' : '') + '><span>' + esc(o.textContent) + '</span>' +
        (n !== null ? '<i>' + esc(n) + '</i>' : '') + '</label>';
    }).join('') : '<div class="none">אין ערכים</div>';
    filterList(box);
  }

  function refreshAll() { ALL.forEach(refresh); }

  function close() {
    if (!open) return;
    open.classList.remove('open');
    open.querySelector('.pop').hidden = true;
    open.querySelector('button').setAttribute('aria-expanded', 'false');
    open = null;
  }

  /** מסמן ב-select את מה שמסומן ברשימה ומודיע לקוד שמאזין לו */
  function commit(box) {
    var sel = box._sel;
    var on = [].map.call(box.querySelectorAll('.ls input:checked'), function (i) { return i.value; });
    [].forEach.call(sel.options, function (o) { o.selected = o.value !== '' && on.indexOf(o.value) >= 0; });
    box.querySelector('.v').textContent = label(sel);
    box.classList.toggle('has', on.length > 0);
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function enhance(sel) {
    if (!sel || sel._msl) return sel && sel._msl;
    /* ה-option הריק נבחר אוטומטית ב-select רגיל; ב-multiple בלעדיו — «הכול» */
    var keep = vals(sel);
    sel.multiple = true;
    [].forEach.call(sel.options, function (o) { o.selected = keep.indexOf(o.value) >= 0; });
    sel.hidden = true;
    sel.tabIndex = -1;

    var lab = sel.getAttribute('data-lab') || sel.getAttribute('aria-label') || '';
    var box = d.createElement('div');
    box.className = 'msl';
    box.innerHTML =
      '<button type="button" aria-haspopup="true" aria-expanded="false"' +
        (sel.getAttribute('aria-label') ? ' aria-label="' + esc(sel.getAttribute('aria-label')) + '"' : '') + '>' +
        (lab ? '<span class="l">' + esc(lab) + ':</span>' : '') + '<span class="v"></span></button>' +
      '<div class="pop" hidden>' +
        '<input type="search" placeholder="חיפוש…" aria-label="חיפוש ברשימה">' +
        '<div class="ph"><button type="button" data-a="all">בחירת הכל</button>' +
        '<button type="button" data-a="none">ניקוי</button></div>' +
        '<div class="ls"></div>' +
      '</div>';
    sel.parentNode.insertBefore(box, sel.nextSibling);
    sel._msl = box;
    box._sel = sel;

    var btn = box.querySelector('button'), pop = box.querySelector('.pop'), q = pop.querySelector('input');
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var was = open === box;
      close();
      if (was) return;
      open = box;
      box.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
      pop.hidden = false;
      q.value = '';
      refresh(sel);
      q.focus();
    });
    pop.addEventListener('click', function (e) {
      e.stopPropagation();
      var a = e.target.closest('.ph button');
      if (!a) return;
      var none = a.getAttribute('data-a') === 'none';
      box.querySelectorAll('.ls label').forEach(function (l) {
        if (none) l.querySelector('input').checked = false;
        else if (!l.hidden) l.querySelector('input').checked = true;
      });
      commit(box);
    });
    pop.addEventListener('change', function (e) {
      if (e.target.type === 'checkbox') commit(box);
    });
    q.addEventListener('input', function () { filterList(box); });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && open === box) { e.stopPropagation(); close(); btn.focus(); }
    });

    /* בנייה מחדש של ה-options בקוד — הרשימה והתווית מתעדכנות */
    if (w.MutationObserver) {
      new MutationObserver(function () { refresh(sel); }).observe(sel, { childList: true });
    }
    ALL.push(sel);
    refresh(sel);
    return box;
  }

  d.addEventListener('click', close);

  K.slicer = { enhance: enhance, vals: vals, set: set, refresh: refresh, refreshAll: refreshAll, close: close };
})(window, document);
