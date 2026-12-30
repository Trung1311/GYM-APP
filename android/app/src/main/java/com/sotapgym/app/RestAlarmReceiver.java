package com.sotapgym.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class RestAlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        if (RestTimerService.ACTION_SKIP.equals(action)) {
            RestTimerService.stopAll(context);
            RestTimerPlugin.notifySkipped();
            return;
        }
        if (RestTimerService.ACTION_ALARM.equals(action)) {
            long endsAt = intent.getLongExtra(RestTimerService.EXTRA_ENDS_AT, 0L);
            String label = intent.getStringExtra(RestTimerService.EXTRA_LABEL);
            RestTimerService.showAlarmFromReceiver(context, endsAt, label == null ? "" : label);
            RestTimerService.stopServiceOnly(context);
        }
    }
}
