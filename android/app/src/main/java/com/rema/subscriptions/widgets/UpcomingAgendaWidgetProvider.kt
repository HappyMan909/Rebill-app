package com.rema.subscriptions.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import com.rema.subscriptions.R

/**
 * Widget 3: Upcoming Agenda & Timeline (4x2 Medium — الأجندة القادمة)
 * Split Bento layout: current month total & active/upcoming count on one side,
 * and the next 3 upcoming bills with vertical accent bars, prices & countdown pills on the other.
 */
class UpcomingAgendaWidgetProvider : AppWidgetProvider() {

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
            val layoutId = if (data.isRtl) R.layout.widget_upcoming_agenda_rtl else R.layout.widget_upcoming_agenda_ltr
            val views = RemoteViews(context.packageName, layoutId)
            val pal = data.palette

            WidgetUiHelper.applyCardChrome(views, data)

            // Summary Side
            views.setInt(R.id.ua_header_dot, "setColorFilter", pal.blue)
            views.setTextViewText(R.id.ua_month_label, data.monthYearLabel)
            views.setTextColor(R.id.ua_month_label, pal.textSecondary)

            views.setTextViewText(R.id.ua_big_total, data.totalMonthCompactNumber)
            views.setTextColor(R.id.ua_big_total, pal.textPrimary)

            views.setTextViewText(R.id.ua_bills_summary, data.upcomingBillsSummary)
            views.setTextColor(R.id.ua_bills_summary, pal.textSecondary)

            // Hairline vertical divider
            views.setInt(R.id.ua_vertical_divider, "setColorFilter", pal.border)

            // Upcoming Timeline Rows (up to 3)
            if (data.upcoming.isEmpty()) {
                views.setViewVisibility(R.id.ua_empty_text, View.VISIBLE)
                views.setTextViewText(R.id.ua_empty_text, data.noUpcomingText)
                views.setTextColor(R.id.ua_empty_text, pal.textSecondary)
                views.setViewVisibility(R.id.ua_row_1, View.GONE)
                views.setViewVisibility(R.id.ua_row_2, View.GONE)
                views.setViewVisibility(R.id.ua_row_3, View.GONE)
            } else {
                views.setViewVisibility(R.id.ua_empty_text, View.GONE)
                bindAgendaRow(
                    views, data.upcoming.getOrNull(0), pal,
                    R.id.ua_row_1, R.id.ua_r1_bar, R.id.ua_r1_name,
                    R.id.ua_r1_amount, R.id.ua_r1_pill_bg, R.id.ua_r1_pill_txt
                )
                bindAgendaRow(
                    views, data.upcoming.getOrNull(1), pal,
                    R.id.ua_row_2, R.id.ua_r2_bar, R.id.ua_r2_name,
                    R.id.ua_r2_amount, R.id.ua_r2_pill_bg, R.id.ua_r2_pill_txt
                )
                bindAgendaRow(
                    views, data.upcoming.getOrNull(2), pal,
                    R.id.ua_row_3, R.id.ua_r3_bar, R.id.ua_r3_name,
                    R.id.ua_r3_amount, R.id.ua_r3_pill_bg, R.id.ua_r3_pill_txt
                )
            }

            val openIntent = WidgetUiHelper.createDeepLinkPendingIntent(context, "rema://home", 103)
            views.setOnClickPendingIntent(R.id.widget_root_click, openIntent)

            manager.updateAppWidget(appWidgetId, views)
        }

        private fun bindAgendaRow(
            views: RemoteViews,
            row: WidgetRowData?,
            pal: WidgetPaletteData,
            rowId: Int,
            barId: Int,
            nameId: Int,
            amountId: Int,
            pillBgId: Int,
            pillTxtId: Int
        ) {
            if (row == null) {
                views.setViewVisibility(rowId, View.GONE)
                return
            }
            views.setViewVisibility(rowId, View.VISIBLE)
            val urgency = WidgetUiHelper.resolveUrgency(row.accentKey, pal)

            views.setInt(barId, "setColorFilter", urgency.bar)
            views.setTextViewText(nameId, row.name)
            views.setTextColor(nameId, pal.textPrimary)

            views.setTextViewText(amountId, row.amountFormatted)
            views.setTextColor(amountId, pal.textSecondary)

            views.setInt(pillBgId, "setColorFilter", urgency.tint)
            views.setTextViewText(pillTxtId, row.countdownLabel)
            views.setTextColor(pillTxtId, urgency.fg)
        }
    }
}
