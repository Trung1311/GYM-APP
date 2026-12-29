package com.sotapgym.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class RestAlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String label = intent.getStringExtra(RestTimerService.EXTRA_LABEL);
        RestTimerService.showAlarmFromReceiver(context, label == null ? "" : label);
        context.stopService(new Intent(context, RestTimerService.class));
    }
}
