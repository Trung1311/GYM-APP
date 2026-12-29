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
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Foreground service giữ đồng hồ đếm ngược từng giây (Android chronometer countdown)
 * ngay trên thanh thông báo & màn hình khóa, và phát chuông hết giờ ngay cả khi khóa máy.
 */
public class RestTimerService extends Service {
    public static final String ACTION_START = "com.sotapgym.app.REST_START";
    public static final String ACTION_STOP = "com.sotapgym.app.REST_STOP";
    public static final String ACTION_SKIP = "com.sotapgym.app.REST_SKIP";
    public static final String ACTION_ALARM = "com.sotapgym.app.REST_ALARM";

    public static final String EXTRA_ENDS_AT = "endsAt";
    public static final String EXTRA_TOTAL_SECONDS = "totalSeconds";
    public static final String EXTRA_LABEL = "label";

    private static final String CHANNEL_COUNTDOWN = "gym_rest_countdown";
    private static final String CHANNEL_ALARM = "gym_rest_alarm_v1";
    private static final int NOTIF_ID_COUNTDOWN = 1001;
    private static final int NOTIF_ID_ALARM = 1002;
    private static final int REQ_ALARM = 2001;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable alarmRunnable;
    private PowerManager.WakeLock wakeLock;
    private long activeEndsAt = -1L;
    private long lastFiredEndsAt = -1L;
    private String activeLabel = "";

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannels();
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
            releaseWakeLock();
            stopForegroundCompat();
            cancelNotification(NOTIF_ID_COUNTDOWN);
            activeEndsAt = -1L;
            RestTimerPlugin.notifySkipped();
            stopSelf();
        } else if (ACTION_STOP.equals(action)) {
            cancelTimers();
            releaseWakeLock();
            stopForegroundCompat();
            cancelNotification(NOTIF_ID_COUNTDOWN);
            cancelNotification(NOTIF_ID_ALARM);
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
        cancelNotification(NOTIF_ID_ALARM);
        activeEndsAt = endsAt;
        activeLabel = label;
        lastFiredEndsAt = -1L;

        Notification countdownNotif = buildCountdownNotification(endsAt, totalSeconds, label);
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(NOTIF_ID_COUNTDOWN, countdownNotif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(NOTIF_ID_COUNTDOWN, countdownNotif);
        }

        acquireWakeLock(remainingMs + 5000L);
        alarmRunnable = () -> handleAlarm(endsAt);
        handler.postDelayed(alarmRunnable, remainingMs);
        scheduleBackupAlarm(endsAt, label);
    }

    private void handleAlarm(long endsAt) {
        if (endsAt > 0 && endsAt == lastFiredEndsAt) {
            stopSelf();
            return;
        }
        lastFiredEndsAt = endsAt;
        cancelTimers();
        releaseWakeLock();
        stopForegroundCompat();
        cancelNotification(NOTIF_ID_COUNTDOWN);

        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.notify(NOTIF_ID_ALARM, buildAlarmNotification(activeLabel));
        }
        activeEndsAt = -1L;
        stopSelf();
    }

    private Notification buildCountdownNotification(long endsAt, int totalSeconds, String label) {
        String title = (label != null && !label.isEmpty())
            ? "Đang nghỉ · " + label
            : "Đang nghỉ giữa hiệp";
        String text = "Mục tiêu " + formatDuration(totalSeconds) + " · xong lúc " + formatClock(endsAt);

        Intent skipIntent = new Intent(this, RestTimerService.class);
        skipIntent.setAction(ACTION_SKIP);
        PendingIntent skipPending = PendingIntent.getService(
            this,
            101,
            skipIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_COUNTDOWN)
            .setSmallIcon(R.drawable.ic_stat_barbell)
            .setContentTitle(title)
            .setContentText(text)
            .setWhen(endsAt)
            .setShowWhen(true)
            .setUsesChronometer(true)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(openAppIntent())
            .addAction(0, "Bỏ qua", skipPending);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            builder.setChronometerCountDown(true);
        }
        return builder.build();
    }

    private Notification buildAlarmNotification(String label) {
        String body = (label != null && !label.isEmpty())
            ? "Vào set tiếp theo · " + label
            : "Vào set tiếp theo ngay thôi!";
        Uri soundUri = Uri.parse("android.resource://" + getPackageName() + "/" + R.raw.rest_alarm);

        return new NotificationCompat.Builder(this, CHANNEL_ALARM)
            .setSmallIcon(R.drawable.ic_stat_barbell)
            .setContentTitle("🔔 Hết giờ nghỉ!")
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setSound(soundUri)
            .setVibrate(new long[]{0, 300, 120, 300, 120, 400})
            .setContentIntent(openAppIntent())
            .build();
    }

    private PendingIntent openAppIntent() {
        Intent launch = new Intent(this, MainActivity.class);
        launch.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            this,
            100,
            launch,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private void scheduleBackupAlarm(long endsAt, String label) {
        AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = alarmPendingIntent(endsAt, label);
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
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endsAt, pi);
        }
    }

    private PendingIntent alarmPendingIntent(long endsAt, String label) {
        Intent intent = new Intent(this, RestAlarmReceiver.class);
        intent.setAction(ACTION_ALARM);
        intent.putExtra(EXTRA_ENDS_AT, endsAt);
        intent.putExtra(EXTRA_LABEL, label);
        return PendingIntent.getBroadcast(
            this,
            REQ_ALARM,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private void cancelTimers() {
        if (alarmRunnable != null) {
            handler.removeCallbacks(alarmRunnable);
            alarmRunnable = null;
        }
        AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            am.cancel(alarmPendingIntent(activeEndsAt, activeLabel));
        }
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

    private void cancelNotification(int id) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(id);
    }

    public static void ensureAlarmChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        Uri soundUri = Uri.parse("android.resource://" + context.getPackageName() + "/" + R.raw.rest_alarm);
        AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        NotificationChannel alarm = new NotificationChannel(
            CHANNEL_ALARM,
            "Chuông hết giờ nghỉ",
            NotificationManager.IMPORTANCE_HIGH
        );
        alarm.setDescription("Đổ chuông và rung khi hết thời gian nghỉ giữa hiệp");
        alarm.setSound(soundUri, attrs);
        alarm.enableVibration(true);
        alarm.setVibrationPattern(new long[]{0, 300, 120, 300, 120, 400});
        alarm.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(alarm);
    }

    public static void showAlarmFromReceiver(Context context, String label) {
        ensureAlarmChannel(context);
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        nm.cancel(NOTIF_ID_COUNTDOWN);
        String body = (label != null && !label.isEmpty())
            ? "Vào set tiếp theo · " + label
            : "Vào set tiếp theo ngay thôi!";
        Uri soundUri = Uri.parse("android.resource://" + context.getPackageName() + "/" + R.raw.rest_alarm);
        Intent launch = new Intent(context, MainActivity.class);
        launch.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openApp = PendingIntent.getActivity(
            context,
            100,
            launch,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        Notification notif = new NotificationCompat.Builder(context, CHANNEL_ALARM)
            .setSmallIcon(R.drawable.ic_stat_barbell)
            .setContentTitle("🔔 Hết giờ nghỉ!")
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setSound(soundUri)
            .setVibrate(new long[]{0, 300, 120, 300, 120, 400})
            .setContentIntent(openApp)
            .build();
        nm.notify(NOTIF_ID_ALARM, notif);
    }

    private void ensureChannels() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        NotificationChannel countdown = new NotificationChannel(
            CHANNEL_COUNTDOWN,
            "Đồng hồ nghỉ đang đếm",
            NotificationManager.IMPORTANCE_LOW
        );
        countdown.setDescription("Hiện thời gian nghỉ đếm ngược từng giây trên màn hình khóa");
        countdown.setShowBadge(false);
        countdown.setSound(null, null);
        countdown.enableVibration(false);
        countdown.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(countdown);

        ensureAlarmChannel(this);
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
        releaseWakeLock();
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
