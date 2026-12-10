package com.mushafi.app;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.os.Build;
import android.os.SystemClock;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextDirectionHeuristics;
import android.text.TextPaint;
import android.text.TextUtils;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

/**
 * Android counterparts of the iOS widget set (ios/Widgets/*.swift): same content, same
 * rotation formulas and the same bundled Arabic fonts. Each widget is drawn as one bitmap
 * at the exact widget size; live countdowns use a Chronometer overlaid at the bottom.
 */
final class WidgetArt {
    private WidgetArt() {}

    static final String[] KINDS = {"times", "counter", "adhkar", "dua", "page", "dayname", "moon", "occasions", "calendar", "now"};

    static boolean handles(String kind) {
        for (String k : KINDS) if (k.equals(kind)) return true;
        return false;
    }

    // ---------------------------------------------------------------- themes

    static final class Theme {
        final int top, bottom, ink, muted, accent, chip, glow;
        final boolean clear, onLight;

        Theme(int top, int bottom, int ink, int muted, int accent, int chip, boolean clear) {
            this(top, bottom, ink, muted, accent, chip, clear, false, 0x66000000);
        }

        Theme(int top, int bottom, int ink, int muted, int accent, int chip, boolean clear, boolean onLight, int glow) {
            this.top = top; this.bottom = bottom; this.ink = ink; this.muted = muted;
            this.accent = accent; this.chip = chip; this.clear = clear; this.onLight = onLight; this.glow = glow;
        }
    }

    static final Theme EMERALD = new Theme(0xFF0F4A3A, 0xFF05231B, 0xFFFFFFFF, 0xA8FFFFFF, 0xFFE4C47F, 0x1AFFFFFF, false);
    static final Theme MIDNIGHT = new Theme(0xFF1C2747, 0xFF080D1C, 0xFFFFFFFF, 0x9EFFFFFF, 0xFFE9CE91, 0x17FFFFFF, false);
    static final Theme SAND = new Theme(0xFFFBF5E8, 0xFFEBDDBF, 0xFF3B2A12, 0x993B2A12, 0xFF9C6A1C, 0x1F9C6A1C, false);
    static final Theme PLUM = new Theme(0xFF4A2140, 0xFF1F0C1B, 0xFFFFFFFF, 0xA3FFFFFF, 0xFFF1CDA2, 0x1AFFFFFF, false);
    static final Theme INK = new Theme(0xFF23211D, 0xFF0E0D0B, 0xFFF5EEDD, 0x99F5EEDD, 0xFFD9B56A, 0x14FFFFFF, false);
    /** Cardless widgets: no plate at all, text floats on the wallpaper with a soft shadow or glow. */
    static final Theme FLOAT_ON_DARK = new Theme(0, 0, 0xFFF6ECD8, 0xA8F6ECD8, 0xFFE9C77B, 0x3DF6ECD8, true, false, 0x99000000);
    static final Theme FLOAT_ON_LIGHT = new Theme(0, 0, 0xFF2B2214, 0xB33C2C14, 0xFF7A5212, 0x4D785622, true, true, 0xE6FFF8EA);

    static boolean floating(String setting) {
        return "float".equals(setting) || "float-ink".equals(setting) || "clear".equals(setting);
    }

    /** Android 12+ tells whether dark text reads better on the current home wallpaper. */
    static boolean lightWallpaper(Context c) {
        if (Build.VERSION.SDK_INT >= 31) {
            try {
                android.app.WallpaperColors colors = android.app.WallpaperManager.getInstance(c)
                        .getWallpaperColors(android.app.WallpaperManager.FLAG_SYSTEM);
                if (colors != null) return (colors.getColorHints() & android.app.WallpaperColors.HINT_SUPPORTS_DARK_TEXT) != 0;
            } catch (Exception ignored) {
            }
        }
        return false;
    }

    static Theme theme(Context c, String kind, String setting) {
        if ("float".equals(setting)) return lightWallpaper(c) ? FLOAT_ON_LIGHT : FLOAT_ON_DARK;
        return theme(kind, setting);
    }

    /** "float" follows the wallpaper, "float-ink" is dark text, "clear" light text; "dark"/"light" keep the old cards. */
    static Theme theme(String kind, String setting) {
        if ("clear".equals(setting)) return FLOAT_ON_DARK;
        if ("float-ink".equals(setting)) return FLOAT_ON_LIGHT;
        if ("float".equals(setting)) return FLOAT_ON_DARK;
        if ("light".equals(setting)) return SAND;
        switch (kind) {
            case "times": case "calendar": case "moon": return MIDNIGHT;
            case "counter": return INK;
            case "dua": case "occasions": return PLUM;
            case "dayname": return SAND;
            default: return EMERALD;
        }
    }

    // ---------------------------------------------------------------- fonts

    private static Typeface quran, naskh, ui, uiBold, number, numberBold;

    private static synchronized void fonts(Context c) {
        if (quran != null) return;
        quran = Typeface.createFromAsset(c.getAssets(), "quran.ttf");
        naskh = Typeface.createFromAsset(c.getAssets(), "reading-naskh.ttf");
        ui = Typeface.createFromAsset(c.getAssets(), "ui-arabic.ttf");
        uiBold = Build.VERSION.SDK_INT >= 28 ? Typeface.create(ui, 700, false) : Typeface.create(ui, Typeface.BOLD);
        number = Typeface.create("sans-serif-medium", Typeface.NORMAL);
        numberBold = Typeface.create("sans-serif", Typeface.BOLD);
    }

    // ---------------------------------------------------------------- painter

    /** Draws in dp coordinates; text is laid out with StaticLayout so Arabic and digits order correctly. */
    static final class Painter {
        final Canvas canvas;
        final float w, h;
        final boolean rtl;
        final Theme theme;
        final String lang;
        /** When set, the next text() call is painted with the gold gradient. */
        boolean gold;

        Painter(Canvas canvas, float w, float h, boolean rtl, Theme theme, String lang) {
            this.canvas = canvas; this.w = w; this.h = h; this.rtl = rtl; this.theme = theme; this.lang = lang;
        }

        static final int START = 0, CENTER = 1, END = 2;

        /** Draws text in the box [x, x+bw] starting at y; shrinks to fit maxH. Returns the drawn height. */
        float text(String s, float x, float y, float bw, float size, int color, Typeface tf, int align, int maxLines, float maxH) {
            boolean goldText = gold;
            gold = false;
            if (s == null || s.isEmpty() || bw <= 4) return 0;
            TextPaint paint = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
            paint.setColor(color);
            paint.setTypeface(tf);
            if (theme.clear) paint.setShadowLayer(theme.onLight ? 5 : 6, 0, theme.onLight ? 0.5f : 1.5f, theme.glow);
            Layout.Alignment a = align == CENTER ? Layout.Alignment.ALIGN_CENTER
                    : align == END ? Layout.Alignment.ALIGN_OPPOSITE : Layout.Alignment.ALIGN_NORMAL;
            StaticLayout layout;
            float current = size;
            while (true) {
                paint.setTextSize(current);
                layout = StaticLayout.Builder.obtain(s, 0, s.length(), paint, (int) Math.max(1, bw))
                        .setAlignment(a)
                        .setTextDirection(rtl ? TextDirectionHeuristics.RTL : TextDirectionHeuristics.LTR)
                        .setIncludePad(false)
                        .setLineSpacing(1, 1.12f)
                        .setMaxLines(maxLines)
                        .setEllipsize(TextUtils.TruncateAt.END)
                        .build();
                boolean tooWide = maxLines == 1 && layout.getLineWidth(0) > bw + 0.5f;
                if ((layout.getHeight() <= maxH && !tooWide) || current <= 7) break;
                current -= 0.5f;
            }
            if (goldText) {
                if (theme.clear) {
                    int[] stops = theme.onLight ? new int[]{0xFF5E4210, 0xFF8E6623, 0xFFB08540} : new int[]{0xFFFFF1C9, 0xFFE7C27A, 0xFFB8873A};
                    paint.setShader(new LinearGradient(0, 0, 0, Math.max(1, layout.getHeight()), stops, new float[]{0.1f, 0.55f, 1f}, Shader.TileMode.CLAMP));
                } else paint.setColor(theme.accent);
            }
            canvas.save();
            canvas.translate(x, y);
            layout.draw(canvas);
            canvas.restore();
            return layout.getHeight();
        }

        float line(String s, float x, float y, float bw, float size, int color, Typeface tf, int align) {
            return text(s, x, y, bw, size, color, tf, align, 1, size * 1.6f);
        }

        /** Left edge of column i of n columns, mirrored in RTL. */
        float column(int i, int n, float x0, float bw) {
            float cw = bw / n;
            return rtl ? x0 + bw - (i + 1) * cw : x0 + i * cw;
        }

        void pill(float x, float y, float bw, float bh, float r, int color) {
            if (theme.clear && color == theme.chip && bh > 8) return; // no plates in cardless mode
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            p.setColor(color);
            canvas.drawRoundRect(new RectF(x, y, x + bw, y + bh), r, r, p);
        }

        void stroke(float x, float y, float bw, float bh, float r, int color, float width) {
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            p.setColor(color);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(width);
            canvas.drawRoundRect(new RectF(x, y, x + bw, y + bh), r, r, p);
        }

        /** Highlight like iOS: solid accent on colored themes, translucent pill on clear. */
        int highlight(float x, float y, float bw, float bh, float r) {
            if (theme.clear) {
                // cardless: a short glowing gold bar instead of a plate
                Paint bar = new Paint(Paint.ANTI_ALIAS_FLAG);
                bar.setColor(theme.accent);
                bar.setShadowLayer(5, 0, 0, (theme.accent & 0x00FFFFFF) | 0xAA000000);
                if (bw > bh * 3) {
                    float bx = rtl ? x + bw - 3 : x;
                    canvas.drawRoundRect(new RectF(bx, y + bh * 0.22f, bx + 3, y + bh * 0.78f), 2, 2, bar);
                } else {
                    float half = Math.min(bw * 0.22f, 16);
                    canvas.drawRoundRect(new RectF(x + bw / 2 - half, y + bh - 3, x + bw / 2 + half, y + bh), 2, 2, bar);
                }
                return theme.accent;
            }
            pill(x, y, bw, bh, r, theme.accent);
            return theme.top;
        }

