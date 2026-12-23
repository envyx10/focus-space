// Runs before the page is painted (landing/index.html). An installed app from before opens at /, where the landing is
// now: it goes on to the app. An address with a section (/#desktop, or /#top from the app's own link) stays.
;(function () {
  if (location.pathname !== '/' || location.hash) return
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone === true) location.replace('/app' + location.search)
})()
