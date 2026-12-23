// Онлайн-запись салона Манэ (демо).
// Данные: booking-data.js (прайс с карточки Яндекс.Карт).
(function () {
  'use strict';

  /* ---------- FAQ ---------- */
  document.querySelectorAll('.faq-item>button').forEach(function (b) {
    b.addEventListener('click', function () {
      var it = b.parentElement;
      var was = it.classList.contains('open');
      document.querySelectorAll('.faq-item.open').forEach(function (x) { x.classList.remove('open'); });
      if (!was) it.classList.add('open');
    });
  });

  /* ---------- ЗАПИСЬ: шаги ---------- */
  var root = document.getElementById('zapis-app');
  if (!root || typeof WB_MASTERS === 'undefined') return;

  var state = { master: null, service: null, day: null, time: null };
  var steps = ['Мастер', 'Услуга', 'Время', 'Контакты'];

  function plural(n, a, b, c) { n = Math.abs(n) % 100; var d = n % 10; if (n > 10 && n < 20) return c; if (d > 1 && d < 5) return b; if (d === 1) return a; return c; }
  function fmt(n) { return (n == null ? 0 : n).toLocaleString('ru-RU') + ' ₽'; }
  function priceTxt(p) {
    var a = p[0], b = p.length > 1 ? p[1] : p[0];
    if (a == null && b == null) return 'цена по прайсу';
    if (a === b) return fmt(a);
    return fmt(a) + ' - ' + fmt(b);
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  // услуги мастера: его категории + общие салонные услуги (r пустой)
  function svcByMaster(mid) {
    return WB_SERVICES.filter(function (s) { return !mid || s.r.length === 0 || s.r.indexOf(mid) !== -1; });
  }
  function masterById(id) {
    for (var i = 0; i < WB_MASTERS.length; i++) if (WB_MASTERS[i].id === id) return WB_MASTERS[i];
    return null;
  }
  function mono(letter, size) {
    return '<span class="zp-mono" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * .42) + 'px">' + esc(letter) + '</span>';
  }

  // слоты: ежедневно 09:00-20:30 каждые 30 мин; занятость стабильная (псевдо-по дате+мастеру)
  function slotsFor(dayIdx, mid) {
    var out = [], i = 0;
    var midSum = 0;
    if (mid) for (var k = 0; k < mid.length; k++) midSum += mid.charCodeAt(k) * (k + 3);
    for (var m = 9 * 60; m <= 20 * 60 + 30; m += 30, i++) {
      var h = ('0' + Math.floor(m / 60)).slice(-2), mm = ('0' + (m % 60)).slice(-2);
      var seed = (dayIdx + 1) * 53 + midSum + i * 29 + (m % 97);
      out.push({ t: h + ':' + mm, free: (seed % 10) < 6 });
    }
    return out;
  }

  var WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  var MN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  function nextDays(n) {
    var out = [], d = new Date(); d.setDate(d.getDate() + 1);
    for (var i = 0; i < n; i++) {
      out.push({ d: d, wd: WD[d.getDay()], label: d.getDate() + ' ' + MN[d.getMonth()], idx: i });
      d = new Date(d.getTime() + 864e5);
    }
    return out;
  }

  function stepIdx() {
    if (!state.master && state.master !== '') return 0;
    if (!state.service) return 1;
    if (state.time == null) return 2;
    return 3;
  }

  function head() {
    var cur = stepIdx();
    return '<div class="zp-steps">' + steps.map(function (s, i) {
      var cls = i < cur ? 'done' : (i === cur ? 'on' : '');
      return '<span class="zp-step ' + cls + '">' + (i + 1) + '. ' + s + '</span>';
    }).join('') + '</div>';
  }

  function render() {
    var cur = stepIdx();
    if (cur === 0) return renderMasters();
    if (cur === 1) return renderServices();
    if (cur === 2) return renderTime();
    return renderForm();
  }

  /* шаг 1: мастер */
  function renderMasters() {
    var any = '<div class="zp-m" data-id=""><span class="zp-mono zp-mono-gold" style="width:84px;height:84px;font-size:35px">М</span>' +
      '<b>Любой мастер</b><small>Подберём свободного специалиста нужного направления</small><span class="rt">вся команда</span></div>';
    root.innerHTML = head() +
      '<h3 class="zp-h">Кто будет работать с вами?</h3>' +
      '<div class="zp-masters">' + any + WB_MASTERS.map(function (m) {
        return '<div class="zp-m" data-id="' + m.id + '">' + mono(m.letter, 84) +
          '<b>' + esc(m.name) + '</b><small>' + esc(m.spec) + '</small><span class="rt">★ из отзывов гостей</span></div>';
      }).join('') + '</div>';
    root.querySelectorAll('.zp-m').forEach(function (el) {
      el.addEventListener('click', function () {
        state.master = el.getAttribute('data-id'); // '' = любой
        state.service = null; state.day = null; state.time = null;
        render();
      });
    });
  }

  /* шаг 2: услуга */
  function renderServices() {
    var list = svcByMaster(state.master || null);
    var byCat = {};
    list.forEach(function (s) { (byCat[s.c] = byCat[s.c] || []).push(s); });
    var cats = WB_CATS.filter(function (c) { return byCat[c]; });
    var m = state.master ? masterById(state.master) : null;
    root.innerHTML = head() + backBtn() +
      '<h3 class="zp-h">' + (m ? 'Услуги, с которыми работает «' + esc(m.name) + '»' : 'Выберите услугу') + ' - ' + list.length + ' ' + plural(list.length, 'позиция', 'позиции', 'позиций') + '</h3>' +
      '<div class="zp-cats">' + cats.map(function (c, ci) {
        return '<div class="zp-cat' + (ci === 0 ? ' open' : '') + '"><button type="button">' + esc(c) + '<span>' + byCat[c].length + ' ' + plural(byCat[c].length, 'услуга', 'услуги', 'услуг') + ' ▾</span></button>' +
          '<div class="body">' + byCat[c].map(function (s) {
            var dur = s.dur ? '<small class="dur">' + esc(s.dur) + '</small>' : '';
            return '<button type="button" class="zp-svc" data-id="' + s.id + '"><span>' + esc(s.t) + dur + '</span><span class="pr">' + priceTxt(s.p) + '</span></button>';
          }).join('') + '</div></div>';
      }).join('') + '</div>';
    root.querySelectorAll('.zp-cat>button').forEach(function (b) {
      b.addEventListener('click', function () { b.parentElement.classList.toggle('open'); });
    });
    root.querySelectorAll('.zp-svc').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-id');
        for (var i = 0; i < WB_SERVICES.length; i++) if (WB_SERVICES[i].id === id) state.service = WB_SERVICES[i];
        state.day = null; state.time = null;
        render();
      });
    });
  }

  /* шаг 3: время */
  function renderTime() {
    var days = nextDays(7);
    if (state.day == null) state.day = 0;
    var slots = slotsFor(state.day, state.master);
    var freeCount = slots.filter(function (s) { return s.free; }).length;
    root.innerHTML = head() + backBtn() +
      '<h3 class="zp-h">Когда вам удобно?</h3>' +
      '<div class="zp-days">' + days.map(function (d) {
        return '<button type="button" class="zp-day' + (state.day === d.idx ? ' sel' : '') + '" data-i="' + d.idx + '">' + d.wd + ', ' + d.label + '<small>' + (d.idx === 0 ? 'завтра' : '') + '</small></button>';
      }).join('') + '</div>' +
      '<div class="zp-slots">' + slots.map(function (s, i) {
        return '<button type="button" class="zp-slot' + (s.free ? '' : ' off') + (state.time === i && s.free ? ' sel' : '') + '" data-i="' + i + '"' + (s.free ? '' : ' disabled') + '>' + s.t + '</button>';
      }).join('') + '</div>' +
      '<p class="zp-freetext">Свободно ' + freeCount + ' из ' + slots.length + ' окон · салон открыт ежедневно 09:00 - 21:00</p>';
    root.querySelectorAll('.zp-day').forEach(function (b) {
      b.addEventListener('click', function () {
        state.day = +b.getAttribute('data-i'); state.time = null; render();
      });
    });
    root.querySelectorAll('.zp-slot:not(.off)').forEach(function (b) {
      b.addEventListener('click', function () {
        state.time = +b.getAttribute('data-i'); render();
      });
    });
  }

  /* шаг 4: контакты + сводка */
  function renderForm() {
    var m = state.master ? masterById(state.master).name : 'Любой мастер';
    var d = nextDays(7)[state.day];
    var when = d.wd + ', ' + d.label + ', ' + slotsFor(state.day, state.master)[state.time].t;
    root.innerHTML = head() + backBtn() +
      '<h3 class="zp-h">Почти готово</h3>' +
      '<div class="zp-sum"><div class="t">Ваша запись</div>' +
      '<div class="r"><span>Мастер</span><b>' + esc(m) + '</b></div>' +
      '<div class="r"><span>Услуга</span><b>' + esc(state.service.t) + '</b></div>' +
      '<div class="r"><span>Когда</span><b>' + esc(when) + '</b></div>' +
      '<div class="r"><span>Стоимость</span><b>' + priceTxt(state.service.p) + '</b></div></div>' +
      '<div class="zp-form"><input id="zf-name" type="text" placeholder="Ваше имя" autocomplete="name">' +
      '<input id="zf-phone" type="tel" placeholder="+7 (___) ___-__-__" autocomplete="tel"></div>' +
      '<p class="zp-freetext" id="zf-err"></p>' +
      '<button type="button" class="btn btn-gold" id="zf-go" style="margin-top:16px">Подтвердить запись</button>';
    document.getElementById('zf-go').addEventListener('click', function () {
      var name = document.getElementById('zf-name').value.trim();
      var phone = document.getElementById('zf-phone').value.replace(/[^\d+]/g, '');
      var err = document.getElementById('zf-err');
      if (name.length < 2) { err.textContent = 'Укажите имя - администратор назовёт его мастеру.'; return; }
      if (phone.replace(/\D/g, '').length < 11) { err.textContent = 'Укажите телефон полностью, например +7 966 317-77-73.'; return; }
      root.innerHTML = '<div class="zp-ok"><div class="mark">✓</div><div class="big">Заявка отправлена</div>' +
        '<p>' + esc(name) + ', ждём вас ' + esc(when) + '. Мастер: ' + esc(m) + '. Услуга: ' + esc(state.service.t) +
        ' (' + priceTxt(state.service.p) + '). Администратор перезвонит на ' + esc(phone) + ' для подтверждения.</p>' +
        '<p style="margin-top:12px;font-size:12.5px;opacity:.75">Демо-версия записи: на боевом сайте заявка сразу попадает в журнал салона.</p></div>';
      root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function backBtn() {
    return '<button type="button" class="zp-back" id="zp-back">← Назад</button>';
  }
  root.addEventListener('click', function (e) {
    if (e.target && e.target.id === 'zp-back') {
      if (state.time != null) state.time = null;
      else if (state.day != null) { state.day = null; }
      else if (state.service) state.service = null;
      else state.master = null;
      render();
    }
  });

  render();
})();
