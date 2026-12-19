// A greeting for people who open DevTools on the home page, and a few commands
// they can type into the console. The background commands use window.portfolioBg (js/bg.js).
(function () {
  'use strict';

  const gold = 'color:#ffd700;font-weight:700;';
  const plain = 'color:inherit;font-weight:400;';
  const muted = 'color:#9a9a9a;';
  // Name Latin monospace fonts explicitly. The generic "monospace" uses the browser's
  // fixed-width font setting, which on Japanese systems can be a font that draws "\"
  // as a yen sign or at another width, and that breaks the logo.
  const mono = 'font-family:Menlo,Monaco,Consolas,"Liberation Mono","Courier New",monospace;';
  const code = 'color:#ffd700;' + mono;

  // Drawn with "#" only, so it lines up in any monospace font.
  const logo = `
#   #   ###   #####  #   #  #   #   ###
#  #   #   #  #      #   #  ##  #  #   #
###    #   #  ####   #   #  # # #  #####
#  #   #   #  #      #   #  #  ##  #   #
#   #   ###   #       ###   #   #  #   #
`;

  function say(text, ...styles) {
    console.log(text, ...styles);
  }

  function background() {
    const bg = window.portfolioBg;
    if (!bg || !bg.controls) {
      say('%cThe globe lives on the home page: https://kofuna.com/page/home.html', muted);
      return null;
    }
    if (bg.isStill()) {
      say('%cMotion is reduced on this device (prefers-reduced-motion), so the globe stays still.', muted);
      return null;
    }
    return bg.controls;
  }

  const kofuna = {
    help() {
      say(
        '%cCommands%c\n' +
        '  %ckofuna.about()%c      who I am\n' +
        '  %ckofuna.research()%c   what I work on\n' +
        '  %ckofuna.spin(5)%c      spin the globe faster (0 stops it, 1 is normal)\n' +
        '  %ckofuna.pulse()%c      fire pulses across the network\n' +
        '  %ckofuna.contact()%c    how to reach me',
        gold, plain, code, plain, code, plain, code, plain, code, plain, code, plain
      );
    },
    about() {
      say(
        '%cKosuke Funayama%c (船山 滉介)\n' +
        'Master’s student, Graduate School of Technology and Science, Tsukuba University of Technology\n' +
        'Research Assistant, Tsukuba University of Technology',
        gold, plain
      );
    },
    research() {
      say(
        '%cResearch%c — Intelligent Informatics / Human Interfaces and Interaction\n' +
        '  • Personalizing caption placement on AR glasses for Deaf and hard-of-hearing people\n' +
        '  • Japanese fingerspelling recognition with machine learning\n' +
        '  • Video datasets for sign language research and education\n' +
        '%cPublications and projects: https://kofuna.com/page/works.html',
        gold, plain, muted
      );
    },
    spin(multiplier = 5) {
      const controls = background();
      if (!controls) return;
      const value = Math.max(0, Math.min(20, Number(multiplier) || 0));
      controls.spin(value);
      say('%c🌏 ' + (value === 0 ? 'globe stopped' : 'spinning at ' + value + 'x') + '%c  (kofuna.spin(1) to reset)', gold, muted);
    },
    pulse() {
      const controls = background();
      if (!controls) return;
      controls.pulse();
      say('%c⚡ pulses away', gold);
    },
    contact() {
      say(
        '%cContact%c\n' +
        '  https://kofuna.com/page/contact.html\n' +
        '  GitHub: https://github.com/KISETU-ggwp',
        gold, plain
      );
    }
  };

  window.kofuna = kofuna;

  say('%c' + logo, gold + mono + 'font-size:12px;line-height:1.15;white-space:pre;');
  say(
    '%cThanks for looking under the hood.%c\n' +
    'Hand-written HTML, CSS and JavaScript: no framework.\n' +
    'The globe behind this page is plain Canvas 2D (js/bg.js).\n\n' +
    'Type %ckofuna.help()%c to play with it.',
    'font-weight:700;', plain, code, plain
  );
})();
