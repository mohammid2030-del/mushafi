'use strict';
/* مشاهد استديو مصحفي. Photographs under the Unsplash licence (free to use in an app, no fee), used only behind a verse.
   x,y: the part of the photo that matters · d: extra shade for a bright or busy photo · m: [from, to, drift] — the sky above "from" drifts gently, nothing below "to" moves. */
window.STUDIO_KINDS = [['all', 'الكل'], ['haram', 'الحرمان والمساجد'], ['sky', 'سماء ونجوم'], ['sea', 'بحار'], ['mount', 'جبال'], ['desert', 'صحراء'], ['green', 'أشجار وماء']];
window.STUDIO_SCENES = [
  { id: 'madinah', n: 'المسجد النبوي', k: 'haram', x: .66, y: .4, m: [.2, .4, 0] },
  { id: 'stars', n: 'ليل ونجوم', k: 'sky', x: .55, y: .5, m: [.5, .7, 0], py: -.04 },
  { id: 'sea', n: 'غروب البحر', k: 'sea', x: .55, y: .5, m: [.4, .6, .05] },
  { id: 'peak', n: 'جبال ووادٍ', k: 'mount', x: .62, y: .5, m: [.28, .46, .06], d: 0.08, px: -.05 },
  { id: 'makkah', n: 'المسجد الحرام', k: 'haram', x: .5, y: .42, m: [.1, .3, 0], d: .3 },
  { id: 'dunes', n: 'كثبان الرمل', k: 'desert', x: .62, y: .5, m: [.4, .52, .06], px: .04 },
  { id: 'fall', n: 'شلال', k: 'green', x: .5, y: .5, m: [.1, .2, 0], d: 0.15 },
  { id: 'clouds', n: 'نور بين السحب', k: 'sky', x: .5, y: .5, m: [2, 3, .03], d: 0.1 },
  { id: 'wave', n: 'موج الشاطئ', k: 'sea', x: .5, y: .45, m: [.1, .2, 0], d: 0.12, py: .05 },
  { id: 'mist', n: 'ضباب الوادي', k: 'mount', x: .62, y: .5, m: [.4, .56, .06], d: 0.08, px: .06 },
  { id: 'haram', n: 'مآذن مكة', k: 'haram', x: .4, y: .45, m: [.12, .34, .04] },
  { id: 'dusk-stars', n: 'شفق ونجوم', k: 'sky', x: .4, y: .5, m: [.5, .7, 0] },
  { id: 'swell', n: 'بحر ساكن', k: 'sea', x: .52, y: .5, m: [.32, .5, .05] },
  { id: 'summit', n: 'قمم هادئة', k: 'mount', x: .55, y: .5, m: [.3, .5, 0], d: 0.12, px: .04 },
  { id: 'sands', n: 'رمال ذهبية', k: 'desert', x: .4, y: .5, m: [.3, .5, 0], d: 0.1, px: .05 },
  { id: 'forest', n: 'غابة مضيئة', k: 'green', x: .42, y: .5, m: [.1, .2, 0], d: 0.1 },
  { id: 'storm', n: 'غيوم المطر', k: 'sky', x: .5, y: .5, m: [2, 3, .04] },
  { id: 'beach', n: 'شروق الشاطئ', k: 'sea', x: .35, y: .5, m: [.3, .42, .05] },
  { id: 'pines', n: 'شروق الجبل', k: 'mount', x: .62, y: .5, m: [.2, .4, 0], px: -.04 },
  { id: 'wadi', n: 'وادٍ صحراوي', k: 'desert', x: .3, y: .45, m: [.12, .3, .05] },
  { id: 'woods', n: 'غابة وضباب', k: 'green', x: .6, y: .5, m: [.1, .2, 0], d: 0.12 },
  { id: 'masjid', n: 'مسجد عند الغروب', k: 'haram', x: .5, y: .5, m: [.1, .2, 0] },
  { id: 'moon', n: 'البدر', k: 'sky', x: .5, y: .62, m: [.1, .2, 0] },
  { id: 'field', n: 'حقل القمح', k: 'green', x: .6, y: .5, m: [.2, .45, 0], d: 0.1 },
  { id: 'blossom', n: 'أزهار الربيع', k: 'green', x: .55, y: .5, m: [.1, .2, 0], d: 0.15 }
];
