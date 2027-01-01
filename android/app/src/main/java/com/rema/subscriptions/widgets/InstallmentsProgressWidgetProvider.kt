package com.rema.subscriptions.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import com.rema.subscriptions.R

/**
 * Widget 5: Installments & Progress Bars (4x2 Medium — الأقساط النشطة)
 * Tracks active installments and prepaid plans (e.g., Tabby, Tamara) with
 * service icons, horizontal progress bars, and remaining balance/percentage.
 */
class InstallmentsProgressWidgetProvider : AppWidgetProvider() {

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
            val layoutId = if (data.isRtl) R.layout.widget_installments_progress_rtl else R.layout.widget_installments_progress_ltr
            val views = RemoteViews(context.packageName, layoutId)
            val pal = data.palette

            WidgetUiHelper.applyCardChrome(views, data)

            // Header
            views.setInt(R.id.ip_header_dot, "setColorFilter", pal.lavender)
            views.setTextViewText(R.id.ip_header_title, data.installmentsTitle)
            views.setTextColor(R.id.ip_header_title, pal.textSecondary)

            views.setTextViewText(
                R.id.ip_total_remaining,
                if (data.installments.isEmpty()) "" else data.installmentsRemainingLabel
            )
            views.setTextColor(R.id.ip_total_remaining, pal.textSecondary)

            if (data.installments.isEmpty()) {
                views.setViewVisibility(R.id.ip_empty_text, View.VISIBLE)
                views.setTextViewText(R.id.ip_empty_text, data.noInstallmentsText)
                views.setTextColor(R.id.ip_empty_text, pal.textSecondary)
                views.setViewVisibility(R.id.ip_row_1, View.GONE)
                views.setViewVisibility(R.id.ip_row_2, View.GONE)
                views.setViewVisibility(R.id.ip_row_3, View.GONE)
            } else {
                views.setViewVisibility(R.id.ip_empty_text, View.GONE)
                bindInstallmentRow(
                    context, views, data.installments.getOrNull(0), data,
                    R.id.ip_row_1, R.id.ip_r1_icon_bg, R.id.ip_r1_icon_img,
                    R.id.ip_r1_icon_txt, R.id.ip_r1_name, R.id.ip_r1_bar, R.id.ip_r1_meta
                )
                bindInstallmentRow(
                    context, views, data.installments.getOrNull(1), data,
                    R.id.ip_row_2, R.id.ip_r2_icon_bg, R.id.ip_r2_icon_img,
                    R.id.ip_r2_icon_txt, R.id.ip_r2_name, R.id.ip_r2_bar, R.id.ip_r2_meta
                )
                bindInstallmentRow(
                    context, views, data.installments.getOrNull(2), data,
                    R.id.ip_row_3, R.id.ip_r3_icon_bg, R.id.ip_r3_icon_img,
                    R.id.ip_r3_icon_txt, R.id.ip_r3_name, R.id.ip_r3_bar, R.id.ip_r3_meta
                )
            }

            val openIntent = WidgetUiHelper.createDeepLinkPendingIntent(context, "rema://insights", 105)
            views.setOnClickPendingIntent(R.id.widget_root_click, openIntent)

            manager.updateAppWidget(appWidgetId, views)
        }

        private fun bindInstallmentRow(
            context: Context,
            views: RemoteViews,
            plan: WidgetInstallmentData?,
            data: WidgetSnapshotData,
            rowId: Int,
            iconBgId: Int,
            iconImgId: Int,
            iconTxtId: Int,
            nameId: Int,
            barId: Int,
            metaId: Int
        ) {
            if (plan == null) {
                views.setViewVisibility(rowId, View.GONE)
                return
            }
            val pal = data.palette
            views.setViewVisibility(rowId, View.VISIBLE)

            val logoBmp = WidgetUiHelper.loadBrandBitmap(context, plan.brandLogoAsset, 56)
            if (logoBmp != null) {
                views.setInt(iconBgId, "setColorFilter", pal.cardSurface)
                views.setImageViewBitmap(iconImgId, logoBmp)
                views.setViewVisibility(iconImgId, View.VISIBLE)
                views.setViewVisibility(iconTxtId, View.GONE)
            } else {
                views.setInt(iconBgId, "setColorFilter", plan.tintColor)
                views.setViewVisibility(iconImgId, View.GONE)
                views.setViewVisibility(iconTxtId, View.VISIBLE)
                views.setTextViewText(
                    iconTxtId,
                    if (plan.customEmoji.isNotEmpty()) plan.customEmoji else plan.shortCode
                )
                views.setTextColor(iconTxtId, plan.fgColor)
            }

            views.setTextViewText(nameId, plan.name)
            views.setTextColor(nameId, pal.textPrimary)

            val barBmp = WidgetUiHelper.renderProgressBitmap(
                widthPx = 220,
                heightPx = 16,
                percent = plan.progressPct,
                trackColor = pal.progressTrack,
                fillColor = plan.barColor,
                isRtl = data.isRtl
            )
            views.setImageViewBitmap(barId, barBmp)

            views.setTextViewText(metaId, plan.metaText)
            views.setTextColor(metaId, pal.textPrimary)
        }
    }
}
