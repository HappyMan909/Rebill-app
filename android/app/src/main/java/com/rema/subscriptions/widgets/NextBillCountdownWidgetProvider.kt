package com.rema.subscriptions.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import com.rema.subscriptions.R

/**
 * Widget 1: Next Bill Countdown (2x2 Small — الفاتورة القادمة)
 * Header with micro-dot indicator, service icon/logo, subscription name,
 * prominent countdown pill (e.g., "بعد 3 أيام"), and tabular amount.
 */
class NextBillCountdownWidgetProvider : AppWidgetProvider() {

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
            val layoutId = if (data.isRtl) R.layout.widget_next_bill_rtl else R.layout.widget_next_bill_ltr
            val views = RemoteViews(context.packageName, layoutId)
            val pal = data.palette

            WidgetUiHelper.applyCardChrome(views, data)

            views.setTextViewText(R.id.nb_header_label, data.nextBillTitle)
            views.setTextColor(R.id.nb_header_label, pal.textSecondary)

            val first = data.upcoming.firstOrNull()
            if (first != null) {
                val urgency = WidgetUiHelper.resolveUrgency(first.accentKey, pal)
                views.setInt(R.id.nb_header_dot, "setColorFilter", urgency.bar)

                views.setViewVisibility(R.id.nb_content_group, View.VISIBLE)
                views.setViewVisibility(R.id.nb_empty_text, View.GONE)

                val logoBmp = WidgetUiHelper.loadBrandBitmap(context, first.brandLogoAsset, 72)
                if (logoBmp != null) {
                    views.setInt(R.id.nb_icon_bg, "setColorFilter", pal.cardSurface)
                    views.setImageViewBitmap(R.id.nb_icon_img, logoBmp)
                    views.setViewVisibility(R.id.nb_icon_img, View.VISIBLE)
                    views.setViewVisibility(R.id.nb_icon_text, View.GONE)
                } else {
                    views.setInt(R.id.nb_icon_bg, "setColorFilter", urgency.tint)
                    views.setViewVisibility(R.id.nb_icon_img, View.GONE)
                    views.setViewVisibility(R.id.nb_icon_text, View.VISIBLE)
                    views.setTextViewText(
                        R.id.nb_icon_text,
                        if (first.customEmoji.isNotEmpty()) first.customEmoji else first.shortCode
                    )
                    views.setTextColor(R.id.nb_icon_text, urgency.fg)
                }

                views.setTextViewText(R.id.nb_service_name, first.name)
                views.setTextColor(R.id.nb_service_name, pal.textPrimary)

                views.setTextViewText(R.id.nb_amount, first.amountFormatted)
                views.setTextColor(R.id.nb_amount, pal.textPrimary)

                views.setInt(R.id.nb_countdown_bg, "setColorFilter", urgency.tint)
                views.setTextViewText(R.id.nb_countdown_text, first.countdownLabel)
                views.setTextColor(R.id.nb_countdown_text, urgency.fg)
            } else {
                views.setInt(R.id.nb_header_dot, "setColorFilter", pal.mint)
                views.setInt(R.id.nb_icon_bg, "setColorFilter", pal.mintTint)
                views.setViewVisibility(R.id.nb_icon_img, View.GONE)
                views.setViewVisibility(R.id.nb_icon_text, View.VISIBLE)
                views.setTextViewText(R.id.nb_icon_text, "✓")
                views.setTextColor(R.id.nb_icon_text, pal.mintFg)

                views.setViewVisibility(R.id.nb_content_group, View.GONE)
                views.setViewVisibility(R.id.nb_empty_text, View.VISIBLE)
                views.setTextViewText(R.id.nb_empty_text, data.noUpcomingText)
                views.setTextColor(R.id.nb_empty_text, pal.textSecondary)
            }

            val openIntent = WidgetUiHelper.createDeepLinkPendingIntent(context, "rema://home", 101)
            views.setOnClickPendingIntent(R.id.widget_root_click, openIntent)

            manager.updateAppWidget(appWidgetId, views)
        }
    }
}
