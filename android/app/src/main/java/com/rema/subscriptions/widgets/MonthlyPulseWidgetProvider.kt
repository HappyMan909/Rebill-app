package com.rema.subscriptions.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle
import android.widget.RemoteViews
import com.rema.subscriptions.R

/**
 * Widget 2: Monthly Pulse / Spend Meter (2x2 Small — نبض الشهر)
 * Bold monthly total cost, paid vs. remaining summary, and clean mint progress meter.
 */
class MonthlyPulseWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            updateWidget(context, appWidgetManager, appWidgetId)
        }
    }

    override fun onAppWidgetOptionsChanged(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: Bundle
    ) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions)
        updateWidget(context, appWidgetManager, appWidgetId)
    }

    companion object {
        fun updateWidget(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
            val data = WidgetDataStore.loadSnapshot(context)
            val layoutId = if (data.isRtl) R.layout.widget_monthly_pulse_rtl else R.layout.widget_monthly_pulse_ltr
            val views = RemoteViews(context.packageName, layoutId)
            val pal = data.palette

            WidgetUiHelper.applyCardChrome(views, data)

            views.setInt(R.id.mp_header_dot, "setColorFilter", pal.mint)
            views.setTextViewText(R.id.mp_header_label, data.monthlyPulseTitle)
            views.setTextColor(R.id.mp_header_label, pal.textSecondary)

            views.setTextViewText(R.id.mp_paid_pct, data.paidPctBadge)
            views.setTextColor(R.id.mp_paid_pct, pal.mintFg)

            views.setTextViewText(R.id.mp_total_amount, data.totalMonthFormatted)
            views.setTextColor(R.id.mp_total_amount, pal.textPrimary)

            views.setTextViewText(R.id.mp_remaining_sub, data.remainingSummaryText)
            views.setTextColor(R.id.mp_remaining_sub, pal.textSecondary)

            val progressBmp = WidgetUiHelper.renderProgressBitmap(
                widthPx = 320,
                heightPx = 18,
                percent = data.paidProgressPct,
                trackColor = pal.progressTrack,
                fillColor = pal.mint,
                isRtl = data.isRtl
            )
            views.setImageViewBitmap(R.id.mp_progress_img, progressBmp)

            val openIntent = WidgetUiHelper.createDeepLinkPendingIntent(context, "rema://home", 102)
            views.setOnClickPendingIntent(R.id.widget_root_click, openIntent)

            manager.updateAppWidget(appWidgetId, views)
        }
    }
}
