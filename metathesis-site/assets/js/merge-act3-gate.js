
/* Keep Act 3's fixed slide controls inside Act 3 */
(function () {
  var act = document.getElementById('act-3');
  if (!act || !('IntersectionObserver' in window)) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      document.body.classList.toggle('act3-inview', en.isIntersecting && en.intersectionRatio > 0.08);
    });
  }, { threshold: [0, 0.08, 0.2] });
  io.observe(act);
})();
