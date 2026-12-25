package com.rema.subscriptions.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.view.View
import android.widget.RemoteViews
import com.rema.subscriptions.R

/**
 * Widget 3: Upcoming List Widget (4x2 — القادمة قريباً)
 */
class UpcomingListWidgetProvider : AppWidgetProvider() {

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
            val layoutId = if (data.isRtl) R.layout.widget_upcoming_rtl else R.layout.widget_upcoming_ltr
            val views = RemoteViews(context.packageName, layoutId)

            WidgetUiHelper.applyCardChrome(views, data)

            views.setTextViewText(R.id.up_header_title, data.upcomingTitle)
            views.setTextColor(R.id.up_header_title, data.palette.textPrimary)

            views.setInt(R.id.up_total_pill_bg, "setColorFilter", data.palette.accentBg)
            views.setTextViewText(R.id.up_total_pill_text, data.remainingFormatted)
            views.setTextColor(R.id.up_total_pill_text, data.palette.accentFg)

            if (data.upcoming.isEmpty()) {
                views.setViewVisibility(R.id.up_empty_text, View.VISIBLE)
                views.setTextViewText(R.id.up_empty_text, data.noUpcomingText)
                views.setTextColor(R.id.up_empty_text, data.palette.textSecondary)
                views.setViewVisibility(R.id.up_row_1, View.GONE)
                views.setViewVisibility(R.id.up_row_2, View.GONE)
                views.setViewVisibility(R.id.up_row_3, View.GONE)
                views.setViewVisibility(R.id.up_row_4, View.GONE)
            } else {
                views.setViewVisibility(R.id.up_empty_text, View.GONE)
                WidgetUiHelper.bindRenewalRow(
                    views, data.upcoming.getOrNull(0), data,
                    R.id.up_row_1, R.id.up_r1_badge_bg, R.id.up_r1_badge_txt,
                    R.id.up_r1_name, R.id.up_r1_sub, R.id.up_r1_amount
                )
                WidgetUiHelper.bindRenewalRow(
                    views, data.upcoming.getOrNull(1), data,
                    R.id.up_row_2, R.id.up_r2_badge_bg, R.id.up_r2_badge_txt,
                    R.id.up_r2_name, R.id.up_r2_sub, R.id.up_r2_amount
                )
                WidgetUiHelper.bindRenewalRow(
                    views, data.upcoming.getOrNull(2), data,
                    R.id.up_row_3, R.id.up_r3_badge_bg, R.id.up_r3_badge_txt,
                    R.id.up_r3_name, R.id.up_r3_sub, R.id.up_r3_amount
                )
                WidgetUiHelper.bindRenewalRow(
                    views, data.upcoming.getOrNull(3), data,
                    R.id.up_row_4, R.id.up_r4_badge_bg, R.id.up_r4_badge_txt,
                    R.id.up_r4_name, R.id.up_r4_sub, R.id.up_r4_amount
                )
            }

            val openIntent = WidgetUiHelper.createDeepLinkPendingIntent(context, "rema://home", 103)
            views.setOnClickPendingIntent(R.id.widget_root_click, openIntent)

            manager.updateAppWidget(appWidgetId, views)
        }
    }
}
