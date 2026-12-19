document.addEventListener('DOMContentLoaded', function() {
  const menuToggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('nav');
  const profileVideo = document.querySelector('.profile-video');

  if (menuToggle && nav) {
    const setMenuState = function(isOpen) {
      menuToggle.classList.toggle('active', isOpen);
      nav.classList.toggle('active', isOpen);
      menuToggle.setAttribute('aria-expanded', String(isOpen));
      window.portfolioI18n.syncMenuLabel();
    };

    menuToggle.addEventListener('click', function() {
      setMenuState(!menuToggle.classList.contains('active'));
    });

    nav.querySelectorAll('a').forEach(function(link) {
      link.addEventListener('click', function() {
        setMenuState(false);
      });
    });

    document.addEventListener('keydown', function(event) {
      if (event.key === 'Escape') {
        setMenuState(false);
      }
    });
  }

  if (profileVideo) {
    const videoToggle = document.querySelector('.video-toggle');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // The button label follows the actual playback state, and language switches
    // re-read its data-i18n key.
    const syncVideoToggle = function() {
      if (!videoToggle) return;
      const label = videoToggle.querySelector('[data-i18n]');
      const key = profileVideo.paused ? 'profile.videoPlay' : 'profile.videoPause';
      label.dataset.i18n = key;
      label.textContent = window.portfolioI18n.text(key);
    };

    const reveal = function() {
      profileVideo.classList.remove('is-loading');
      if (videoToggle) videoToggle.hidden = false;
      syncVideoToggle();
    };

    const startPlayback = function() {
      reveal();
      // Respect the reduced-motion setting: show the first frame and let the
      // visitor start playback with the button.
      if (reduceMotion) return;
      const playPromise = profileVideo.play();

      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(syncVideoToggle);
      }
    };

    profileVideo.addEventListener('play', syncVideoToggle);
    profileVideo.addEventListener('pause', syncVideoToggle);

    if (videoToggle) {
      videoToggle.addEventListener('click', function() {
        if (profileVideo.paused) {
          profileVideo.play();
        } else {
          profileVideo.pause();
        }
      });
    }

    if (profileVideo.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA) {
      startPlayback();
    } else {
      profileVideo.addEventListener('canplaythrough', startPlayback, { once: true });
      profileVideo.load();
    }
  }
});
