package com.rema.subscriptions.widgets

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.net.Uri
import android.os.Build
import android.view.View
import android.widget.RemoteViews
import com.rema.subscriptions.MainActivity
import com.rema.subscriptions.R
import org.json.JSONArray
import org.json.JSONObject

data class WidgetPaletteData(
    val cardBg: Int,
    val cardSurface: Int,
    val border: Int,
    val textPrimary: Int,
    val textSecondary: Int,
    val accentBg: Int,
    val accentFg: Int,
    val progressTrack: Int,
    val progressFill: Int,
    val coralBg: Int,
    val coralFg: Int
)

data class WidgetRowData(
    val id: String,
    val name: String,
    val shortCode: String,
    val brandColor: Int,
    val brandTextColor: Int,
    val amountFormatted: String,
    val dueDateFormatted: String,
    val countdownLabel: String,
    val daysUntil: Int,
    val metaTag: String,
    val isPaid: Boolean,
    val isOverdue: Boolean
)

data class WidgetSnapshotData(
    val isRtl: Boolean,
    val isDark: Boolean,
    val opacity: String,
    val privacyMode: Boolean,
    val showMetaTags: Boolean,
    val palette: WidgetPaletteData,
    val remainingTitle: String,
    val allPaidLabel: String,
    val paidOfTotalText: String,
    val nextUpTitle: String,
    val noUpcomingText: String,
    val upcomingTitle: String,
    val insightsTitle: String,
    val trueMonthlyLabel: String,
    val paymentsLabel: String,
    val activeCountLabel: String,
    val dashboardTitle: String,
    val yearlyShortLabel: String,
    val paidPctText: String,
    val remainingFormatted: String,
    val paidCount: Int,
    val totalCount: Int,
    val paidProgressPct: Int,
    val allPaid: Boolean,
    val trueMonthlyFormatted: String,
    val debtRemainingFormatted: String,
    val debtPaidPct: Int,
    val hasDebts: Boolean,
    val activeCount: Int,
    val upcoming: List<WidgetRowData>
)

object WidgetDataStore {
    private const val PREFS_NAME = "rema_widget_prefs"
    private const val KEY_SNAPSHOT = "widget_snapshot_json"

