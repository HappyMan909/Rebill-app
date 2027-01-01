package com.rema.subscriptions.widgets

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context

object WidgetUpdater {

    private val providerClasses = listOf(
        NextBillCountdownWidgetProvider::class.java,
        MonthlyPulseWidgetProvider::class.java,
        UpcomingAgendaWidgetProvider::class.java,
        CategoriesBreakdownWidgetProvider::class.java,
        InstallmentsProgressWidgetProvider::class.java
    )

    fun countActiveWidgets(context: Context): Int {
        val manager = AppWidgetManager.getInstance(context)
        var total = 0
        for (cls in providerClasses) {
            val ids = manager.getAppWidgetIds(ComponentName(context, cls))
            total += ids.size
        }
        return total
    }

    fun updateAllWidgets(context: Context): Int {
        val manager = AppWidgetManager.getInstance(context)
        var updatedCount = 0

        val nextBillIds = manager.getAppWidgetIds(ComponentName(context, NextBillCountdownWidgetProvider::class.java))
        for (id in nextBillIds) {
            NextBillCountdownWidgetProvider.updateWidget(context, manager, id)
            updatedCount++
        }

        val monthlyPulseIds = manager.getAppWidgetIds(ComponentName(context, MonthlyPulseWidgetProvider::class.java))
        for (id in monthlyPulseIds) {
            MonthlyPulseWidgetProvider.updateWidget(context, manager, id)
            updatedCount++
        }

        val upcomingAgendaIds = manager.getAppWidgetIds(ComponentName(context, UpcomingAgendaWidgetProvider::class.java))
        for (id in upcomingAgendaIds) {
            UpcomingAgendaWidgetProvider.updateWidget(context, manager, id)
            updatedCount++
        }

        val categoriesIds = manager.getAppWidgetIds(ComponentName(context, CategoriesBreakdownWidgetProvider::class.java))
        for (id in categoriesIds) {
            CategoriesBreakdownWidgetProvider.updateWidget(context, manager, id)
            updatedCount++
        }

        val installmentsIds = manager.getAppWidgetIds(ComponentName(context, InstallmentsProgressWidgetProvider::class.java))
        for (id in installmentsIds) {
            InstallmentsProgressWidgetProvider.updateWidget(context, manager, id)
            updatedCount++
        }

        return updatedCount
    }
}
