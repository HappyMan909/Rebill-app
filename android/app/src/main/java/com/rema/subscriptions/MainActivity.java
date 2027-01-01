package com.rema.subscriptions;

import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.rema.subscriptions.widgets.WidgetUpdater;

public class MainActivity extends BridgeActivity {
    private boolean currentIsDark = false;
    private int currentBarColor = Color.parseColor("#F7F7F5");

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AudioBridgePlugin.class);
        registerPlugin(WidgetBridgePlugin.class);
        registerPlugin(BiometricBridgePlugin.class);
        super.onCreate(savedInstanceState);

        int nightMask = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        currentIsDark = (nightMask == Configuration.UI_MODE_NIGHT_YES);
        currentBarColor = Color.parseColor(currentIsDark ? "#111110" : "#F7F7F5");

        // Enforce proper system-bar safe-area insets on Android 15+ (SDK 35 edge-to-edge)
        // so scrolled WebView content NEVER overlaps the status bar clock or battery icons.
        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);

        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (v, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.statusBars() | WindowInsetsCompat.Type.displayCutout()
                );
                Insets navBars = windowInsets.getInsets(WindowInsetsCompat.Type.navigationBars());
                v.setPadding(bars.left, bars.top, bars.right, navBars.bottom);
                return windowInsets;
            });
            ViewCompat.requestApplyInsets(contentView);
        }

        applySystemBarAppearance(currentIsDark, currentIsDark ? "#111110" : "#F7F7F5");
    }

    @Override
    public void onResume() {
        super.onResume();
        applySystemBarAppearance(currentIsDark, String.format("#%06X", (0xFFFFFF & currentBarColor)));
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        try {
            WidgetUpdater.INSTANCE.updateAllWidgets(getApplicationContext());
        } catch (Exception ignored) {
        }
    }

    @SuppressWarnings("deprecation")
    public void applySystemBarAppearance(boolean isDark, String hexColor) {
        currentIsDark = isDark;
        try {
            currentBarColor = Color.parseColor(hexColor);
        } catch (Exception ignored) {
            currentBarColor = Color.parseColor(isDark ? "#111110" : "#F7F7F5");
        }

        runOnUiThread(() -> {
            Window window = getWindow();
            if (window == null) return;

            View decorView = window.getDecorView();
            decorView.setBackgroundColor(currentBarColor);

            View contentView = findViewById(android.R.id.content);
            if (contentView != null) {
                contentView.setBackgroundColor(currentBarColor);
            }

            try {
                window.setStatusBarColor(currentBarColor);
                window.setNavigationBarColor(currentBarColor);
            } catch (Exception ignored) {
            }

            WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(window, decorView);
            if (controller != null) {
                // Light mode => dark status bar icons (true). Dark mode => light icons (false).
                controller.setAppearanceLightStatusBars(!isDark);
                controller.setAppearanceLightNavigationBars(!isDark);
            }
        });
    }
}
