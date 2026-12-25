package com.rema.subscriptions

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.audiofx.LoudnessEnhancer
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "AudioBridge")
class AudioBridgePlugin : Plugin() {

    private var activePlayer: MediaPlayer? = null
    private var activeEnhancer: LoudnessEnhancer? = null

    private val rawSoundMap: Map<String, Int> by lazy {
        mapOf(
            "bill_01_balance" to R.raw.bill_01_balance,
            "bill_02_twin" to R.raw.bill_02_twin,
            "bill_03_lift" to R.raw.bill_03_lift,
            "bill_04_clarity" to R.raw.bill_04_clarity,
            "bill_05_ease" to R.raw.bill_05_ease,
            "bill_06_settled" to R.raw.bill_06_settled,
            "bill_07_echo" to R.raw.bill_07_echo,
            "bill_08_veil" to R.raw.bill_08_veil,
            "bill_09_due" to R.raw.bill_09_due,
            "bill_10_seal" to R.raw.bill_10_seal
        )
    }

    private fun shouldRespectMuteOrDnd(isPreview: Boolean): Boolean {
        val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
        val ringerMode = audioManager?.ringerMode ?: AudioManager.RINGER_MODE_NORMAL

        if (ringerMode == AudioManager.RINGER_MODE_SILENT) {
            return true
        }
        if (!isPreview && ringerMode == AudioManager.RINGER_MODE_VIBRATE) {
            return true
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            val filter = nm?.currentInterruptionFilter ?: NotificationManager.INTERRUPTION_FILTER_ALL
            if (filter == NotificationManager.INTERRUPTION_FILTER_NONE) {
                return true
            }
            if (!isPreview &&
                filter != NotificationManager.INTERRUPTION_FILTER_ALL &&
                filter != NotificationManager.INTERRUPTION_FILTER_UNKNOWN
            ) {
                return true
            }
        }
        return false
    }

    @Synchronized
    private fun stopActivePlayer() {
        try {
            activeEnhancer?.enabled = false
            activeEnhancer?.release()
        } catch (_: Throwable) {
        }
        activeEnhancer = null

        try {
            activePlayer?.let { p ->
                if (p.isPlaying) {
                    p.stop()
                }
                p.reset()
                p.release()
            }
        } catch (_: Throwable) {
        }
        activePlayer = null
    }

    @PluginMethod
    fun setSystemBars(call: PluginCall) {
        val isDark = call.getBoolean("isDark") ?: false
        val backgroundColor = call.getString("backgroundColor") ?: if (isDark) "#111110" else "#F7F7F5"
        val act = activity
        if (act is MainActivity) {
            act.applySystemBarAppearance(isDark, backgroundColor)
        }
        val ret = JSObject()
        ret.put("applied", act is MainActivity)
        call.resolve(ret)
    }

    @PluginMethod
    fun preloadSounds(call: PluginCall) {
        val ret = JSObject()
        ret.put("loaded", rawSoundMap.size)
        call.resolve(ret)
    }

    @PluginMethod
    fun playSound(call: PluginCall) {
        val soundId = call.getString("soundId") ?: ""
        val rawVolume = call.getFloat("volume") ?: 0.85f
        val isPreview = call.getBoolean("isPreview") ?: false

        val ret = JSObject()
        val rawResId = rawSoundMap[soundId]
        if (soundId.isEmpty() || soundId == "none" || rawResId == null) {
            ret.put("played", false)
            ret.put("reason", "silent_or_unknown")
            call.resolve(ret)
            return
        }

        if (shouldRespectMuteOrDnd(isPreview)) {
            ret.put("played", false)
            ret.put("reason", "silent_or_dnd")
            call.resolve(ret)
            return
        }

        val volume = rawVolume.coerceIn(0f, 1f)
        if (volume <= 0f) {
            ret.put("played", false)
            ret.put("reason", "zero_volume")
            call.resolve(ret)
            return
        }

        try {
            synchronized(this) {
                // Stop previous playback cleanly so rapid taps never overlap or spam
                stopActivePlayer()

                // Non-intrusive playback: MediaPlayer NEVER requests exclusive audio focus unless
                // explicitly asked via AudioManager.requestAudioFocus, so background music/podcasts
                // in other apps are NEVER interrupted or paused.
                val attrs = AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()

                val afd = context.resources.openRawResourceFd(rawResId)
                val player = MediaPlayer()
                player.setAudioAttributes(attrs)
                player.setDataSource(afd.fileDescriptor, afd.startOffset, afd.length)
                afd.close()

                // Relative volume (0..1) relative to current media stream; NEVER modifies device volume.
                player.setVolume(volume, volume)
                player.prepare()

                // Clean +12.5 dB native loudness boost via Android LoudnessEnhancer (with OS soft limiter)
                // so the naturally soft ambient .ogg files sound crisp and clearly audible without
                // re-encoding or modifying any original .ogg asset.
                try {
                    val enhancer = LoudnessEnhancer(player.audioSessionId)
                    enhancer.setTargetGain(1250) // +12.5 dB in millibels
                    enhancer.enabled = true
                    activeEnhancer = enhancer
                } catch (_: Throwable) {
                    activeEnhancer = null
                }

                player.setOnCompletionListener { mp ->
                    synchronized(this@AudioBridgePlugin) {
                        if (activePlayer === mp) {
                            stopActivePlayer()
                        } else {
                            try {
                                mp.release()
                            } catch (_: Throwable) {
                            }
                        }
                    }
                }
                player.setOnErrorListener { mp, _, _ ->
                    synchronized(this@AudioBridgePlugin) {
                        if (activePlayer === mp) {
                            stopActivePlayer()
                        }
                    }
                    true
                }

                activePlayer = player
                player.start()
            }

            ret.put("played", true)
            call.resolve(ret)
        } catch (e: Exception) {
            stopActivePlayer()
            ret.put("played", false)
            ret.put("reason", e.message ?: "error")
            call.resolve(ret)
        }
    }

