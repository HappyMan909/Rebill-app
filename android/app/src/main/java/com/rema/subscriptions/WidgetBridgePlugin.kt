package com.rema.subscriptions

import android.content.Context
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.rema.subscriptions.widgets.WidgetDataStore
import com.rema.subscriptions.widgets.WidgetUpdater

@CapacitorPlugin(name = "WidgetBridge")
class WidgetBridgePlugin : Plugin() {

    @PluginMethod
    fun syncWidgets(call: PluginCall) {
        val snapshot = call.getString("snapshot")
        val ret = JSObject()
        if (snapshot.isNullOrEmpty()) {
            ret.put("updated", false)
            call.resolve(ret)
            return
        }

        try {
            WidgetDataStore.saveSnapshot(context, snapshot)
            val count = WidgetUpdater.updateAllWidgets(context)
            ret.put("updated", true)
            ret.put("widgetCount", count)
        } catch (e: Exception) {
            ret.put("updated", false)
            ret.put("error", e.message ?: "unknown")
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun getWidgetStatus(call: PluginCall) {
        val ret = JSObject()
        try {
            ret.put("totalActiveWidgets", WidgetUpdater.countActiveWidgets(context))
        } catch (_: Exception) {
            ret.put("totalActiveWidgets", 0)
        }
        call.resolve(ret)
    }
}
