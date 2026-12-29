package com.mushafi.app;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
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
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;

/**
 * Home screen widgets in the design of the iOS widgets (ios/Widgets/WidgetViews.swift):
 * gold on dark brown, or deep gold on sand in light mode; names in the Mushaf script, large
 * numbers, no app icon. Each widget is drawn twice, light and dark, and the launcher shows the
 * one that matches the phone (layout / layout-night), so it follows the system without a refresh.
 * The live countdown is a Chronometer placed over the drawing.
 */
final class WidgetHome {
    private WidgetHome() {}

    /** The eight designs; every widget kind, old ones included, shows one of them. */
    static String design(String kind) {
        switch (kind) {
            case "prayer": case "counter": return "next";
            case "times": return "times";
            case "calendar": return "day";
            case "adhkar": case "now": return "adhkar";
            case "daily": case "dua": return "verse";
            case "date": case "dayname": case "moon": return "date";
            case "page": return "page";
            case "occasions": return "occasions";
            default: return "next";
        }
    }

    /** Size the design is laid out at (dp); the drawing scales to the widget and is centred in it. */
    static float[] frame(String design) {
        switch (design) {
            case "times": case "adhkar": case "verse": return new float[]{338, 158};
            case "day": return new float[]{338, 354};
            default: return new float[]{158, 158};
        }
    }

    // ---------------------------------------------------------------- palette (MTheme on iOS)

    static final class Palette {
        final boolean dark;
        final int ink, muted, gold, goldTop, goldBottom, highlight, highlightEdge, track, line;

        Palette(boolean dark) {
            this.dark = dark;
            ink = dark ? 0xFFF5EEDF : 0xFF2A241C;
            muted = alpha(ink, dark ? 0.6f : 0.58f);
            gold = dark ? 0xFFE3C27A : 0xFF8F7240;
            goldTop = dark ? 0xFFF6E2A8 : 0xFFB39159;
            goldBottom = dark ? 0xFFD2AB5E : 0xFF6F5530;
            highlight = alpha(gold, 0.16f);
            highlightEdge = alpha(gold, dark ? 0.45f : 0.4f);
            track = dark ? 0x1FFFFFFF : alpha(ink, 0.1f);
            line = dark ? 0x1AFFFFFF : alpha(ink, 0.1f);
        }

        static int alpha(int color, float a) { return (Math.round(a * 255) << 24) | (color & 0x00FFFFFF); }
    }

    // ---------------------------------------------------------------- fonts

    static Typeface quran, naskh, ui, uiBold, uiHeavy, number;

    static synchronized void fonts(Context c) {
        if (quran != null) return;
        quran = Typeface.createFromAsset(c.getAssets(), "quran.ttf");
        naskh = Typeface.createFromAsset(c.getAssets(), "reading-naskh.ttf");
        ui = Typeface.createFromAsset(c.getAssets(), "ui-arabic.ttf");
        if (Build.VERSION.SDK_INT >= 28) {
            uiBold = Typeface.create(ui, 700, false);
            uiHeavy = Typeface.create(ui, 800, false);
            number = Typeface.create(Typeface.SANS_SERIF, 800, false);
        } else {
            uiBold = Typeface.create(ui, Typeface.BOLD);
            uiHeavy = uiBold;
            number = Typeface.create("sans-serif", Typeface.BOLD);
        }
    }

    // ---------------------------------------------------------------- text and drawing

    /** One piece of text laid out for a box: shrinks (down to minScale) to fit width and lines. */
    static final class Text {
        final StaticLayout layout;
        final boolean gold;
        final float width;
        float top, tall;   // the part of the layout the glyphs use (Amiri Quran reserves a lot of empty room)

        Text(StaticLayout layout, boolean gold, float width) { this.layout = layout; this.gold = gold; this.width = width; this.tall = layout.getHeight(); }

        float height() { return tall; }

        /** Widest line, for placing things beside a text. */
        float used() {
            float m = 0;
            for (int i = 0; i < layout.getLineCount(); i++) m = Math.max(m, layout.getLineWidth(i));
            return m;
        }
    }

    final static class Painter {
        final Canvas canvas;
        final Palette pal;
        final boolean rtl;
        final String lang;
        final float w, h;

        Painter(Canvas canvas, Palette pal, boolean rtl, String lang, float w, float h) {
            this.canvas = canvas; this.pal = pal; this.rtl = rtl; this.lang = lang; this.w = w; this.h = h;
        }

        static final int START = 0, CENTER = 1, END = 2;