        /** Gold chip (calendar "today", buttons) that works on any wallpaper. Returns the text color. */
        int goldChip(float x, float y, float bw, float bh, float r) {
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            p.setShader(new LinearGradient(x, y, x + bw, y + bh, 0xFFF3DCA6, 0xFFC99D52, Shader.TileMode.CLAMP));
            p.setShadowLayer(4, 0, 1.5f, 0x40000000);
            canvas.drawRoundRect(new RectF(x, y, x + bw, y + bh), r, r, p);
            return 0xFF2A1D08;
        }

        /** Hairline that fades out at both ends. */
        void hair(float x, float y, float bw) {
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            int c = theme.clear ? theme.chip : (theme.muted & 0x00FFFFFF) | 0x40000000;
            p.setShader(new LinearGradient(x, y, x + bw, y, new int[]{c & 0x00FFFFFF, c, c & 0x00FFFFFF}, null, Shader.TileMode.CLAMP));
            canvas.drawRect(x, y, x + bw, y + 1, p);
        }

        void vhair(float x, float y, float bh) {
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            int c = theme.clear ? theme.chip : (theme.muted & 0x00FFFFFF) | 0x40000000;
            p.setShader(new LinearGradient(x, y, x, y + bh, new int[]{c & 0x00FFFFFF, c, c & 0x00FFFFFF}, null, Shader.TileMode.CLAMP));
            canvas.drawRect(x, y, x + 1, y + bh, p);
        }

        /** Small accent caption at the start edge ("kicker"), as in the cardless designs. */
        float kick(String title, String trailing, float pad, float y) {
            float bw = trailing == null ? w - pad * 2 : (w - pad * 2) * 0.62f;
            line(title, rtl ? w - pad - bw : pad, y, bw, 11.5f, theme.accent, uiBold, START);
            if (trailing != null) line(trailing, pad, y, w - pad * 2, 11, theme.muted, uiBold, END);
            return y + 20;
        }

        void background() {
            if (theme.clear) return;
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            p.setShader(new LinearGradient(0, 0, w, h, theme.top, theme.bottom, Shader.TileMode.CLAMP));
            canvas.drawRoundRect(new RectF(0, 0, w, h), 22, 22, p);
            canvas.save();
            Path clip = new Path();
            clip.addRoundRect(new RectF(0, 0, w, h), 22, 22, Path.Direction.CW);
            canvas.clipPath(clip);
            float size = Math.max(w, h) * 0.9f;
            float cx = rtl ? w * 0.08f : w * 0.92f, cy = h * 0.08f;
            star(cx, cy, size / 2, (theme.accent & 0x00FFFFFF) | 0x24000000);
            star(cx, cy, size / 2 * 0.72f, (theme.accent & 0x00FFFFFF) | 0x14000000);
            canvas.restore();
        }

        /** Eight-pointed star outline (two squares), the same ornament as on iOS. */
        void star(float cx, float cy, float radius, int color) {
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(1);
            p.setColor(color);
            for (double rotation : new double[]{0, Math.PI / 4}) {
                Path path = new Path();
                for (int i = 0; i < 4; i++) {
                    double angle = rotation + Math.PI / 4 + i * Math.PI / 2;
                    float px = cx + (float) Math.cos(angle) * radius, py = cy + (float) Math.sin(angle) * radius;
                    if (i == 0) path.moveTo(px, py); else path.lineTo(px, py);
                }
                path.close();
                canvas.drawPath(path, p);
            }
        }

        /** Header: small accent dot + caption, with optional trailing text. */
        float header(String title, String trailing, float pad) {
            Paint dot = new Paint(Paint.ANTI_ALIAS_FLAG);
            dot.setColor(theme.accent);
            float dx = rtl ? w - pad - 3 : pad + 3;
            canvas.drawCircle(dx, pad + 8, 3, dot);
            float tw = w - pad * 2 - 12;
            line(title, rtl ? pad : pad + 12, pad, trailing == null ? tw : tw * 0.6f, 11.5f, theme.muted, ui, START);
            if (trailing != null) line(trailing, pad, pad, w - pad * 2, 10.5f, theme.muted, ui, END);
            return pad + 20;
        }
    }

    // ---------------------------------------------------------------- shared text helpers

    /** English for the strings of the cardless widgets, kept here so the web UI dictionaries stay untouched. */
    static final java.util.Map<String, String> EN = new java.util.HashMap<>();
    static {
        String[] pairs = {
                "الصلاة القادمة", "Next prayer", "الأذان {0}", "Adhan {0}", "يؤذّن {0} بعد", "{0} in", "ذكر", "Remembrance",
                "آية اليوم", "Verse of the day", "الجزء {0}", "Juz {0}", "حان الآن", "It's time", "أذان {0}", "{0} adhan",
                "مضى على الأذان", "since the adhan", "أذكار بعد الصلاة ←", "After-prayer adhkar →",
                "الثلث الأخير من الليل", "Last third of the night", "وقت قيام الليل", "Time for night prayer",
                "الفجر {0}", "Fajr {0}", "حتى الفجر", "until Fajr", "افتح المصحف ←", "Open the Mushaf →",
                "رمضان · اليوم {0}", "Ramadan · day {0}", "الإفطار", "Iftar", "المغرب {0}", "Maghrib {0}", "للإفطار", "to iftar",
                "ختمة رمضان ←", "Ramadan khatma →", "رمضان", "Ramadan", "السحور", "Suhoor", "أذكار النوم ←", "Sleep adhkar →",
                "يوم الجمعة", "Friday", "سورة الكهف", "Surat Al-Kahf", "ساعة الاستجابة قبل المغرب", "The hour of answer before Maghrib",
                "للمغرب", "to Maghrib", "اقرأ الكهف ←", "Read Al-Kahf →", "بعد الفجر", "After Fajr", "أذكار الصباح", "Morning adhkar",
                "حتى {0}", "until {0}", "ابدأ الأذكار ←", "Start adhkar →", "بعد العصر", "After Asr", "أذكار المساء", "Evening adhkar",
                "قبل النوم", "Before sleep", "أذكار النوم", "Sleep adhkar", "متبقي", "remaining", "مواقيت اليوم ←", "Today's times →"};
        for (int i = 0; i + 1 < pairs.length; i += 2) EN.put(pairs[i], pairs[i + 1]);
    }

    static String t(Context c, String lang, String arabic, Object... args) {
        if (lang.equals("en") && EN.containsKey(arabic)) {
            String result = EN.get(arabic);
            for (int i = 0; i < args.length; i++) result = result.replace("{" + i + "}", String.valueOf(args[i]));
            return result;
        }
        return UiLocale.textIn(c, lang, arabic, args);
    }

    static String num(String lang, int value) {
        return java.text.NumberFormat.getIntegerInstance(Locale.forLanguageTag(lang)).format(value);
    }

    static String time(Context c, long value, String lang, TimeZone zone) {
        return MushafiWidget.time(c, value, Locale.forLanguageTag(lang), zone);
    }

    static String gregorian(long now, String lang, String pattern) {
        if (Build.VERSION.SDK_INT >= 24) {
            android.icu.text.SimpleDateFormat f = new android.icu.text.SimpleDateFormat(
                    android.icu.text.DateTimePatternGenerator.getInstance(new android.icu.util.ULocale(lang)).getBestPattern(pattern),
                    new android.icu.util.ULocale(lang));
            return f.format(new java.util.Date(now));
        }
        return MushafiWidget.format(now, pattern, Locale.forLanguageTag(lang), TimeZone.getDefault());
    }

    static String hijriText(long now, String lang, String skeleton) {
        if (Build.VERSION.SDK_INT >= 24) {
            android.icu.util.ULocale locale = new android.icu.util.ULocale(lang + "@calendar=islamic-umalqura");
            String pattern = android.icu.text.DateTimePatternGenerator.getInstance(locale).getBestPattern(skeleton);
            android.icu.text.SimpleDateFormat f = new android.icu.text.SimpleDateFormat(pattern, locale);
            return f.format(new java.util.Date(now));
        }
        return MushafiWidget.date(now, Locale.forLanguageTag(lang), TimeZone.getDefault(), true);
    }

    /** Umm al-Qura calendar (API 24+); null on older systems. */
    static android.icu.util.Calendar hijri(long millis) {
        if (Build.VERSION.SDK_INT < 24) return null;
        android.icu.util.IslamicCalendar cal = new android.icu.util.IslamicCalendar();
        cal.setCalculationType(android.icu.util.IslamicCalendar.CalculationType.ISLAMIC_UMALQURA);
        cal.setTimeInMillis(millis);
        return cal;
    }

    static int hijriDay(long millis) {
        android.icu.util.Calendar cal = hijri(millis);
        return cal == null ? 0 : cal.get(android.icu.util.Calendar.DAY_OF_MONTH);
    }

    /** (year × 366 + day of year) mod count — identical to iOS and the original Android widget. */
    static int dailyIndex(int count, long now) {
        if (count <= 0) return 0;
        Calendar day = Calendar.getInstance();
        day.setTimeInMillis(now);
        return (day.get(Calendar.YEAR) * 366 + day.get(Calendar.DAY_OF_YEAR)) % count;
    }

