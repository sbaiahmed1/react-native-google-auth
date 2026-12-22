package com.googleauth

import android.content.Context
import android.content.SharedPreferences
import android.util.Log
import org.json.JSONException
import org.json.JSONObject

/**
 * The saved session, encrypted in the preferences of the app.
 *
 * All values are one encrypted entry. The file doesn't show which values there
 * are, and none of them can be replaced by an older one on its own.
 *
 * Reads come from memory after the first one. Data that can't be decrypted,
 * such as a backup restored on another phone, is deleted: nobody is signed in
 * then. When Keystore fails for another reason, the call throws and the data
 * stays. Nothing is ever written without encryption.
 */
internal class SecureStorage(private val file: SharedPreferences, private val cipher: TextCipher) {

  private var values: Map<String, Any>? = null
  // What the values are in the file
  private var encrypted: String? = null

  fun getString(key: String, default: String?): String? = load()[key] as? String ?: default

  fun getBoolean(key: String, default: Boolean): Boolean = load()[key] as? Boolean ?: default

  // JSON gives a small Long back as an Int
  fun getLong(key: String, default: Long): Long = (load()[key] as? Number)?.toLong() ?: default

  fun edit() = Editor()

  @Synchronized
  private fun load(): Map<String, Any> {
    values?.let { return it }
    val saved = file.getString(ENTRY, null)
    encrypted = saved
    return (if (saved == null) emptyMap() else decrypt(saved)).also { values = it }
  }

  private fun decrypt(saved: String): Map<String, Any> {
    return try {
      val json = JSONObject(cipher.decrypt(saved))
      json.keys().asSequence().associateWith { json.get(it) }
    } catch (e: UnreadableDataException) {
      discard(e)
    } catch (e: JSONException) {
      discard(e)
    }
  }

  private fun discard(reason: Exception): Map<String, Any> {
    val removed = file.edit().remove(ENTRY).commit()
    // When it was not removed, the next launch tries again
    Log.w("GoogleAuth", "The saved session can't be read. Removed: $removed. Reason: " + reason.message)
    encrypted = null
    forgetKey()
    return emptyMap()
  }

  private fun forgetKey() {
    try {
      cipher.forgetKey()
    } catch (e: Exception) {
      // What it encrypted is already removed
      Log.w("GoogleAuth", "Failed to delete the key of the saved session: " + e.javaClass.simpleName)
    }
  }

  @Synchronized
  private fun write(clear: Boolean, changes: Map<String, Any?>, wait: Boolean): Boolean {
    // Clearing needs no key, so signing out works when Keystore doesn't
    val updated = (if (clear) emptyMap() else load()).toMutableMap()
    changes.forEach { (key, value) -> if (value == null) updated.remove(key) else updated[key] = value }

    val text = when {
      updated.isEmpty() -> null
      // The module saves the same session each time the app goes to the
      // background. It isn't encrypted again, but still written: the last
      // write may have failed.
      updated == values && encrypted != null -> encrypted
      else -> {
        // A new session gets a new key, also when signing out couldn't delete the old one
        if (!file.contains(ENTRY)) forgetKey()
        cipher.encrypt(JSONObject(updated as Map<*, *>).toString())
      }
    }
    val editor = file.edit()
    if (text == null) editor.remove(ENTRY) else editor.putString(ENTRY, text)
    values = updated
    encrypted = text
    val written = if (wait) editor.commit() else true.also { editor.apply() }
    // Without the key, a copy of the file left on the disk can't be read either
    if (clear && updated.isEmpty()) forgetKey()
    return written
  }

  /** Changes that are saved together. Works like [SharedPreferences.Editor]. */
  inner class Editor {
    private var clear = false
    private val changes = mutableMapOf<String, Any?>()

    fun putString(key: String, value: String) = apply { changes[key] = value }
    fun putBoolean(key: String, value: Boolean) = apply { changes[key] = value }
    fun putLong(key: String, value: Long) = apply { changes[key] = value }
    fun remove(key: String) = apply { changes[key] = null }

    /** Remove everything that was saved before, and its key. */
    fun clear() = apply { clear = true }

    fun apply() {
      write(clear, changes, wait = false)
    }

    /** Returns whether the change is on the disk. */
    fun commit(): Boolean = write(clear, changes, wait = true)
  }

  companion object {
    internal const val FILE = "com.googleauth.session"
    internal const val ENTRY = "session"
    // Versions before 2.2.0 saved the session here with androidx.security-crypto
    internal const val OLD_FILE = "google_auth_secure_prefs"

    private var instance: SecureStorage? = null

    /** One instance for the app: a reload creates a new module, and both must see the same values. */
    @Synchronized
    fun get(context: Context): SecureStorage {
      return instance ?: open(context.applicationContext).also { instance = it }
    }

    internal fun open(context: Context): SecureStorage {
      // It can't be read without that library. Its key stays: it is the
      // library's default one, which the app may use for its own data.
      context.deleteSharedPreferences(OLD_FILE)
      return SecureStorage(
        context.getSharedPreferences(FILE, Context.MODE_PRIVATE),
        KeystoreCipher(context, FILE)
      )
    }
  }
}