        Text make(String s, float bw, float size, int color, Typeface tf, int align, int maxLines, float minScale, boolean rtlText, boolean gold) {
            TextPaint paint = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
            paint.setColor(color);
            paint.setTypeface(tf);
            Layout.Alignment a = align == CENTER ? Layout.Alignment.ALIGN_CENTER
                    : align == END ? Layout.Alignment.ALIGN_OPPOSITE : Layout.Alignment.ALIGN_NORMAL;
            String text = s == null ? "" : s;
            float current = size;
            StaticLayout layout;
            while (true) {
                paint.setTextSize(current);
                layout = StaticLayout.Builder.obtain(text, 0, text.length(), paint, (int) Math.max(1, bw))
                        .setAlignment(a)
                        .setTextDirection(rtlText ? TextDirectionHeuristics.RTL : TextDirectionHeuristics.LTR)
                        .setIncludePad(false)
                        .setLineSpacing(0, 1f)
                        .setMaxLines(maxLines)
                        .setEllipsize(TextUtils.TruncateAt.END)
                        .build();
                boolean fits = true;
                if (maxLines == 1) fits = paint.measureText(text) <= bw + 0.5f;
                else if (layout.getLineCount() >= maxLines && layout.getEllipsisCount(maxLines - 1) > 0) fits = false;
                if (fits || current <= size * minScale) break;
                current = Math.max(size * minScale, current - 0.5f);
            }
            Text t = new Text(layout, gold, bw);
            if (tf == quran) {
                float size2 = paint.getTextSize();
                int last = layout.getLineCount() - 1;
                t.top = Math.max(0, layout.getLineBaseline(0) - size2 * 0.98f);
                t.tall = Math.min(layout.getHeight() - t.top, layout.getLineBaseline(last) + size2 * 0.5f - t.top);
            } else if ((tf == ui || tf == uiBold || tf == uiHeavy) && layout.getLineCount() == 1) {
                float size2 = paint.getTextSize();
                t.top = Math.max(0, layout.getLineBaseline(0) - size2 * 1.02f);
                t.tall = Math.min(layout.getHeight() - t.top, size2 * 1.5f);
            } else if (tf == number && maxLines == 1) {
                float size2 = paint.getTextSize();
                t.top = Math.max(0, layout.getLineBaseline(0) - size2 * 0.76f);
                t.tall = size2 * 0.84f;
            }
            return t;
        }

        Text make(String s, float bw, float size, int color, Typeface tf, int align) {
            return make(s, bw, size, color, tf, align, 1, 0.6f, rtl, false);
        }

        /** Draws t with its box's left edge at x. */
        void draw(Text t, float x, float y) {
            if (t.gold) {
                TextPaint paint = t.layout.getPaint();
                paint.setShader(new LinearGradient(0, 0, 0, Math.max(1, t.height()), pal.goldTop, pal.goldBottom, Shader.TileMode.CLAMP));
            }
            canvas.save();
            canvas.translate(x, y - t.top);
            t.layout.draw(canvas);
            canvas.restore();
            if (t.gold) t.layout.getPaint().setShader(null);
        }

        /** x of a box of width bw placed at the start edge (right in RTL) inside [x0, x0+span]. */
        float startX(float x0, float span, float bw) { return rtl ? x0 + span - bw : x0; }

        float endX(float x0, float span, float bw) { return rtl ? x0 : x0 + span - bw; }

        void round(float x, float y, float bw, float bh, float r, int color) {
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            p.setColor(color);
            canvas.drawRoundRect(new RectF(x, y, x + bw, y + bh), r, r, p);
        }

        void roundStroke(float x, float y, float bw, float bh, float r, int color, float width) {
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            p.setColor(color);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(width);
            canvas.drawRoundRect(new RectF(x + width / 2, y + width / 2, x + bw - width / 2, y + bh - width / 2), r, r, p);
        }

        /** Thin gold bar (MBar / MTimerBar). Fills from the start edge. */
        void bar(float x, float y, float bw, float bh, double value) {
            round(x, y, bw, bh, bh / 2, pal.track);
            float fw = Math.max(bh, (float) (bw * Math.min(1, Math.max(0, value))));
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            float fx = rtl ? x + bw - fw : x;
            p.setShader(new LinearGradient(fx, y, fx + fw, y, pal.goldTop, pal.goldBottom, Shader.TileMode.CLAMP));
            canvas.drawRoundRect(new RectF(fx, y, fx + fw, y + bh), bh / 2, bh / 2, p);
        }

        void background() {
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            RectF box = new RectF(0, 0, w, h);
            float r = 22;
            Path clip = new Path();
            clip.addRoundRect(box, r, r, Path.Direction.CW);
            canvas.save();
            canvas.clipPath(clip);
            if (pal.dark) {
                p.setShader(new LinearGradient(0, 0, 0, h, 0xFF1D1711, 0xFF120E0A, Shader.TileMode.CLAMP));
                canvas.drawRect(box, p);
                Paint glow = new Paint(Paint.ANTI_ALIAS_FLAG);
                glow.setShader(new RadialGradient(w * 0.85f, 0, 260, 0xFF3A2E1F, 0x003A2E1F, Shader.TileMode.CLAMP));
                canvas.drawRect(box, glow);
            } else {
                p.setShader(new LinearGradient(0, 0, 0, h, 0xFFF7F3EC, 0xFFEBE4D7, Shader.TileMode.CLAMP));
                canvas.drawRect(box, p);
                Paint glow = new Paint(Paint.ANTI_ALIAS_FLAG);
                float sx = rtl ? 0 : w;
                glow.setShader(new LinearGradient(sx, 0, w / 2, h / 2, 0x99D6BE92, 0x00D6BE92, Shader.TileMode.CLAMP));
                canvas.drawRect(box, glow);
            }
            canvas.restore();
        }

        /** Gold crescent and caption at the top (MHeader). Returns its height. */
        float header(String title, float x0, float y, float span) {
            float icon = 11, gap = 5;
            Text t = make(title, span - icon - gap, 12.5f, pal.gold, uiHeavy, START, 1, 0.75f, rtl, false);
            float th = t.height();
            float cy = y + th / 2;
            float ix = rtl ? x0 + span - icon : x0;
            crescent(ix + icon / 2, cy, icon / 2, pal.gold);
            float tx = rtl ? x0 + span - icon - gap - t.width : x0 + icon + gap;
            draw(t, tx, y);
            return th;
        }