    /** Changes every `hours` hours; same formula as WidgetText.slotIndex on iOS. */
    static int slotIndex(int count, int hours, long now) {
        if (count <= 0) return 0;
        Calendar day = Calendar.getInstance();
        day.setTimeInMillis(now);
        int hour = day.get(Calendar.HOUR_OF_DAY);
        return (int) (((long) dailyIndex(10_000, now) * (24 / hours) + hour / hours) % count);
    }

    // ---------------------------------------------------------------- content

    private static JSONArray devotions;
    private static JSONObject verses;

    static synchronized List<JSONObject> devotions(Context c, String... groups) throws Exception {
        if (devotions == null) devotions = MushafiWidget.read(c, "widget-devotions.json").getJSONArray("items");
        List<JSONObject> result = new ArrayList<>();
        for (int i = 0; i < devotions.length(); i++) {
            JSONObject item = devotions.getJSONObject(i);
            JSONArray g = item.optJSONArray("groups");
            boolean match = false;
            for (int j = 0; g != null && j < g.length() && !match; j++)
                for (String want : groups) if (want.equals(g.optString(j))) { match = true; break; }
            if (match) result.add(item);
        }
        return result;
    }

    static synchronized JSONObject verses(Context c) throws Exception {
        if (verses == null) verses = MushafiWidget.read(c, "widget-daily-verses.json");
        return verses;
    }

    // ---------------------------------------------------------------- prayers

    static final String[] ROW_KEYS = {"fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"};
    static final String[] ROW_NAMES = {"الفجر", "الشروق", "الظهر", "العصر", "المغرب", "العشاء"};
    static final long AFTER_WINDOW = 30 * 60_000L;

    static final class Prayer {
        final String key, name;
        final long at;
        final boolean prayer;

        Prayer(String key, String name, long at) {
            this.key = key; this.name = name; this.at = at; this.prayer = !"sunrise".equals(key);
        }
    }

    static final class Prayers {
        boolean configured;
        String city = "";
        TimeZone zone = TimeZone.getDefault();
        final List<Prayer> today = new ArrayList<>();
        Prayer next, previous, following;
        long lastMaghrib;

        long at(String key) {
            for (Prayer p : today) if (p.key.equals(key)) return p.at;
            return 0;
        }

        Prayer sinceAdhan(long now) {
            return previous != null && now - previous.at < AFTER_WINDOW ? previous : null;
        }
    }

    static Prayers prayers(Context c, String lang, long now) {
        Prayers result = new Prayers();
        try {
            PrayerSettings settings = PrayerSettings.load(c);
            if (!settings.json.optBoolean("confirmed")) return result;
            result.zone = TimeZone.getTimeZone(settings.json.optString("timezone", TimeZone.getDefault().getID()));
            result.city = settings.json.optString("city", "");
            JSONArray days = PrayerCalculator.snapshot(settings, now).getJSONArray("days");
            List<List<Prayer>> rows = new ArrayList<>();
            List<Prayer> all = new ArrayList<>();
            for (int d = 0; d < days.length(); d++) {
                JSONObject day = days.getJSONObject(d);
                List<Prayer> list = new ArrayList<>();
                for (int i = 0; i < ROW_KEYS.length; i++)
                    if (day.has(ROW_KEYS[i])) list.add(new Prayer(ROW_KEYS[i], t(c, lang, ROW_NAMES[i]), day.getLong(ROW_KEYS[i])));
                rows.add(list);
                for (Prayer p : list) if (p.prayer) all.add(p);
            }
            for (Prayer p : all) {
                if (p.at > now && result.next == null) result.next = p;
                else if (p.at > now && result.next != null && result.following == null) result.following = p;
                if (p.at <= now) result.previous = p;
                if (p.at <= now && p.key.equals("maghrib")) result.lastMaghrib = Math.max(result.lastMaghrib, p.at);
            }
            List<Prayer> today = rows.isEmpty() ? new ArrayList<Prayer>() : rows.get(rows.size() - 1);
            for (List<Prayer> list : rows) {
                boolean holds = false;
                for (Prayer p : list) if (p.prayer && p.at > now) { holds = true; break; }
                if (holds) { today = list; break; }
            }
            result.today.addAll(today);
            result.configured = result.next != null;
        } catch (Exception ignored) {
        }
        return result;
    }

    // ---------------------------------------------------------------- entry point

    static final class Output {
        long countdownTo = 0;   // > now: count down
        long countUpFrom = 0;   // > 0: count up since
        String route = null;    // MainActivity widget route
        boolean openPrayer = false;
        String description = "";
        float timerSize = 16;
        /** >= 0: the live timer sits this many dp from the top (cardless layouts); otherwise at the bottom. */
        float timerTop = -1;
        boolean daily, dhikr;
    }