    fun saveSnapshot(context: Context, json: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_SNAPSHOT, json).apply()
    }

    fun loadSnapshot(context: Context): WidgetSnapshotData {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_SNAPSHOT, null)
        if (raw.isNullOrBlank()) {
            return createFallbackSnapshot(context)
        }
        return try {
            parseSnapshot(JSONObject(raw), context)
        } catch (_: Exception) {
            createFallbackSnapshot(context)
        }
    }

    private fun parseColorSafe(hex: String?, fallback: Int): Int {
        if (hex.isNullOrBlank()) return fallback
        return try {
            Color.parseColor(hex)
        } catch (_: Exception) {
            fallback
        }
    }

    private fun parseSnapshot(root: JSONObject, context: Context): WidgetSnapshotData {
        val isDark = root.optBoolean("isDark", false)
        val isRtl = root.optBoolean("isRtl", false)
        val opacity = root.optString("opacity", "solid")
        val privacyMode = root.optBoolean("privacyMode", false)
        val showMetaTags = root.optBoolean("showMetaTags", true)

        val palObj = root.optJSONObject("palette") ?: JSONObject()
        val palette = WidgetPaletteData(
            cardBg = parseColorSafe(palObj.optString("cardBg"), if (isDark) Color.parseColor("#1C1C1B") else Color.WHITE),
            cardSurface = parseColorSafe(palObj.optString("cardSurface"), if (isDark) Color.parseColor("#262624") else Color.parseColor("#F3F3F0")),
            border = parseColorSafe(palObj.optString("border"), if (isDark) Color.parseColor("#32322F") else Color.parseColor("#E5E5DF")),
            textPrimary = parseColorSafe(palObj.optString("textPrimary"), if (isDark) Color.parseColor("#F5F5F2") else Color.parseColor("#141413")),
            textSecondary = parseColorSafe(palObj.optString("textSecondary"), if (isDark) Color.parseColor("#A8A8A2") else Color.parseColor("#666660")),
            accentBg = parseColorSafe(palObj.optString("accentBg"), if (isDark) Color.parseColor("#1A311E") else Color.parseColor("#C6ECC2")),
            accentFg = parseColorSafe(palObj.optString("accentFg"), if (isDark) Color.parseColor("#C6ECC2") else Color.parseColor("#132B12")),
            progressTrack = parseColorSafe(palObj.optString("progressTrack"), if (isDark) Color.parseColor("#30302D") else Color.parseColor("#E6E6E0")),
            progressFill = parseColorSafe(palObj.optString("progressFill"), if (isDark) Color.parseColor("#8DD988") else Color.parseColor("#2E7D32")),
            coralBg = parseColorSafe(palObj.optString("coralBg"), if (isDark) Color.parseColor("#3A1E1E") else Color.parseColor("#FDE8E7")),
            coralFg = parseColorSafe(palObj.optString("coralFg"), if (isDark) Color.parseColor("#FF9E9A") else Color.parseColor("#B84744"))
        )

        val labels = root.optJSONObject("labels") ?: JSONObject()
        val upcomingArr = root.optJSONArray("upcoming") ?: JSONArray()
        val rows = mutableListOf<WidgetRowData>()
        for (i in 0 until upcomingArr.length()) {
            val obj = upcomingArr.optJSONObject(i) ?: continue
            rows.add(
                WidgetRowData(
                    id = obj.optString("id", "row-$i"),
                    name = obj.optString("name", ""),
                    shortCode = obj.optString("short", "R").take(2),
                    brandColor = parseColorSafe(obj.optString("brandColor"), palette.accentBg),
                    brandTextColor = parseColorSafe(obj.optString("brandTextColor"), palette.accentFg),
                    amountFormatted = obj.optString("amountFormatted", ""),
                    dueDateFormatted = obj.optString("dueDateFormatted", ""),
                    countdownLabel = obj.optString("countdownLabel", ""),
                    daysUntil = obj.optInt("daysUntil", 0),
                    metaTag = obj.optString("metaTag", ""),
                    isPaid = obj.optBoolean("isPaid", false),
                    isOverdue = obj.optBoolean("isOverdue", false)
                )
            )
        }

        return WidgetSnapshotData(
            isRtl = isRtl,
            isDark = isDark,
            opacity = opacity,
            privacyMode = privacyMode,
            showMetaTags = showMetaTags,
            palette = palette,
            remainingTitle = labels.optString("remainingTitle", context.getString(R.string.widget_remaining_label)),
            allPaidLabel = labels.optString("allPaidLabel", "All settled"),
            paidOfTotalText = labels.optString("paidOfTotalText", "0/0"),
            nextUpTitle = labels.optString("nextUpTitle", context.getString(R.string.widget_next_up_label)),
            noUpcomingText = labels.optString("noUpcomingText", "No upcoming bills"),
            upcomingTitle = labels.optString("upcomingTitle", context.getString(R.string.widget_upcoming_label)),
            insightsTitle = labels.optString("insightsTitle", context.getString(R.string.widget_insights_label)),
            trueMonthlyLabel = labels.optString("trueMonthlyLabel", "True Monthly Cost"),
            paymentsLabel = labels.optString("paymentsLabel", "Payments & Installments"),
            activeCountLabel = labels.optString("activeCountLabel", "0 active"),
            dashboardTitle = labels.optString("dashboardTitle", context.getString(R.string.widget_dashboard_label)),
            yearlyShortLabel = labels.optString("yearlyShortLabel", ""),
            paidPctText = labels.optString("paidPctText", ""),
            remainingFormatted = root.optString("remainingFormatted", "0.00"),
            paidCount = root.optInt("paidCount", 0),
            totalCount = root.optInt("totalCount", 0),
            paidProgressPct = root.optInt("paidProgressPct", 0).coerceIn(0, 100),
            allPaid = root.optBoolean("allPaid", false),
            trueMonthlyFormatted = root.optString("trueMonthlyFormatted", "0.00"),
            debtRemainingFormatted = root.optString("debtRemainingFormatted", "0.00"),
            debtPaidPct = root.optInt("debtPaidPct", 0).coerceIn(0, 100),
            hasDebts = root.optBoolean("hasDebts", false),
            activeCount = root.optInt("activeCount", 0),
            upcoming = rows
        )
    }

    private fun createFallbackSnapshot(context: Context): WidgetSnapshotData {
        val isRtl = context.resources.configuration.layoutDirection == View.LAYOUT_DIRECTION_RTL
        val palette = WidgetPaletteData(
            cardBg = Color.WHITE,
            cardSurface = Color.parseColor("#F3F3F0"),
            border = Color.parseColor("#E5E5DF"),
            textPrimary = Color.parseColor("#141413"),
            textSecondary = Color.parseColor("#666660"),
            accentBg = Color.parseColor("#C6ECC2"),
            accentFg = Color.parseColor("#132B12"),
            progressTrack = Color.parseColor("#E6E6E0"),
            progressFill = Color.parseColor("#2E7D32"),
            coralBg = Color.parseColor("#FDE8E7"),
            coralFg = Color.parseColor("#B84744")
        )
        return WidgetSnapshotData(
            isRtl = isRtl,
            isDark = false,
            opacity = "solid",
            privacyMode = false,
            showMetaTags = true,
            palette = palette,
            remainingTitle = context.getString(R.string.widget_remaining_label),
            allPaidLabel = "All settled",
            paidOfTotalText = "0/0",
            nextUpTitle = context.getString(R.string.widget_next_up_label),
            noUpcomingText = context.getString(R.string.widget_empty_upcoming),
            upcomingTitle = context.getString(R.string.widget_upcoming_label),
            insightsTitle = context.getString(R.string.widget_insights_label),
            trueMonthlyLabel = "True Monthly",
            paymentsLabel = "Installments",
            activeCountLabel = "0 active",
            dashboardTitle = context.getString(R.string.widget_dashboard_label),
            yearlyShortLabel = "",
            paidPctText = "0%",
            remainingFormatted = "0.00",
            paidCount = 0,
            totalCount = 0,
            paidProgressPct = 0,
            allPaid = false,
            trueMonthlyFormatted = "0.00",
            debtRemainingFormatted = "0.00",
            debtPaidPct = 0,
            hasDebts = false,
            activeCount = 0,
            upcoming = emptyList()
        )
    }
}

