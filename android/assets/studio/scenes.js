'use strict';
/* مشاهد استديو مصحفي. Photographs under the Unsplash licence (free to use in an app, no fee), used only behind a verse.
   x,y: the part of the photo that matters · d: extra shade for a bright or busy photo · m: [from, to, drift] — the sky above "from" drifts gently, nothing below "to" moves
   · v: the verses [surah, from, to] this scene opens with. */
window.STUDIO_KINDS = [['all', 'الكل'], ['haram', 'الحرمان والمساجد'], ['sky', 'سماء ونجوم'], ['sea', 'بحار'], ['mount', 'جبال'], ['desert', 'صحراء'], ['green', 'أشجار وماء']];
window.STUDIO_SCENES = [
  { id: 'madinah', v: [33, 56, 56], n: 'المسجد النبوي', k: 'haram', x: .66, y: .4, m: [.2, .4, 0] },
  { id: 'stars', v: [85, 1, 1], n: 'ليل ونجوم', k: 'sky', x: .55, y: .5, m: [.5, .7, 0], py: -.04 },
  { id: 'sea', v: [55, 19, 20], n: 'غروب البحر', k: 'sea', x: .55, y: .5, m: [.4, .6, .05] },
  { id: 'peak', v: [88, 19, 19], n: 'جبال ووادٍ', k: 'mount', x: .62, y: .5, m: [.28, .46, .06], d: 0.08, px: -.05 },
  { id: 'makkah', v: [3, 96, 96], n: 'المسجد الحرام', k: 'haram', x: .5, y: .42, m: [.1, .3, 0], d: .3 },
  { id: 'dunes', v: [88, 20, 20], n: 'كثبان الرمل', k: 'desert', x: .62, y: .5, m: [.4, .52, .06], px: .04 },
  { id: 'fall', v: [67, 30, 30], n: 'شلال', k: 'green', x: .5, y: .5, m: [.1, .2, 0], d: 0.15 },
  { id: 'clouds', v: [93, 1, 3], n: 'نور بين السحب', k: 'sky', x: .5, y: .5, m: [2, 3, .03], d: 0.1 },
  { id: 'wave', v: [55, 24, 24], n: 'موج الشاطئ', k: 'sea', x: .5, y: .45, m: [.1, .2, 0], d: 0.12, py: .05 },
  { id: 'mist', v: [78, 6, 7], n: 'ضباب الوادي', k: 'mount', x: .62, y: .5, m: [.4, .56, .06], d: 0.08, px: .06 },
  { id: 'haram', v: [106, 3, 4], n: 'مآذن مكة', k: 'haram', x: .4, y: .45, m: [.12, .34, .04] },
  { id: 'dusk-stars', v: [86, 1, 3], n: 'شفق ونجوم', k: 'sky', x: .4, y: .5, m: [.5, .7, 0] },
  { id: 'swell', v: [55, 22, 23], n: 'بحر ساكن', k: 'sea', x: .52, y: .5, m: [.32, .5, .05] },
  { id: 'summit', v: [79, 32, 33], n: 'قمم هادئة', k: 'mount', x: .55, y: .5, m: [.3, .5, 0], d: 0.12, px: .04 },
  { id: 'sands', v: [94, 5, 6], n: 'رمال ذهبية', k: 'desert', x: .4, y: .5, m: [.3, .5, 0], d: 0.1, px: .05 },
  { id: 'forest', v: [80, 27, 30], n: 'غابة مضيئة', k: 'green', x: .42, y: .5, m: [.1, .2, 0], d: 0.1 },
  { id: 'storm', v: [78, 14, 16], n: 'غيوم المطر', k: 'sky', x: .5, y: .5, m: [2, 3, .04] },
  { id: 'beach', v: [91, 1, 2], n: 'شروق الشاطئ', k: 'sea', x: .35, y: .5, m: [.3, .42, .05] },
  { id: 'pines', v: [81, 18, 18], n: 'شروق الجبل', k: 'mount', x: .62, y: .5, m: [.2, .4, 0], px: -.04 },
  { id: 'wadi', v: [2, 152, 152], n: 'وادٍ صحراوي', k: 'desert', x: .3, y: .45, m: [.12, .3, .05] },
  { id: 'woods', v: [13, 28, 28], n: 'غابة وضباب', k: 'green', x: .6, y: .5, m: [.1, .2, 0], d: 0.12 },
  { id: 'masjid', v: [72, 18, 18], n: 'مسجد عند الغروب', k: 'haram', x: .5, y: .5, m: [.1, .2, 0] },
  { id: 'moon', v: [84, 18, 18], n: 'البدر', k: 'sky', x: .5, y: .62, m: [.1, .2, 0] },
  { id: 'field', v: [50, 9, 9], n: 'حقل القمح', k: 'green', x: .6, y: .5, m: [.2, .45, 0], d: 0.1 },
  { id: 'blossom', v: [50, 7, 8], n: 'أزهار الربيع', k: 'green', x: .55, y: .5, m: [.1, .2, 0], d: 0.15 }
];
