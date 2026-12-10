package com.mushafi.app;

import android.app.*;
import android.content.*;
import android.media.*;
import android.media.session.*;
import android.net.Uri;
import android.os.*;

import java.io.File;

/** Season podcast episodes («ثلاثون ليلة من نور»), played natively with Media3 ExoPlayer so they keep going with the
 *  screen off: lock-screen and notification controls, ±15 seconds, speed, a sleep timer, and a downloaded copy when
 *  there is one. The page gets the position every second through MainActivity (window.onNativePodcast). */
@androidx.annotation.OptIn(markerClass = androidx.media3.common.util.UnstableApi.class)
public class PodcastPlaybackService extends Service implements AudioManager.OnAudioFocusChangeListener {
 public static final String PLAY = "pod.PLAY", PAUSE = "pod.PAUSE", RESUME = "pod.RESUME", STOP = "pod.STOP", SEEK = "pod.SEEK", SPEED = "pod.SPEED", SLEEP = "pod.SLEEP", BACK = "pod.BACK", FWD = "pod.FWD";
 public interface Listener { void onPodcast(String json); }
 static volatile Listener listener;
 static volatile String snapshot = "{\"id\":\"\",\"status\":\"stopped\"}";
 private static final String CHANNEL = "season_podcast_v1";
 private static final int NOTIFICATION = 7830;
 private androidx.media3.exoplayer.ExoPlayer player;
 private MediaSession session;
 private AudioManager focus;
 private String id = "", title = "", sub = "", status = "stopped";
 private float speed = 1f;
 private long sleepAt = 0;
 private boolean foreground, pausedByFocus;
 private final Handler main = new Handler(Looper.getMainLooper());
 private final Runnable tick = new Runnable() { @Override public void run() { publish(); if (player != null) main.postDelayed(this, 1000); } };
 private final Runnable sleeper = () -> { sleepAt = 0; pause(); };

 @Override public IBinder onBind(Intent intent) { return null; }