object WidgetUiHelper {

    fun opacityToAlpha(opacity: String): Int {
        return when (opacity) {
            "translucent" -> 196
            "soft" -> 230
            else -> 255
        }
    }

    fun createDeepLinkPendingIntent(
        context: Context,
        deepLink: String,
        requestCode: Int
    ): PendingIntent {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(deepLink), context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        return PendingIntent.getActivity(context, requestCode, intent, flags)
    }

    fun applyCardChrome(views: RemoteViews, data: WidgetSnapshotData) {
        val alpha = opacityToAlpha(data.opacity)
        views.setInt(R.id.widget_bg, "setColorFilter", data.palette.cardBg)
        views.setInt(R.id.widget_bg, "setImageAlpha", alpha)
        views.setInt(R.id.widget_border, "setColorFilter", data.palette.border)
        views.setInt(R.id.widget_border, "setImageAlpha", if (data.opacity == "translucent") 160 else 220)
    }

    fun renderProgressBitmap(
        widthPx: Int,
        heightPx: Int,
        percent: Int,
        trackColor: Int,
        fillColor: Int,
        isRtl: Boolean
    ): Bitmap {
        val w = widthPx.coerceAtLeast(48)
        val h = heightPx.coerceAtLeast(10)
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val radius = h / 2f

        val trackPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = trackColor
            style = Paint.Style.FILL
        }
        canvas.drawRoundRect(RectF(0f, 0f, w.toFloat(), h.toFloat()), radius, radius, trackPaint)

        val clampedPct = percent.coerceIn(0, 100)
        if (clampedPct > 0) {
            val fillWidth = (w * (clampedPct / 100f)).coerceAtLeast(h.toFloat()).coerceAtMost(w.toFloat())
            val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = fillColor
                style = Paint.Style.FILL
            }
            val rect = if (isRtl) {
                RectF(w - fillWidth, 0f, w.toFloat(), h.toFloat())
            } else {
                RectF(0f, 0f, fillWidth, h.toFloat())
            }
            canvas.drawRoundRect(rect, radius, radius, fillPaint)
        }
        return bmp
    }

    fun bindRenewalRow(
        views: RemoteViews,
        row: WidgetRowData?,
        data: WidgetSnapshotData,
        containerId: Int,
        badgeBgId: Int,
        badgeTextId: Int,
        nameId: Int,
        subId: Int,
        amountId: Int
    ) {
        if (row == null) {
            views.setViewVisibility(containerId, View.GONE)
            return
        }
        views.setViewVisibility(containerId, View.VISIBLE)
        views.setInt(badgeBgId, "setColorFilter", row.brandColor)
        views.setTextViewText(badgeTextId, row.shortCode)
        views.setTextColor(badgeTextId, row.brandTextColor)

        views.setTextViewText(nameId, row.name)
        views.setTextColor(nameId, data.palette.textPrimary)

        val subText = if (data.showMetaTags && row.metaTag.isNotEmpty()) {
            "${row.dueDateFormatted} · ${row.metaTag}"
        } else {
            "${row.dueDateFormatted} · ${row.countdownLabel}"
        }
        views.setTextViewText(subId, subText)
        views.setTextColor(subId, if (row.isOverdue) data.palette.coralFg else data.palette.textSecondary)

        views.setTextViewText(amountId, row.amountFormatted)
        views.setTextColor(amountId, data.palette.textPrimary)
    }
}
