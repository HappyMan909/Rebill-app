package com.rema.subscriptions.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews
import com.rema.subscriptions.R

/**
 * Widget 1: Remaining Compact Widget (2x1 — المتبقي هذا الشهر)
 */
class RemainingCompactWidgetProvider : AppWidgetProvider() {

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
            val layoutId = if (data.isRtl) R.layout.widget_remaining_rtl else R.layout.widget_remaining_ltr
            val views = RemoteViews(context.packageName, layoutId)

            WidgetUiHelper.applyCardChrome(views, data)

            views.setTextViewText(R.id.rem_label, data.remainingTitle)
            views.setTextColor(R.id.rem_label, data.palette.textSecondary)

            views.setTextViewText(R.id.rem_amount, data.remainingFormatted)
            views.setTextColor(R.id.rem_amount, data.palette.textPrimary)

            views.setTextViewText(R.id.rem_pill_text, data.paidOfTotalText)
            views.setTextColor(R.id.rem_pill_text, data.palette.accentFg)
            views.setInt(R.id.rem_pill_bg, "setColorFilter", data.palette.accentBg)

            val progressBmp = WidgetUiHelper.renderProgressBitmap(
                widthPx = 320,
                heightPx = 14,
                percent = data.paidProgressPct,
                trackColor = data.palette.progressTrack,
                fillColor = data.palette.progressFill,
                isRtl = data.isRtl
            )
            views.setImageViewBitmap(R.id.rem_progress_img, progressBmp)

            val openIntent = WidgetUiHelper.createDeepLinkPendingIntent(context, "rema://home", 101)
            views.setOnClickPendingIntent(R.id.widget_root_click, openIntent)

            manager.updateAppWidget(appWidgetId, views)
        }
    }
}
