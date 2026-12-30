package com.sotapgym.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.media.MediaPlayer;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Foreground service giữ đồng hồ đếm ngược từng giây (Android chronometer + cập nhật title/progress)
 * ngay trên thanh thông báo & màn hình khóa, và phát chuông hết giờ chính xác ngay cả khi khóa máy.
 */
public class RestTimerService extends Service {
    public static final String ACTION_START = "com.sotapgym.app.REST_START";
    public static final String ACTION_STOP = "com.sotapgym.app.REST_STOP";
    public static final String ACTION_SKIP = "com.sotapgym.app.REST_SKIP";
    public static final String ACTION_ALARM = "com.sotapgym.app.REST_ALARM";

    public static final String EXTRA_ENDS_AT = "endsAt";
    public static final String EXTRA_TOTAL_SECONDS = "totalSeconds";
    public static final String EXTRA_LABEL = "label";

    private static final String LEGACY_CHANNEL_COUNTDOWN = "gym_rest_countdown";
    private static final String CHANNEL_COUNTDOWN = "gym_rest_countdown_v2";
    private static final String LEGACY_CHANNEL_ALARM = "gym_rest_alarm_v1";
    private static final String CHANNEL_ALARM = "gym_rest_alarm_v2";
    private static final int NOTIF_ID_COUNTDOWN = 1001;
    private static final int NOTIF_ID_ALARM = 1002;
    private static final int REQ_OPEN_APP = 100;
    private static final int REQ_SKIP = 101;
    private static final int REQ_ALARM = 2001;
    private static final long[] ALARM_VIBRATION_PATTERN = new long[]{0, 300, 120, 300, 120, 400};

    private static final Object ALARM_LOCK = new Object();
    private static volatile long lastFiredEndsAt = -1L;

