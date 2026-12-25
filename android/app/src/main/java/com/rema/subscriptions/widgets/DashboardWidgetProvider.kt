package com.rema.subscriptions.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.view.View
import android.widget.RemoteViews
import com.rema.subscriptions.R

/**
 * Widget 5: All-in-One Dashboard Widget (4x3 — اللوحة الشاملة)
 */
class DashboardWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            updateWidget(context, appWidgetManager, appWidgetId)
        }
    }

    companion object {
        fun updateWidget(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
            val data = WidgetDataStore.loadSnapshot(context)
            val layoutId = if (data.isRtl) R.layout.widget_dashboard_rtl else R.layout.widget_dashboard_ltr
            val views = RemoteViews(context.packageName, layoutId)

            WidgetUiHelper.applyCardChrome(views, data)

            // Top Summary
            views.setTextViewText(R.id.dash_remaining_label, data.remainingTitle)
            views.setTextColor(R.id.dash_remaining_label, data.palette.textSecondary)

            views.setTextViewText(R.id.dash_remaining_amount, data.remainingFormatted)
            views.setTextColor(R.id.dash_remaining_amount, data.palette.textPrimary)

            views.setInt(R.id.dash_paid_pill_bg, "setColorFilter", data.palette.accentBg)
            views.setTextViewText(R.id.dash_paid_pill_text, data.paidOfTotalText)
            views.setTextColor(R.id.dash_paid_pill_text, data.palette.accentFg)

            // Quick '+' button deep-linking directly to rema://add
            views.setInt(R.id.dash_add_btn_bg, "setColorFilter", data.palette.textPrimary)
            views.setTextColor(R.id.dash_add_btn_text, data.palette.cardBg)
            val addIntent = WidgetUiHelper.createDeepLinkPendingIntent(context, "rema://add", 205)
            views.setOnClickPendingIntent(R.id.dash_add_btn, addIntent)

            // Progress Bar
            val progressBmp = WidgetUiHelper.renderProgressBitmap(
                widthPx = 420,
                heightPx = 14,
                percent = data.paidProgressPct,
                trackColor = data.palette.progressTrack,
                fillColor = data.palette.progressFill,
                isRtl = data.isRtl
            )
            views.setImageViewBitmap(R.id.dash_progress_img, progressBmp)

            // Divider + Upcoming Title
            views.setInt(R.id.dash_divider, "setBackgroundColor", data.palette.border)
            views.setTextViewText(R.id.dash_upcoming_label, data.upcomingTitle)
            views.setTextColor(R.id.dash_upcoming_label, data.palette.textSecondary)

            if (data.upcoming.isEmpty()) {
                views.setViewVisibility(R.id.dash_empty_text, View.VISIBLE)
                views.setTextViewText(R.id.dash_empty_text, data.noUpcomingText)
                views.setTextColor(R.id.dash_empty_text, data.palette.textSecondary)
                views.setViewVisibility(R.id.dash_row_1, View.GONE)
                views.setViewVisibility(R.id.dash_row_2, View.GONE)
                views.setViewVisibility(R.id.dash_row_3, View.GONE)
            } else {
                views.setViewVisibility(R.id.dash_empty_text, View.GONE)
                WidgetUiHelper.bindRenewalRow(
                    views, data.upcoming.getOrNull(0), data,
                    R.id.dash_row_1, R.id.dash_r1_badge_bg, R.id.dash_r1_badge_txt,
                    R.id.dash_r1_name, R.id.dash_r1_sub, R.id.dash_r1_amount
                )
                WidgetUiHelper.bindRenewalRow(
                    views, data.upcoming.getOrNull(1), data,
                    R.id.dash_row_2, R.id.dash_r2_badge_bg, R.id.dash_r2_badge_txt,
                    R.id.dash_r2_name, R.id.dash_r2_sub, R.id.dash_r2_amount
                )
                WidgetUiHelper.bindRenewalRow(
                    views, data.upcoming.getOrNull(2), data,
                    R.id.dash_row_3, R.id.dash_r3_badge_bg, R.id.dash_r3_badge_txt,
                    R.id.dash_r3_name, R.id.dash_r3_sub, R.id.dash_r3_amount
                )
            }

            val openIntent = WidgetUiHelper.createDeepLinkPendingIntent(context, "rema://home", 105)
            views.setOnClickPendingIntent(R.id.widget_root_click, openIntent)

            manager.updateAppWidget(appWidgetId, views)
        }
    }
}