        void crescent(float cx, float cy, float r, int color) {
            Path moon = new Path();
            moon.addCircle(cx, cy, r, Path.Direction.CW);
            Path cut = new Path();
            cut.addCircle(cx + r * 0.55f, cy - r * 0.35f, r * 0.82f, Path.Direction.CW);
            moon.op(cut, Path.Op.DIFFERENCE);
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            p.setColor(color);
            canvas.drawPath(moon, p);
        }
    }

    // ---------------------------------------------------------------- text helpers

    static Locale locale(String lang) { return Locale.forLanguageTag(lang + "-u-nu-latn"); }

    static boolean rtl(String lang) { return lang.equals("ar") || lang.equals("ur"); }

    static boolean arabicScript(String lang) { return lang.equals("ar") || lang.equals("ur"); }

    static String num(String lang, int value) {
        return UiLocale.western(java.text.NumberFormat.getIntegerInstance(locale(lang)).format(value));
    }

    static String time(Context c, long at, String lang, TimeZone zone) {
        boolean h24 = android.text.format.DateFormat.is24HourFormat(c);
        return UiLocale.western(MushafiWidget.format(at, h24 ? "HH:mm" : "h:mm a", locale(lang), zone));
    }

    /** Clock without AM/PM, for tight layouts. */
    static String shortTime(Context c, long at, String lang, TimeZone zone) {
        boolean h24 = android.text.format.DateFormat.is24HourFormat(c);
        return UiLocale.western(MushafiWidget.format(at, h24 ? "HH:mm" : "h:mm", locale(lang), zone));
    }

    static String weekday(long now, String lang) {
        return MushafiWidget.format(now, "EEEE", arabicScript(lang) ? new Locale("ar") : locale(lang), TimeZone.getDefault());
    }

    static String icu(long now, String lang, String skeleton, boolean hijri) {
        if (Build.VERSION.SDK_INT >= 24) {
            android.icu.util.ULocale loc = new android.icu.util.ULocale(lang + (hijri ? "@calendar=islamic-umalqura;numbers=latn" : "@numbers=latn"));
            String pattern = android.icu.text.DateTimePatternGenerator.getInstance(loc).getBestPattern(skeleton);
            android.icu.text.SimpleDateFormat f = new android.icu.text.SimpleDateFormat(pattern, loc);
            return UiLocale.western(f.format(new java.util.Date(now)));
        }
        return UiLocale.western(MushafiWidget.date(now, locale(lang), TimeZone.getDefault(), hijri));
    }

    static int hijriDay(long now) { return WidgetData.hijriDay(now); }

    /** «8 رجب 1448» in reading order (the mark keeps it from flipping in RTL). */
    static String hijri(long now, String lang, boolean year) {
        int day = hijriDay(now);
        if (day <= 0) return icu(now, lang, year ? "dMMMMy" : "dMMMM", true);
        String text = num(lang, day) + " " + icu(now, lang, "MMMM", true) + (year ? " " + icu(now, lang, "y", true) : "");
        return rtl(lang) ? "\u200F" + text : text;
    }

    static String gregorian(long now, String lang, boolean year) { return icu(now, lang, year ? "dMMMMy" : "dMMMM", false); }

    static String t(Context c, String lang, String arabic, Object... args) { return UiLocale.western(WidgetData.t(c, lang, arabic, args)); }

    // ---------------------------------------------------------------- output

    static final class Output {
        long countdownTo;          // > now: a live countdown is shown
        float timerX, timerY, timerW, timerSize;  // dp, in widget coordinates
        int timerAlign = Painter.CENTER;
        boolean openPrayer, daily;
        String route, description = "";
    }

    /** The live countdown (or, when the system can't keep it exact, the adhan time) at a box. */
    static void timer(Painter p, Output out, boolean live, long to, long now, String still, float x, float y, float bw, float size, int align) {
        if (live && to > now) {
            out.countdownTo = to;
            out.timerX = x; out.timerY = y; out.timerW = bw; out.timerSize = size; out.timerAlign = align;
            return;
        }
        p.draw(p.make(still, bw, size, p.pal.gold, number, align, 1, 0.7f, false, true), x, y);
    }

    /** Height a countdown of this size takes (Chronometer with includeFontPadding off). */
    static float timerHeight(float size) {
        Paint paint = new Paint();
        paint.setTypeface(number);
        paint.setTextSize(size);
        Paint.FontMetrics fm = paint.getFontMetrics();
        return fm.descent - fm.ascent;
    }

    // ---------------------------------------------------------------- entry points

    static boolean liveTimer(Context c) { return Build.VERSION.SDK_INT >= 24 && MushafiWidget.exact(c); }

