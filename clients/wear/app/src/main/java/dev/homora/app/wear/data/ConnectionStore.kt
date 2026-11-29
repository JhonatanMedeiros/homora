package dev.homora.app.wear.data

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import org.json.JSONObject

private const val KEY_ALIAS = "homora-connection"
private const val TRANSFORMATION = "AES/GCM/NoPadding"

/** Keeps the connection encrypted with a key that never leaves the Android Keystore. */
class ConnectionStore(context: Context) {
    private val preferences =
        context.applicationContext.getSharedPreferences("connection", Context.MODE_PRIVATE)

    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(KEY_ALIAS, null) as SecretKey?)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").run {
            init(
                KeyGenParameterSpec.Builder(
                    KEY_ALIAS,
                    KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
                )
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .build(),
            )
            generateKey()
        }
    }

    fun load(): Connection? {
        val data = preferences.getString("data", null) ?: return null
        val iv = preferences.getString("iv", null) ?: return null
        // An unreadable entry asks to connect again.
        return runCatching {
            val cipher = Cipher.getInstance(TRANSFORMATION).apply {
                init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, Base64.decode(iv, Base64.NO_WRAP)))
            }
            val json = JSONObject(cipher.doFinal(Base64.decode(data, Base64.NO_WRAP)).decodeToString())
            Connection(json.getString("url"), json.getString("token"))
        }.getOrNull()
    }

    fun save(connection: Connection) {
        val cipher = Cipher.getInstance(TRANSFORMATION).apply { init(Cipher.ENCRYPT_MODE, key()) }
        val json = JSONObject().put("url", connection.url).put("token", connection.token)
        val data = cipher.doFinal(json.toString().encodeToByteArray())
        preferences.edit()
            .putString("data", Base64.encodeToString(data, Base64.NO_WRAP))
            .putString("iv", Base64.encodeToString(cipher.iv, Base64.NO_WRAP))
            .apply()
    }

    fun clear() = preferences.edit().clear().apply()
}
