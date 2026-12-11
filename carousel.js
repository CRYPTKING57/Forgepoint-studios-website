(function () {
    'use strict';

    var REDUCED = window.matchMedia('(prefers-reduced-motion:reduce)').matches;

    function initCarousel(root) {
        var track = root.querySelector('.news-carousel__track');

        var slides = Array.prototype.slice.call(
            track.querySelectorAll('.news-carousel__slide')
        );
        if (!slides.length) return;

        var n = slides.length;
        
        var autoplay = parseInt(root.dataset.autoplay || '600', 10);
        
        var doAutoplay = autoplay > 0 && !REDUCED;


       // Sync the CSS progress-bar duration with the data-autoplay value.
       root.style.setProperty('--nc-autoplay-duration', autoplay + 'ms');


       // Make sure exactly one slide is active on load.
       var current = slides.findIndex(function (s) {
           return s.classList.contains('is-active');
       });
       if (current < 0) current = 0;


       var timer = null;
       var paused = false;


       /* ---------- Build controls (only when there's more than one slide) ---------- */
       var progress = null, progressBar = null;
       var prevBtn = null, nextBtn = null;
       var dots = [];


       if (n > 1) {
           // Progress bar
           progress = document.createElement('div');
           progress.className = 'news-carousel__progress';
           progressBar = document.createElement('div');
           progressBar.className = 'news-carousel__progress-bar';
           progress.appendChild(progressBar);
           root.appendChild(progress);


           // Arrows
           prevBtn = makeArrow('‹', 'Previous slide', 'news-carousel__arrow news-carousel__arrow--prev');
           nextBtn = makeArrow('›', 'Next slide', 'news-carousel__arrow news-carousel__arrow--next');
           root.appendChild(prevBtn);
           root.appendChild(nextBtn);


           // Dots
           var dotsWrap = document.createElement('div');
           dotsWrap.className = 'news-carousel__dots';
           dotsWrap.setAttribute('role', 'tablist');
           dotsWrap.setAttribute('aria-label', 'Choose news slide');
           for (var i = 0; i < n; i++) {
               (function (idx) {
                   var d = document.createElement('button');
                   d.type = 'button';
                   d.className = 'news-carousel__dot';
                   d.setAttribute('role', 'tab');
                   d.setAttribute('aria-label', 'Slide ' + (idx + 1));
                   d.addEventListener('click', function () {
                       go(idx);
                       focusCurrent();
                   });
                   dotsWrap.appendChild(d);
                   dots.push(d);
               })(i);
           }
           root.appendChild(dotsWrap);


           prevBtn.addEventListener('click', function () { go(current - 1); prevBtn.focus(); });
           nextBtn.addEventListener('click', function () { go(current + 1); nextBtn.focus(); });
       } else {
           root.classList.add('is-single');
       }


       /* ---------- ARIA on slides ---------- */
       slides.forEach(function (slide, i) {
           slide.setAttribute('aria-roledescription', 'slide');
           slide.setAttribute('aria-label', (i + 1) + ' of ' + n);
       });


       /* ---------- Image-failure fallback ---------- */
       slides.forEach(function (slide) {
           var img = slide.querySelector('.news-slide__img');
           if (!img) return;
           function markBroken() { slide.classList.add('is-img-broken'); }
           img.addEventListener('error', markBroken);
           // Some browsers don't fire 'error' for a cached 404 — check on load too.
           img.addEventListener('load', function () {
               if (img.naturalWidth === 0) markBroken();
           });
           if (img.complete && img.naturalWidth === 0) markBroken();
       });


       /* ---------- Core: go to slide i ---------- */
       function go(i) {
           if (n < 2) return;
           // wrap around
           i = (i % n + n) % n;
           if (i === current) { schedule(); return; }


           slides[current].classList.remove('is-active');
           slides[current].setAttribute('aria-hidden', 'true');
           setFocusable(slides[current], false);


           current = i;
           slides[current].classList.add('is-active');
           slides[current].setAttribute('aria-hidden', 'false');
           setFocusable(slides[current], true);


           if (dots.length) {
               dots.forEach(function (d, idx) {
                   var on = idx === current;
                   d.classList.toggle('is-active', on);
                   d.setAttribute('aria-selected', on ? 'true' : 'false');
               });
           }
           schedule();
       }


       function setFocusable(slide, on) {
           // Keep hidden slides' links out of the tab order.
           var foci = slide.querySelectorAll('a[href], button');
           Array.prototype.forEach.call(foci, function (el) {
               el.setAttribute('tabindex', on ? '0' : '-1');
           });
       }


       function focusCurrent() { if (dots[current]) dots[current].focus(); }


       /* ---------- Autoplay scheduling ---------- */
       function restartProgress() {
           if (!progressBar) return;
           progressBar.style.animation = 'none';
           void progressBar.offsetWidth;          // force reflow
           progressBar.style.animation = '';      // re-enable the CSS animation
       }


       function schedule() {
           if (timer) { clearTimeout(timer); timer = null; }
           if (!doAutoplay || paused) {
               root.style.setProperty('--nc-play-state', 'paused');
               return;
           }
           root.style.setProperty('--nc-play-state', 'running');
           restartProgress();
           timer = setTimeout(function () { go(current + 1); }, autoplay);
       }


       function pause()  { paused = true;  schedule(); }
       function resume() { paused = false; schedule(); }


       /* ---------- Pause on hover / focus ---------- */
       root.addEventListener('mouseenter', pause);
       root.addEventListener('mouseleave', resume);
       root.addEventListener('focusin', pause);
       root.addEventListener('focusout', function () {
           // Defer so moving focus between children doesn't briefly resume.
           setTimeout(function () {
               if (!root.contains(document.activeElement)) resume();
           }, 0);
       });


       /* ---------- Keyboard nav (when a control inside the carousel has focus) ---------- */
       root.addEventListener('keydown', function (e) {
           if (n < 2) return;
           switch (e.key) {
               case 'ArrowLeft':  e.preventDefault(); go(current - 1); break;
               case 'ArrowRight': e.preventDefault(); go(current + 1); break;
               case 'Home':       e.preventDefault(); go(0); break;
               case 'End':        e.preventDefault(); go(n - 1); break;
           }
       });


       /* ---------- Touch swipe ---------- */
       var touchStartX = 0, touchStartY = 0, touching = false;
       root.addEventListener('touchstart', function (e) {
           if (!e.touches.length) return;
           touching = true;
           touchStartX = e.touches[0].clientX;
           touchStartY = e.touches[0].clientY;
       }, { passive: true });


       root.addEventListener('touchend', function (e) {
           if (!touching) return;
           touching = false;
           var t = e.changedTouches[0];
           if (!t) return;
           var dx = t.clientX - touchStartX;
           var dy = t.clientY - touchStartY;
           var THRESH = 40;
           if (Math.abs(dx) > THRESH && Math.abs(dx) > Math.abs(dy)) {
               if (dx < 0) go(current + 1); else go(current - 1);
           }
       }, { passive: true });


       /* ---------- Visibility: don't autoplay while the tab is hidden ---------- */
       document.addEventListener('visibilitychange', function () {
           if (document.hidden) { if (timer) { clearTimeout(timer); timer = null; } }
           else { restartProgress(); schedule(); } /* this handles carousel for when people click back into the page */
       });


       /* ---------- Render the initial state ---------- */
       go(current);
       schedule();
   }


   function makeArrow(glyph, label, cls) {
       var b = document.createElement('button');
       b.type = 'button';
       b.className = cls;
       b.setAttribute('aria-label', label);
       b.textContent = glyph;
       return b;
   }


   function initAll() {
       var roots = document.querySelectorAll('.news-carousel');
       Array.prototype.forEach.call(roots, initCarousel);
   }


   if (document.readyState === 'loading') {
       document.addEventListener('DOMContentLoaded', initAll);
   } else {
       initAll();
   }
})();