    static RemoteViews render(Context c, int id, String kind, int width, int height, long now) throws Exception {
        fonts(c);
        String lang = MushafiWidget.language(c, id);
        String design = design(kind);
        float w = Math.max(100, width), h = Math.max(64, height);
        float density = c.getResources().getDisplayMetrics().density;
        float scale = Math.min(2f, Math.max(1f, density));
        // Two bitmaps (light + dark) per size; the launcher caps the memory of one widget update.
        if (w * h * scale * scale > 380_000) scale = (float) Math.sqrt(380_000 / (w * h));
        boolean live = liveTimer(c);
        Output light = new Output(), dark = new Output();
        Bitmap a = draw(c, design, w, h, now, lang, false, live, scale, light);
        Bitmap b = draw(c, design, w, h, now, lang, true, live, scale, dark);

        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.mushafi_widget_home);
        v.setImageViewBitmap(R.id.widget_art_light, a);
        v.setImageViewBitmap(R.id.widget_art_dark, b);
        v.setContentDescription(R.id.widget_art_light, light.description);
        v.setContentDescription(R.id.widget_art_dark, light.description);
        if (light.countdownTo > now) {
            v.setViewVisibility(R.id.widget_countdown, View.VISIBLE);
            int left = Math.round(light.timerX * density), right = Math.round((w - light.timerX - light.timerW) * density);
            v.setViewPadding(R.id.widget_countdown, Math.max(0, left), Math.round(light.timerY * density), Math.max(0, right), 0);
            int g = light.timerAlign == Painter.CENTER ? Gravity.CENTER_HORIZONTAL
                    : (light.timerAlign == Painter.START) == rtl(lang) ? Gravity.RIGHT : Gravity.LEFT;
            v.setInt(R.id.widget_countdown, "setGravity", g | Gravity.TOP);
            v.setTextViewTextSize(R.id.widget_countdown, TypedValue.COMPLEX_UNIT_DIP, light.timerSize);
            v.setChronometerCountDown(R.id.widget_countdown, true);
            v.setChronometer(R.id.widget_countdown, SystemClock.elapsedRealtime() + light.countdownTo - now, null, true);
        } else {
            v.setViewVisibility(R.id.widget_countdown, View.GONE);
        }

        Intent open = new Intent(c, MainActivity.class).setAction("com.mushafi.app.OPEN_WIDGET." + id)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (light.openPrayer) open.putExtra("openPrayer", true);
        if (light.route != null) open.putExtra("widgetRoute", light.route);
        if (light.daily) open.putExtra("openWidgetDaily", true).putExtra("widgetDhikr", false);
        v.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(c, 10000 + id, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return v;
    }

    /** Draws one design at w × h dp. The content keeps its iOS proportions, scaled and centred. */
    static Bitmap draw(Context c, String design, float w, float h, long now, String lang, boolean dark, boolean live, float scale, Output out) throws Exception {
        fonts(c);
        Bitmap bitmap = Bitmap.createBitmap(Math.round(w * scale), Math.round(h * scale), Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);
        canvas.scale(scale, scale);
        boolean rtl = rtl(lang);
        Painter full = new Painter(canvas, new Palette(dark), rtl, lang, w, h);
        full.background();

        float[] f = frame(design);
        float k = Math.max(0.7f, Math.min(1.6f, Math.min(w / f[0], h / f[1])));
        float fw = w / k, fh = h / k;              // the frame stretches to the widget's shape
        float ox = 0, oy = 0;
        if (fw > f[0] * 1.35f) { ox = (fw - f[0] * 1.35f) / 2; fw = f[0] * 1.35f; }
        if (fh > f[1] * 1.35f) { oy = (fh - f[1] * 1.35f) / 2; fh = f[1] * 1.35f; }
        canvas.save();
        canvas.scale(k, k);
        canvas.translate(ox, oy);
        Painter p = new Painter(canvas, full.pal, rtl, lang, fw, fh);
        Output local = new Output();
        switch (design) {
            case "times": drawTimes(c, p, now, live, local); break;
            case "day": drawDay(c, p, now, live, local); break;
            case "adhkar": drawAdhkar(c, p, now, local); break;
            case "verse": drawVerse(c, p, now, local); break;
            case "date": drawDate(c, p, now, local); break;
            case "page": drawPage(c, p, local); break;
            case "occasions": drawOccasions(c, p, now, local); break;
            default: drawNext(c, p, now, live, local); break;
        }
        canvas.restore();
        out.openPrayer = local.openPrayer; out.daily = local.daily; out.route = local.route; out.description = local.description;
        if (local.countdownTo > 0) {
            out.countdownTo = local.countdownTo;
            out.timerX = (local.timerX + ox) * k; out.timerY = (local.timerY + oy) * k;
            out.timerW = local.timerW * k; out.timerSize = local.timerSize * k; out.timerAlign = local.timerAlign;
        }
        return bitmap;
    }

    static final float PAD = 16;

    static void notConfigured(Context c, Painter p, Output out) {
        String text = t(c, p.lang, "افتح مصحفي لمراجعة الموقع والمواقيت");
        Text body = p.make(text, p.w - PAD * 2, 13, p.pal.ink, uiBold, Painter.CENTER, 3, 0.7f, p.rtl, false);
        float r = 9, top = (p.h - body.height() - r * 2 - 8) / 2;
        Paint ring = new Paint(Paint.ANTI_ALIAS_FLAG);
        ring.setColor(p.pal.gold);
        p.canvas.drawCircle(p.w / 2, top + r, r, ring);
        ring.setColor(p.pal.dark ? 0xFF1D1711 : 0xFFF5F0E8);
        p.canvas.drawCircle(p.w / 2, top + r, r * 0.38f, ring);
        p.draw(body, PAD, top + r * 2 + 8);
        out.openPrayer = true;
        out.description = text;
    }

    /** Remaining space split between spacers (iOS Spacer(minLength: 0)). */
    static float gap(float free, int spacers) { return Math.max(0, free) / Math.max(1, spacers); }

    // ---------------------------------------------------------------- next prayer (small)

