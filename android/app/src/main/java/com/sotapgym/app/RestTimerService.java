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
    private static final String CHANNEL_ALARM = "gym_rest_alarm_v1";
    private static final int NOTIF_ID_COUNTDOWN = 1001;
    private static final int NOTIF_ID_ALARM = 1002;
    private static final int REQ_OPEN_APP = 100;
    private static final int REQ_SKIP = 101;
    private static final int REQ_ALARM = 2001;

    private static final Object ALARM_LOCK = new Object();
    private static volatile long lastFiredEndsAt = -1L;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable alarmRunnable;
    private Runnable tickRunnable;
    private PowerManager.WakeLock wakeLock;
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
            releaseWakeLock();
            stopForegroundCompat();
            cancelNotification(this, NOTIF_ID_COUNTDOWN);
            activeEndsAt = -1L;
            RestTimerPlugin.notifySkipped();
            stopSelf();
        } else if (ACTION_STOP.equals(action)) {
            cancelTimers();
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
        cancelNotification(this, NOTIF_ID_ALARM);
        ensureChannels(this);

        activeEndsAt = endsAt;
        activeTotalSeconds = totalSeconds > 0
            ? totalSeconds
            : (int) Math.max(1L, (remainingMs + 999L) / 1000L);
        activeLabel = label;

        Notification countdownNotif = buildCountdownNotification(this, activeEndsAt, activeTotalSeconds, activeLabel);
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(NOTIF_ID_COUNTDOWN, countdownNotif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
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
            stopSelf();
            return;
        }
        String label = activeLabel;
        cancelTimers();
        releaseWakeLock();
        stopForegroundCompat();
        cancelNotification(this, NOTIF_ID_COUNTDOWN);
        postNotificationSafe(this, NOTIF_ID_ALARM, buildAlarmNotification(this, label));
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
        Uri soundUri = Uri.parse("android.resource://" + context.getPackageName() + "/" + R.raw.rest_alarm);

        return new NotificationCompat.Builder(context, CHANNEL_ALARM)
            .setSmallIcon(R.drawable.ic_stat_barbell)
            .setContentTitle("🔔 Hết giờ nghỉ!")
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setSound(soundUri)
            .setVibrate(new long[]{0, 300, 120, 300, 120, 400})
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
