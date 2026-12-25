package com.rema.subscriptions.widgets

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context

object WidgetUpdater {

    private val providerClasses = listOf(
        RemainingCompactWidgetProvider::class.java,
        NextUpSpotlightWidgetProvider::class.java,
        UpcomingListWidgetProvider::class.java,
        InsightsBentoWidgetProvider::class.java,
        DashboardWidgetProvider::class.java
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

        val remainingIds = manager.getAppWidgetIds(ComponentName(context, RemainingCompactWidgetProvider::class.java))
        for (id in remainingIds) {
            RemainingCompactWidgetProvider.updateWidget(context, manager, id)
            updatedCount++
        }

        val nextUpIds = manager.getAppWidgetIds(ComponentName(context, NextUpSpotlightWidgetProvider::class.java))
        for (id in nextUpIds) {
            NextUpSpotlightWidgetProvider.updateWidget(context, manager, id)
            updatedCount++
        }

        val upcomingIds = manager.getAppWidgetIds(ComponentName(context, UpcomingListWidgetProvider::class.java))
        for (id in upcomingIds) {
            UpcomingListWidgetProvider.updateWidget(context, manager, id)
            updatedCount++
        }

        val insightsIds = manager.getAppWidgetIds(ComponentName(context, InsightsBentoWidgetProvider::class.java))
        for (id in insightsIds) {
            InsightsBentoWidgetProvider.updateWidget(context, manager, id)
            updatedCount++
        }

        val dashboardIds = manager.getAppWidgetIds(ComponentName(context, DashboardWidgetProvider::class.java))
        for (id in dashboardIds) {
            DashboardWidgetProvider.updateWidget(context, manager, id)
            updatedCount++
        }

        return updatedCount
    }
}