 @Override public void onCreate() {
  super.onCreate();
  focus = (AudioManager) getSystemService(AUDIO_SERVICE);
  session = new MediaSession(this, "MushafiPodcast");
  session.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS | MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);
  session.setCallback(new MediaSession.Callback() {
   @Override public void onPlay() { resume(); }
   @Override public void onPause() { pause(); }
   @Override public void onStop() { stopAll(); }
   @Override public void onSeekTo(long pos) { seek(pos); }
   @Override public void onFastForward() { jump(15000); }
   @Override public void onRewind() { jump(-15000); }
   @Override public void onSkipToNext() { jump(15000); }
   @Override public void onSkipToPrevious() { jump(-15000); }
  });
 }

 @Override public int onStartCommand(Intent intent, int flags, int startId) {
  String a = intent == null ? null : intent.getAction();
  if (PLAY.equals(a)) start(intent.getStringExtra("id"), intent.getStringExtra("url"), intent.getStringExtra("file"), intent.getStringExtra("title"), intent.getStringExtra("sub"), intent.getLongExtra("pos", 0), intent.getFloatExtra("speed", 1f));
  else if (player == null && !STOP.equals(a)) { stopSelf(); return START_NOT_STICKY; }
  else if (PAUSE.equals(a)) pause();
  else if (RESUME.equals(a)) resume();
  else if (SEEK.equals(a)) seek(intent.getLongExtra("pos", 0));
  else if (BACK.equals(a)) jump(-15000);
  else if (FWD.equals(a)) jump(15000);
  else if (SPEED.equals(a)) setSpeed(intent.getFloatExtra("speed", 1f));
  else if (SLEEP.equals(a)) sleep(intent.getLongExtra("ms", 0));
  else if (STOP.equals(a)) stopAll();
  return START_NOT_STICKY;
 }

 private void start(String newId, String url, String file, String t, String s, long pos, float sp) {
  release();
  id = newId == null ? "" : newId; title = t == null ? "" : t; sub = s == null ? "" : s; speed = sp < .5f || sp > 2f ? 1f : sp;
  status = "loading";
  goForeground();
  Uri source = null;
  File local = SeasonNative.media(this, file);
  if (local != null) source = Uri.fromFile(local);
  else if (SeasonNative.allowed(url)) source = Uri.parse(url);
  if (source == null || focus.requestAudioFocus(this, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) { status = "error"; publish(); stopAll(false); return; }
  try {
   androidx.media3.datasource.DefaultHttpDataSource.Factory http = new androidx.media3.datasource.DefaultHttpDataSource.Factory()
    .setUserAgent("Mushafi/Android").setAllowCrossProtocolRedirects(false).setConnectTimeoutMs(12000).setReadTimeoutMs(20000);
   androidx.media3.datasource.DefaultDataSource.Factory data = new androidx.media3.datasource.DefaultDataSource.Factory(this, http);
   final androidx.media3.exoplayer.ExoPlayer next = new androidx.media3.exoplayer.ExoPlayer.Builder(this)
    .setMediaSourceFactory(new androidx.media3.exoplayer.source.DefaultMediaSourceFactory(data)).build();
   player = next;
   next.setAudioAttributes(new androidx.media3.common.AudioAttributes.Builder().setUsage(androidx.media3.common.C.USAGE_MEDIA).setContentType(androidx.media3.common.C.AUDIO_CONTENT_TYPE_SPEECH).build(), false);
   next.setWakeMode(local != null ? androidx.media3.common.C.WAKE_MODE_LOCAL : androidx.media3.common.C.WAKE_MODE_NETWORK);
   next.addListener(new androidx.media3.common.Player.Listener() {
    @Override public void onPlaybackStateChanged(int state) {
     if (player != next) return;
     if (state == androidx.media3.common.Player.STATE_BUFFERING) status = "loading";
     else if (state == androidx.media3.common.Player.STATE_READY) status = next.getPlayWhenReady() ? "playing" : "paused";
     else if (state == androidx.media3.common.Player.STATE_ENDED) { status = "ended"; publish(); stopAll(false); return; }
     publish();
    }
    @Override public void onIsPlayingChanged(boolean playing) { if (player == next && next.getPlaybackState() == androidx.media3.common.Player.STATE_READY) { status = playing ? "playing" : "paused"; publish(); } }
    @Override public void onPlayerError(androidx.media3.common.PlaybackException error) { if (player == next) { status = "error"; publish(); stopAll(false); } }
   });
   next.setMediaItem(androidx.media3.common.MediaItem.fromUri(source));
   next.setPlaybackParameters(new androidx.media3.common.PlaybackParameters(speed));
   if (pos > 0) next.seekTo(pos);
   next.setPlayWhenReady(true);
   next.prepare();
   main.removeCallbacks(tick); main.post(tick);
  } catch (Exception e) { status = "error"; publish(); stopAll(false); }
 }

 private void pause() { if (player == null) return; player.setPlayWhenReady(false); status = "paused"; publish(); }
 private void resume() {
  if (player == null) return;
  focus.requestAudioFocus(this, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
  player.setPlayWhenReady(true); main.removeCallbacks(tick); main.post(tick);
 }
 private void seek(long pos) { if (player == null) return; player.seekTo(Math.max(0, pos)); publish(); }
 private void jump(long delta) { if (player == null) return; long d = player.getDuration(); long p = player.getCurrentPosition() + delta; if (d > 0) p = Math.min(p, d - 500); seek(p); }
 private void setSpeed(float sp) { if (sp < .5f || sp > 2f) return; speed = sp; if (player != null) player.setPlaybackParameters(new androidx.media3.common.PlaybackParameters(sp)); publish(); }
 private void sleep(long ms) {
  main.removeCallbacks(sleeper);
  if (ms <= 0) sleepAt = 0;
  else if (ms == 1) sleepAt = -1; // at the end of the episode: the player stops by itself when it ends
  else { sleepAt = System.currentTimeMillis() + ms; main.postDelayed(sleeper, ms); }
  publish();
 }

 private void stopAll() { stopAll(true); }
 private void stopAll(boolean announce) {
  release();
  if (announce) { status = "stopped"; publish(); }
  id = ""; status = "stopped"; snapshot = json();
  session.setActive(false);
  if (foreground) { stopForeground(true); foreground = false; }
  stopSelf();
 }

 private void release() {
  pausedByFocus = false;
  main.removeCallbacks(tick); main.removeCallbacks(sleeper); sleepAt = 0;
  if (player != null) { try { player.release(); } catch (Exception ignored) {} player = null; }
  try { focus.abandonAudioFocus(this); } catch (Exception ignored) {}
 }

 @Override public void onAudioFocusChange(int change) {
  if (player == null) return;
  if (change == AudioManager.AUDIOFOCUS_LOSS) pause();
  else if (change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK) {
   if (player.getPlayWhenReady()) { player.setPlayWhenReady(false); pausedByFocus = true; }
  } else if (change == AudioManager.AUDIOFOCUS_GAIN && pausedByFocus) { pausedByFocus = false; player.setPlayWhenReady(true); }
 }

 private String json() {
  long pos = 0, dur = 0;
  try { if (player != null) { pos = player.getCurrentPosition(); dur = Math.max(0, player.getDuration()); } } catch (Exception ignored) {}
  return "{\"id\":" + org.json.JSONObject.quote(id) + ",\"status\":" + org.json.JSONObject.quote(status) + ",\"pos\":" + pos + ",\"dur\":" + dur + ",\"speed\":" + speed + ",\"sleepAt\":" + sleepAt + "}";
 }

 private void publish() {
  snapshot = json();
  Listener l = listener;
  if (l != null) l.onPodcast(snapshot);
  if (foreground) {
   long pos = 0; try { if (player != null) pos = player.getCurrentPosition(); } catch (Exception ignored) {}
   int st = "playing".equals(status) ? PlaybackState.STATE_PLAYING : "paused".equals(status) ? PlaybackState.STATE_PAUSED : PlaybackState.STATE_BUFFERING;
   session.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP | PlaybackState.ACTION_SEEK_TO | PlaybackState.ACTION_FAST_FORWARD | PlaybackState.ACTION_REWIND | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS)
    .setState(st, pos, "playing".equals(status) ? speed : 0f).build());
   try { if (player != null && player.getDuration() > 0) session.setMetadata(meta(player.getDuration())); } catch (Exception ignored) {}
   ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(NOTIFICATION, notification());
  }
 }

 private long lastDuration = -2;
 private MediaMetadata meta(long duration) {
  lastDuration = duration;
  return new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, title).putString(MediaMetadata.METADATA_KEY_ARTIST, sub).putLong(MediaMetadata.METADATA_KEY_DURATION, duration).build();
 }

 private void goForeground() {
  session.setMetadata(meta(-1));
  session.setActive(true);
  if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIFICATION, notification(), android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
  else startForeground(NOTIFICATION, notification());
  foreground = true;
 }

 private PendingIntent action(String a, int code) { return PendingIntent.getService(this, code, new Intent(this, PodcastPlaybackService.class).setAction(a), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }

 private Notification notification() {
  NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
  if (Build.VERSION.SDK_INT >= 26) {
   NotificationChannel c = new NotificationChannel(CHANNEL, UiLocale.text(this, "بودكاست المواسم"), NotificationManager.IMPORTANCE_LOW);
   c.setSound(null, null); c.setShowBadge(false); nm.createNotificationChannel(c);
  }
  Intent open = new Intent(this, MainActivity.class).putExtra("openSeason", true).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
  PendingIntent content = PendingIntent.getActivity(this, 7831, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  boolean playing = "playing".equals(status) || "loading".equals(status);
  Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
  b.setSmallIcon(AppIdentity.notificationIcon(this)).setColor(AppIdentity.notificationColor(this))
   .setContentTitle(title).setContentText(sub)
   .setContentIntent(content).setDeleteIntent(action(STOP, 7832)).setOngoing(playing).setShowWhen(false).setVisibility(Notification.VISIBILITY_PUBLIC)
   .addAction(android.R.drawable.ic_media_rew, UiLocale.text(this, "رجوع ١٥ ثانية"), action(BACK, 7833))
   .addAction(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, UiLocale.text(this, playing ? "إيقاف مؤقت" : "تشغيل"), action(playing ? PAUSE : RESUME, 7834))
   .addAction(android.R.drawable.ic_media_ff, UiLocale.text(this, "تقديم ١٥ ثانية"), action(FWD, 7835))
   .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2));
  return b.build();
 }

 @Override public void onTaskRemoved(Intent rootIntent) { stopAll(); super.onTaskRemoved(rootIntent); }

 @Override public void onDestroy() { release(); if (session != null) session.release(); super.onDestroy(); }
}