    static void drawNext(Context c, Painter p, long now, boolean live, Output out) {
        WidgetData.Prayers s = WidgetData.prayers(c, p.lang, now);
        out.openPrayer = true;
        if (!s.configured) { notConfigured(c, p, out); return; }
        float x0 = PAD, span = p.w - PAD * 2;
        float hh = p.header(t(c, p.lang, "الصلاة القادمة"), x0, PAD, span);
        Text name = p.make(s.next.name, span, 34, p.pal.ink, quran, Painter.START);
        float timerH = timerHeight(27);
        Text adhan = p.make(t(c, p.lang, "الأذان"), span * 0.5f, 12.5f, p.pal.muted, uiBold, Painter.START);
        String clock = time(c, s.next.at, p.lang, s.zone);
        if (p.rtl) clock = clock.matches(".*[A-Za-z].*") ? "\u2066" + clock + "\u2069" : "\u200F" + clock;   // "5:08 PM" stays in Latin order, "5:08 م" in Arabic order
        Text at = p.make(clock, span * 0.6f, 12.5f, p.pal.muted, uiBold, Painter.END, 1, 0.7f, p.rtl, false);
        float barH = 4;
        float fixed = hh + name.height() + timerH + adhan.height() + 4 + barH;
        float g = gap(p.h - PAD * 2 - fixed, 2);
        float y = PAD + hh + g;
        p.draw(name, x0, y);
        y += name.height();
        timer(p, out, live, s.next.at, now, shortTime(c, s.next.at, p.lang, s.zone), x0, y, span, 27, Painter.START);
        y += timerH + g;
        p.draw(adhan, p.startX(x0, span, adhan.width), y);
        p.draw(at, p.endX(x0, span, at.width), y);
        y += adhan.height() + 4;
        p.bar(x0, y, span, barH, interval(s, now));
        out.description = s.next.name + " " + time(c, s.next.at, p.lang, s.zone);
    }

    /** Previous adhan → next adhan, as a fraction (MTimerBar). */
    static double interval(WidgetData.Prayers s, long now) {
        long start = s.previous != null ? s.previous.at : s.next.at - 6 * 3_600_000L;
        return (now - start) / (double) Math.max(1, s.next.at - start);
    }

    // ---------------------------------------------------------------- one prayer cell

    static void cell(Context c, Painter p, WidgetData.Prayer prayer, boolean current, TimeZone zone, float x, float y, float bw, float bh, float nameSize, float timeSize) {
        if (current) {
            p.round(x, y, bw, bh, 11, p.pal.highlight);
            p.roundStroke(x, y, bw, bh, 11, p.pal.highlightEdge, 0.8f);
        }
        int color = current ? p.pal.ink : p.pal.muted;
        Text name = p.make(prayer.name, bw - 8, nameSize, color, uiBold, Painter.CENTER, 1, 0.7f, p.rtl, false);
        Text time = p.make(shortTime(c, prayer.at, p.lang, zone), bw - 8, timeSize, color, number, Painter.CENTER, 1, 0.7f, false, false);
        float top = y + (bh - name.height() - time.height()) / 2;
        p.draw(name, x + 4, top);
        p.draw(time, x + 4, top + name.height());
    }

    // ---------------------------------------------------------------- today's prayer times (medium)

    static void drawTimes(Context c, Painter p, long now, boolean live, Output out) {
        WidgetData.Prayers s = WidgetData.prayers(c, p.lang, now);
        out.openPrayer = true;
        if (!s.configured || s.today.isEmpty()) { notConfigured(c, p, out); return; }
        float x0 = PAD, span = p.w - PAD * 2;
        float hh = p.header(t(c, p.lang, "مواقيت اليوم"), x0, PAD, span);
        float rightW = Math.min(150, span * 0.45f);
        Text name = p.make(s.next.name, span - rightW - 4, 38, p.pal.ink, quran, Painter.START, 1, 0.7f, p.rtl, false);
        Text after = p.make(t(c, p.lang, "بعد"), rightW, 12, p.pal.muted, uiBold, Painter.END);
        float timerH = timerHeight(28);
        float rowH = Math.max(name.height(), after.height() + timerH);
        float y = PAD + hh;
        p.draw(name, p.startX(x0, span, name.width), y + rowH - name.height());
        float rx = p.endX(x0, span, rightW);
        p.draw(after, rx, y + rowH - timerH - after.height());
        timer(p, out, live, s.next.at, now, shortTime(c, s.next.at, p.lang, s.zone), rx, y + rowH - timerH, rightW, 28, Painter.END);
        int n = s.today.size();
        float cellH = 42, gapX = 2, cw = (span - gapX * (n - 1)) / n;
        float top = p.h - PAD - cellH;
        StringBuilder desc = new StringBuilder();
        for (int i = 0; i < n; i++) {
            WidgetData.Prayer prayer = s.today.get(i);
            float cx = p.rtl ? x0 + span - (i + 1) * cw - i * gapX : x0 + i * (cw + gapX);
            cell(c, p, prayer, prayer.key.equals(s.next.key) && prayer.at == s.next.at, s.zone, cx, top, cw, cellH, 11.5f, 17);
            desc.append(prayer.name).append(' ').append(time(c, prayer.at, p.lang, s.zone)).append(". ");
        }
        out.description = desc.toString();
    }

    // ---------------------------------------------------------------- «يومي مع مصحفي» (large)

