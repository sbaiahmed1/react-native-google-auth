package com.googleauth

import android.content.Context
import android.util.Base64
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.io.File
import java.security.KeyStore
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/**
 * The storage with the real Android Keystore, which JVM tests don't have.
 * Run on an emulator, from example/android:
 * ./gradlew :react-native-google-auth:connectedDebugAndroidTest
 */
@RunWith(AndroidJUnit4::class)
class SecureStorageDeviceTest {

  private val context: Context = InstrumentationRegistry.getInstrumentation().targetContext
  private val file = context.getSharedPreferences(SecureStorage.FILE, Context.MODE_PRIVATE)
  private val cipher = KeystoreCipher(context, SecureStorage.FILE)

  private fun keyStore() = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

  private fun save(token: String) {
    assertTrue(SecureStorage.open(context).edit().putString("refresh_token", token).putBoolean("signedIn", true).commit())
  }

  @Before
  @After
  fun reset() {
    file.edit().clear().commit()
    cipher.forgetKey()
  }

  @Test
  fun readsBackWhatItSaved() {
    val token = "é😀" + "x".repeat(8000)
    save(token)
    assertEquals(token, SecureStorage.open(context).getString("refresh_token", null))
    assertTrue(SecureStorage.open(context).getBoolean("signedIn", false))
  }

  @Test
  fun leavesNothingReadableOnTheDisk() {
    save("plain-secret")
    val xml = File(context.dataDir, "shared_prefs/${SecureStorage.FILE}.xml").readText()
    assertTrue(xml.contains(SecureStorage.ENTRY))
    val saved = String(Base64.decode(file.getString(SecureStorage.ENTRY, null), Base64.NO_WRAP), Charsets.ISO_8859_1)
    for (text in listOf("plain-secret", "refresh_token", "signedIn")) {
      assertFalse(xml.contains(text))
      assertFalse(saved.contains(text))
    }
  }

  @Test
  fun theKeyCanNotLeaveKeystore() {
    save("a")
    assertNull(keyStore().getKey(SecureStorage.FILE, null).encoded)
  }

  @Test
  fun encryptsTheSameTextDifferentlyEachTime() {
    assertNotEquals(cipher.encrypt("a"), cipher.encrypt("a"))
  }

  @Test
  fun rejectsDataWithAnyByteChanged() {
    val bytes = Base64.decode(cipher.encrypt("a"), Base64.NO_WRAP)
    for (i in bytes.indices) {
      val changed = bytes.copyOf().also { it[i] = (it[i].toInt() xor 1).toByte() }
      assertThrows("byte $i", UnreadableDataException::class.java) {
        cipher.decrypt(Base64.encodeToString(changed, Base64.NO_WRAP))
      }
    }
    for (text in listOf("", "AQ==", "not base64!")) {
      assertThrows(text, UnreadableDataException::class.java) { cipher.decrypt(text) }
    }
  }

  @Test
  fun aLostKeySignsOutAndTheNextSignInWorks() {
    save("old")
    // What a backup restored on another phone looks like
    keyStore().deleteEntry(SecureStorage.FILE)

    val storage = SecureStorage.open(context)
    assertNull(storage.getString("refresh_token", null))
    assertFalse(file.contains(SecureStorage.ENTRY))

    save("new")
    assertEquals("new", SecureStorage.open(context).getString("refresh_token", null))
  }

  @Test
  fun changedDataSignsOutAndTheNextSignInWorks() {
    save("old")
    val saved = file.getString(SecureStorage.ENTRY, null)!!
    val changed = saved.replaceRange(40, 41, if (saved[40] == 'A') "B" else "A")
    file.edit().putString(SecureStorage.ENTRY, changed).commit()

    assertNull(SecureStorage.open(context).getString("refresh_token", null))
    save("new")
    assertEquals("new", SecureStorage.open(context).getString("refresh_token", null))
  }

  @Test
  fun signingOutRemovesTheDataAndTheKey() {
    save("a")
    assertTrue(SecureStorage.open(context).edit().clear().commit())
    assertFalse(file.contains(SecureStorage.ENTRY))
    assertFalse(keyStore().containsAlias(SecureStorage.FILE))
  }

  @Test
  fun removesTheFileOfOlderVersions() {
    context.getSharedPreferences(SecureStorage.OLD_FILE, Context.MODE_PRIVATE).edit().putString("a", "b").commit()
    val old = File(context.dataDir, "shared_prefs/${SecureStorage.OLD_FILE}.xml")
    assertTrue(old.exists())
    SecureStorage.open(context)
    assertFalse(old.exists())
  }
}
