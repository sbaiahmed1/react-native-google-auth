package com.googleauth

import android.content.SharedPreferences
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class SecureStorageTest {

  private val file = FakePreferences()
  private val cipher = FakeCipher()
  private val storage = SecureStorage(file, cipher)

  /** The storage as the next launch of the app opens it. */
  private fun reopened() = SecureStorage(file, cipher)

  @Test
  fun `keeps values for the next launch`() {
    storage.edit().putString("token", "a").putBoolean("signedIn", true).putLong("small", 5).putLong("time", 1798000000000).apply()

    val next = reopened()
    assertEquals("a", next.getString("token", null))
    assertTrue(next.getBoolean("signedIn", false))
    assertEquals(5L, next.getLong("small", 0))
    assertEquals(1798000000000, next.getLong("time", 0))
  }

  @Test
  fun `returns the default for a value that is not saved`() {
    assertNull(storage.getString("token", null))
    assertFalse(storage.getBoolean("signedIn", false))
    assertEquals(7L, storage.getLong("time", 7))
  }

  @Test
  fun `writes one entry that shows neither names nor values`() {
    storage.edit().putString("refresh_token", "secret").putBoolean("signedIn", true).apply()

    assertEquals(setOf(SecureStorage.ENTRY), file.entries.keys)
    assertFalse(file.entries.values.single().contains("secret"))
    assertFalse(file.entries.values.single().contains("refresh_token"))
  }

  @Test
  fun `changes only what an edit names`() {
    storage.edit().putString("a", "1").putString("b", "2").apply()
    storage.edit().putString("a", "3").remove("b").putString("c", "4").apply()

    val next = reopened()
    assertEquals("3", next.getString("a", null))
    assertNull(next.getString("b", null))
    assertEquals("4", next.getString("c", null))
  }

  @Test
  fun `clear removes everything and the key, and keeps what the same edit saves`() {
    storage.edit().putString("a", "1").apply()
    assertTrue(storage.edit().clear().putString("b", "2").commit())
    assertNull(reopened().getString("a", null))
    assertEquals("2", reopened().getString("b", null))
    val before = cipher.forgotten

    assertTrue(storage.edit().clear().commit())
    assertTrue(file.entries.isEmpty())
    assertEquals(before + 1, cipher.forgotten)

    // Also when there is nothing left to remove
    storage.edit().clear().apply()
    assertEquals(before + 2, cipher.forgotten)
  }

  @Test
  fun `a new session gets a new key, and a change keeps it`() {
    storage.edit().putString("a", "1").apply()
    assertEquals(1, cipher.forgotten)
    storage.edit().putString("a", "2").apply()
    storage.edit().clear().putString("a", "3").apply()
    assertEquals(1, cipher.forgotten)
  }

  @Test
  fun `writes unchanged values again, in case the last write failed`() {
    storage.edit().putString("a", "1").apply()
    file.entries.clear()
    storage.edit().putString("a", "1").apply()
    assertEquals("1", reopened().getString("a", null))
    assertEquals(1, cipher.encryptions)
  }

  @Test
  fun `a new session replaces one that can't be read for now`() {
    storage.edit().putString("a", "1").putString("b", "1").apply()
    val next = reopened()
    cipher.failure = IllegalStateException("busy")
    assertThrows(IllegalStateException::class.java) { next.getString("a", null) }

    cipher.failure = null
    next.edit().clear().putString("a", "2").apply()
    assertEquals("2", reopened().getString("a", null))
    assertNull(reopened().getString("b", null))
  }

  @Test
  fun `removes data that can never be read, and works again after that`() {
    storage.edit().putString("a", "1").apply()
    cipher.failure = UnreadableDataException("changed")

    val before = cipher.forgotten
    val next = reopened()
    assertNull(next.getString("a", null))
    assertTrue(file.entries.isEmpty())
    assertEquals(before + 1, cipher.forgotten)

    cipher.failure = null
    next.edit().putString("a", "2").apply()
    assertEquals("2", reopened().getString("a", null))
  }

  @Test
  fun `removes data that is not what this class writes`() {
    file.entries[SecureStorage.ENTRY] = cipher.encrypt("not json")
    assertNull(storage.getString("a", null))
    assertTrue(file.entries.isEmpty())
  }

  @Test
  fun `keeps the data when Keystore fails for a while`() {
    storage.edit().putString("a", "1").apply()
    val saved = file.entries.toMap()
    cipher.failure = IllegalStateException("busy")

    val next = reopened()
    assertThrows(IllegalStateException::class.java) { next.getString("a", null) }
    assertThrows(IllegalStateException::class.java) { next.edit().putString("b", "2").apply() }
    assertEquals(saved, file.entries)

    cipher.failure = null
    assertEquals("1", next.getString("a", null))
  }

  @Test
  fun `signs out even when Keystore fails`() {
    storage.edit().putString("a", "1").apply()
    cipher.failure = IllegalStateException("busy")

    assertTrue(reopened().edit().clear().commit())
    assertTrue(file.entries.isEmpty())
  }

  @Test
  fun `an edit that can't be encrypted changes nothing`() {
    storage.edit().putString("a", "1").apply()
    val saved = file.entries.toMap()
    cipher.failure = IllegalStateException("busy")

    assertThrows(IllegalStateException::class.java) { storage.edit().putString("a", "2").apply() }
    assertEquals(saved, file.entries)
    assertEquals("1", storage.getString("a", null))
  }

  @Test
  fun `commit says when the disk was not written`() {
    file.commits = false
    assertFalse(storage.edit().putString("a", "1").commit())
    // Asking again writes again
    file.commits = true
    assertTrue(storage.edit().putString("a", "1").commit())
    assertEquals("1", reopened().getString("a", null))
  }

  @Test
  fun `does not encrypt the same values again, and decrypts once`() {
    repeat(3) { storage.edit().putString("a", "1").apply() }
    assertEquals(1, cipher.encryptions)

    val next = reopened()
    repeat(3) { next.getString("a", null) }
    assertEquals(1, cipher.decryptions)
  }

  private class FakeCipher : TextCipher {
    var failure: Exception? = null
    var forgotten = 0
    var encryptions = 0
    var decryptions = 0

    override fun encrypt(text: String): String {
      failure?.let { throw it }
      encryptions++
      return text.reversed().map { (it.code + 1).toChar() }.joinToString("")
    }

    override fun decrypt(encrypted: String): String {
      failure?.let { throw it }
      decryptions++
      return encrypted.map { (it.code - 1).toChar() }.joinToString("").reversed()
    }

    override fun forgetKey() {
      forgotten++
    }
  }

  private class FakePreferences : SharedPreferences {
    val entries = mutableMapOf<String, String>()
    var commits = true

    override fun getString(key: String, defValue: String?) = entries[key] ?: defValue
    override fun contains(key: String) = key in entries
    override fun getAll() = entries.toMutableMap()
    override fun edit(): SharedPreferences.Editor = FakeEditor()

    override fun getStringSet(key: String, defValues: MutableSet<String>?) = throw UnsupportedOperationException()
    override fun getInt(key: String, defValue: Int) = throw UnsupportedOperationException()
    override fun getLong(key: String, defValue: Long) = throw UnsupportedOperationException()
    override fun getFloat(key: String, defValue: Float) = throw UnsupportedOperationException()
    override fun getBoolean(key: String, defValue: Boolean) = throw UnsupportedOperationException()
    override fun registerOnSharedPreferenceChangeListener(l: SharedPreferences.OnSharedPreferenceChangeListener) = Unit
    override fun unregisterOnSharedPreferenceChangeListener(l: SharedPreferences.OnSharedPreferenceChangeListener) = Unit

    private inner class FakeEditor : SharedPreferences.Editor {
      private val changes = mutableMapOf<String, String?>()

      override fun putString(key: String, value: String?) = also { changes[key] = value }
      override fun remove(key: String) = also { changes[key] = null }
      override fun apply() {
        changes.forEach { (key, value) -> if (value == null) entries.remove(key) else entries[key] = value }
      }
      override fun commit(): Boolean {
        if (commits) apply()
        return commits
      }

      override fun clear() = throw UnsupportedOperationException()
      override fun putStringSet(key: String, values: MutableSet<String>?) = throw UnsupportedOperationException()
      override fun putInt(key: String, value: Int) = throw UnsupportedOperationException()
      override fun putLong(key: String, value: Long) = throw UnsupportedOperationException()
      override fun putFloat(key: String, value: Float) = throw UnsupportedOperationException()
      override fun putBoolean(key: String, value: Boolean) = throw UnsupportedOperationException()
    }
  }
}