    static void drawDay(Context c, Painter p, long now, boolean live, Output out) throws Exception {
        WidgetData.Prayers s = WidgetData.prayers(c, p.lang, now);
        out.openPrayer = true;
        if (!s.configured || s.today.isEmpty()) { notConfigured(c, p, out); return; }
        float x0 = PAD, span = p.w - PAD * 2;
        float hh = p.header(t(c, p.lang, "يومي مع مصحفي"), x0, PAD, span);
        float rightW = Math.min(165, span * 0.46f), leftW = span - rightW - 4;
        Text day = p.make(weekday(now, p.lang), leftW, 38, p.pal.ink, quran, Painter.START, 1, 0.7f, p.rtl, false);
        String dates = hijri(now, p.lang, true) + " · " + gregorian(now, p.lang, false);
        Text date = p.make(dates, leftW, 13.5f, p.pal.ink, uiHeavy, Painter.START, 1, 0.8f, p.rtl, false);
        Text after = p.make(s.next.name + " " + t(c, p.lang, "بعد"), rightW, 12.5f, p.pal.muted, uiBold, Painter.END);
        float timerH = timerHeight(32);
        float leftH = day.height() + date.height(), rightH = after.height() + timerH;
        float rowH = Math.max(leftH, rightH);
        float y = PAD + hh;
        float lx = p.startX(x0, span, leftW);
        p.draw(day, lx, y + rowH - leftH);
        drawDates(p, lx, y + rowH - date.height(), leftW, now);
        float rx = p.endX(x0, span, rightW);
        p.draw(after, rx, y + rowH - rightH);
        timer(p, out, live, s.next.at, now, shortTime(c, s.next.at, p.lang, s.zone), rx, y + rowH - timerH, rightW, 32, Painter.END);
        y += rowH + 8;
        p.bar(x0, y, span, 4, interval(s, now));
        y += 4 + 8;
        int cols = 3, rows = (s.today.size() + cols - 1) / cols;
        float cellH = 50, gx = 8, gy = 4, cw = (span - gx * (cols - 1)) / cols;
        for (int i = 0; i < s.today.size(); i++) {
            WidgetData.Prayer prayer = s.today.get(i);
            int col = i % cols, row = i / cols;
            float cx = p.rtl ? x0 + span - (col + 1) * cw - col * gx : x0 + col * (cw + gx);
            cell(c, p, prayer, prayer.key.equals(s.next.key) && prayer.at == s.next.at, s.zone, cx, y + row * (cellH + gy), cw, cellH, 13, 19);
        }
        y += rows * cellH + (rows - 1) * gy + 8;
        p.round(x0, y, span, 1, 0, p.pal.line);
        y += 1;
        JSONObject data = WidgetData.verses(c);
        org.json.JSONArray order = data.getJSONArray("order");
        String key = order.getString(WidgetData.dailyIndex(order.length(), now));
        String verse = "﴿" + data.getJSONObject("ar").getString(key) + "﴾";
        Text v = p.make(verse, span, 19, p.pal.ink, quran, Painter.CENTER, 2, 0.5f, true, false);
        float free = p.h - PAD - y;
        while (v.height() > free - 6 && v.layout.getPaint().getTextSize() > 11) {
            float size = v.layout.getPaint().getTextSize() - 0.5f;
            v = p.make(verse, span, size, p.pal.ink, quran, Painter.CENTER, 2, 1f, true, false);
        }
        p.draw(v, x0, y + Math.max(0, (free - v.height()) / 2));
        out.description = weekday(now, p.lang) + ". " + s.next.name + " " + time(c, s.next.at, p.lang, s.zone);
    }

    /** Hijri date in ink, then « · » and the Gregorian date muted, on one line (as the iOS Text concatenation). */
    static void drawDates(Painter p, float x, float y, float bw, long now) {
        String h = hijri(now, p.lang, true), g = " · " + gregorian(now, p.lang, false);
        android.text.SpannableStringBuilder b = new android.text.SpannableStringBuilder(h + g);
        b.setSpan(new android.text.style.ForegroundColorSpan(p.pal.muted), h.length(), h.length() + g.length(), 0);
        TextPaint paint = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        paint.setColor(p.pal.ink);
        paint.setTypeface(uiHeavy);
        float size = 13.5f;
        paint.setTextSize(size);
        while (paint.measureText(b.toString()) > bw && size > 13.5f * 0.8f) { size -= 0.5f; paint.setTextSize(size); }
        StaticLayout layout = StaticLayout.Builder.obtain(b, 0, b.length(), paint, (int) Math.max(1, bw))
                .setTextDirection(p.rtl ? TextDirectionHeuristics.RTL : TextDirectionHeuristics.LTR)
                .setIncludePad(false).setMaxLines(1).setEllipsize(TextUtils.TruncateAt.END).build();
        p.canvas.save();
        p.canvas.translate(x, y);
        layout.draw(p.canvas);
        p.canvas.restore();
    }

    // ---------------------------------------------------------------- adhkar for the time of day (medium)

