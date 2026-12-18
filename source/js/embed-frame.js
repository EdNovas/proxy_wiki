// An embedded map takes over the wheel and touch gestures, which traps a reader who is
// only scrolling past it. Keep the frame inert until it is clicked, and release it again
// when the pointer leaves or the frame scrolls out of view. Without this script the frame
// stays interactive, as before.
(function () {
  var frames = document.querySelectorAll('.embed-frame');
  Array.prototype.forEach.call(frames, function (frame) {
    frame.classList.add('is-guarded');
    frame.addEventListener('click', function () { frame.classList.add('is-active'); });
    frame.addEventListener('mouseleave', function () { frame.classList.remove('is-active'); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) frame.classList.remove('is-active');
        });
      }).observe(frame);
    }
  });
})();
