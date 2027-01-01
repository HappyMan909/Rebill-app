package com.rema.subscriptions.widgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import com.rema.subscriptions.R

/**
 * Widget 4: Categories & Spending Breakdown (4x2 Medium — توزيع الفئات)
 * Highlighted Monthly Effective Cost + 6x3 Dot-Matrix visual accent on one side,
 * and top 3-4 categories with circular colored icons, hairline dividers & exact amounts on the other.
 */
class CategoriesBreakdownWidgetProvider : AppWidgetProvider() {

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
            val layoutId = if (data.isRtl) R.layout.widget_categories_breakdown_rtl else R.layout.widget_categories_breakdown_ltr
            val views = RemoteViews(context.packageName, layoutId)
            val pal = data.palette

            WidgetUiHelper.applyCardChrome(views, data)

            // Summary Side: Monthly Effective Cost + Dot Matrix
            views.setTextViewText(R.id.cb_monthly_label, data.monthlyCostShort)
            views.setTextColor(R.id.cb_monthly_label, pal.textSecondary)

            views.setTextViewText(R.id.cb_monthly_value, data.trueMonthlyNumber)
            views.setTextColor(R.id.cb_monthly_value, pal.textPrimary)

            views.setTextViewText(R.id.cb_monthly_unit, data.perMonthUnit)
            views.setTextColor(R.id.cb_monthly_unit, pal.textSecondary)

            val dotBmp = WidgetUiHelper.renderDotMatrixBitmap(
                categories = data.categories,
                trackColor = pal.progressTrack,
                fallbackColors = listOf(pal.mint, pal.amber, pal.coral),
                isRtl = data.isRtl
            )
            views.setImageViewBitmap(R.id.cb_dot_matrix_img, dotBmp)

            // Categories List (up to 4)
            if (data.categories.isEmpty()) {
                views.setViewVisibility(R.id.cb_empty_text, View.VISIBLE)
                views.setTextViewText(R.id.cb_empty_text, data.noCategoriesText)
                views.setTextColor(R.id.cb_empty_text, pal.textSecondary)
                views.setViewVisibility(R.id.cb_row_1, View.GONE)
                views.setViewVisibility(R.id.cb_div_2, View.GONE)
                views.setViewVisibility(R.id.cb_row_2, View.GONE)
                views.setViewVisibility(R.id.cb_div_3, View.GONE)
                views.setViewVisibility(R.id.cb_row_3, View.GONE)
                views.setViewVisibility(R.id.cb_div_4, View.GONE)
                views.setViewVisibility(R.id.cb_row_4, View.GONE)
            } else {
                views.setViewVisibility(R.id.cb_empty_text, View.GONE)
                bindCategoryRow(
                    views, data.categories.getOrNull(0), pal, null,
                    R.id.cb_row_1, R.id.cb_r1_icon_bg, R.id.cb_r1_icon_img,
                    R.id.cb_r1_icon_emoji, R.id.cb_r1_name, R.id.cb_r1_amount
                )
                bindCategoryRow(
                    views, data.categories.getOrNull(1), pal, R.id.cb_div_2,
                    R.id.cb_row_2, R.id.cb_r2_icon_bg, R.id.cb_r2_icon_img,
                    R.id.cb_r2_icon_emoji, R.id.cb_r2_name, R.id.cb_r2_amount
                )
                bindCategoryRow(
                    views, data.categories.getOrNull(2), pal, R.id.cb_div_3,
                    R.id.cb_row_3, R.id.cb_r3_icon_bg, R.id.cb_r3_icon_img,
                    R.id.cb_r3_icon_emoji, R.id.cb_r3_name, R.id.cb_r3_amount
                )
                bindCategoryRow(
                    views, data.categories.getOrNull(3), pal, R.id.cb_div_4,
                    R.id.cb_row_4, R.id.cb_r4_icon_bg, R.id.cb_r4_icon_img,
                    R.id.cb_r4_icon_emoji, R.id.cb_r4_name, R.id.cb_r4_amount
                )
            }

            val openIntent = WidgetUiHelper.createDeepLinkPendingIntent(context, "rema://insights", 104)
            views.setOnClickPendingIntent(R.id.widget_root_click, openIntent)

            manager.updateAppWidget(appWidgetId, views)
        }

        private fun bindCategoryRow(
            views: RemoteViews,
            cat: WidgetCategoryData?,
            pal: WidgetPaletteData,
            dividerId: Int?,
            rowId: Int,
            iconBgId: Int,
            iconImgId: Int,
            iconEmojiId: Int,
            nameId: Int,
            amountId: Int
        ) {
            if (cat == null) {
                views.setViewVisibility(rowId, View.GONE)
                if (dividerId != null) views.setViewVisibility(dividerId, View.GONE)
                return
            }

            if (dividerId != null) {
                views.setViewVisibility(dividerId, View.VISIBLE)
                views.setInt(dividerId, "setColorFilter", pal.divider)
            }
            views.setViewVisibility(rowId, View.VISIBLE)

            views.setInt(iconBgId, "setColorFilter", cat.tintColor)
            if (WidgetUiHelper.isCustomEmojiIcon(cat.icon)) {
                views.setViewVisibility(iconImgId, View.GONE)
                views.setViewVisibility(iconEmojiId, View.VISIBLE)
                views.setTextViewText(iconEmojiId, cat.icon)
            } else {
                views.setViewVisibility(iconEmojiId, View.GONE)
                views.setViewVisibility(iconImgId, View.VISIBLE)
                views.setImageViewResource(iconImgId, WidgetUiHelper.resolveCategoryDrawable(cat.icon))
                views.setInt(iconImgId, "setColorFilter", cat.fgColor)
            }

            views.setTextViewText(nameId, cat.name)
            views.setTextColor(nameId, pal.textPrimary)

            views.setTextViewText(amountId, cat.amountFormatted)
            views.setTextColor(amountId, pal.textPrimary)
        }
    }
}
