package com.googleauth

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import android.util.Base64
import android.util.Log
import androidx.annotation.RequiresApi
import java.security.GeneralSecurityException
import java.security.KeyStore
import java.security.UnrecoverableKeyException
import javax.crypto.BadPaddingException
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Encrypts text for [SecureStorage]. */
internal interface TextCipher {
  fun encrypt(text: String): String

  /**
   * Throws [UnreadableDataException] when the text can never be decrypted.
   * Any other exception can be temporary.
   */
  fun decrypt(encrypted: String): String

  /** Delete the key. What it encrypted can't be read any more. */
  fun forgetKey()
}

/** The data was changed, or its key is gone. Trying again doesn't help. */
internal class UnreadableDataException(message: String, cause: Throwable? = null) : Exception(message, cause)

/**
 * AES-256-GCM with a key that Android Keystore creates and never hands out, not
 * even to this app. The key is in the StrongBox chip on devices that have one.
 *
 * Encrypted text is the Base64 of: a version byte, the length of the IV, the IV
 * and the ciphertext with its authentication tag. Keystore picks a new random
 * IV each time.
 */
internal class KeystoreCipher(context: Context, private val alias: String) : TextCipher {

  private val packageManager = context.packageManager

  // Authenticated with the data: it only decrypts as what it was saved as
  private val associatedData = "${context.packageName}/$alias/v$VERSION".toByteArray()

  override fun encrypt(text: String): String {
    return try {
      seal(text, existingKey() ?: createKey())
    } catch (e: GeneralSecurityException) {
      if (!needsNewKey(e)) throw e
      Log.w(TAG, "The key of the saved session is no longer usable: creating a new one")
      forgetKey()
      seal(text, createKey())
    }
  }

  override fun decrypt(encrypted: String): String {
    return try {
      open(encrypted, existingKey() ?: throw UnreadableDataException("The key is gone"))
    } catch (e: GeneralSecurityException) {
      if (e is BadPaddingException || isKeyGone(e)) {
        throw UnreadableDataException("The data was changed, or its key is no longer usable", e)
      }
      throw e
    }
  }

  override fun forgetKey() {
    keyStore().deleteEntry(alias)
  }

  private fun seal(text: String, key: SecretKey): String {
    val cipher = Cipher.getInstance(TRANSFORMATION)
    cipher.init(Cipher.ENCRYPT_MODE, key)
    cipher.updateAAD(associatedData)
    val ciphertext = cipher.doFinal(text.toByteArray())
    val iv = cipher.iv
    return Base64.encodeToString(byteArrayOf(VERSION, iv.size.toByte()) + iv + ciphertext, Base64.NO_WRAP)
  }

  private fun open(encrypted: String, key: SecretKey): String {
    val bytes = try {
      Base64.decode(encrypted, Base64.NO_WRAP)
    } catch (e: IllegalArgumentException) {
      throw UnreadableDataException("The data is not Base64", e)
    }
    if (bytes.size < HEADER_SIZE + IV_SIZE + TAG_BITS / 8 || bytes[0] != VERSION || bytes[1].toInt() != IV_SIZE) {
      throw UnreadableDataException("The data has an unknown format")
    }
    val cipher = Cipher.getInstance(TRANSFORMATION)
    cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(TAG_BITS, bytes, HEADER_SIZE, IV_SIZE))
    cipher.updateAAD(associatedData)
    val start = HEADER_SIZE + IV_SIZE
    return String(cipher.doFinal(bytes, start, bytes.size - start))
  }

  private fun keyStore() = KeyStore.getInstance(KEYSTORE).apply { load(null) }

  private fun existingKey(): SecretKey? = keyStore().getKey(alias, null) as? SecretKey

  private fun createKey(): SecretKey {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
      packageManager.hasSystemFeature(PackageManager.FEATURE_STRONGBOX_KEYSTORE)
    ) {
      try {
        val key = generateKey(strongBox = true)
        // Some devices create a key there that they then can't use
        check(open(seal("check", key), key) == "check")
        return key
      } catch (e: Exception) {
        Log.w(TAG, "StrongBox is not usable, using the standard Keystore: " + e.javaClass.simpleName)
        forgetKey()
      }
    }
    return generateKey(strongBox = false)
  }

  private fun generateKey(strongBox: Boolean): SecretKey {
    val spec = KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
      .setKeySize(256)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
    if (strongBox && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      spec.setIsStrongBoxBacked(true)
    }
    return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE).run {
      init(spec.build())
      generateKey()
    }
  }

  /**
   * Whether the key can certainly never be used again, so that its data can be
   * deleted. An UnrecoverableKeyException alone doesn't say so: it also wraps
   * temporary errors, and only Android 13 and later tell them apart.
   */
  private fun isKeyGone(e: GeneralSecurityException): Boolean {
    if (e is KeyPermanentlyInvalidatedException) return true
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return false
    return keystoreErrors(e).any {
      it.numericErrorCode == android.security.KeyStoreException.ERROR_KEY_CORRUPTED ||
        it.numericErrorCode == android.security.KeyStoreException.ERROR_KEY_DOES_NOT_EXIST
    }
  }

  /**
   * Whether to encrypt with a new key. What is encrypted replaces everything
   * that was saved, so the old key isn't needed any more.
   */
  private fun needsNewKey(e: GeneralSecurityException): Boolean {
    if (e is KeyPermanentlyInvalidatedException) return true
    if (e !is UnrecoverableKeyException) return false
    return Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || keystoreErrors(e).none { it.isTransientFailure }
  }

  @RequiresApi(Build.VERSION_CODES.TIRAMISU)
  private fun keystoreErrors(e: Throwable) =
    generateSequence(e) { it.cause }.filterIsInstance<android.security.KeyStoreException>()

  private companion object {
    const val TAG = "GoogleAuth"
    const val KEYSTORE = "AndroidKeyStore"
    const val TRANSFORMATION = "AES/GCM/NoPadding"
    const val VERSION: Byte = 1
    const val HEADER_SIZE = 2
    const val IV_SIZE = 12
    const val TAG_BITS = 128
  }
}
