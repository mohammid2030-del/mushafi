package com.mushafi.app;
import android.app.job.JobParameters;
import android.app.job.JobService;

/** Sunset lab only: a minute after the button, with the app closed, applies the chosen end-date change through
 *  WebsiteSunset.remember(), as the app's hourly background job does when it reads the manifest. remember() then
 *  schedules the alerts again by itself (log line "alerts scheduled again"). */
public final class SunsetLabJob extends JobService {
 @Override public boolean onStartJob(JobParameters params){
  String which=getSharedPreferences(SunsetLabActivity.PREFS,0).getString("pending","");
  getSharedPreferences(SunsetLabActivity.PREFS,0).edit().remove("pending").commit();
  if(!which.isEmpty())SunsetLabActivity.apply(this,which,"background job");
  return false;
 }
 @Override public boolean onStopJob(JobParameters params){return false;}
}
