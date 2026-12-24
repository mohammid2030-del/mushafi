package com.mushafi.app;
import android.content.*;
/** Shows a season notice scheduled by SeasonNative (the season opening, a new day of the journey). */
public class SeasonNotifyReceiver extends BroadcastReceiver {
 @Override public void onReceive(Context c, Intent intent) { if (SeasonNative.ACTION.equals(intent.getAction()) && !WebsiteSunset.remindersStopped(c.getApplicationContext(),"season")) SeasonNative.notify(c.getApplicationContext(), intent); }
}
