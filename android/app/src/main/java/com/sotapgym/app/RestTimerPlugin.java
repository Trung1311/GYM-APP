package com.sotapgym.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "RestTimer",
    permissions = {
        @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications")
    }
)
public class RestTimerPlugin extends Plugin {
    private static RestTimerPlugin activeInstance;

    @Override
    public void load() {
        super.load();
        activeInstance = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (activeInstance == this) activeInstance = null;
        super.handleOnDestroy();
    }

    public static void notifySkipped() {
        if (activeInstance != null) {
            activeInstance.notifyListeners("skipRest", new JSObject());
        }
    }

    private boolean areNotificationsGranted() {
        boolean runtimeOk = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
            || getPermissionState("notifications") == PermissionState.GRANTED;
        boolean systemOk = NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
        return runtimeOk && systemOk;
    }

    private static Long toLong(Object raw) {
        if (raw == null) return null;
        if (raw instanceof Number) {
            return ((Number) raw).longValue();
        }
        if (raw instanceof String) {
            String s = ((String) raw).trim();
            if (s.isEmpty()) return null;
            try {
                return Long.parseLong(s);
            } catch (NumberFormatException ignored) {
                try {
                    return (long) Double.parseDouble(s);
                } catch (NumberFormatException ignored2) {
                    return null;
                }
            }
        }
        return null;
    }

    private boolean isBatteryUnrestricted() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        if (pm == null) return true;
        return pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
    }

    @PluginMethod
    public void checkPermissions(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", areNotificationsGranted());
        ret.put("batteryUnrestricted", isBatteryUnrestricted());
        call.resolve(ret);
    }

    @PluginMethod
    public void requestPermissions(PluginCall call) {
        if (areNotificationsGranted()) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            ret.put("batteryUnrestricted", isBatteryUnrestricted());
            call.resolve(ret);
            return;
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
            || getPermissionState("notifications") == PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("granted", false);
            ret.put("batteryUnrestricted", isBatteryUnrestricted());
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationsCallback");
    }

    @PluginMethod
    public void requestBatteryExemption(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !isBatteryUnrestricted()) {
            Context context = getContext();
            try {
                Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                intent.setData(Uri.parse("package:" + context.getPackageName()));
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(intent);
            } catch (Exception ignored) {
                try {
                    Intent fallback = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                    fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    context.startActivity(fallback);
                } catch (Exception ignored2) {
                }
            }
        }
        JSObject ret = new JSObject();
        ret.put("batteryUnrestricted", isBatteryUnrestricted());
        call.resolve(ret);
    }

    @PermissionCallback
    private void notificationsCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", areNotificationsGranted());
        ret.put("batteryUnrestricted", isBatteryUnrestricted());
        call.resolve(ret);
    }

    @PluginMethod
    public void start(PluginCall call) {
        Long endsAt = toLong(call.getData().opt("endsAt"));
        if (endsAt == null) {
            call.reject("Missing endsAt");
            return;
        }
        Long totalRaw = toLong(call.getData().opt("totalSeconds"));
        int totalSeconds = totalRaw != null ? totalRaw.intValue() : 0;
        if (totalSeconds <= 0) {
            long leftMs = Math.max(0L, endsAt - System.currentTimeMillis());
            totalSeconds = (int) Math.max(1L, (leftMs + 999L) / 1000L);
        }
        String label = call.getString("label", "");
        String safeLabel = label == null ? "" : label;

        Context context = getContext();
        Intent intent = new Intent(context, RestTimerService.class);
        intent.setAction(RestTimerService.ACTION_START);
        intent.putExtra(RestTimerService.EXTRA_ENDS_AT, endsAt);
        intent.putExtra(RestTimerService.EXTRA_TOTAL_SECONDS, totalSeconds);
        intent.putExtra(RestTimerService.EXTRA_LABEL, safeLabel);
        try {
            ContextCompat.startForegroundService(context, intent);
        } catch (Exception ignored) {
            RestTimerService.startFallbackWithoutFgs(context, endsAt, totalSeconds, safeLabel);
        }
        JSObject ret = new JSObject();
        ret.put("started", areNotificationsGranted());
        call.resolve(ret);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        RestTimerService.stopAll(getContext());
        call.resolve();
    }
}