    private fun buildNotificationChannel(
        id: String,
        name: String,
        description: String,
        sound: String,
        importance: Int
    ): NotificationChannel? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return null

        val safeImportance = when (importance) {
            1 -> NotificationManager.IMPORTANCE_MIN
            2 -> NotificationManager.IMPORTANCE_LOW
            3 -> NotificationManager.IMPORTANCE_DEFAULT
            else -> NotificationManager.IMPORTANCE_HIGH
        }

        val channel = NotificationChannel(id, name, safeImportance)
        channel.description = description
        channel.enableVibration(true)

        if (sound == "none" || sound.isEmpty()) {
            channel.setSound(null, null)
        } else {
            val cleanName = sound.substringBeforeLast('.')
            val soundUri = Uri.parse(
                "${ContentResolver.SCHEME_ANDROID_RESOURCE}://${context.packageName}/raw/$cleanName"
            )
            val attrs = AudioAttributes.Builder()
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .build()
            channel.setSound(soundUri, attrs)
        }

        return channel
    }

    @PluginMethod
    fun ensureChannels(call: PluginCall) {
        val ret = JSObject()
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            ret.put("created", 0)
            call.resolve(ret)
            return
        }

        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        val channelsArr = call.getArray("channels")
        if (nm == null || channelsArr == null) {
            ret.put("created", 0)
            call.resolve(ret)
            return
        }

        var createdCount = 0
        for (i in 0 until channelsArr.length()) {
            val obj = channelsArr.optJSONObject(i) ?: continue
            val id = obj.optString("id", "")
            val name = obj.optString("name", "")
            if (id.isEmpty() || name.isEmpty()) continue

            // NEVER reset or delete existing channels — preserve user system preferences!
            val existing = nm.getNotificationChannel(id)
            if (existing != null) {
                continue
            }

            val desc = obj.optString("description", "")
            val sound = obj.optString("sound", "none")
            val importance = obj.optInt("importance", 4)

            val ch = buildNotificationChannel(id, name, desc, sound, importance)
            if (ch != null) {
                nm.createNotificationChannel(ch)
                createdCount++
            }
        }

        ret.put("created", createdCount)
        call.resolve(ret)
    }

    @PluginMethod
    fun switchChannelSound(call: PluginCall) {
        val ret = JSObject()
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            ret.put("switched", false)
            call.resolve(ret)
            return
        }

        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
        val chObj = call.getObject("channel")
        if (nm == null || chObj == null) {
            ret.put("switched", false)
            call.resolve(ret)
            return
        }

        val oldChannelId = call.getString("oldChannelId")
        val id = chObj.getString("id") ?: ""
        val name = chObj.getString("name") ?: ""
        val desc = chObj.getString("description") ?: ""
        val sound = chObj.getString("sound") ?: "none"
        val importance = chObj.getInteger("importance") ?: 4

        if (id.isEmpty() || name.isEmpty()) {
            ret.put("switched", false)
            call.resolve(ret)
            return
        }

        if (!oldChannelId.isNullOrEmpty() && oldChannelId != id) {
            try {
                nm.deleteNotificationChannel(oldChannelId)
            } catch (_: Exception) {
            }
        }

        val ch = buildNotificationChannel(id, name, desc, sound, importance)
        if (ch != null) {
            nm.createNotificationChannel(ch)
            ret.put("switched", true)
        } else {
            ret.put("switched", false)
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun openChannelSettings(call: PluginCall) {
        val ret = JSObject()
        val channelId = call.getString("channelId")
        try {
            val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !channelId.isNullOrEmpty()) {
                Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).apply {
                    putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                    putExtra(Settings.EXTRA_CHANNEL_ID, channelId)
                }
            } else {
                Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                    putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                }
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            ret.put("opened", true)
        } catch (_: Exception) {
            ret.put("opened", false)
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun releaseAudio(call: PluginCall) {
        stopActivePlayer()
        call.resolve()
    }

    override fun handleOnDestroy() {
        stopActivePlayer()
        super.handleOnDestroy()
    }
}
