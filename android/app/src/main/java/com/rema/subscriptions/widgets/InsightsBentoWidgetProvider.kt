package com.rema.subscriptions.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.widget.RemoteViews
import com.rema.subscriptions.R

/**
 * Widget 4: Insights Bento Widget (4x2 — التحليل السريع)
 */
class InsightsBentoWidgetProvider : AppWidgetProvider() {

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
            val layoutId = if (data.isRtl) R.layout.widget_insights_rtl else R.layout.widget_insights_ltr
            val views = RemoteViews(context.packageName, layoutId)

            WidgetUiHelper.applyCardChrome(views, data)

            // Header
            views.setTextViewText(R.id.ins_header_title, data.insightsTitle)
            views.setTextColor(R.id.ins_header_title, data.palette.textPrimary)

            views.setInt(R.id.ins_active_pill_bg, "setColorFilter", data.palette.accentBg)
            views.setTextViewText(R.id.ins_active_pill_text, data.activeCountLabel)
            views.setTextColor(R.id.ins_active_pill_text, data.palette.accentFg)

            // Left/Start Bento Tile: True Monthly Cost
            views.setInt(R.id.ins_tile_left_bg, "setColorFilter", data.palette.cardSurface)
            views.setTextViewText(R.id.ins_monthly_label, data.trueMonthlyLabel)
            views.setTextColor(R.id.ins_monthly_label, data.palette.textSecondary)
            views.setTextViewText(R.id.ins_monthly_amount, data.trueMonthlyFormatted)
            views.setTextColor(R.id.ins_monthly_amount, data.palette.textPrimary)
            views.setTextViewText(R.id.ins_yearly_sub, data.yearlyShortLabel)
            views.setTextColor(R.id.ins_yearly_sub, data.palette.textSecondary)

            // Right/End Bento Tile: Payments & Installments Progress
            views.setInt(R.id.ins_tile_right_bg, "setColorFilter", data.palette.cardSurface)
            views.setTextViewText(R.id.ins_debt_label, data.paymentsLabel)
            views.setTextColor(R.id.ins_debt_label, data.palette.textSecondary)

            val rightMainVal = if (data.hasDebts) data.debtRemainingFormatted else data.paidOfTotalText
            val rightSubVal = if (data.hasDebts) data.paidPctText else "${data.paidProgressPct}%"
            val rightPct = if (data.hasDebts) data.debtPaidPct else data.paidProgressPct

            views.setTextViewText(R.id.ins_debt_amount, rightMainVal)
            views.setTextColor(R.id.ins_debt_amount, data.palette.textPrimary)
            views.setTextViewText(R.id.ins_debt_pct, rightSubVal)
            views.setTextColor(R.id.ins_debt_pct, data.palette.textSecondary)

            val progressBmp = WidgetUiHelper.renderProgressBitmap(
                widthPx = 240,
                heightPx = 14,
                percent = rightPct,
                trackColor = data.palette.progressTrack,
                fillColor = data.palette.progressFill,
                isRtl = data.isRtl
            )
            views.setImageViewBitmap(R.id.ins_debt_progress_img, progressBmp)

            val openIntent = WidgetUiHelper.createDeepLinkPendingIntent(context, "rema://insights", 104)
            views.setOnClickPendingIntent(R.id.widget_root_click, openIntent)

            manager.updateAppWidget(appWidgetId, views)
        }
    }
}
