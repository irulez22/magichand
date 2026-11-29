/* Text lookup for child-facing and parent-facing strings.
   Add a language by adding one dictionary below; keys are shared by every
   scene. Missing keys fall back to English, then to the key itself.
   Norwegian (nb) entries are a first draft for a native speaker to review. */
window.MG = window.MG || {};
(function (MG) {
  'use strict';
  var dict = {
    en: {
      'piano.title': 'Magic Piano',
      'piano.power': 'Power',
      'piano.on': 'On',
      'piano.banner.off': 'Hold the plug in to play!',
      'piano.banner.on': 'Play the rainbow!',
      'inst.piano': 'Piano',
      'inst.xylophone': 'Xylophone',
      'inst.flute': 'Flute',
      'inst.musicbox': 'Music box',
      'inst.drum': 'Drums',
      'inst.animal': 'Animals',
      'song.twinkle': 'Twinkle',
      'song.mary': 'Mary',
      'song.ode': 'Ode',
      'song.birthday': 'Birthday'
    },
    nb: {
      'piano.title': 'Magisk piano',
      'piano.power': 'Strøm',
      'piano.on': 'På',
      'piano.banner.off': 'Hold støpselet inne for å spille!',
      'piano.banner.on': 'Spill regnbuen!',
      'inst.piano': 'Piano',
      'inst.xylophone': 'Xylofon',
      'inst.flute': 'Fløyte',
      'inst.musicbox': 'Spilledåse',
      'inst.drum': 'Trommer',
      'inst.animal': 'Dyr',
      'song.twinkle': 'Lysa, lysa',
      'song.mary': 'Mary',
      'song.ode': 'Gledessangen',
      'song.birthday': 'Bursdag'
    }
  };
  var I18n = MG.I18n = {
    lang: 'en',
    setLang: function (l) { if (dict[l]) I18n.lang = l; },
    t: function (key) {
      var d = dict[I18n.lang] || {};
      if (d[key] !== undefined) return d[key];
      if (dict.en[key] !== undefined) return dict.en[key];
      return key;
    }
  };
})(window.MG);
