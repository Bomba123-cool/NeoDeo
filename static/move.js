// Переезд со старых адресов на https://neodeo.nl/.
// На старом адресе (GitHub Pages, neodeo.pages.dev) забирает прогресс гостя из этого браузера
// и отправляет посетителя на neodeo.nl, передав прогресс во фрагменте адреса (#...).
// Фрагмент не уходит на сервер. Принимает его src/lib/move-in.js на neodeo.nl.
// На самом neodeo.nl файл ничего не делает.
(function () {
  var OLD = { 'bomba123-cool.github.io': 1, 'neodeo.pages.dev': 1 };
  if (!OLD[location.hostname]) return;

  var NEW = 'https://neodeo.nl/';
  var KEYS = ['neodeo:v3', 'neodeo:v2', 'neodeo:ui', 'neodeo:lang', 'neodeo:new-seen'];
  var PROGRESS = { 'neodeo:v3': 1, 'neodeo:v2': 1 };
  document.documentElement.style.visibility = 'hidden';

  var to = /^#\/[\w\-/.?=&%]*$/.test(location.hash) ? location.hash : '';
  var done = false;
  function go(payload) {
    if (done) return;
    done = true;
    location.replace(NEW + (payload ? '#neodeo-move=' + payload + (to ? '&to=' + encodeURIComponent(to) : '') : to));
  }
  function b64(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  var data = {};
  var any = false;
  try {
    // С аккаунтом прогресс хранится на сервере: переносим только язык и настройки показа
    var guest = !Object.keys(localStorage).some(function (k) { return /^sb-.+-auth-token$/.test(k); });
    KEYS.forEach(function (k) {
      if (!guest && PROGRESS[k]) return;
      var v = localStorage.getItem(k);
      if (v != null) { data[k] = v; any = true; }
    });
  } catch (e) { /* хранилище недоступно */ }
  if (!any) return go('');

  setTimeout(function () { go(''); }, 5000);
  try {
    var bytes = new TextEncoder().encode(JSON.stringify(data));
    if (!window.CompressionStream) return go('j' + b64(bytes));
    var zipped = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    new Response(zipped).arrayBuffer().then(
      function (buf) { go('z' + b64(new Uint8Array(buf))); },
      function () { go('j' + b64(bytes)); }
    );
  } catch (e) { go(''); }
})();
