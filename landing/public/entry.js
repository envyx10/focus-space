// Runs before the page is painted (landing/index.html). When the landing is the site's home, whoever already uses the
// app (it left something in this browser, or it is installed) goes on to it. /conoce always shows the landing, and so
// does an address with a section (/#desktop). The language alone is no sign: it can be picked on the landing itself.
;(function () {
  if (location.pathname !== '/' || location.hash) return
  var uses = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
  try {
    for (var i = 0; !uses && i < localStorage.length; i++) uses = localStorage.key(i).indexOf('focus-space:') === 0 && localStorage.key(i) !== 'focus-space:lang'
  } catch {
    // storage is blocked: nothing kept here, so nobody to recognise
  }
  if (uses) location.replace('/app' + location.search)
})()