    static RemoteViews render(Context c, int id, String kind, int width, int height, long now) throws Exception {
        fonts(c);
        SharedPreferences prefs = c.getSharedPreferences("widgets", 0);
        String lang = MushafiWidget.language(c, id);
        boolean rtl = lang.equals("ar") || lang.equals("ur");
        Theme theme = theme(c, kind, MushafiWidget.themeSetting(c, id));
        float w = Math.max(110, width), h = Math.max(70, height);
        float scale = Math.min(2f, Math.max(1.5f, c.getResources().getDisplayMetrics().density));
        Bitmap bitmap = Bitmap.createBitmap(Math.round(w * scale), Math.round(h * scale), Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        canvas.scale(scale, scale);
        Painter p = new Painter(canvas, w, h, rtl, theme, lang);
        p.background();
        Output out = new Output();
        switch (kind) {
            case "times": drawTimes(c, p, now, out); break;
            case "counter": drawCounter(c, p, now, out); break;
            case "adhkar": drawAdhkar(c, p, now, out); break;
            case "dua": drawDua(c, p, now, out); break;
            case "page": drawPage(c, p, out); break;
            case "dayname": drawDayName(c, p, now, out); break;
            case "moon": drawMoon(c, p, now, out); break;
            case "occasions": drawOccasions(c, p, now, out); break;
            case "now": drawNow(c, p, now, out); break;
            case "prayer": drawPrayer(c, p, now, out); break;
            case "date": drawDate(c, p, now, out); break;
            case "daily": drawDaily(c, id, p, now, out); break;
            default: drawCalendar(c, p, now, out); break;
        }

        boolean top = out.timerTop >= 0;
        RemoteViews v = new RemoteViews(c.getPackageName(), top ? R.layout.mushafi_widget_float : R.layout.mushafi_widget_canvas);
        if (top) {
            float density = c.getResources().getDisplayMetrics().density;
            v.setViewPadding(R.id.widget_countdown, 0, Math.round(out.timerTop * density), 0, 0);
        }
        v.setImageViewBitmap(R.id.widget_art, bitmap);
        v.setContentDescription(R.id.widget_art, out.description);
        boolean exact = MushafiWidget.exact(c);
        if (out.countUpFrom > 0) {
            v.setViewVisibility(R.id.widget_countdown, View.VISIBLE);
            if (Build.VERSION.SDK_INT >= 24) v.setChronometerCountDown(R.id.widget_countdown, false);
            v.setChronometer(R.id.widget_countdown, SystemClock.elapsedRealtime() - (now - out.countUpFrom), null, true);
        } else if (out.countdownTo > now && Build.VERSION.SDK_INT >= 24 && exact) {
            v.setViewVisibility(R.id.widget_countdown, View.VISIBLE);
            v.setChronometerCountDown(R.id.widget_countdown, true);
            v.setChronometer(R.id.widget_countdown, SystemClock.elapsedRealtime() + out.countdownTo - now, null, true);
        } else {
            v.setViewVisibility(R.id.widget_countdown, View.GONE);
        }
        v.setTextColor(R.id.widget_countdown, top ? theme.accent : theme.ink);
        v.setTextViewTextSize(R.id.widget_countdown, android.util.TypedValue.COMPLEX_UNIT_SP, out.timerSize);

        Intent open = new Intent(c, MainActivity.class).setAction("com.mushafi.app.OPEN_WIDGET." + id)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (out.openPrayer) open.putExtra("openPrayer", true);
        if (out.route != null) open.putExtra("widgetRoute", out.route);
        if (out.daily) open.putExtra("openWidgetDaily", true).putExtra("widgetDhikr", out.dhikr);
        v.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(c, 10000 + id, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return v;
    }

    static boolean small(Painter p) { return p.w < 220 || p.h < 140; }
    static boolean large(Painter p) { return p.h >= 250 && p.w >= 240; }

    static void notConfigured(Context c, Painter p, Output out) {
        String text = t(c, p.lang, "افتح مصحفي لمراجعة الموقع والمواقيت");
        p.text(text, 14, p.h / 2 - 20, p.w - 28, 13, p.theme.ink, ui, Painter.CENTER, 3, 44);
        out.openPrayer = true;
        out.description = text;
    }

    // ---------------------------------------------------------------- prayer times

    static void drawTimes(Context c, Painter p, long now, Output out) {
        Prayers s = prayers(c, p.lang, now);
        out.openPrayer = true;
        if (!s.configured) { notConfigured(c, p, out); return; }
        float pad = 14;
        StringBuilder desc = new StringBuilder();
        if (small(p) || large(p)) {
            boolean big = large(p);
            float y = p.header(t(c, p.lang, "مواقيت الصلاة"), big ? s.city : null, pad);
            if (big) {
                p.line(hijriText(now, p.lang, "EEEEdMMMMy"), pad, y, p.w - pad * 2, 12, p.theme.ink, ui, Painter.START);
                y += 24;
            }
            float rowH = Math.min(big ? 40 : 22, (p.h - y - pad) / s.today.size());
            for (Prayer prayer : s.today) {
                boolean isNext = prayer == s.next;
                int color = isNext ? p.highlight(pad - 4, y, p.w - pad * 2 + 8, rowH - 2, 8) : p.theme.ink;
                int alpha = !isNext && prayer.at <= now ? 0x8C000000 : 0xFF000000;
                color = (color & 0x00FFFFFF) | alpha;
                float size = big ? 16 : 11.5f;
                float ty = y + (rowH - 2 - size * 1.35f) / 2;
                p.line(prayer.name, pad + 2, ty, p.w - pad * 2 - 4, size, color, isNext ? uiBold : ui, Painter.START);
                p.line(time(c, prayer.at, p.lang, s.zone), pad + 2, ty, p.w - pad * 2 - 4, size, color, isNext ? numberBold : number, Painter.END);
                y += rowH;
                desc.append(prayer.name).append(' ').append(time(c, prayer.at, p.lang, s.zone)).append(". ");
            }
        } else {
            float y = p.header(s.city.isEmpty() ? t(c, p.lang, "مواقيت الصلاة") : s.city,
                    t(c, p.lang, "متبقي على {0}", s.next.name), pad);
            float top = y + 4, cellH = p.h - top - 34;
            int n = s.today.size();
            for (int i = 0; i < n; i++) {
                Prayer prayer = s.today.get(i);
                boolean isNext = prayer == s.next;
                float x = p.column(i, n, pad - 4, p.w - pad * 2 + 8);
                float cw = (p.w - pad * 2 + 8) / n;
                p.pill(x + 2, top, cw - 4, cellH, 12, p.theme.chip);
                int color = isNext ? p.highlight(x + 2, top, cw - 4, cellH, 12) : p.theme.ink;
                p.line(prayer.name, x + 2, top + cellH * 0.22f, cw - 4, 11, color, isNext ? uiBold : ui, Painter.CENTER);
                p.line(shortTime(c, prayer.at, p.lang, s.zone), x + 2, top + cellH * 0.55f, cw - 4, 13, color, numberBold, Painter.CENTER);
                if (p.theme.clear && i > 0) p.vhair(p.rtl ? x + cw : x, top + cellH * 0.18f, cellH * 0.64f);
                desc.append(prayer.name).append(' ').append(time(c, prayer.at, p.lang, s.zone)).append(". ");
            }
            out.countdownTo = s.next.at;
            out.timerSize = 14;
        }
        out.description = desc.toString();
    }

    static String shortTime(Context c, long at, String lang, TimeZone zone) {
        String pattern = android.text.format.DateFormat.is24HourFormat(c) ? "HH:mm" : "h:mm";
        return MushafiWidget.format(at, pattern, Locale.forLanguageTag(lang), zone);
    }

    // ---------------------------------------------------------------- prayer counter

    static void drawCounter(Context c, Painter p, long now, Output out) {
        Prayers s = prayers(c, p.lang, now);
        out.openPrayer = true;
        if (!s.configured) { notConfigured(c, p, out); return; }
        float pad = 14;
        boolean wide = p.w >= 280;
        float leftW = wide ? p.w * 0.5f : p.w;
        float x = wide && p.rtl ? p.w - leftW : 0;
        Prayer passed = s.sinceAdhan(now);
        int done = p.theme.clear ? 0xFFB9F5CF : 0xFF7FD3A0;
        if (passed != null) {
            p.line("✓ " + t(c, p.lang, "حان وقت الصلاة"), x + pad, pad, leftW - pad * 2, 11.5f, p.theme.muted, ui, Painter.START);
            p.line(passed.name, x + pad, pad + 26, leftW - pad * 2, 26, done, uiBold, Painter.START);
            p.line(t(c, p.lang, "مضى على الأذان"), x + pad, pad + 66, leftW - pad * 2, 11, p.theme.muted, ui, Painter.START);
            out.countUpFrom = passed.at;
            out.description = t(c, p.lang, "أُذّن لصلاة {0}", passed.name);
        } else {
            p.line(t(c, p.lang, "متبقي على الأذان"), x + pad, pad, leftW - pad * 2, 11.5f, p.theme.muted, ui, Painter.START);
            p.line(s.next.name, x + pad, pad + 26, leftW - pad * 2, 26, p.theme.accent, uiBold, Painter.START);
            p.line(time(c, s.next.at, p.lang, s.zone), x + pad, pad + 66, leftW - pad * 2, 12, p.theme.muted, number, Painter.START);
            out.countdownTo = s.next.at;
            out.description = t(c, p.lang, "متبقي على {0}", s.next.name);
        }
        out.timerSize = 22;
        if (wide) {
            float lx = p.rtl ? pad : p.w * 0.5f + 4, lw = p.w * 0.5f - pad - 4;
            float rowH = Math.min(22, (p.h - pad * 2) / s.today.size()), y = pad;
            for (Prayer prayer : s.today) {
                boolean isNext = prayer == s.next;
                int color = isNext ? p.highlight(lx - 4, y, lw + 8, rowH - 2, 7) : p.theme.ink;
                if (!isNext && prayer.at <= now) color = (color & 0x00FFFFFF) | 0x8C000000;
                String name = (prayer.at <= now && !isNext ? "✓ " : "") + prayer.name;
                float ty = y + (rowH - 2 - 15) / 2;
                p.line(name, lx, ty, lw, 11, color, isNext ? uiBold : ui, Painter.START);
                p.line(time(c, prayer.at, p.lang, s.zone), lx, ty, lw, 11, color, number, Painter.END);
                y += rowH;
            }
        }
    }

    // ---------------------------------------------------------------- adhkar for the time of day

    static String period(Prayers s, long now) {
        if (s.configured && s.previous != null) {
            switch (s.previous.key) {
                case "fajr": case "dhuhr": return "morning";
                case "asr": case "maghrib": return "evening";
                default: return "sleep";
            }
        }
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(now);
        int hour = cal.get(Calendar.HOUR_OF_DAY);
        return hour >= 4 && hour < 15 ? "morning" : hour >= 15 && hour < 20 ? "evening" : "sleep";
    }

    static void drawAdhkar(Context c, Painter p, long now, Output out) throws Exception {
        String period = period(prayers(c, p.lang, now), now);
        String title = t(c, p.lang, period.equals("morning") ? "أذكار الصباح" : period.equals("evening") ? "أذكار المساء" : "أذكار النوم");
        List<JSONObject> items = devotions(c, period);
        out.route = "adhkar-" + period;
        out.description = title;
        float pad = 14;
        String mark = period.equals("morning") ? "☀" : period.equals("evening") ? "☾" : "✦";
        p.line(mark + "  " + title, pad, pad - 2, p.w - pad * 2, 15, p.theme.ink, uiBold, Painter.START);
        if (items.isEmpty()) return;
        if (large(p)) {
            float y = pad + 30, boxH = (p.h - y - pad) / Math.min(4, items.size());
            for (int i = 0; i < Math.min(4, items.size()); i++) {
                JSONObject item = items.get(i);
                p.pill(pad - 4, y, p.w - pad * 2 + 8, boxH - 6, 10, p.theme.chip);
                p.line(item.optString("title"), pad + 4, y + 6, p.w - pad * 2 - 8, 11, p.theme.accent, uiBold, Painter.START);
                int count = item.optInt("count");
                if (count > 1) p.line("× " + num(p.lang, count), pad + 4, y + 6, p.w - pad * 2 - 8, 11, p.theme.accent, number, Painter.END);
                p.text(item.optString("text"), pad + 4, y + 24, p.w - pad * 2 - 8, 14, p.theme.ink, naskh, Painter.START, 2, boxH - 34);
                y += boxH;
            }
            return;
        }
        JSONObject item = items.get(slotIndex(items.size(), 2, now));
        int count = item.optInt("count");
        if (count > 1 && !small(p)) p.line("× " + num(p.lang, count), pad, pad, p.w - pad * 2, 11, p.theme.accent, number, Painter.END);
        float y = pad + 28;
        p.text(item.optString("text"), pad, y, p.w - pad * 2, small(p) ? 15 : 18, p.theme.ink, naskh, Painter.START, 6, p.h - y - pad - 18);
        p.line(t(c, p.lang, "اضغط لقراءة الأذكار كاملة"), pad, p.h - pad - 14, p.w - pad * 2, 10, p.theme.muted, ui, Painter.START);
    }

    // ---------------------------------------------------------------- Quranic duas

    static void drawDua(Context c, Painter p, long now, Output out) throws Exception {
        List<JSONObject> items = devotions(c, "quran");
        out.route = "adhkar-quran";
        float pad = 14;
        float y = p.header(t(c, p.lang, "دعاء من القرآن"), null, pad);
        if (items.isEmpty()) return;
        JSONObject item = items.get(slotIndex(items.size(), 4, now));
        float size = large(p) ? 28 : small(p) ? 18 : 22;
        p.text(item.optString("text"), pad, y + 2, p.w - pad * 2, size, p.theme.ink, quran, Painter.CENTER, 8, p.h - y - pad - 22);
        p.line(item.optString("reference"), pad, p.h - pad - 13, p.w - pad * 2, 9.5f, p.theme.accent, ui, Painter.CENTER);
        out.description = item.optString("text");
    }

    // ---------------------------------------------------------------- Mushaf page

    static void drawPage(Context c, Painter p, Output out) {
        out.route = "reader";
        JSONObject state;
        try { state = new JSONObject(c.getSharedPreferences("widgets", 0).getString("reading", "{}")); }
        catch (Exception e) { state = new JSONObject(); }
        boolean started = state.optBoolean("started");
        int page = Math.max(1, Math.min(604, state.optInt("page", 1)));
        int juz = Math.max(1, state.optInt("juz", 1));
        String surah = state.optString("surah", "الفاتحة");
        float pad = 14;
        if (p.theme.clear) { drawPageRing(c, p, out, started, page, juz, surah); return; }
        float y = p.header(t(c, p.lang, started ? "تابع من حيث وصلت" : "ابدأ رحلتك مع القرآن"), null, pad);
        String name = t(c, p.lang, "سورة {0}", surah);
        p.line(name, pad, y + 4, p.w - pad * 2, small(p) ? 24 : 30, p.theme.accent, quran, Painter.START);
        String detail = t(c, p.lang, "صفحة {0} · الجزء {1}", num(p.lang, page), num(p.lang, juz));
        p.line(detail, pad, y + (small(p) ? 46 : 54), p.w - pad * 2, 12, p.theme.ink, ui, Painter.START);
        float barY = p.h - pad - 26;
        p.pill(pad, barY, p.w - pad * 2, 5, 3, p.theme.chip);
        float fill = (p.w - pad * 2) * page / 604f;
        p.pill(p.rtl ? p.w - pad - fill : pad, barY, fill, 5, 3, p.theme.accent);
        p.line(t(c, p.lang, "{0}٪ من المصحف", num(p.lang, Math.round(page * 100f / 604))), pad, barY + 9, p.w - pad * 2, 10, p.theme.muted, ui, Painter.START);
        out.description = name + ". " + detail;
    }

    // ---------------------------------------------------------------- day name

    static void drawDayName(Context c, Painter p, long now, Output out) {
        String day = MushafiWidget.format(now, "EEEE", new Locale("ar"), TimeZone.getDefault());
        float nameSize = p.w >= 280 ? 56 : 42;
        float top = p.h / 2 - nameSize * 0.95f;
        p.line(day, 10, top, p.w - 20, nameSize, p.theme.accent, quran, Painter.CENTER);
        p.line(hijriText(now, p.lang, "dMMMMy"), 10, top + nameSize * 1.45f, p.w - 20, 12.5f, p.theme.ink, uiBold, Painter.CENTER);
        p.line(gregorian(now, p.lang, "dMMMMy"), 10, top + nameSize * 1.45f + 20, p.w - 20, 11, p.theme.muted, ui, Painter.CENTER);
        out.description = day;
    }

    // ---------------------------------------------------------------- moon phase

    static final double SYNODIC = 29.530588853;

    static double moonFraction(long now) {
        double julian = now / 86_400_000.0 + 2_440_587.5;
        double age = (julian - 2_451_550.1) % SYNODIC;
        if (age < 0) age += SYNODIC;
        return age / SYNODIC;
    }

    static String moonName(Context c, String lang, double f) {
        String n = f < 0.03 || f >= 0.97 ? "محاق" : f < 0.22 ? "هلال" : f < 0.28 ? "التربيع الأول" : f < 0.47 ? "أحدب متزايد"
                : f < 0.53 ? "بدر" : f < 0.72 ? "أحدب متناقص" : f < 0.78 ? "التربيع الأخير" : "هلال متناقص";
        return t(c, lang, n);
    }

    /** Lit part of the moon, northern-hemisphere view — same geometry as MoonLitShape on iOS. */
    static void moon(Canvas canvas, float cx, float cy, float r, double f, int lit, int dark) {
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setColor(dark);
        canvas.drawCircle(cx, cy, r, paint);
        boolean waxing = f <= 0.5;
        double e = Math.cos(2 * Math.PI * f), side = waxing ? 1 : -1;
        Path path = new Path();
        int steps = 48;
        for (int i = 0; i <= steps; i++) {
            double phi = -Math.PI / 2 + Math.PI * i / steps;
            float x = cx + (float) (side * Math.cos(phi)) * r, y = cy + (float) Math.sin(phi) * r;
            if (i == 0) path.moveTo(x, y); else path.lineTo(x, y);
        }
        for (int i = 0; i <= steps; i++) {
            double phi = Math.PI / 2 - Math.PI * i / steps;
            path.lineTo(cx + (float) (side * e * Math.cos(phi)) * r, cy + (float) Math.sin(phi) * r);
        }
        path.close();
        paint.setColor(lit);
        canvas.drawPath(path, paint);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(0.6f);
        paint.setColor((lit & 0x00FFFFFF) | 0x59000000);
        canvas.drawCircle(cx, cy, r, paint);
    }

    static void drawMoon(Context c, Painter p, long now, Output out) {
        double f = moonFraction(now);
        int illumination = (int) Math.round((1 - Math.cos(2 * Math.PI * f)) / 2 * 100);
        String name = moonName(c, p.lang, f);
        String lit = t(c, p.lang, "الإضاءة {0}٪", num(p.lang, illumination));
        float pad = 14;
        if (p.w >= 280) {
            float r = Math.min(48, p.h / 2 - pad);
            float cx = p.rtl ? p.w - pad - r : pad + r;
            moon(p.canvas, cx, p.h / 2, r, f, 0xFFF4E7C3, 0x1FFFFFFF);
            float x = p.rtl ? pad : pad * 2 + r * 2, tw = p.w - r * 2 - pad * 3;
            p.line(name, x, pad, tw, 17, p.theme.accent, uiBold, Painter.START);
            p.line(hijriText(now, p.lang, "EEEEdMMMMy"), x, pad + 26, tw, 11, p.theme.ink, ui, Painter.START);
            p.line(lit, x, pad + 44, tw, 11, p.theme.muted, ui, Painter.START);
            long full = nextPhase(now, 0.5), fresh = nextPhase(now, 0);
            p.line("● " + t(c, p.lang, "البدر"), x, p.h - pad - 38, tw, 11, p.theme.ink, ui, Painter.START);
            p.line(gregorian(full, p.lang, "EEEdMMM"), x, p.h - pad - 38, tw, 11, p.theme.muted, ui, Painter.END);
            p.line("○ " + t(c, p.lang, "المحاق"), x, p.h - pad - 18, tw, 11, p.theme.ink, ui, Painter.START);
            p.line(gregorian(fresh, p.lang, "EEEdMMM"), x, p.h - pad - 18, tw, 11, p.theme.muted, ui, Painter.END);
        } else {
            float r = Math.min(31, p.h * 0.2f);
            moon(p.canvas, p.w / 2, pad + r + 4, r, f, 0xFFF4E7C3, 0x1FFFFFFF);
            float y = pad + r * 2 + 12;
            p.line(name, 8, y, p.w - 16, 14, p.theme.accent, uiBold, Painter.CENTER);
            p.line(hijriText(now, p.lang, "dMMMMy"), 8, y + 22, p.w - 16, 11, p.theme.ink, ui, Painter.CENTER);
            p.line(lit, 8, y + 39, p.w - 16, 10, p.theme.muted, ui, Painter.CENTER);
        }
        out.description = name + ". " + lit;
    }

    static long nextPhase(long now, double target) {
        double delta = target - moonFraction(now);
        if (delta <= 0.01) delta += 1;
        return now + (long) (delta * SYNODIC * 86_400_000L);
    }

    // ---------------------------------------------------------------- Ramadan and occasions

    static final int[][] OCCASION_DATES = {{9, 1}, {10, 1}, {12, 1}, {12, 9}, {12, 10}, {1, 1}, {1, 10}};
    static final String[] OCCASION_NAMES = {"رمضان", "عيد الفطر", "عشر ذي الحجة", "يوم عرفة", "عيد الأضحى", "رأس السنة الهجرية", "يوم عاشوراء"};

    static final class Occasion {
        final String name;
        final long date;
        final int days;

        Occasion(String name, long date, int days) { this.name = name; this.date = date; this.days = days; }
    }

    static long startOfDay(long millis) {
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(millis);
        cal.set(Calendar.HOUR_OF_DAY, 0); cal.set(Calendar.MINUTE, 0); cal.set(Calendar.SECOND, 0); cal.set(Calendar.MILLISECOND, 0);
        return cal.getTimeInMillis();
    }

    static int daysBetween(long from, long to) {
        return (int) Math.round((startOfDay(to) - startOfDay(from)) / 86_400_000.0);
    }

    static List<Occasion> occasions(Context c, String lang, long now) {
        List<Occasion> result = new ArrayList<>();
        android.icu.util.Calendar today = hijri(now);
        if (today == null) return result;
        int year = today.get(android.icu.util.Calendar.EXTENDED_YEAR);
        for (int i = 0; i < OCCASION_DATES.length; i++) {
            for (int y = year; y <= year + 1; y++) {
                android.icu.util.Calendar cal = hijri(now);
                cal.clear();
                cal.set(android.icu.util.Calendar.EXTENDED_YEAR, y);
                cal.set(android.icu.util.Calendar.MONTH, OCCASION_DATES[i][0] - 1);
                cal.set(android.icu.util.Calendar.DAY_OF_MONTH, OCCASION_DATES[i][1]);
                cal.set(android.icu.util.Calendar.HOUR_OF_DAY, 12);
                long date = startOfDay(cal.getTimeInMillis());
                if (date < startOfDay(now)) continue;
                result.add(new Occasion(t(c, lang, OCCASION_NAMES[i]), date, daysBetween(now, date)));
                break;
            }
        }
        java.util.Collections.sort(result, (a, b) -> a.days - b.days);
        return result;
    }

    static void drawOccasions(Context c, Painter p, long now, Output out) {
        float pad = 14;
        android.icu.util.Calendar today = hijri(now);
        if (today == null) {
            p.line(MushafiWidget.date(now, Locale.forLanguageTag(p.lang), TimeZone.getDefault(), true), pad, p.h / 2 - 10, p.w - pad * 2, 13, p.theme.ink, ui, Painter.CENTER);
            return;
        }
        String title, big, unit, detail;
        if (today.get(android.icu.util.Calendar.MONTH) == 8) {
            int day = today.get(android.icu.util.Calendar.DAY_OF_MONTH);
            int left = Math.max(0, today.getActualMaximum(android.icu.util.Calendar.DAY_OF_MONTH) - day);
            title = t(c, p.lang, "رمضان مبارك");
            big = num(p.lang, day);
            unit = t(c, p.lang, "من رمضان");
            detail = t(c, p.lang, "متبقي {0} يومًا على العيد", num(p.lang, left));
        } else {
            List<Occasion> list = occasions(c, p.lang, now);
            if (list.isEmpty()) return;
            Occasion next = list.get(0);
            title = next.name;
            big = next.days == 0 ? t(c, p.lang, "اليوم") : num(p.lang, next.days);
            unit = next.days == 0 ? "" : t(c, p.lang, "يومًا");
            detail = hijriText(next.date, p.lang, "dMMMMy");
        }
        out.description = title + " " + big + " " + unit;
        if (small(p) && p.theme.clear && p.h >= 150) {
            lanterns(p, p.w / 2, 4, Math.min(1f, p.w / 160f));
            float y = 50;
            p.line(title, 8, y, p.w - 16, 13, p.theme.accent, uiBold, Painter.CENTER);
            p.gold = true;
            p.line(big, 8, y + 18, p.w - 16, 40, p.theme.accent, numberBold, Painter.CENTER);
            p.line(unit.isEmpty() ? detail : unit + " · " + detail, 8, y + 72, p.w - 16, 11, p.theme.muted, uiBold, Painter.CENTER);
            return;
        }
        if (small(p)) {
            float y = p.header(t(c, p.lang, "المناسبة القادمة"), null, pad);
            p.line(title, pad, y + 2, p.w - pad * 2, 24, p.theme.accent, quran, Painter.START);
            p.line(big + "  " + unit, pad, y + 40, p.w - pad * 2, 30, p.theme.ink, numberBold, Painter.START);
            p.line(detail, pad, p.h - pad - 14, p.w - pad * 2, 10.5f, p.theme.muted, ui, Painter.START);
            return;
        }
        p.line(title, pad, pad - 2, p.w * 0.6f, 22, p.theme.accent, quran, Painter.START);
        p.line(big + " " + unit, pad, pad + 2, p.w - pad * 2, 20, p.theme.ink, numberBold, Painter.END);
        List<Occasion> list = occasions(c, p.lang, now);
        float y = pad + 40;
        int limit = large(p) ? 6 : 2;
        float rowH = large(p) ? 36 : 24;
        for (Occasion o : list) {
            if (o.name.equals(title) || limit == 0) continue;
            limit--;
            String chip = o.days == 0 ? t(c, p.lang, "اليوم") : t(c, p.lang, "{0} يومًا", num(p.lang, o.days));
            p.line(o.name, pad, y, p.w - pad * 2, 13, p.theme.ink, ui, Painter.START);
            p.line(hijriText(o.date, p.lang, "dMMMM") + "   " + chip, pad, y, p.w - pad * 2, 11.5f, p.theme.muted, ui, Painter.END);
            y += rowH;
        }
        p.line(detail, pad, p.h - pad - 13, p.w - pad * 2, 10, p.theme.muted, ui, Painter.START);
    }

    // ---------------------------------------------------------------- Hijri month calendar

    static void drawCalendar(Context c, Painter p, long now, Output out) {
        float pad = 14;
        android.icu.util.Calendar hijri = hijri(now);
        p.line(hijriText(now, p.lang, "MMMMy"), pad, pad - 2, p.w - pad * 2 - 30, 17, p.theme.accent, uiBold, Painter.START);
        p.line(gregorian(now, p.lang, "EEEEdMMMMy"), pad, pad + 22, p.w - pad * 2 - 30, 11, p.theme.muted, ui, Painter.START);
        moon(p.canvas, p.rtl ? pad + 13 : p.w - pad - 13, pad + 14, 13, moonFraction(now), 0xFFF4E7C3, 0x1FFFFFFF);
        out.description = hijriText(now, p.lang, "EEEEdMMMMy");
        if (hijri == null) return;
        int count = hijri.getActualMaximum(android.icu.util.Calendar.DAY_OF_MONTH);
        int today = hijri.get(android.icu.util.Calendar.DAY_OF_MONTH);
        long first = now - (today - 1) * 86_400_000L;
        Calendar g = Calendar.getInstance();
        g.setTimeInMillis(first);
        int lead = (g.get(Calendar.DAY_OF_WEEK) - g.getFirstDayOfWeek() + 7) % 7;
        String[] symbols = new java.text.DateFormatSymbols(Locale.forLanguageTag(p.lang)).getShortWeekdays();
        float gridTop = pad + 44, gridW = p.w - pad * 2 + 8, x0 = pad - 4;
        for (int i = 0; i < 7; i++) {
            int weekday = (g.getFirstDayOfWeek() - 1 + i) % 7 + 1;
            String s = symbols[weekday];
            if (s.length() > 3) s = s.substring(0, p.lang.equals("ar") ? 1 : 2);
            p.line(s, p.column(i, 7, x0, gridW), gridTop, gridW / 7, 10, p.theme.muted, uiBold, Painter.CENTER);
        }
        int rows = (lead + count + 6) / 7;
        float top = gridTop + 18, cellH = (p.h - top - pad + 4) / rows, cw = gridW / 7;
        for (int d = 0; d < count; d++) {
            int slot = lead + d, row = slot / 7, col = slot % 7;
            float x = p.column(col, 7, x0, gridW), y = top + row * cellH;
            boolean isToday = d + 1 == today;
            int color = !isToday ? p.theme.ink : p.theme.clear ? p.goldChip(x + 3, y + 1, cw - 6, cellH - 2, (cellH - 2) / 2)
                    : p.highlight(x + 1.5f, y + 1, cw - 3, cellH - 2, 8);
            g.setTimeInMillis(first + d * 86_400_000L);
            p.line(num(p.lang, d + 1), x, y + cellH * 0.12f, cw, Math.min(14, cellH * 0.42f), color, isToday ? numberBold : number, Painter.CENTER);
            p.line(num(p.lang, g.get(Calendar.DAY_OF_MONTH)), x, y + cellH * 0.56f, cw, Math.min(8.5f, cellH * 0.26f), (color & 0x00FFFFFF) | 0x99000000, number, Painter.CENTER);
        }
    }
    // ---------------------------------------------------------------- cardless designs

    static boolean liveTimer(Context c) {
        return Build.VERSION.SDK_INT >= 24 && MushafiWidget.exact(c);
    }

    /** Point on the day arc: t = 0 at Fajr (start edge) to 1 at Isha (end edge). */
    static float[] arcPoint(Painter p, float cx, float base, float r, float rv, float t) {
        double a = Math.PI * (0.04 + 0.92 * t);
        float x = cx + (p.rtl ? 1 : -1) * r * (float) Math.cos(a);
        return new float[]{x, base - rv * (float) Math.sin(a)};
    }

    /** Next prayer as the sun's path across the day, with a live countdown in the middle. */
    static void drawPrayer(Context c, Painter p, long now, Output out) {
        Prayers s = prayers(c, p.lang, now);
        out.openPrayer = true;
        if (!s.configured) { notConfigured(c, p, out); return; }
        float pad = 12;
        boolean live = liveTimer(c);
        String at = time(c, s.next.at, p.lang, s.zone);
        out.description = t(c, p.lang, "متبقي على {0}", s.next.name) + " " + at;
        if (p.h < 150 || p.w < 200) {
            float y = p.kick(t(c, p.lang, "الصلاة القادمة"), null, pad, pad - 2);
            p.line(s.next.name, pad, y, p.w - pad * 2, 21, p.theme.ink, uiBold, Painter.CENTER);
            float ty = y + 30;
            if (live) { out.countdownTo = s.next.at; out.timerTop = ty; out.timerSize = 24; }
            else { p.gold = true; p.line(at, pad, ty, p.w - pad * 2, 26, p.theme.accent, numberBold, Painter.CENTER); }
            if (live && p.h >= 112) p.line(t(c, p.lang, "الأذان {0}", at), pad, ty + 34, p.w - pad * 2, 11, p.theme.muted, uiBold, Painter.CENTER);
            return;
        }
        float y = p.kick(t(c, p.lang, "الصلاة القادمة"), s.city.isEmpty() ? null : s.city, pad, pad - 2);
        List<Prayer> five = new ArrayList<>();
        for (Prayer q : s.today) if (q.prayer) five.add(q);
        if (five.size() < 2) { drawTimes(c, p, now, out); return; }
        float labelsH = 36, base = p.h - pad - labelsH - 6, cx = p.w / 2, r = p.w / 2 - 20;
        float rv = Math.max(30, Math.min(r * 0.8f, base - y - 12));
        long first = five.get(0).at, last = five.get(five.size() - 1).at;
        float sun = (float) Math.max(0, Math.min(1, (now - first) / (double) Math.max(1, last - first)));
        boolean night = now < first || now > last;

        p.hair(pad, base, p.w - pad * 2);
        Path done = new Path(), rest = new Path();
        int steps = 80;
        for (int i = 0; i <= steps; i++) {
            float t = i / (float) steps;
            float[] pt = arcPoint(p, cx, base, r, rv, t);
            if (t <= sun) { if (i == 0) done.moveTo(pt[0], pt[1]); else done.lineTo(pt[0], pt[1]); }
            if (t >= sun) { if (rest.isEmpty()) rest.moveTo(pt[0], pt[1]); else rest.lineTo(pt[0], pt[1]); }
        }
        Paint dash = new Paint(Paint.ANTI_ALIAS_FLAG);
        dash.setStyle(Paint.Style.STROKE);
        dash.setStrokeWidth(2);
        dash.setStrokeCap(Paint.Cap.ROUND);
        dash.setColor(p.theme.chip);
        dash.setPathEffect(new android.graphics.DashPathEffect(new float[]{2, 6}, 0));
        p.canvas.drawPath(rest, dash);
        Paint gold = new Paint(Paint.ANTI_ALIAS_FLAG);
        gold.setStyle(Paint.Style.STROKE);
        gold.setStrokeWidth(3);
        gold.setStrokeCap(Paint.Cap.ROUND);
        gold.setShader(new LinearGradient(0, 0, p.w, 0, p.rtl ? 0xFFC99D52 : 0xFFF3DCA6, p.rtl ? 0xFFF3DCA6 : 0xFFC99D52, Shader.TileMode.CLAMP));
        gold.setShadowLayer(5, 0, 0, 0x99E9C77B);
        if (sun > 0) p.canvas.drawPath(done, gold);
        int dotColor = p.theme.onLight ? 0xFFA0732A : 0xFFE7C27A;
        for (Prayer q : five) {
            float t = (float) ((q.at - first) / (double) Math.max(1, last - first));
            float[] pt = arcPoint(p, cx, base, r, rv, t);
            Paint dot = new Paint(Paint.ANTI_ALIAS_FLAG);
            dot.setColor(dotColor);
            boolean passed = q.at <= now;
            if (!passed) { dot.setStyle(Paint.Style.STROKE); dot.setStrokeWidth(1.6f); }
            p.canvas.drawCircle(pt[0], pt[1], q == s.next ? 5.5f : 4, dot);
        }
        if (!night) {
            float[] pt = arcPoint(p, cx, base, r, rv, sun);
            Paint glow = new Paint(Paint.ANTI_ALIAS_FLAG);
            glow.setShader(new android.graphics.RadialGradient(pt[0], pt[1], 24, new int[]{0xFFFFF6D8, 0xCCF3D38A, 0x00F3D38A}, new float[]{0, 0.3f, 1}, Shader.TileMode.CLAMP));
            p.canvas.drawCircle(pt[0], pt[1], 24, glow);
            Paint core = new Paint(Paint.ANTI_ALIAS_FLAG);
            core.setColor(0xFFFFF6D8);
            p.canvas.drawCircle(pt[0], pt[1], 6.5f, core);
        }

        float ty = base - rv * 0.66f;
        p.line(t(c, p.lang, "يؤذّن {0} بعد", s.next.name), pad, ty, p.w - pad * 2, 13.5f, p.theme.ink, uiBold, Painter.CENTER);
        if (live) { out.countdownTo = s.next.at; out.timerTop = ty + 19; out.timerSize = rv >= 70 ? 30 : 24; }
        else { p.gold = true; p.line(at, pad, ty + 19, p.w - pad * 2, rv >= 70 ? 30 : 24, p.theme.accent, numberBold, Painter.CENTER); }
        if (rv >= 76) p.line(t(c, p.lang, "الأذان {0}", at), pad, ty + 60, p.w - pad * 2, 11, p.theme.muted, uiBold, Painter.CENTER);

        int n = five.size();
        float lx = pad - 4, lw = p.w - pad * 2 + 8, cw = lw / n;
        for (int i = 0; i < n; i++) {
            Prayer q = five.get(i);
            boolean isNext = q == s.next, passed = q.at <= now && !isNext;
            int color = isNext ? p.theme.accent : passed ? p.theme.muted : p.theme.ink;
            float x = p.column(i, n, lx, lw);
            p.line(q.name, x, base + 7, cw, 11, color, uiBold, Painter.CENTER);
            p.line(shortTime(c, q.at, p.lang, s.zone), x, base + 23, cw, 12.5f, color, numberBold, Painter.CENTER);
        }
    }

    /** Big Hijri day number with the month under it and the Gregorian date as a footnote. */
    static void drawDate(Context c, Painter p, long now, Output out) {
        float pad = 12;
        android.icu.util.Calendar h = hijri(now);
        String weekday = gregorian(now, p.lang, "EEEE");
        String greg = gregorian(now, p.lang, "dMMMMy");
        out.description = weekday + ". " + hijriText(now, p.lang, "dMMMMy") + ". " + greg;
        if (h == null) {
            p.line(weekday, pad, p.h / 2 - 34, p.w - pad * 2, 13, p.theme.accent, uiBold, Painter.CENTER);
            p.text(MushafiWidget.date(now, Locale.forLanguageTag(p.lang), TimeZone.getDefault(), true), pad, p.h / 2 - 14, p.w - pad * 2, 18, p.theme.ink, uiBold, Painter.CENTER, 2, 48);
            return;
        }
        String day = num(p.lang, h.get(android.icu.util.Calendar.DAY_OF_MONTH));
        String month = hijriText(now, p.lang, "MMMM");
        String year = hijriText(now, p.lang, "y");
        float avail = p.h - pad * 2;
        float big = Math.max(26, Math.min(66, avail - 78));
        float total = 20 + big * 1.08f + 22 + (avail >= 150 ? 26 : 0);
        float y = pad + Math.max(0, (avail - total) / 2);
        p.line(weekday, pad, y, p.w - pad * 2, 12, p.theme.accent, uiBold, Painter.CENTER);
        y += 18;
        p.gold = true;
        p.line(day, pad, y, p.w - pad * 2, big, p.theme.accent, numberBold, Painter.CENTER);
        y += big * 1.08f;
        p.line(month, pad, y, p.w - pad * 2, 15, p.theme.ink, uiBold, Painter.CENTER);
        y += 24;
        if (avail >= 150) {
            p.hair(p.w * 0.2f, y, p.w * 0.6f);
            p.line(greg + " · " + year, pad, y + 7, p.w - pad * 2, 11, p.theme.muted, uiBold, Painter.CENTER);
        }
    }

    static float measure(String s, float size, Typeface tf) {
        Paint m = new Paint(Paint.ANTI_ALIAS_FLAG);
        m.setTypeface(tf);
        m.setTextSize(size);
        return m.measureText(s);
    }

    /** Verse (or remembrance) of the day with an ornament and hairlines around its reference. */
    static void drawDaily(Context c, int id, Painter p, long now, Output out) throws Exception {
        boolean dhikr = c.getSharedPreferences("widgets", 0).getString(id + ".content", "verse").equals("dhikr");
        boolean en = p.lang.equals("en");
        String title, body, ref;
        boolean arabic = true;
        if (dhikr) {
            List<JSONObject> items = devotions(c, "prayer", "sunnah", "morning");
            JSONObject item = items.get(slotIndex(items.size(), 3, now));
            title = t(c, p.lang, "ذكر");
            body = item.getString("text");
            ref = item.optString("reference");
        } else {
            JSONObject data = verses(c);
            JSONArray order = data.getJSONArray("order");
            String key = order.getString(dailyIndex(order.length(), now));
            String ar = data.getJSONObject("ar").getString(key);
            body = en ? data.getJSONObject("en").optString(key, ar) : ar;
            arabic = !en || body.equals(ar);
            String surah = en ? data.getJSONObject("surahEn").optString(key) : data.getJSONObject("surah").optString(key);
            int ayah = 0;
            try { ayah = Integer.parseInt(key.substring(key.indexOf(':') + 1)); } catch (Exception ignored) {}
            ref = surah + " · " + num(p.lang, ayah);
            title = t(c, p.lang, "آية اليوم");
        }
        out.daily = true;
        out.dhikr = dhikr;
        out.description = title + ". " + body + ". " + ref;
        float pad = 12;
        float y = pad - 2;
        p.line(title, pad, y, p.w - pad * 2, 11.5f, p.theme.accent, uiBold, Painter.CENTER);
        y += 18;
        if (p.h >= 150) { p.line("❁", pad, y, p.w - pad * 2, 14, p.theme.accent, ui, Painter.CENTER); y += 18; }
        float bottom = p.h - pad - 18;
        p.text(body, pad, y, p.w - pad * 2, arabic ? (p.h >= 200 ? 24 : 20) : 16, p.theme.ink, arabic ? quran : ui, Painter.CENTER, 8, bottom - y - 6);
        if (ref.isEmpty()) return;
        float rw = Math.min(p.w - pad * 2, measure(ref, 11, uiBold) + 16);
        float side = (p.w - pad * 2 - rw) / 2;
        if (side > 12) { p.hair(pad, bottom + 8, side - 4); p.hair(p.w - pad - side + 4, bottom + 8, side - 4); }
        p.line(ref, pad + side, bottom, rw, 11, p.theme.accent, uiBold, Painter.CENTER);
    }

    /** Khatma ring: how far into the Mushaf the last reading reached. */
    static void drawPageRing(Context c, Painter p, Output out, boolean started, int page, int juz, String surah) {
        float pad = 12;
        int percent = Math.round(page * 100f / 604);
        String name = t(c, p.lang, "سورة {0}", surah);
        String detail = t(c, p.lang, "صفحة {0} · الجزء {1}", num(p.lang, page), num(p.lang, juz));
        out.description = name + ". " + detail;
        boolean wide = p.w >= 250 && p.h < 200;
        float size = wide ? Math.min(p.h - pad * 2, 110) : Math.min(Math.min(p.w - pad * 2, p.h - 80), 120);
        size = Math.max(56, size);
        float cx = wide ? (p.rtl ? p.w - pad - size / 2 : pad + size / 2) : p.w / 2;
        float cy = wide ? p.h / 2 : pad + 20 + size / 2;
        float sw = Math.max(3.5f, size * 0.045f), r = size / 2 - sw;
        Paint track = new Paint(Paint.ANTI_ALIAS_FLAG);
        track.setStyle(Paint.Style.STROKE);
        track.setStrokeWidth(sw);
        track.setColor(p.theme.chip);
        p.canvas.drawCircle(cx, cy, r, track);
        Paint arc = new Paint(Paint.ANTI_ALIAS_FLAG);
        arc.setStyle(Paint.Style.STROKE);
        arc.setStrokeWidth(sw);
        arc.setStrokeCap(Paint.Cap.ROUND);
        arc.setShader(new LinearGradient(cx - r, cy - r, cx + r, cy + r, 0xFFF3DCA6, 0xFFC99D52, Shader.TileMode.CLAMP));
        arc.setShadowLayer(4, 0, 0, 0x80E9C77B);
        RectF oval = new RectF(cx - r, cy - r, cx + r, cy + r);
        p.canvas.drawArc(oval, -90, (p.rtl ? -1 : 1) * Math.max(2, 360f * page / 604), false, arc);
        p.gold = true;
        p.line(num(p.lang, percent) + (p.lang.equals("ar") ? "٪" : "%"), cx - r, cy - size * 0.2f, r * 2, size * 0.22f, p.theme.accent, numberBold, Painter.CENTER);
        p.line(t(c, p.lang, "الجزء {0}", num(p.lang, juz)), cx - r, cy + size * 0.06f, r * 2, 10.5f, p.theme.muted, uiBold, Painter.CENTER);
        String kicker = t(c, p.lang, started ? "تابع من حيث وصلت" : "ابدأ رحلتك مع القرآن");
        if (wide) {
            float tx = p.rtl ? pad : pad * 2 + size, tw = p.w - size - pad * 3;
            float y = p.h / 2 - 34;
            p.line(kicker, tx, y, tw, 11.5f, p.theme.accent, uiBold, Painter.START);
            p.line(name, tx, y + 18, tw, 20, p.theme.ink, quran, Painter.START);
            p.line(detail, tx, y + 50, tw, 11.5f, p.theme.muted, uiBold, Painter.START);
        } else {
            p.line(kicker, pad, pad - 2, p.w - pad * 2, 11.5f, p.theme.accent, uiBold, Painter.CENTER);
            float y = cy + size / 2 + 6;
            if (y + 16 < p.h) p.line(name + " · " + num(p.lang, page), pad, y, p.w - pad * 2, 12, p.theme.ink, uiBold, Painter.CENTER);
        }
    }

    /** Four hanging lanterns, centred at cx. */
    static void lanterns(Painter p, float cx, float top, float scale) {
        float gap = 32 * scale;
        for (int i = 0; i < 4; i++) {
            float lx = cx + (i - 1.5f) * gap, len = (10 + (i % 2) * 8) * scale, y = top + len;
            Paint cord = new Paint(Paint.ANTI_ALIAS_FLAG);
            cord.setColor(0xFFC99D52);
            cord.setStrokeWidth(1);
            p.canvas.drawLine(lx, top, lx, y, cord);
            Paint lit = new Paint(Paint.ANTI_ALIAS_FLAG);
            lit.setShader(new android.graphics.RadialGradient(lx, y + 13 * scale, 14 * scale, 0xB3FFF6D0, 0x00FFCF6A, Shader.TileMode.CLAMP));
            p.canvas.drawCircle(lx, y + 13 * scale, 14 * scale, lit);
            Path body = new Path();
            float s = scale;
            body.moveTo(lx - 6 * s, y);
            body.lineTo(lx + 6 * s, y);
            body.lineTo(lx + 9 * s, y + 5 * s);
            body.cubicTo(lx + 10 * s, y + 14 * s, lx + 8 * s, y + 18 * s, lx + 6 * s, y + 21 * s);
            body.lineTo(lx - 6 * s, y + 21 * s);
            body.cubicTo(lx - 8 * s, y + 18 * s, lx - 10 * s, y + 14 * s, lx - 9 * s, y + 5 * s);
            body.close();
            Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
            fill.setShader(new LinearGradient(lx, y, lx, y + 21 * s, 0xFFF6E2AD, 0xFFB8873A, Shader.TileMode.CLAMP));
            fill.setShadowLayer(4, 0, 2, 0x59000000);
            p.canvas.drawPath(body, fill);
            Paint flame = new Paint(Paint.ANTI_ALIAS_FLAG);
            flame.setColor(0xFFFFF6D8);
            p.canvas.drawCircle(lx, y + 12 * s, 3 * s, flame);
        }
    }

    /** One widget whose content follows the time of day: night prayer, adhkar, the adhan, Friday, Ramadan. */
    static void drawNow(Context c, Painter p, long now, Output out) {
        Prayers s = prayers(c, p.lang, now);
        if (!s.configured) { notConfigured(c, p, out); return; }
        Calendar cal = Calendar.getInstance(s.zone);
        cal.setTimeInMillis(now);
        android.icu.util.Calendar hj = hijri(now);
        boolean ramadan = hj != null && hj.get(android.icu.util.Calendar.MONTH) == 8;
        boolean friday = cal.get(Calendar.DAY_OF_WEEK) == Calendar.FRIDAY;
        Prayer since = s.sinceAdhan(now);
        String nk = s.next.key, pk = s.previous == null ? "" : s.previous.key;
        boolean daytime = nk.equals("dhuhr") || nk.equals("asr") || nk.equals("maghrib");
        boolean lastThird = nk.equals("fajr") && s.lastMaghrib > 0 && now >= s.next.at - (s.next.at - s.lastMaghrib) / 3;
        long maghrib = s.at("maghrib");
        if (maghrib <= now) maghrib = s.next.at;
        String kick, title, sub, label, action;
        long target = s.next.at;
        if (since != null) {
            kick = t(c, p.lang, "حان الآن");
            title = t(c, p.lang, "أذان {0}", since.name);
            sub = t(c, p.lang, "مضى على الأذان");
            label = "";
            action = t(c, p.lang, "أذكار بعد الصلاة ←");
            out.route = "adhkar-prayer";
            out.countUpFrom = since.at;
            target = 0;
        } else if (lastThird) {
            kick = t(c, p.lang, "الثلث الأخير من الليل");
            title = t(c, p.lang, "وقت قيام الليل");
            sub = t(c, p.lang, "الفجر {0}", time(c, s.next.at, p.lang, s.zone));
            label = t(c, p.lang, "حتى الفجر");
            action = t(c, p.lang, "افتح المصحف ←");
            out.route = "reader";
        } else if (ramadan && daytime) {
            kick = t(c, p.lang, "رمضان · اليوم {0}", num(p.lang, hj.get(android.icu.util.Calendar.DAY_OF_MONTH)));
            title = t(c, p.lang, "الإفطار");
            sub = t(c, p.lang, "المغرب {0}", time(c, maghrib, p.lang, s.zone));
            label = t(c, p.lang, "للإفطار");
            action = t(c, p.lang, "ختمة رمضان ←");
            out.route = "reader";
            target = maghrib;
        } else if (ramadan && nk.equals("fajr")) {
            kick = t(c, p.lang, "رمضان");
            title = t(c, p.lang, "السحور");
            sub = t(c, p.lang, "الفجر {0}", time(c, s.next.at, p.lang, s.zone));
            label = t(c, p.lang, "حتى الفجر");
            action = t(c, p.lang, "أذكار النوم ←");
            out.route = "adhkar-sleep";
        } else if (friday && daytime) {
            kick = t(c, p.lang, "يوم الجمعة");
            title = t(c, p.lang, "سورة الكهف");
            sub = t(c, p.lang, "ساعة الاستجابة قبل المغرب");
            label = t(c, p.lang, "للمغرب");
            action = t(c, p.lang, "اقرأ الكهف ←");
            out.route = "page-293";
            target = maghrib;
        } else if (pk.equals("fajr") || nk.equals("dhuhr")) {
            kick = t(c, p.lang, "بعد الفجر");
            title = t(c, p.lang, "أذكار الصباح");
            sub = t(c, p.lang, "{0} {1}", s.next.name, time(c, s.next.at, p.lang, s.zone));
            label = t(c, p.lang, "حتى {0}", s.next.name);
            action = t(c, p.lang, "ابدأ الأذكار ←");
            out.route = "adhkar-morning";
        } else if (pk.equals("asr") || nk.equals("maghrib")) {
            kick = t(c, p.lang, "بعد العصر");
            title = t(c, p.lang, "أذكار المساء");
            sub = t(c, p.lang, "{0} {1}", s.next.name, time(c, s.next.at, p.lang, s.zone));
            label = t(c, p.lang, "حتى {0}", s.next.name);
            action = t(c, p.lang, "ابدأ الأذكار ←");
            out.route = "adhkar-evening";
        } else if (nk.equals("fajr")) {
            kick = t(c, p.lang, "قبل النوم");
            title = t(c, p.lang, "أذكار النوم");
            sub = t(c, p.lang, "الفجر {0}", time(c, s.next.at, p.lang, s.zone));
            label = t(c, p.lang, "حتى الفجر");
            action = t(c, p.lang, "ابدأ الأذكار ←");
            out.route = "adhkar-sleep";
        } else {
            kick = t(c, p.lang, "الصلاة القادمة");
            title = s.next.name;
            sub = time(c, s.next.at, p.lang, s.zone);
            label = t(c, p.lang, "متبقي");
            action = t(c, p.lang, "مواقيت اليوم ←");
            out.openPrayer = true;
        }
        out.description = kick + ". " + title + ". " + sub;
        float pad = 12, y = pad - 2, bw = p.w - pad * 2;
        p.line(kick, pad, y, bw, 11.5f, p.theme.accent, uiBold, Painter.CENTER);
        y += 19;
        p.line(title, pad, y, bw, p.h >= 150 ? 22 : 18, p.theme.ink, uiBold, Painter.CENTER);
        y += p.h >= 150 ? 32 : 26;
        if (p.h >= 140) { p.line(sub, pad, y, bw, 11.5f, p.theme.muted, uiBold, Painter.CENTER); y += 20; }
        float size = p.h >= 150 ? 28 : 22;
        if (since != null || liveTimer(c)) {
            if (since == null) out.countdownTo = target;
            out.timerTop = y;
            out.timerSize = size;
        } else {
            p.gold = true;
            p.line(time(c, target, p.lang, s.zone), pad, y, bw, size, p.theme.accent, numberBold, Painter.CENTER);
        }
        y += size * 1.35f;
        if (!label.isEmpty() && p.h >= 130) { p.line(label, pad, y, bw, 10.5f, p.theme.muted, uiBold, Painter.CENTER); y += 17; }
        if (p.h >= 175 && y + 18 < p.h) p.line(action, pad, y + 2, bw, 12, p.theme.accent, uiBold, Painter.CENTER);
    }

}