    static void drawAdhkar(Context c, Painter p, long now, Output out) throws Exception {
        String period = WidgetData.period(WidgetData.prayers(c, p.lang, now), now);
        String title = t(c, p.lang, period.equals("morning") ? "أذكار الصباح" : period.equals("evening") ? "أذكار المساء" : "أذكار النوم");
        List<JSONObject> items = WidgetData.devotions(c, period);
        JSONObject item = items.isEmpty() ? null : items.get(WidgetData.slotIndex(items.size(), 2, now));
        out.route = "adhkar-" + period;
        float x0 = PAD, span = p.w - PAD * 2;
        float hh = p.header(title, x0, PAD, span);
        Text note = p.make(t(c, p.lang, "يتجدد حسب وقت الصلاة"), span * 0.7f, 12, p.pal.muted, uiBold, Painter.START);
        String count = null;
        int n = item == null ? 0 : item.optInt("count");
        if (n > 1) count = arabicScript(p.lang) ? (n == 2 ? "مرتان" : n <= 10 ? num(p.lang, n) + " مرات" : num(p.lang, n) + " مرة") : "×" + num(p.lang, n);
        float bodyH = p.h - PAD * 2 - hh - note.height() - 4;
        String text = item == null ? "" : item.optString("text");
        Text body = p.make(text, span, 19, p.pal.ink, naskh, Painter.START, 3, 0.6f, true, false);
        while (body.height() > bodyH && body.layout.getPaint().getTextSize() > 19 * 0.6f) {
            float size = body.layout.getPaint().getTextSize() - 0.5f;
            body = p.make(text, span, size, p.pal.ink, naskh, Painter.START, 3, 1f, true, false);
        }
        float g = gap(p.h - PAD * 2 - hh - body.height() - note.height(), 2);
        float y = PAD + hh + g;
        p.draw(body, x0, y);
        y += body.height() + g;
        p.draw(note, p.startX(x0, span, note.width), y);
        if (count != null) {
            Text cnt = p.make(count, span * 0.3f, 12, p.pal.gold, uiBold, Painter.END);
            p.draw(cnt, p.endX(x0, span, cnt.width), y);
        }
        out.description = title + ". " + text;
    }

    // ---------------------------------------------------------------- verse of the day (medium)

    static void drawVerse(Context c, Painter p, long now, Output out) throws Exception {
        out.daily = true;
        JSONObject data = WidgetData.verses(c);
        org.json.JSONArray order = data.getJSONArray("order");
        String key = order.getString(WidgetData.dailyIndex(order.length(), now));
        String text = "﴿" + data.getJSONObject("ar").getString(key) + "﴾";
        String surah = arabicScript(p.lang) ? data.getJSONObject("surah").optString(key) : data.getJSONObject("surahEn").optString(key);
        if (!p.lang.equals("ar") && !p.lang.equals("en")) {
            String source = "سورة " + data.getJSONObject("surah").optString(key), named = t(c, p.lang, source);
            if (!named.equals(source)) surah = named;
        }
        String ref = surah + " · " + num(p.lang, Integer.parseInt(key.substring(key.indexOf(':') + 1)));
        float x0 = PAD, span = p.w - PAD * 2;
        float hh = p.header(t(c, p.lang, "آية اليوم"), x0, PAD, span);
        Text r = p.make(ref, span, 12.5f, p.pal.gold, uiHeavy, Painter.CENTER, 1, 0.7f, p.rtl, true);
        float bodyH = p.h - PAD * 2 - hh - r.height() - 4;
        Text body = p.make(text, span, 20, p.pal.ink, quran, Painter.CENTER, 3, 0.5f, true, false);
        while (body.height() > bodyH && body.layout.getPaint().getTextSize() > 10) {
            float size = body.layout.getPaint().getTextSize() - 0.5f;
            body = p.make(text, span, size, p.pal.ink, quran, Painter.CENTER, 3, 1f, true, false);
        }
        float g = gap(p.h - PAD * 2 - hh - body.height() - r.height(), 2);
        float y = PAD + hh + g;
        p.draw(body, x0, y);
        p.draw(r, x0, y + body.height() + g);
        out.description = text + " " + ref;
    }

    // ---------------------------------------------------------------- date (small)

    static void drawDate(Context c, Painter p, long now, Output out) {
        float x0 = PAD, span = p.w - PAD * 2;
        float hh = p.header(t(c, p.lang, "اليوم"), x0, PAD, span);
        Text day = p.make(weekday(now, p.lang), span, 40, p.pal.ink, quran, Painter.CENTER, 1, 0.6f, arabicScript(p.lang) || p.rtl, false);
        int hd = hijriDay(now);
        String dayNum = hd > 0 ? num(p.lang, hd) + " " : "";
        String month = hd > 0 ? icu(now, p.lang, "MMMM", true) : icu(now, p.lang, "dMMMM", true);
        Text greg = p.make(gregorian(now, p.lang, true), span, 12.5f, p.pal.muted, uiBold, Painter.CENTER, 1, 0.8f, p.rtl, false);
        android.text.SpannableStringBuilder line = new android.text.SpannableStringBuilder((p.rtl ? "\u200F" : "") + dayNum + month);
        line.setSpan(new android.text.style.ForegroundColorSpan(p.pal.gold), line.length() - month.length(), line.length(), 0);
        TextPaint lp = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        lp.setColor(p.pal.ink);
        lp.setTypeface(uiHeavy);
        float ls = 22;
        lp.setTextSize(ls);
        while (lp.measureText(line.toString()) > span && ls > 14) { ls -= 0.5f; lp.setTextSize(ls); }
        StaticLayout hl = StaticLayout.Builder.obtain(line, 0, line.length(), lp, (int) span)
                .setAlignment(Layout.Alignment.ALIGN_CENTER)
                .setTextDirection(p.rtl ? TextDirectionHeuristics.RTL : TextDirectionHeuristics.LTR)
                .setIncludePad(false).setMaxLines(1).build();
        float lineH = hl.getHeight();
        float content = day.height() + lineH + greg.height();
        float y = PAD + hh + gap(p.h - PAD * 2 - hh - content, 2);
        p.draw(day, x0, y);
        y += day.height();
        p.canvas.save();
        p.canvas.translate(x0, y);
        hl.draw(p.canvas);
        p.canvas.restore();
        y += lineH;
        p.draw(greg, x0, y);
        out.description = weekday(now, p.lang) + " " + hijri(now, p.lang, true);
    }

