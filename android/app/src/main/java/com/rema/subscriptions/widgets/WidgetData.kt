package com.rema.subscriptions.widgets

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.Rect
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
    val divider: Int,
    val textPrimary: Int,
    val textSecondary: Int,
    val progressTrack: Int,
    val progressFill: Int,
    val mint: Int,
    val mintFg: Int,
    val mintTint: Int,
    val blue: Int,
    val blueFg: Int,
    val blueTint: Int,
    val coral: Int,
    val coralFg: Int,
    val coralTint: Int,
    val amber: Int,
    val amberFg: Int,
    val amberTint: Int,
    val lavender: Int,
    val lavenderFg: Int,
    val lavenderTint: Int
)

data class UrgencyColorSet(
    val bar: Int,
    val fg: Int,
    val tint: Int
)

data class WidgetRowData(
    val id: String,
    val name: String,
    val shortCode: String,
    val brandLogoAsset: String,
    val customEmoji: String,
    val brandColor: Int,
    val brandTextColor: Int,
    val accentKey: String,
    val amountFormatted: String,
    val dueDateFormatted: String,
    val countdownLabel: String,
    val daysUntil: Int,
    val metaTag: String,
    val isPaid: Boolean,
    val isOverdue: Boolean
)

data class WidgetCategoryData(
    val id: String,
    val name: String,
    val icon: String,
    val swatchColor: Int,
    val tintColor: Int,
    val fgColor: Int,
    val amountFormatted: String,
    val sharePct: Int,
    val count: Int
)

data class WidgetInstallmentData(
    val id: String,
    val name: String,
    val shortCode: String,
    val brandLogoAsset: String,
    val customEmoji: String,
    val kind: String,
    val barColor: Int,
    val tintColor: Int,
    val fgColor: Int,
    val progressPct: Int,
    val remainingFormatted: String,
    val metaText: String
)

data class WidgetSnapshotData(
    val isRtl: Boolean,
    val isDark: Boolean,
    val opacity: String,
    val privacyMode: Boolean,
    val showMetaTags: Boolean,
    val palette: WidgetPaletteData,
    val nextBillTitle: String,
    val monthlyPulseTitle: String,
    val upcomingAgendaTitle: String,
    val categoriesTitle: String,
    val installmentsTitle: String,
    val monthYearLabel: String,
    val paidPctBadge: String,
    val remainingSummaryText: String,
    val upcomingBillsSummary: String,
    val monthlyCostShort: String,
    val perMonthUnit: String,
    val installmentsRemainingLabel: String,
    val noUpcomingText: String,
    val noCategoriesText: String,
    val noInstallmentsText: String,
    val totalMonthFormatted: String,
    val totalMonthCompactNumber: String,
    val remainingFormatted: String,
    val paidProgressPct: Int,
    val remainingPct: Int,
    val trueMonthlyNumber: String,
    val trueMonthlyFormatted: String,
    val activeCount: Int,
    val upcoming: List<WidgetRowData>,
    val categories: List<WidgetCategoryData>,
    val installments: List<WidgetInstallmentData>
)

object WidgetDataStore {
    private const val PREFS_NAME = "rema_widget_prefs"
    private const val KEY_SNAPSHOT = "widget_snapshot_json"

