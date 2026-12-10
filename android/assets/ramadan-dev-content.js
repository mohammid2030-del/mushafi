'use strict';
/* TEST CONTENT — loaded only in the season preview (developers and store reviewers). Every text here is marked
   «تجريبي» and stands in for the approved content, which is published day by day from the release. The ayat are
   read from the app's own Quran text; tafsir, stories and episodes are placeholders, and no hadith is invented. */
window.RJ_DEV_CONTENT = (function () {
  const KEYS = ['2:183', '2:185', '2:186', '97:1', '3:133', '2:152', '13:28', '94:5', '39:53', '2:261', '3:92', '16:97', '29:69', '65:3', '2:45', '20:114', '73:20', '17:9', '40:60', '57:16', '97:3', '44:3', '2:187', '3:8', '25:74', '14:7', '49:13', '33:41', '93:5', '110:3'];
  const TITLES = ['نيّةٌ تُضيء الطريق', 'شهر القرآن', 'قريبٌ يجيب', 'ليلةٌ خيرٌ من ألف', 'سارعوا', 'اذكروني', 'طمأنينة القلب', 'مع العسر يسرًا', 'لا تقنطوا', 'سنابل العطاء', 'مما تحبون', 'حياةٌ طيبة', 'سُبل الهداية', 'التوكّل', 'الصبر والصلاة', 'ربِّ زدني علمًا', 'ما تيسّر', 'التي هي أقوم', 'ادعوني', 'ألم يأنِ', 'ليلة القدر', 'ليلةٌ مباركة', 'العشر الأواخر', 'ثبات القلب', 'قرّة أعين', 'الشكر', 'التعارف', 'الذكر الكثير', 'العطاء والرضا', 'التسبيح والاستغفار'];
  const DEEDS = ['صِل رحمك باتصال قصير', 'أطعم صائمًا ولو بتمرة', 'اقرأ صفحة بتدبّر', 'سامح شخصًا في قلبك', 'ساعد في إعداد الإفطار', 'تصدّق بما تيسّر', 'ابتسم لمن تلقاه', 'ادعُ لوالديك بالاسم', 'أهدِ كلمة طيبة', 'ذكّر صديقًا بالخير'];
  const ayah = key => { try { const [c, v] = key.split(':').map(Number); return chapters[c - 1]?.verses[v - 1]?.text_uthmani || '' } catch (e) { return '' } };
  const surah = key => { try { return chapters[+key.split(':')[0] - 1].name_arabic } catch (e) { return '' } };
  const days = Array.from({ length: 30 }, (_, i) => {
    const n = i + 1, key = KEYS[i];
    return {
      n, title: TITLES[i] + ' · تجريبي',
      message: 'رسالة اليوم (نص تجريبي): كلمات قصيرة تفتح القلب لمحطة اليوم، وتُستبدل بالمحتوى المعتمد.',
      ayah: { key, text: ayah(key), ref: `سورة ${surah(key)}: ${typeof ar === 'function' ? ar(key.split(':')[1]) : key.split(':')[1]}`, tafsir: 'تفسير تجريبي مختصر يوضّح معنى الآية، يُستبدل بنص من تفسير معتمد مع ذكر مصدره.', source: 'مصدر التفسير (تجريبي)' },
      hadith: { text: 'موضع الحديث (تجريبي): يُضاف هنا حديث صحيح بنصّه.', source: 'المصدر والرقم (تجريبي)' },
      story: n <= 3 ? 's' + n : null,
      episode: n,
      dua: { text: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي', source: 'جامع الترمذي ٣٥١٣' },
      deed: DEEDS[i % DEEDS.length],
      question: { q: `سؤال تجريبي لليوم ${typeof ar === 'function' ? ar(n) : n}: في أي سورة وردت آية اليوم؟`, options: [surah(key), surah(KEYS[(i + 7) % 30]), surah(KEYS[(i + 13) % 30])].filter((v, k, a) => a.indexOf(v) === k), answer: 0, note: 'الإجابة الصحيحة تظهر هنا مع فائدة قصيرة (تجريبي).' },
      ward: { pages: 20, label: 'جزء اليوم' }
    };
  });
  const cues = n => Array.from({ length: 24 }, (_, k) => [k * 10, `سطر تجريبي ${k + 1} من نص الحلقة ${n}، متزامن مع الصوت عند توفّره.`]);
  const episodes = Array.from({ length: 30 }, (_, i) => ({ n: i + 1, title: `الليلة ${typeof ar === 'function' ? ar(i + 1) : i + 1} · ${TITLES[i]}`, sub: 'حلقة تجريبية — لا يوجد صوت بعد', duration: 240, audio: '', video: '', transcript: cues(i + 1) }));
  const stories = {
    s1: {
      id: 's1', title: 'قصة تجريبية: فانوس القرية', sources: ['مصدر القصة (تجريبي)'],
      scenes: [
        { bg: 'night', text: 'مشهد تجريبي ١: في ليلةٍ هادئة على أطراف قرية بين الكثبان، كان فانوسٌ صغير ينتظر أن يُضاء.', object: { kind: 'lantern', prompt: 'المس الفانوس لتضيئه' } },
        { bg: 'dawn', text: 'مشهد تجريبي ٢: مع أول الفجر خرج الناس إلى السحور، والنور يتسلل من خلف التلال.', object: { kind: 'star', prompt: 'المس النجمة' } },
        { bg: 'sunset', text: 'مشهد تجريبي ٣: وقبل الغروب اجتمعوا على مائدة واحدة، كلٌّ يحمل شيئًا يقدّمه.' }
      ],
      questions: [{ q: 'سؤال تجريبي: ماذا كان ينتظر الفانوس؟', options: ['أن يُضاء', 'أن يُباع', 'أن يُنسى'], answer: 0, why: 'فائدة تجريبية بعد الإجابة.' }]
    },
    s2: { id: 's2', title: 'قصة تجريبية: سنبلة العطاء', sources: ['مصدر (تجريبي)'], scenes: [{ bg: 'day', text: 'مشهد تجريبي: حبة واحدة تُزرع، فتنبت سبع سنابل.', object: { kind: 'palm', prompt: 'المس النخلة' } }, { bg: 'sunset', text: 'مشهد تجريبي: والعطاء يكبر حين يُعطى.' }], questions: [] },
    s3: { id: 's3', title: 'قصة تجريبية: الباب المفتوح', sources: ['مصدر (تجريبي)'], scenes: [{ bg: 'dawn', text: 'مشهد تجريبي: بابٌ يُفتح كل صباح لمن يطرقه.', object: { kind: 'door', prompt: 'المس الباب' } }], questions: [] }
  };
  return { test: true, days, episodes, stories };
})();