    // ---------------------------------------------------------------- continue reading (small)

    static void drawPage(Context c, Painter p, Output out) {
        out.route = "reader";
        JSONObject state;
        try { state = new JSONObject(c.getSharedPreferences("widgets", 0).getString("reading", "{}")); }
        catch (Exception e) { state = new JSONObject(); }
        boolean started = state.optBoolean("started");
        int page = Math.max(1, Math.min(604, state.optInt("page", 1)));
        int juz = Math.max(1, state.optInt("juz", 1));
        String surah = t(c, p.lang, "سورة " + state.optString("surah", "الفاتحة"));
        float x0 = PAD, span = p.w - PAD * 2;
        float hh = p.header(t(c, p.lang, "متابعة القراءة"), x0, PAD, span);
        Text name = p.make(started ? surah : t(c, p.lang, "ابدأ القراءة"), span, 34, p.pal.ink, quran, Painter.START, 1, 0.6f, p.rtl, false);
        Text detail = p.make(t(c, p.lang, "صفحة {0} · الجزء {1}", num(p.lang, page), num(p.lang, juz)), span, 14, p.pal.ink, uiHeavy, Painter.START, 1, 0.7f, p.rtl, false);
        double progress = page / 604.0;
        Text label = p.make(t(c, p.lang, "الختمة"), span * 0.6f, 12, p.pal.muted, uiBold, Painter.START);
        Text pct = p.make(num(p.lang, (int) Math.round(progress * 100)) + "%", span * 0.4f, 12, p.pal.muted, uiBold, Painter.END, 1, 0.7f, false, false);
        float barH = 5;
        float content = name.height() + detail.height() + label.height() + 4 + barH;
        float g = gap(p.h - PAD * 2 - hh - content, 2);
        float y = PAD + hh + g;
        p.draw(name, x0, y);
        y += name.height();
        p.draw(detail, x0, y);
        y += detail.height() + g;
        p.draw(label, p.startX(x0, span, label.width), y);
        p.draw(pct, p.endX(x0, span, pct.width), y);
        y += label.height() + 4;
        p.bar(x0, y, span, barH, progress);
        out.description = (started ? surah : t(c, p.lang, "ابدأ القراءة"));
    }

    // ---------------------------------------------------------------- Ramadan and occasions (small)

    static void drawOccasions(Context c, Painter p, long now, Output out) {
        String title, number = null, caption, note;
        android.icu.util.Calendar today = WidgetData.hijri(now);
        if (today != null && today.get(android.icu.util.Calendar.MONTH) == 8) {
            int day = today.get(android.icu.util.Calendar.DAY_OF_MONTH);
            int left = Math.max(0, today.getActualMaximum(android.icu.util.Calendar.DAY_OF_MONTH) - day);
            title = t(c, p.lang, "رمضان");
            number = num(p.lang, day);
            caption = t(c, p.lang, "من رمضان");
            note = t(c, p.lang, "باقي") + " " + num(p.lang, left);
        } else {
            List<WidgetData.Occasion> list = WidgetData.occasions(c, p.lang, now);
            if (list.isEmpty()) { title = t(c, p.lang, "المناسبات"); caption = ""; note = ""; }
            else {
                WidgetData.Occasion next = list.get(0);
                boolean ramadan = next.name.equals(t(c, p.lang, "رمضان"));
                if (next.days == 0) { title = next.name; caption = t(c, p.lang, "اليوم"); note = next.name; }
                else {
                    title = ramadan ? t(c, p.lang, "رمضان") : t(c, p.lang, "المناسبات");
                    number = num(p.lang, next.days);
                    caption = t(c, p.lang, "يومًا على") + " " + next.name;
                    note = ramadan ? t(c, p.lang, "اللهم بلّغنا رمضان") : gregorian(next.date, p.lang, false);
                }
            }
        }
        float x0 = PAD, span = p.w - PAD * 2;
        float hh = p.header(title, x0, PAD, span);
        Text big = number == null ? null : p.make(number, span, 58, p.pal.gold, number(), Painter.CENTER, 1, 0.6f, false, true);
        Text cap = p.make(caption, span, number == null ? 22 : 15, p.pal.ink, uiHeavy, Painter.CENTER, 1, 0.6f, p.rtl, false);
        Text nt = number == null ? p.make(note, span, 24, p.pal.gold, quran, Painter.CENTER, 1, 0.6f, true, true)
                : p.make(note, span, 12, p.pal.muted, uiBold, Painter.CENTER, 1, 0.6f, p.rtl, false);
        float bigH = big == null ? 0 : big.height();
        float content = bigH + cap.height() + nt.height();
        float y = PAD + hh + gap(p.h - PAD * 2 - hh - content, 2);
        if (big != null) { p.draw(big, x0, y); y += bigH; }
        p.draw(cap, x0, y);
        y += cap.height();
        p.draw(nt, x0, y);
        out.description = title + " " + (number == null ? "" : number + " ") + caption;
    }

    static Typeface number() { return number; }
}
