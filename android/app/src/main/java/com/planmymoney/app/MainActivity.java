package com.planmymoney.app;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.view.View;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @SuppressWarnings("deprecation")
    private int getDisplayBottom() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            return getWindowManager().getMaximumWindowMetrics().getBounds().bottom;
        }
        DisplayMetrics dm = new DisplayMetrics();
        getWindowManager().getDefaultDisplay().getRealMetrics(dm);
        return dm.heightPixels;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(BiometricLockPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(
            this,
            SystemBarStyle.dark(Color.parseColor("#0B120E")),
            SystemBarStyle.dark(Color.parseColor("#0F1913"))
        );

        View root = findViewById(android.R.id.content);
        root.setBackgroundColor(Color.parseColor("#0B120E"));
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, windowInsets) -> {
            Insets sysBars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
            Insets bars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.ime()
            );

            // Some Android/OEM builds resize the window for the IME while still reporting
            // full IME insets. Clamp bottom padding to the actual overlap on screen so
            // the keyboard height is never subtracted twice (which leaves a dark gap).
            int safeBottom = sysBars.bottom;
            if (v.getHeight() > 0) {
                int[] loc = new int[2];
                v.getLocationOnScreen(loc);
                int viewBottomOnScreen = loc[1] + v.getHeight();
                int overlapBottom = Math.max(0, viewBottomOnScreen - (getDisplayBottom() - bars.bottom));
                safeBottom = Math.min(bars.bottom, overlapBottom);
            }

            if (
                v.getPaddingLeft() != bars.left ||
                v.getPaddingTop() != bars.top ||
                v.getPaddingRight() != bars.right ||
                v.getPaddingBottom() != safeBottom
            ) {
                v.setPadding(bars.left, bars.top, bars.right, safeBottom);
            }
            return WindowInsetsCompat.CONSUMED;
        });

        root.addOnLayoutChangeListener((v, left, top, right, bottom, oldLeft, oldTop, oldRight, oldBottom) -> {
            if ((oldBottom - oldTop) != (bottom - top)) {
                ViewCompat.requestApplyInsets(v);
            }
        });
    }
}
