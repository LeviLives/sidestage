/* Demo pages only: pick the look from the URL, e.g. page.html#theme=doodle or ?theme=cream. Runs before paint. */
(function () {
  var m = /[#&?]theme=([a-z]+)/.exec(location.search + location.hash);
  if (m) document.documentElement.setAttribute('data-kit-theme', m[1]);
})();