    private static final Handler ALARM_HANDLER = new Handler(Looper.getMainLooper());
    private static MediaPlayer activeAlarmPlayer;
    private static Ringtone activeRingtone;
    private static AudioManager activeAudioManager;
    private static AudioFocusRequest activeFocusRequest;
    private static PowerManager.WakeLock alarmWakeLock;
    private static Runnable alarmReleaseRunnable;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable alarmRunnable;
    private Runnable tickRunnable;
    private PowerManager.WakeLock wakeLock;
    private AudioTrack silentKeepAlive;
    private long activeEndsAt = -1L;
    private int activeTotalSeconds = 0;
    private String activeLabel = "";

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannels(this);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || intent.getAction() == null) {
            return START_NOT_STICKY;
        }
        String action = intent.getAction();
        if (ACTION_START.equals(action)) {
            long endsAt = intent.getLongExtra(EXTRA_ENDS_AT, 0L);
            int totalSeconds = intent.getIntExtra(EXTRA_TOTAL_SECONDS, 0);
            String label = intent.getStringExtra(EXTRA_LABEL);
            handleStart(endsAt, totalSeconds, label == null ? "" : label);
        } else if (ACTION_ALARM.equals(action)) {
            long endsAt = intent.getLongExtra(EXTRA_ENDS_AT, activeEndsAt);
            String label = intent.getStringExtra(EXTRA_LABEL);
            if (label != null && !label.isEmpty()) {
                activeLabel = label;
            }
            handleAlarm(endsAt);
        } else if (ACTION_SKIP.equals(action)) {
            cancelTimers();
            stopSilentKeepAlive();
            stopAlarmPlayback();
            releaseWakeLock();
            stopForegroundCompat();
            cancelNotification(this, NOTIF_ID_COUNTDOWN);
            activeEndsAt = -1L;
            RestTimerPlugin.notifySkipped();
            stopSelf();
        } else if (ACTION_STOP.equals(action)) {
            cancelTimers();
            stopSilentKeepAlive();
            stopAlarmPlayback();
            releaseWakeLock();
            stopForegroundCompat();
            cancelNotification(this, NOTIF_ID_COUNTDOWN);
            cancelNotification(this, NOTIF_ID_ALARM);
            activeEndsAt = -1L;
            stopSelf();
        }
        return START_NOT_STICKY;
    }

    private void handleStart(long endsAt, int totalSeconds, String label) {
        long now = System.currentTimeMillis();
        long remainingMs = endsAt - now;
        if (remainingMs <= 0) {
            handleAlarm(endsAt);
            return;
        }

        cancelTimers();
        stopAlarmPlayback();
        cancelNotification(this, NOTIF_ID_ALARM);
        ensureChannels(this);

        activeEndsAt = endsAt;
        activeTotalSeconds = totalSeconds > 0
            ? totalSeconds
            : (int) Math.max(1L, (remainingMs + 999L) / 1000L);
        activeLabel = label;

        startSilentKeepAlive();

        Notification countdownNotif = buildCountdownNotification(this, activeEndsAt, activeTotalSeconds, activeLabel);
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                try {
                    startForeground(
                        NOTIF_ID_COUNTDOWN,
                        countdownNotif,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK | ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                    );
                } catch (Exception ignored) {
                    startForeground(NOTIF_ID_COUNTDOWN, countdownNotif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
                }
            } else {
                startForeground(NOTIF_ID_COUNTDOWN, countdownNotif);
            }
        } catch (Exception ignored) {
            // Nếu OEM/Android hạn chế FGS, vẫn đẩy thông báo trực tiếp bên dưới.
        }

        postNotificationSafe(this, NOTIF_ID_COUNTDOWN, countdownNotif);

        acquireWakeLock(remainingMs + 5000L);
        alarmRunnable = () -> handleAlarm(endsAt);
        handler.postDelayed(alarmRunnable, remainingMs);
        scheduleNextTick(remainingMs);
        scheduleBackupAlarm(this, endsAt, label);
    }

    private void scheduleNextTick(long remainingMs) {
        if (tickRunnable != null) {
            handler.removeCallbacks(tickRunnable);
        }
        long delayMs = remainingMs % 1000L;
        if (delayMs <= 0L) delayMs = 1000L;
        tickRunnable = () -> {
            if (activeEndsAt <= 0L) return;
            long leftMs = activeEndsAt - System.currentTimeMillis();
            if (leftMs <= 0L) {
                handleAlarm(activeEndsAt);
                return;
            }
            Notification updated = buildCountdownNotification(this, activeEndsAt, activeTotalSeconds, activeLabel);
            postNotificationSafe(this, NOTIF_ID_COUNTDOWN, updated);
            scheduleNextTick(leftMs);
        };
        handler.postDelayed(tickRunnable, delayMs);
    }

    private void handleAlarm(long endsAt) {
        if (!markAlarmFired(endsAt)) {
            stopSilentKeepAlive();
            stopSelf();
            return;
        }
        String label = activeLabel;
        cancelTimers();
        stopSilentKeepAlive();
        releaseWakeLock();
        stopForegroundCompat();
        cancelNotification(this, NOTIF_ID_COUNTDOWN);
        postNotificationSafe(this, NOTIF_ID_ALARM, buildAlarmNotification(this, label));
        playAlarmSoundAndVibrate(this);
        activeEndsAt = -1L;
        stopSelf();
    }

    private static boolean markAlarmFired(long endsAt) {
        synchronized (ALARM_LOCK) {
            if (endsAt > 0L && endsAt == lastFiredEndsAt) {
                return false;
            }
            lastFiredEndsAt = endsAt;
            return true;
        }
    }

    public static void startFallbackWithoutFgs(Context context, long endsAt, int totalSeconds, String label) {
        long remainingMs = endsAt - System.currentTimeMillis();
        if (remainingMs <= 0L) {
            showAlarmFromReceiver(context, endsAt, label);
            return;
        }
        ensureChannels(context);
        cancelNotification(context, NOTIF_ID_ALARM);
        int safeTotal = totalSeconds > 0
            ? totalSeconds
            : (int) Math.max(1L, (remainingMs + 999L) / 1000L);
        Notification countdownNotif = buildCountdownNotification(context, endsAt, safeTotal, label);
        postNotificationSafe(context, NOTIF_ID_COUNTDOWN, countdownNotif);
        scheduleBackupAlarm(context, endsAt, label);
    }

    public static void stopAll(Context context) {
        cancelAlarm(context);
        stopAlarmPlayback();
        cancelNotification(context, NOTIF_ID_COUNTDOWN);
        cancelNotification(context, NOTIF_ID_ALARM);
        try {
            context.stopService(new Intent(context, RestTimerService.class));
        } catch (Exception ignored) {
        }
    }

    public static void stopServiceOnly(Context context) {
        cancelNotification(context, NOTIF_ID_COUNTDOWN);
        try {
            context.stopService(new Intent(context, RestTimerService.class));
        } catch (Exception ignored) {
        }
    }

    private static Notification buildCountdownNotification(Context context, long endsAt, int totalSeconds, String label) {
        long remainingMs = Math.max(0L, endsAt - System.currentTimeMillis());
        int remainingSeconds = (int) Math.max(0L, (remainingMs + 999L) / 1000L);
        int safeTotal = Math.max(1, totalSeconds > 0 ? totalSeconds : remainingSeconds);
        int progress = Math.max(0, Math.min(safeTotal, remainingSeconds));

        String title = (label != null && !label.isEmpty())
            ? "⏱ Còn " + formatDuration(remainingSeconds) + " · " + label
            : "⏱ Nghỉ còn " + formatDuration(remainingSeconds);
        String text = "Mục tiêu " + formatDuration(safeTotal) + " · xong lúc " + formatClock(endsAt);

        Intent skipIntent = new Intent(context, RestAlarmReceiver.class);
        skipIntent.setAction(ACTION_SKIP);
        skipIntent.addFlags(Intent.FLAG_RECEIVER_FOREGROUND);
        PendingIntent skipPending = PendingIntent.getBroadcast(
            context,
            REQ_SKIP,
            skipIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_COUNTDOWN)
            .setSmallIcon(R.drawable.ic_stat_barbell)
            .setContentTitle(title)
            .setContentText(text)
            .setProgress(safeTotal, progress, false)
            .setWhen(endsAt)
            .setShowWhen(true)
            .setUsesChronometer(true)
            .setOngoing(true)
            .setAutoCancel(false)
            .setOnlyAlertOnce(true)
            .setDefaults(0)
            .setSound(null)
            .setVibrate(null)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setContentIntent(openAppIntent(context))
            .addAction(0, "Bỏ qua", skipPending);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            builder.setChronometerCountDown(true);
        }
        return builder.build();
    }

    private static Notification buildAlarmNotification(Context context, String label) {
        String body = (label != null && !label.isEmpty())
            ? "Vào set tiếp theo · " + label
            : "Vào set tiếp theo ngay thôi!";

        return new NotificationCompat.Builder(context, CHANNEL_ALARM)
            .setSmallIcon(R.drawable.ic_stat_barbell)
            .setContentTitle("🔔 Hết giờ nghỉ!")
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setDefaults(0)
            .setSound(null)
            .setVibrate(null)
            .setContentIntent(openAppIntent(context))
            .build();
    }

    private static PendingIntent openAppIntent(Context context) {
        Intent launch = new Intent(context, MainActivity.class);
        launch.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            context,
            REQ_OPEN_APP,
            launch,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static void scheduleBackupAlarm(Context context, long endsAt, String label) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = alarmPendingIntent(context, endsAt, label);
        try {
            AlarmManager.AlarmClockInfo info = new AlarmManager.AlarmClockInfo(endsAt, openAppIntent(context));
            am.setAlarmClock(info, pi);
            return;
        } catch (SecurityException ignored) {
            // Fallback bên dưới nếu ROM chặn setAlarmClock.
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (am.canScheduleExactAlarms()) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endsAt, pi);
                } else {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endsAt, pi);
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endsAt, pi);
            } else {
                am.setExact(AlarmManager.RTC_WAKEUP, endsAt, pi);
            }
        } catch (SecurityException ignored) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endsAt, pi);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, endsAt, pi);
            }
        }
    }

    private static PendingIntent alarmPendingIntent(Context context, long endsAt, String label) {
        Intent intent = new Intent(context, RestAlarmReceiver.class);
        intent.setAction(ACTION_ALARM);
        intent.addFlags(Intent.FLAG_RECEIVER_FOREGROUND);
        intent.putExtra(EXTRA_ENDS_AT, endsAt);
        intent.putExtra(EXTRA_LABEL, label);
        return PendingIntent.getBroadcast(
            context,
            REQ_ALARM,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static void cancelAlarm(Context context) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            am.cancel(alarmPendingIntent(context, 0L, ""));
        }
    }

    private void cancelTimers() {
        if (alarmRunnable != null) {
            handler.removeCallbacks(alarmRunnable);
            alarmRunnable = null;
        }
        if (tickRunnable != null) {
            handler.removeCallbacks(tickRunnable);
            tickRunnable = null;
        }
        cancelAlarm(this);
    }

    private void acquireWakeLock(long timeoutMs) {
        releaseWakeLock();
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm == null) return;
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "sotapgym:rest_timer");
        wakeLock.setReferenceCounted(false);
        wakeLock.acquire(Math.max(1000L, Math.min(timeoutMs, 30 * 60 * 1000L)));
    }

    private void releaseWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (RuntimeException ignored) {
            }
        }
        wakeLock = null;
    }

    private void stopForegroundCompat() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
    }

    private static void postNotificationSafe(Context context, int id, Notification notification) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        try {
            nm.notify(id, notification);
        } catch (SecurityException ignored) {
        }
    }

    private static void cancelNotification(Context context, int id) {
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(id);
    }

    private void startSilentKeepAlive() {
        stopSilentKeepAlive();
        try {
            int sampleRate = 8000;
            byte[] silence = new byte[sampleRate * 2];
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build();
            AudioFormat format = new AudioFormat.Builder()
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setSampleRate(sampleRate)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                .build();
            AudioTrack track = new AudioTrack.Builder()
                .setAudioAttributes(attrs)
                .setAudioFormat(format)
                .setBufferSizeInBytes(silence.length)
                .setTransferMode(AudioTrack.MODE_STATIC)
                .build();
            track.write(silence, 0, silence.length);
            track.setLoopPoints(0, sampleRate, -1);
            track.setVolume(0f);
            track.play();
            silentKeepAlive = track;
        } catch (Exception ignored) {
            stopSilentKeepAlive();
        }
    }

    private void stopSilentKeepAlive() {
        AudioTrack track = silentKeepAlive;
        silentKeepAlive = null;
        if (track == null) return;
        try {
            if (track.getPlayState() == AudioTrack.PLAYSTATE_PLAYING) {
                track.pause();
                track.flush();
            }
        } catch (RuntimeException ignored) {
        }
        try {
            track.release();
        } catch (RuntimeException ignored) {
        }
    }

    public static void playAlarmSoundAndVibrate(Context context) {
        Context appCtx = context.getApplicationContext();
        stopAlarmPlayback();

        synchronized (ALARM_LOCK) {
            PowerManager pm = (PowerManager) appCtx.getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                alarmWakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "sotapgym:alarm_ring");
                alarmWakeLock.setReferenceCounted(false);
                alarmWakeLock.acquire(6000L);
            }
        }

        AudioAttributes alarmAttrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();

        try {
            AudioManager am = (AudioManager) appCtx.getSystemService(Context.AUDIO_SERVICE);
            if (am != null) {
                activeAudioManager = am;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    AudioFocusRequest req = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                        .setAudioAttributes(alarmAttrs)
                        .setOnAudioFocusChangeListener(focusChange -> {})
                        .build();
                    activeFocusRequest = req;
                    am.requestAudioFocus(req);
                } else {
                    am.requestAudioFocus(null, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
                }
            }
        } catch (Exception ignored) {
        }

        try {
            Vibrator vibrator = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) appCtx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                if (vm != null) vibrator = vm.getDefaultVibrator();
            } else {
                vibrator = (Vibrator) appCtx.getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (vibrator != null && vibrator.hasVibrator()) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    VibrationEffect effect = VibrationEffect.createWaveform(ALARM_VIBRATION_PATTERN, -1);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        VibrationAttributes vAttrs = new VibrationAttributes.Builder()
                            .setUsage(VibrationAttributes.USAGE_ALARM)
                            .build();
                        vibrator.vibrate(effect, vAttrs);
                    } else {
                        vibrator.vibrate(effect, alarmAttrs);
                    }
                } else {
                    vibrator.vibrate(ALARM_VIBRATION_PATTERN, -1, alarmAttrs);
                }
            }
        } catch (Exception ignored) {
        }

        boolean started = false;
        try {
            Uri soundUri = Uri.parse("android.resource://" + appCtx.getPackageName() + "/" + R.raw.rest_alarm);
            MediaPlayer player = new MediaPlayer();
            player.setAudioAttributes(alarmAttrs);
            player.setDataSource(appCtx, soundUri);
            player.setLooping(false);
            player.setOnCompletionListener(mp -> stopAlarmPlayback());
            player.setOnErrorListener((mp, what, extra) -> {
                stopAlarmPlayback();
                return true;
            });
            player.prepare();
            player.start();
            synchronized (ALARM_LOCK) {
                activeAlarmPlayer = player;
            }
            started = true;
        } catch (Exception ignored) {
        }

        if (!started) {
            try {
                Uri fallback = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
                if (fallback == null) {
                    fallback = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
                }
                if (fallback != null) {
                    Ringtone ringtone = RingtoneManager.getRingtone(appCtx, fallback);
                    if (ringtone != null) {
                        ringtone.setAudioAttributes(alarmAttrs);
                        ringtone.play();
                        synchronized (ALARM_LOCK) {
                            activeRingtone = ringtone;
                        }
                    }
                }
            } catch (Exception ignored) {
            }
        }

        alarmReleaseRunnable = RestTimerService::stopAlarmPlayback;
        ALARM_HANDLER.postDelayed(alarmReleaseRunnable, 6000L);
    }

    public static void stopAlarmPlayback() {
        MediaPlayer player;
        Ringtone ringtone;
        AudioManager am;
        AudioFocusRequest focusReq;
        PowerManager.WakeLock wl;
        Runnable releaseCb;

        synchronized (ALARM_LOCK) {
            player = activeAlarmPlayer;
            activeAlarmPlayer = null;
            ringtone = activeRingtone;
            activeRingtone = null;
            am = activeAudioManager;
            activeAudioManager = null;
            focusReq = activeFocusRequest;
            activeFocusRequest = null;
            wl = alarmWakeLock;
            alarmWakeLock = null;
            releaseCb = alarmReleaseRunnable;
            alarmReleaseRunnable = null;
        }

        if (releaseCb != null) {
            ALARM_HANDLER.removeCallbacks(releaseCb);
        }
        if (player != null) {
            try {
                if (player.isPlaying()) player.stop();
            } catch (IllegalStateException ignored) {
            }
            try {
                player.release();
            } catch (RuntimeException ignored) {
            }
        }
        if (ringtone != null) {
            try {
                if (ringtone.isPlaying()) ringtone.stop();
            } catch (RuntimeException ignored) {
            }
        }
        if (am != null) {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && focusReq != null) {
                    am.abandonAudioFocusRequest(focusReq);
                } else {
                    am.abandonAudioFocus(null);
                }
            } catch (RuntimeException ignored) {
            }
        }
        if (wl != null && wl.isHeld()) {
            try {
                wl.release();
            } catch (RuntimeException ignored) {
            }
        }
    }

    public static void ensureAlarmChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        nm.deleteNotificationChannel(LEGACY_CHANNEL_ALARM);
        NotificationChannel alarm = new NotificationChannel(
            CHANNEL_ALARM,
            "Chuông hết giờ nghỉ",
            NotificationManager.IMPORTANCE_HIGH
        );
        alarm.setDescription("Hiện cảnh báo khi hết thời gian nghỉ giữa hiệp (chuông & rung phát trực tiếp)");
        alarm.setSound(null, null);
        alarm.enableVibration(false);
        alarm.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(alarm);
    }

    public static void ensureChannels(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        nm.deleteNotificationChannel(LEGACY_CHANNEL_COUNTDOWN);

        NotificationChannel countdown = new NotificationChannel(
            CHANNEL_COUNTDOWN,
            "Đồng hồ nghỉ đang đếm",
            NotificationManager.IMPORTANCE_DEFAULT
        );
        countdown.setDescription("Hiện thời gian nghỉ đếm ngược từng giây trên màn hình khóa");
        countdown.setShowBadge(false);
        countdown.setSound(null, null);
        countdown.enableVibration(false);
        countdown.enableLights(false);
        countdown.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(countdown);

        ensureAlarmChannel(context);
    }

    public static void showAlarmFromReceiver(Context context, long endsAt, String label) {
        if (!markAlarmFired(endsAt)) return;
        ensureAlarmChannel(context);
        cancelNotification(context, NOTIF_ID_COUNTDOWN);
        postNotificationSafe(context, NOTIF_ID_ALARM, buildAlarmNotification(context, label));
        playAlarmSoundAndVibrate(context);
    }

    private static String formatDuration(int totalSeconds) {
        int s = Math.max(0, totalSeconds);
        return String.format(Locale.US, "%d:%02d", s / 60, s % 60);
    }

    private static String formatClock(long ms) {
        return new SimpleDateFormat("HH:mm:ss", Locale.getDefault()).format(new Date(ms));
    }

    @Override
    public void onDestroy() {
        cancelTimers();
        stopSilentKeepAlive();
        stopForegroundCompat();
        releaseWakeLock();
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
