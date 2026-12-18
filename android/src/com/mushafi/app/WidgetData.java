package com.mushafi.app;

import android.content.Context;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;
import java.util.TimeZone;

/**
 * What the home widgets show: prayer times from the app's own settings and calculator, the
 * Hijri date, Ramadan and occasions, and the daily verse and adhkar rotations (the same formulas
 * as the iOS widgets, so both platforms show the same verse on the same day).
 */
final class WidgetData {
    private WidgetData() {}

    static String t(Context c, String lang, String arabic, Object... args) { return UiLocale.textIn(c, lang, arabic, args); }

    // ---------------------------------------------------------------- calendar and rotations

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
        TimeZone zone = TimeZone.getDefault();
        final List<Prayer> today = new ArrayList<>();
        Prayer next, previous, following;


    }

    static Prayers prayers(Context c, String lang, long now) {
        Prayers result = new Prayers();
        try {
            PrayerSettings settings = PrayerSettings.load(c);
            if (!settings.json.optBoolean("confirmed")) return result;
            result.zone = TimeZone.getTimeZone(settings.json.optString("timezone", TimeZone.getDefault().getID()));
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
}
