package com.rema.subscriptions.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.view.View
import android.widget.RemoteViews
import com.rema.subscriptions.R

/**
 * Widget 2: Next Up Spotlight Widget (2x2 — الاشتراك القادم)
 */
class NextUpSpotlightWidgetProvider : AppWidgetProvider() {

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
            val layoutId = if (data.isRtl) R.layout.widget_next_up_rtl else R.layout.widget_next_up_ltr
            val views = RemoteViews(context.packageName, layoutId)

            WidgetUiHelper.applyCardChrome(views, data)

            views.setTextViewText(R.id.next_header_label, data.nextUpTitle)
            views.setTextColor(R.id.next_header_label, data.palette.textSecondary)

            val first = data.upcoming.firstOrNull()
            if (first != null) {
                views.setViewVisibility(R.id.next_content_group, View.VISIBLE)
                views.setViewVisibility(R.id.next_empty_text, View.GONE)

                views.setInt(R.id.next_badge_bg, "setColorFilter", first.brandColor)
                views.setTextViewText(R.id.next_badge_text, first.shortCode)
                views.setTextColor(R.id.next_badge_text, first.brandTextColor)

                views.setTextViewText(R.id.next_service_name, first.name)
                views.setTextColor(R.id.next_service_name, data.palette.textPrimary)

                val pillBg = if (first.isOverdue) data.palette.coralBg else data.palette.accentBg
                val pillFg = if (first.isOverdue) data.palette.coralFg else data.palette.accentFg
                views.setInt(R.id.next_countdown_bg, "setColorFilter", pillBg)
                views.setTextViewText(R.id.next_countdown_text, first.countdownLabel)
                views.setTextColor(R.id.next_countdown_text, pillFg)

                views.setTextViewText(R.id.next_amount, first.amountFormatted)
                views.setTextColor(R.id.next_amount, data.palette.textPrimary)

                views.setTextViewText(R.id.next_due_date, first.dueDateFormatted)
                views.setTextColor(R.id.next_due_date, data.palette.textSecondary)
            } else {
                views.setViewVisibility(R.id.next_content_group, View.GONE)
                views.setViewVisibility(R.id.next_empty_text, View.VISIBLE)
                views.setTextViewText(R.id.next_empty_text, data.noUpcomingText)
                views.setTextColor(R.id.next_empty_text, data.palette.textSecondary)
            }

            val openIntent = WidgetUiHelper.createDeepLinkPendingIntent(context, "rema://home", 102)
            views.setOnClickPendingIntent(R.id.widget_root_click, openIntent)

            manager.updateAppWidget(appWidgetId, views)
        }
    }
}