    fun saveSnapshot(context: Context, json: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_SNAPSHOT, json).apply()
    }

    fun isSystemDarkMode(context: Context): Boolean {
        val nightMask = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
        return nightMask == Configuration.UI_MODE_NIGHT_YES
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

    fun defaultPalette(isDark: Boolean): WidgetPaletteData {
        return if (isDark) {
            WidgetPaletteData(
                cardBg = Color.parseColor("#0D0D0D"),
                cardSurface = Color.parseColor("#18181B"),
                border = Color.parseColor("#242424"),
                divider = Color.parseColor("#1A1A1A"),
                textPrimary = Color.parseColor("#F5F5F7"),
                textSecondary = Color.parseColor("#9CA3AF"),
                progressTrack = Color.parseColor("#18181B"),
                progressFill = Color.parseColor("#34D399"),
                mint = Color.parseColor("#34D399"),
                mintFg = Color.parseColor("#34D399"),
                mintTint = Color.parseColor("#0B221A"),
                blue = Color.parseColor("#60A5FA"),
                blueFg = Color.parseColor("#60A5FA"),
                blueTint = Color.parseColor("#0F1C2E"),
                coral = Color.parseColor("#F87171"),
                coralFg = Color.parseColor("#F87171"),
                coralTint = Color.parseColor("#261112"),
                amber = Color.parseColor("#FBBF24"),
                amberFg = Color.parseColor("#FBBF24"),
                amberTint = Color.parseColor("#241A09"),
                lavender = Color.parseColor("#A78BFA"),
                lavenderFg = Color.parseColor("#A78BFA"),
                lavenderTint = Color.parseColor("#1B142B")
            )
        } else {
            WidgetPaletteData(
                cardBg = Color.parseColor("#FFFFFF"),
                cardSurface = Color.parseColor("#F1F3F5"),
                border = Color.parseColor("#E5E7EB"),
                divider = Color.parseColor("#F3F4F6"),
                textPrimary = Color.parseColor("#111827"),
                textSecondary = Color.parseColor("#4B5563"),
                progressTrack = Color.parseColor("#F1F3F5"),
                progressFill = Color.parseColor("#10B981"),
                mint = Color.parseColor("#10B981"),
                mintFg = Color.parseColor("#047857"),
                mintTint = Color.parseColor("#ECFDF5"),
                blue = Color.parseColor("#3B82F6"),
                blueFg = Color.parseColor("#2563EB"),
                blueTint = Color.parseColor("#EFF6FF"),
                coral = Color.parseColor("#EF4444"),
                coralFg = Color.parseColor("#B91C1C"),
                coralTint = Color.parseColor("#FEF2F2"),
                amber = Color.parseColor("#F59E0B"),
                amberFg = Color.parseColor("#9A5B04"),
                amberTint = Color.parseColor("#FFFBEB"),
                lavender = Color.parseColor("#8B5CF6"),
                lavenderFg = Color.parseColor("#7C3AED"),
                lavenderTint = Color.parseColor("#F5F3FF")
            )
        }
    }

    private fun parsePalette(palObj: JSONObject?, isDark: Boolean): WidgetPaletteData {
        val def = defaultPalette(isDark)
        if (palObj == null) return def
        return WidgetPaletteData(
            cardBg = parseColorSafe(palObj.optString("cardBg"), def.cardBg),
            cardSurface = parseColorSafe(palObj.optString("cardSurface"), def.cardSurface),
            border = parseColorSafe(palObj.optString("border"), def.border),
            divider = parseColorSafe(palObj.optString("divider"), def.divider),
            textPrimary = parseColorSafe(palObj.optString("textPrimary"), def.textPrimary),
            textSecondary = parseColorSafe(palObj.optString("textSecondary"), def.textSecondary),
            progressTrack = parseColorSafe(palObj.optString("progressTrack"), def.progressTrack),
            progressFill = parseColorSafe(palObj.optString("progressFill"), def.progressFill),
            mint = parseColorSafe(palObj.optString("mint"), def.mint),
            mintFg = parseColorSafe(palObj.optString("mintFg"), def.mintFg),
            mintTint = parseColorSafe(palObj.optString("mintTint"), def.mintTint),
            blue = parseColorSafe(palObj.optString("blue"), def.blue),
            blueFg = parseColorSafe(palObj.optString("blueFg"), def.blueFg),
            blueTint = parseColorSafe(palObj.optString("blueTint"), def.blueTint),
            coral = parseColorSafe(palObj.optString("coral"), def.coral),
            coralFg = parseColorSafe(palObj.optString("coralFg"), def.coralFg),
            coralTint = parseColorSafe(palObj.optString("coralTint"), def.coralTint),
            amber = parseColorSafe(palObj.optString("amber"), def.amber),
            amberFg = parseColorSafe(palObj.optString("amberFg"), def.amberFg),
            amberTint = parseColorSafe(palObj.optString("amberTint"), def.amberTint),
            lavender = parseColorSafe(palObj.optString("lavender"), def.lavender),
            lavenderFg = parseColorSafe(palObj.optString("lavenderFg"), def.lavenderFg),
            lavenderTint = parseColorSafe(palObj.optString("lavenderTint"), def.lavenderTint)
        )
    }

    private fun parseSnapshot(root: JSONObject, context: Context): WidgetSnapshotData {
        val themeMode = root.optString("themeMode", "")
        val isDark = when (themeMode) {
            "dark" -> true
            "light" -> false
            "system" -> isSystemDarkMode(context)
            else -> root.optBoolean("isDark", isSystemDarkMode(context))
        }

        val isRtl = root.optBoolean(
            "isRtl",
            context.resources.configuration.layoutDirection == View.LAYOUT_DIRECTION_RTL
        )
        val opacity = root.optString("opacity", "solid")
        val privacyMode = root.optBoolean("privacyMode", false)
        val showMetaTags = root.optBoolean("showMetaTags", true)

        val palObj = if (isDark) {
            root.optJSONObject("darkPalette") ?: root.optJSONObject("palette")
        } else {
            root.optJSONObject("lightPalette") ?: root.optJSONObject("palette")
        }
        val palette = parsePalette(palObj, isDark)
        val labels = root.optJSONObject("labels") ?: JSONObject()

        val upcomingArr = root.optJSONArray("upcoming") ?: JSONArray()
        val upcomingRows = mutableListOf<WidgetRowData>()
        for (i in 0 until upcomingArr.length()) {
            val obj = upcomingArr.optJSONObject(i) ?: continue
            upcomingRows.add(
                WidgetRowData(
                    id = obj.optString("id", "row-$i"),
                    name = obj.optString("name", ""),
                    shortCode = obj.optString("short", "R").take(2),
                    brandLogoAsset = obj.optString("brandLogoAsset", ""),
                    customEmoji = obj.optString("customEmoji", ""),
                    brandColor = parseColorSafe(obj.optString("brandColor"), palette.coralTint),
                    brandTextColor = parseColorSafe(obj.optString("brandTextColor"), palette.coralFg),
                    accentKey = obj.optString("accentKey", if (obj.optBoolean("isOverdue", false)) "coral" else "blue"),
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

        val categoriesArr = root.optJSONArray("categories") ?: JSONArray()
        val categoryRows = mutableListOf<WidgetCategoryData>()
        for (i in 0 until categoriesArr.length()) {
            val obj = categoriesArr.optJSONObject(i) ?: continue
            categoryRows.add(
                WidgetCategoryData(
                    id = obj.optString("id", "cat-$i"),
                    name = obj.optString("name", ""),
                    icon = obj.optString("icon", "layers"),
                    swatchColor = parseColorSafe(
                        obj.optString(if (isDark) "swatchDark" else "swatchLight"),
                        palette.mint
                    ),
                    tintColor = parseColorSafe(
                        obj.optString(if (isDark) "tintDark" else "tintLight"),
                        palette.mintTint
                    ),
                    fgColor = parseColorSafe(
                        obj.optString(if (isDark) "fgDark" else "fgLight"),
                        palette.mintFg
                    ),
                    amountFormatted = obj.optString("amountFormatted", ""),
                    sharePct = obj.optInt("sharePct", 0).coerceIn(0, 100),
                    count = obj.optInt("count", 0)
                )
            )
        }

        val instArr = root.optJSONArray("installments") ?: JSONArray()
        val installmentRows = mutableListOf<WidgetInstallmentData>()
        for (i in 0 until instArr.length()) {
            val obj = instArr.optJSONObject(i) ?: continue
            installmentRows.add(
                WidgetInstallmentData(
                    id = obj.optString("id", "inst-$i"),
                    name = obj.optString("name", ""),
                    shortCode = obj.optString("short", "P").take(2),
                    brandLogoAsset = obj.optString("brandLogoAsset", ""),
                    customEmoji = obj.optString("customEmoji", ""),
                    kind = obj.optString("kind", "installment"),
                    barColor = parseColorSafe(
                        obj.optString(if (isDark) "barDark" else "barLight"),
                        palette.mint
                    ),
                    tintColor = parseColorSafe(
                        obj.optString(if (isDark) "tintDark" else "tintLight"),
                        palette.mintTint
                    ),
                    fgColor = parseColorSafe(
                        obj.optString(if (isDark) "fgDark" else "fgLight"),
                        palette.mintFg
                    ),
                    progressPct = obj.optInt("progressPct", 0).coerceIn(0, 100),
                    remainingFormatted = obj.optString("remainingFormatted", ""),
                    metaText = obj.optString("metaText", "")
                )
            )
        }

        val paidPct = root.optInt("paidProgressPct", 0).coerceIn(0, 100)
        val remPct = root.optInt("remainingPct", (100 - paidPct).coerceIn(0, 100)).coerceIn(0, 100)

        return WidgetSnapshotData(
            isRtl = isRtl,
            isDark = isDark,
            opacity = opacity,
            privacyMode = privacyMode,
            showMetaTags = showMetaTags,
            palette = palette,
            nextBillTitle = labels.optString("nextBillTitle", context.getString(R.string.widget_next_bill_label)),
            monthlyPulseTitle = labels.optString("monthlyPulseTitle", context.getString(R.string.widget_monthly_pulse_label)),
            upcomingAgendaTitle = labels.optString("upcomingAgendaTitle", context.getString(R.string.widget_upcoming_agenda_label)),
            categoriesTitle = labels.optString("categoriesTitle", context.getString(R.string.widget_categories_breakdown_label)),
            installmentsTitle = labels.optString("installmentsTitle", context.getString(R.string.widget_installments_label)),
            monthYearLabel = labels.optString("monthYearLabel", context.getString(R.string.widget_preview_month)),
            paidPctBadge = labels.optString("paidPctBadge", "$paidPct%"),
            remainingSummaryText = labels.optString("remainingSummaryText", root.optString("remainingFormatted", "0.00")),
            upcomingBillsSummary = labels.optString("upcomingBillsSummary", ""),
            monthlyCostShort = labels.optString("monthlyCostShort", context.getString(R.string.widget_preview_monthly_cost)),
            perMonthUnit = labels.optString("perMonthUnit", context.getString(R.string.widget_preview_per_month)),
            installmentsRemainingLabel = labels.optString("installmentsRemainingLabel", ""),
            noUpcomingText = labels.optString("noUpcomingText", context.getString(R.string.widget_empty_upcoming)),
            noCategoriesText = labels.optString("noCategoriesText", context.getString(R.string.widget_empty_categories)),
            noInstallmentsText = labels.optString("noInstallmentsText", context.getString(R.string.widget_empty_installments)),
            totalMonthFormatted = root.optString("totalMonthFormatted", "0.00"),
            totalMonthCompactNumber = root.optString("totalMonthCompactNumber", "0"),
            remainingFormatted = root.optString("remainingFormatted", "0.00"),
            paidProgressPct = paidPct,
            remainingPct = remPct,
            trueMonthlyNumber = root.optString("trueMonthlyNumber", "0.00"),
            trueMonthlyFormatted = root.optString("trueMonthlyFormatted", "0.00"),
            activeCount = root.optInt("activeCount", 0),
            upcoming = upcomingRows,
            categories = categoryRows,
            installments = installmentRows
        )
    }

    private fun createFallbackSnapshot(context: Context): WidgetSnapshotData {
        val isRtl = context.resources.configuration.layoutDirection == View.LAYOUT_DIRECTION_RTL
        val isDark = isSystemDarkMode(context)
        val palette = defaultPalette(isDark)
        return WidgetSnapshotData(
            isRtl = isRtl,
            isDark = isDark,
            opacity = "solid",
            privacyMode = false,
            showMetaTags = true,
            palette = palette,
            nextBillTitle = context.getString(R.string.widget_next_bill_label),
            monthlyPulseTitle = context.getString(R.string.widget_monthly_pulse_label),
            upcomingAgendaTitle = context.getString(R.string.widget_upcoming_agenda_label),
            categoriesTitle = context.getString(R.string.widget_categories_breakdown_label),
            installmentsTitle = context.getString(R.string.widget_installments_label),
            monthYearLabel = context.getString(R.string.widget_preview_month),
            paidPctBadge = "0%",
            remainingSummaryText = "0.00",
            upcomingBillsSummary = "0",
            monthlyCostShort = context.getString(R.string.widget_preview_monthly_cost),
            perMonthUnit = context.getString(R.string.widget_preview_per_month),
            installmentsRemainingLabel = "0",
            noUpcomingText = context.getString(R.string.widget_empty_upcoming),
            noCategoriesText = context.getString(R.string.widget_empty_categories),
            noInstallmentsText = context.getString(R.string.widget_empty_installments),
            totalMonthFormatted = "0.00",
            totalMonthCompactNumber = "0",
            remainingFormatted = "0.00",
            paidProgressPct = 0,
            remainingPct = 0,
            trueMonthlyNumber = "0.00",
            trueMonthlyFormatted = "0.00",
            activeCount = 0,
            upcoming = emptyList(),
            categories = emptyList(),
            installments = emptyList()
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

    fun resolveUrgency(accentKey: String, pal: WidgetPaletteData): UrgencyColorSet {
        return when (accentKey) {
            "coral" -> UrgencyColorSet(pal.coral, pal.coralFg, pal.coralTint)
            "blue" -> UrgencyColorSet(pal.blue, pal.blueFg, pal.blueTint)
            "amber" -> UrgencyColorSet(pal.amber, pal.amberFg, pal.amberTint)
            "lavender" -> UrgencyColorSet(pal.lavender, pal.lavenderFg, pal.lavenderTint)
            else -> UrgencyColorSet(pal.mint, pal.mintFg, pal.mintTint)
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
        views.setInt(R.id.widget_border, "setImageAlpha", if (data.opacity == "translucent") 170 else 255)
    }

    fun loadBrandBitmap(context: Context, assetPath: String, sizePx: Int): Bitmap? {
        if (assetPath.isBlank()) return null
        return try {
            context.assets.open(assetPath).use { stream ->
                val raw = BitmapFactory.decodeStream(stream) ?: return null
                val scaled = Bitmap.createScaledBitmap(raw, sizePx, sizePx, true)
                if (scaled !== raw) raw.recycle()
                val output = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
                val canvas = Canvas(output)
                val paint = Paint(Paint.ANTI_ALIAS_FLAG)
                val rect = Rect(0, 0, sizePx, sizePx)
                val rectF = RectF(rect)
                val radius = sizePx * 0.22f
                canvas.drawRoundRect(rectF, radius, radius, paint)
                paint.xfermode = PorterDuffXfermode(PorterDuff.Mode.SRC_IN)
                canvas.drawBitmap(scaled, rect, rect, paint)
                scaled.recycle()
                output
            }
        } catch (_: Exception) {
            null
        }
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

    /**
     * Renders the 6x3 Bento Dot-Matrix visual accent for the Categories widget.
     * Each of the 3 rows represents one of the top 3 categories in its exact semantic color.
     */
    fun renderDotMatrixBitmap(
        categories: List<WidgetCategoryData>,
        trackColor: Int,
        fallbackColors: List<Int>,
        isRtl: Boolean
    ): Bitmap {
        val cols = 6
        val rows = 3
        val dotSize = 16f
        val gap = 10f
        val width = (cols * dotSize + (cols - 1) * gap).toInt()
        val height = (rows * dotSize + (rows - 1) * gap).toInt()
        val bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
        val radius = dotSize / 2f

        for (r in 0 until rows) {
            val cat = categories.getOrNull(r)
            val activeColor = cat?.swatchColor ?: fallbackColors.getOrElse(r) { trackColor }
            val filledCount = when {
                cat != null -> ((cat.sharePct / 100f) * cols).toInt().coerceIn(1, cols)
                categories.isEmpty() -> when (r) {
                    0 -> 3
                    1 -> 2
                    else -> 4
                }
                else -> 0
            }

            val cy = r * (dotSize + gap) + radius
            for (c in 0 until cols) {
                val logicalIndex = if (isRtl) (cols - 1 - c) else c
                paint.color = if (logicalIndex < filledCount) activeColor else trackColor
                val cx = c * (dotSize + gap) + radius
                canvas.drawCircle(cx, cy, radius, paint)
            }
        }
        return bmp
    }

    fun isCustomEmojiIcon(icon: String): Boolean {
        if (icon.isBlank()) return false
        return icon.any { ch -> ch.code > 127 || (!ch.isLetterOrDigit() && ch != '_' && ch != '-') }
    }

    fun resolveCategoryDrawable(icon: String): Int {
        return when (icon.lowercase()) {
            "credit_score", "credit_card", "landmark", "piggy_bank", "payments", "account_balance_wallet" ->
                R.drawable.ic_w_credit_card
            "play_circle", "play_arrow", "music_note", "favorite", "movie" ->
                R.drawable.ic_w_play_circle
            "cloud_done", "cloud", "bot", "cpu", "wifi", "globe", "laptop", "terminal", "shield", "mail", "camera" ->
                R.drawable.ic_w_cloud
            "sports_esports", "gamepad" ->
                R.drawable.ic_w_gamepad
            "shopping_bag", "shopping_cart", "local_cafe", "gift" ->
                R.drawable.ic_w_shopping
            "home", "wrench", "directions_car", "flight" ->
                R.drawable.ic_w_home
            "zap", "droplets", "flame", "cell_tower", "fitness_center", "heart_pulse" ->
                R.drawable.ic_w_bolt
            else ->
                R.drawable.ic_w_layers
        }
    }
}
