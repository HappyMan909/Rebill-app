package com.rema.subscriptions

import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.util.concurrent.atomic.AtomicBoolean

@CapacitorPlugin(name = "BiometricBridge")
class BiometricBridgePlugin : Plugin() {

    private val allowedAuthenticators =
        BiometricManager.Authenticators.BIOMETRIC_STRONG or
            BiometricManager.Authenticators.BIOMETRIC_WEAK

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        val ret = JSObject()
        try {
            val manager = BiometricManager.from(context)
            when (manager.canAuthenticate(allowedAuthenticators)) {
                BiometricManager.BIOMETRIC_SUCCESS -> {
                    ret.put("available", true)
                    ret.put("reason", "available")
                }
                BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED -> {
                    ret.put("available", false)
                    ret.put("reason", "none_enrolled")
                }
                BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE -> {
                    ret.put("available", false)
                    ret.put("reason", "no_hardware")
                }
                BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE -> {
                    ret.put("available", false)
                    ret.put("reason", "hw_unavailable")
                }
                else -> {
                    ret.put("available", false)
                    ret.put("reason", "unavailable")
                }
            }
        } catch (_: Throwable) {
            ret.put("available", false)
            ret.put("reason", "error")
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun authenticate(call: PluginCall) {
        val act = activity as? FragmentActivity
        if (act == null || act.isFinishing || act.isDestroyed) {
            val ret = JSObject()
            ret.put("authenticated", false)
            ret.put("reason", "no_activity")
            call.resolve(ret)
            return
        }

        val title = call.getString("title") ?: "Unlock Rebill"
        val subtitle = call.getString("subtitle")
        val negativeText = call.getString("negativeButtonText") ?: "Use PIN"

        val settled = AtomicBoolean(false)
        fun finish(authenticated: Boolean, cancelled: Boolean = false, reason: String = "") {
            if (settled.compareAndSet(false, true)) {
                val ret = JSObject()
                ret.put("authenticated", authenticated)
                ret.put("cancelled", cancelled)
                if (reason.isNotEmpty()) ret.put("reason", reason)
                call.resolve(ret)
            }
        }

        act.runOnUiThread {
            try {
                val executor = ContextCompat.getMainExecutor(act)
                val prompt = BiometricPrompt(
                    act,
                    executor,
                    object : BiometricPrompt.AuthenticationCallback() {
                        override fun onAuthenticationSucceeded(
                            result: BiometricPrompt.AuthenticationResult
                        ) {
                            finish(authenticated = true)
                        }

                        override fun onAuthenticationError(
                            errorCode: Int,
                            errString: CharSequence
                        ) {
                            val isCancelled =
                                errorCode == BiometricPrompt.ERROR_NEGATIVE_BUTTON ||
                                    errorCode == BiometricPrompt.ERROR_USER_CANCELED ||
                                    errorCode == BiometricPrompt.ERROR_CANCELED
                            finish(
                                authenticated = false,
                                cancelled = isCancelled,
                                reason = errString.toString()
                            )
                        }

                        override fun onAuthenticationFailed() {
                            // Keep dialog open so the user can retry biometric scan cleanly
                        }
                    }
                )

                val builder = BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title)
                    .setNegativeButtonText(negativeText)
                    .setAllowedAuthenticators(allowedAuthenticators)

                if (!subtitle.isNullOrBlank()) {
                    builder.setSubtitle(subtitle)
                }

                prompt.authenticate(builder.build())
            } catch (e: Throwable) {
                finish(authenticated = false, reason = e.message ?: "prompt_error")
            }
        }
    }
}
