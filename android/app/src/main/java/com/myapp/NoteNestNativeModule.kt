package com.myapp

import android.app.Activity
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.database.Cursor
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.Environment
import android.os.ParcelFileDescriptor
import android.os.StatFs
import android.provider.OpenableColumns
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableType
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.text.PDFTextStripper
import java.io.File
import java.io.FileOutputStream
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class NoteNestDbHelper(context: Context) :
  SQLiteOpenHelper(context, "notenest.db", null, 1) {
  override fun onCreate(db: SQLiteDatabase) {
    // Tables are created and migrated from TypeScript repository layer
  }

  override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
    // Handled by schema migrations
  }

  override fun onConfigure(db: SQLiteDatabase) {
    super.onConfigure(db)
    db.setForeignKeyConstraintsEnabled(true)
  }
}

class NoteNestNativeModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext), ActivityEventListener {

  private val dbHelper by lazy { NoteNestDbHelper(reactContext) }
  private var pendingPickerPromise: Promise? = null
  private val PICK_DOCUMENT_REQUEST = 48291
  private val KEY_ALIAS = "NoteNestSecureKeyV1"
  private val PREFS_NAME = "NoteNestSecureStore"

  init {
    reactContext.addActivityEventListener(this)
  }

  override fun getName(): String = "NoteNestNative"

  private fun getFilesRoot(): File {
    val dir = File(reactContext.filesDir, "notenest_files")
    if (!dir.exists()) dir.mkdirs()
    return dir
  }

  private fun getUploadsDir(): File {
    val dir = File(getFilesRoot(), "uploads")
    if (!dir.exists()) dir.mkdirs()
    return dir
  }

  private fun getOfflineDir(): File {
    val dir = File(getFilesRoot(), "offline")
    if (!dir.exists()) dir.mkdirs()
    return dir
  }

  private fun toBindArgs(params: ReadableArray?): Array<Any?> {
    if (params == null) return emptyArray()
    val result = arrayOfNulls<Any?>(params.size())
    for (i in 0 until params.size()) {
      result[i] = when (params.getType(i)) {
        ReadableType.Null -> null
        ReadableType.Boolean -> if (params.getBoolean(i)) 1 else 0
        ReadableType.Number -> {
          val d = params.getDouble(i)
          if (d == d.toLong().toDouble()) d.toLong() else d
        }
        ReadableType.String -> params.getString(i)
        else -> params.getString(i)
      }
    }
    return result
  }

  private fun toStringArgs(params: ReadableArray?): Array<String> {
    if (params == null) return emptyArray()
    return Array(params.size()) { i ->
      when (params.getType(i)) {
        ReadableType.Null -> ""
        ReadableType.Boolean -> if (params.getBoolean(i)) "1" else "0"
        ReadableType.Number -> {
          val d = params.getDouble(i)
          if (d == d.toLong().toDouble()) d.toLong().toString() else d.toString()
        }
        ReadableType.String -> params.getString(i) ?: ""
        else -> ""
      }
    }
  }

  @ReactMethod
  fun dbExecute(sql: String, params: ReadableArray?, promise: Promise) {
    try {
      val db = dbHelper.writableDatabase
      val stmt = db.compileStatement(sql)
      val args = toBindArgs(params)
      for (i in args.indices) {
        val idx = i + 1
        when (val v = args[i]) {
          null -> stmt.bindNull(idx)
          is Long -> stmt.bindLong(idx, v)
          is Int -> stmt.bindLong(idx, v.toLong())
          is Double -> stmt.bindDouble(idx, v)
          else -> stmt.bindString(idx, v.toString())
        }
      }
      val trimmed = sql.trim().uppercase()
      val map = Arguments.createMap()
      if (trimmed.startsWith("INSERT")) {
        val rowId = stmt.executeInsert()
        map.putDouble("lastInsertRowId", rowId.toDouble())
        map.putInt("rowsAffected", if (rowId >= 0) 1 else 0)
      } else if (trimmed.startsWith("UPDATE") || trimmed.startsWith("DELETE")) {
        val count = stmt.executeUpdateDelete()
        map.putDouble("lastInsertRowId", -1.0)
        map.putInt("rowsAffected", count)
      } else {
        stmt.execute()
        map.putDouble("lastInsertRowId", -1.0)
        map.putInt("rowsAffected", 0)
      }
      stmt.close()
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("DB_EXECUTE_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun dbExecuteBatch(statements: ReadableArray, promise: Promise) {
    val db = dbHelper.writableDatabase
    db.beginTransaction()
    try {
      for (i in 0 until statements.size()) {
        val item = statements.getMap(i) ?: continue
        val sql = item.getString("sql") ?: continue
        val params = if (item.hasKey("params")) item.getArray("params") else null
        val stmt = db.compileStatement(sql)
        val args = toBindArgs(params)
        for (j in args.indices) {
          val idx = j + 1
          when (val v = args[j]) {
            null -> stmt.bindNull(idx)
            is Long -> stmt.bindLong(idx, v)
            is Int -> stmt.bindLong(idx, v.toLong())
            is Double -> stmt.bindDouble(idx, v)
            else -> stmt.bindString(idx, v.toString())
          }
        }
        stmt.execute()
        stmt.close()
      }
      db.setTransactionSuccessful()
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("DB_BATCH_ERROR", e.message, e)
    } finally {
      db.endTransaction()
    }
  }

  @ReactMethod
  fun dbQuery(sql: String, params: ReadableArray?, promise: Promise) {
    var cursor: Cursor? = null
    try {
      val db = dbHelper.readableDatabase
      cursor = db.rawQuery(sql, toStringArgs(params))
      val rows: WritableArray = Arguments.createArray()
      val colCount = cursor.columnCount
      while (cursor.moveToNext()) {
        val row: WritableMap = Arguments.createMap()
        for (i in 0 until colCount) {
          val name = cursor.getColumnName(i)
          when (cursor.getType(i)) {
            Cursor.FIELD_TYPE_NULL -> row.putNull(name)
            Cursor.FIELD_TYPE_INTEGER -> row.putDouble(name, cursor.getLong(i).toDouble())
            Cursor.FIELD_TYPE_FLOAT -> row.putDouble(name, cursor.getDouble(i))
            Cursor.FIELD_TYPE_STRING -> row.putString(name, cursor.getString(i))
            Cursor.FIELD_TYPE_BLOB -> row.putString(name, Base64.encodeToString(cursor.getBlob(i), Base64.NO_WRAP))
          }
        }
        rows.pushMap(row)
      }
      promise.resolve(rows)
    } catch (e: Exception) {
      promise.reject("DB_QUERY_ERROR", e.message, e)
    } finally {
      cursor?.close()
    }
  }

  // --- Keystore-backed Secure Storage ---

  private fun getOrCreateSecretKey(): SecretKey {
    val ks = KeyStore.getInstance("AndroidKeyStore")
    ks.load(null)
    val existing = ks.getEntry(KEY_ALIAS, null) as? KeyStore.SecretKeyEntry
    if (existing != null) return existing.secretKey

    val keyGen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
    val spec = KeyGenParameterSpec.Builder(
      KEY_ALIAS,
      KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
    )
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setKeySize(256)
      .build()
    keyGen.init(spec)
    return keyGen.generateKey()
  }

  @ReactMethod
  fun secureSet(key: String, value: String, promise: Promise) {
    try {
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.ENCRYPT_MODE, getOrCreateSecretKey())
      val iv = cipher.iv
      val encrypted = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
      val combined = ByteArray(iv.size + encrypted.size)
      System.arraycopy(iv, 0, combined, 0, iv.size)
      System.arraycopy(encrypted, 0, combined, iv.size, encrypted.size)
      val encoded = Base64.encodeToString(combined, Base64.NO_WRAP)
      reactContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .edit()
        .putString(key, encoded)
        .apply()
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("SECURE_SET_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun secureGet(key: String, promise: Promise) {
    try {
      val encoded = reactContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .getString(key, null)
      if (encoded == null) {
        promise.resolve(null)
        return
      }
      val combined = Base64.decode(encoded, Base64.NO_WRAP)
      val iv = combined.copyOfRange(0, 12)
      val encrypted = combined.copyOfRange(12, combined.size)
      val cipher = Cipher.getInstance("AES/GCM/NoPadding")
      cipher.init(Cipher.DECRYPT_MODE, getOrCreateSecretKey(), GCMParameterSpec(128, iv))
      val decrypted = String(cipher.doFinal(encrypted), Charsets.UTF_8)
      promise.resolve(decrypted)
    } catch (e: Exception) {
      promise.resolve(null)
    }
  }

  @ReactMethod
  fun secureDelete(key: String, promise: Promise) {
    try {
      reactContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        .edit()
        .remove(key)
        .apply()
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("SECURE_DELETE_ERROR", e.message, e)
    }
  }

  // --- Native Document / Image Picker ---

  @ReactMethod
  fun pickDocument(mimeTypes: ReadableArray?, promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "Current activity is not available")
      return
    }
    if (pendingPickerPromise != null) {
      pendingPickerPromise?.reject("CANCELLED", "New picker request started")
      pendingPickerPromise = null
    }
    pendingPickerPromise = promise
    try {
      val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
        addCategory(Intent.CATEGORY_OPENABLE)
        type = "*/*"
        if (mimeTypes != null && mimeTypes.size() > 0) {
          val types = Array(mimeTypes.size()) { i -> mimeTypes.getString(i) ?: "*/*" }
          putExtra(Intent.EXTRA_MIME_TYPES, types)
        } else {
          putExtra(
            Intent.EXTRA_MIME_TYPES,
            arrayOf(
              "application/pdf",
              "text/plain",
              "application/msword",
              "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
              "image/png",
              "image/jpeg",
              "image/webp"
            )
          )
        }
      }
      activity.startActivityForResult(intent, PICK_DOCUMENT_REQUEST)
    } catch (e: Exception) {
      pendingPickerPromise = null
      promise.reject("PICKER_ERROR", e.message, e)
    }
  }

  override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
    if (requestCode != PICK_DOCUMENT_REQUEST) return
    val promise = pendingPickerPromise ?: return
    pendingPickerPromise = null

    if (resultCode != Activity.RESULT_OK || data?.data == null) {
      val res = Arguments.createMap()
      res.putBoolean("cancelled", true)
      promise.resolve(res)
      return
    }

    try {
      val uri: Uri = data.data!!
      val resolver = reactContext.contentResolver
      var displayName = "document_${System.currentTimeMillis()}"
      var mimeType = resolver.getType(uri) ?: "application/octet-stream"
      resolver.query(uri, null, null, null, null)?.use { cursor ->
        if (cursor.moveToFirst()) {
          val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
          if (nameIdx >= 0) {
            val n = cursor.getString(nameIdx)
            if (!n.isNullOrBlank()) displayName = n
          }
        }
      }

      val safeName = displayName.replace(Regex("[^a-zA-Z0-9._-]"), "_")
      val destFile = File(getUploadsDir(), "${System.currentTimeMillis()}_$safeName")
      resolver.openInputStream(uri)?.use { input ->
        FileOutputStream(destFile).use { output ->
          input.copyTo(output)
        }
      }

      var pageCount = 1
      if (mimeType == "application/pdf" || safeName.lowercase().endsWith(".pdf")) {
        try {
          ParcelFileDescriptor.open(destFile, ParcelFileDescriptor.MODE_READ_ONLY).use { pfd ->
            PdfRenderer(pfd).use { renderer ->
              pageCount = renderer.pageCount.coerceAtLeast(1)
            }
          }
        } catch (_: Exception) {
          pageCount = 1
        }
      }

      val map = Arguments.createMap()
      map.putBoolean("cancelled", false)
      map.putString("localPath", destFile.absolutePath)
      map.putString("uri", "file://${destFile.absolutePath}")
      map.putString("fileName", displayName)
      map.putString("mimeType", mimeType)
      map.putDouble("fileSize", destFile.length().toDouble())
      map.putInt("pageCount", pageCount)
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("FILE_COPY_ERROR", e.message, e)
    }
  }

  override fun onNewIntent(intent: Intent) {}

  // --- Offline PDF Generation, Storage & PDF Page Rendering ---

  @ReactMethod
  fun saveOfflineFile(
    noteId: String,
    sourcePath: String?,
    title: String,
    subtitle: String,
    contentText: String,
    promise: Promise
  ) {
    try {
      val safeId = noteId.replace(Regex("[^a-zA-Z0-9_-]"), "_")
      if (!sourcePath.isNullOrBlank()) {
        val src = File(sourcePath)
        if (src.exists()) {
          val ext = src.extension.ifBlank { "pdf" }
          val dest = File(getOfflineDir(), "${safeId}.$ext")
          src.copyTo(dest, overwrite = true)
          val map = Arguments.createMap()
          map.putString("localPath", dest.absolutePath)
          map.putString("uri", "file://${dest.absolutePath}")
          map.putDouble("fileSize", dest.length().toDouble())
          promise.resolve(map)
          return
        }
      }

      // Generate a real multi-page offline PDF using Android's PdfDocument
      val dest = File(getOfflineDir(), "${safeId}.pdf")
      val doc = PdfDocument()
      val pageWidth = 595
      val pageHeight = 842
      val margin = 44f
      val maxTextWidth = pageWidth - margin * 2

      val headerBgPaint = Paint().apply { color = Color.parseColor("#3A2FD0") }
      val headerTitlePaint = Paint().apply {
        color = Color.WHITE
        textSize = 18f
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
        isAntiAlias = true
      }
      val headerSubPaint = Paint().apply {
        color = Color.parseColor("#EDEFFD")
        textSize = 11f
        isAntiAlias = true
      }
      val bodyPaint = Paint().apply {
        color = Color.parseColor("#1F2937")
        textSize = 12f
        isAntiAlias = true
      }
      val headingPaint = Paint().apply {
        color = Color.parseColor("#3A2FD0")
        textSize = 14f
        typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
        isAntiAlias = true
      }
      val footerPaint = Paint().apply {
        color = Color.parseColor("#6B7280")
        textSize = 10f
        isAntiAlias = true
      }

      val wrappedLines = mutableListOf<Pair<String, Boolean>>()
      for (rawLine in contentText.split("\n")) {
        val isHeading = rawLine.startsWith("## ")
        val clean = if (isHeading) rawLine.removePrefix("## ") else rawLine
        val paint = if (isHeading) headingPaint else bodyPaint
        if (clean.isBlank()) {
          wrappedLines.add(Pair("", false))
          continue
        }
        var current = ""
        for (word in clean.split(" ")) {
          val candidate = if (current.isEmpty()) word else "$current $word"
          if (paint.measureText(candidate) <= maxTextWidth) {
            current = candidate
          } else {
            if (current.isNotEmpty()) wrappedLines.add(Pair(current, isHeading))
            current = word
          }
        }
        if (current.isNotEmpty()) wrappedLines.add(Pair(current, isHeading))
      }

      var lineIdx = 0
      var pageNum = 1
      while (lineIdx < wrappedLines.size || pageNum == 1) {
        val pageInfo = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, pageNum).create()
        val page = doc.startPage(pageInfo)
        val canvas: Canvas = page.canvas
        canvas.drawColor(Color.WHITE)

        var y = 0f
        if (pageNum == 1) {
          canvas.drawRect(0f, 0f, pageWidth.toFloat(), 112f, headerBgPaint)
          canvas.drawText("NoteNest Offline Study Copy", margin, 30f, headerSubPaint)
          val shortTitle = if (title.length > 46) title.take(43) + "..." else title
          canvas.drawText(shortTitle, margin, 62f, headerTitlePaint)
          val shortSub = if (subtitle.length > 72) subtitle.take(69) + "..." else subtitle
          canvas.drawText(shortSub, margin, 88f, headerSubPaint)
          y = 144f
        } else {
          y = 60f
        }

        while (lineIdx < wrappedLines.size && y < pageHeight - 60f) {
          val (text, isHeading) = wrappedLines[lineIdx]
          if (text.isEmpty()) {
            y += 12f
          } else if (isHeading) {
            y += 8f
            canvas.drawText(text, margin, y, headingPaint)
            y += 22f
          } else {
            canvas.drawText(text, margin, y, bodyPaint)
            y += 18f
          }
          lineIdx++
        }

        canvas.drawText("NoteNest • Page $pageNum • Saved Offline", margin, pageHeight - 28f, footerPaint)
        doc.finishPage(page)
        pageNum++
        if (pageNum > 15) break
      }

      FileOutputStream(dest).use { out -> doc.writeTo(out) }
      doc.close()

      val map = Arguments.createMap()
      map.putString("localPath", dest.absolutePath)
      map.putString("uri", "file://${dest.absolutePath}")
      map.putDouble("fileSize", dest.length().toDouble())
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("OFFLINE_SAVE_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun renderPdfPage(filePath: String, pageIndex: Int, promise: Promise) {
    try {
      val file = File(filePath)
      if (!file.exists()) {
        promise.reject("FILE_NOT_FOUND", "PDF file does not exist")
        return
      }
      ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { pfd ->
        PdfRenderer(pfd).use { renderer ->
          val total = renderer.pageCount
          if (total <= 0) {
            promise.reject("EMPTY_PDF", "PDF has no pages")
            return
          }
          val safeIdx = pageIndex.coerceIn(0, total - 1)
          renderer.openPage(safeIdx).use { page ->
            val scale = 2
            val bmp = Bitmap.createBitmap(
              (page.width * scale).coerceAtMost(1400),
              (page.height * scale).coerceAtMost(2000),
              Bitmap.Config.ARGB_8888
            )
            bmp.eraseColor(Color.WHITE)
            page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)

            val outDir = File(reactContext.cacheDir, "pdf_previews")
            if (!outDir.exists()) outDir.mkdirs()
            val outFile = File(outDir, "${file.name.hashCode()}_p${safeIdx}.png")
            FileOutputStream(outFile).use { out ->
              bmp.compress(Bitmap.CompressFormat.PNG, 90, out)
            }
            val map = Arguments.createMap()
            map.putString("uri", "file://${outFile.absolutePath}")
            map.putInt("pageCount", total)
            map.putInt("width", bmp.width)
            map.putInt("height", bmp.height)
            bmp.recycle()
            promise.resolve(map)
          }
        }
      }
    } catch (e: Exception) {
      promise.reject("PDF_RENDER_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun deleteFile(filePath: String, promise: Promise) {
    try {
      val file = File(filePath)
      val deleted = if (file.exists()) file.delete() else true
      promise.resolve(deleted)
    } catch (e: Exception) {
      promise.reject("DELETE_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun fileExists(filePath: String, promise: Promise) {
    try {
      promise.resolve(File(filePath).exists())
    } catch (_: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun getStorageInfo(promise: Promise) {
    try {
      val stat = StatFs(reactContext.filesDir.absolutePath)
      val freeBytes = stat.availableBlocksLong * stat.blockSizeLong
      val offlineFiles = getOfflineDir().listFiles() ?: emptyArray()
      var offlineBytes = 0L
      for (f in offlineFiles) offlineBytes += f.length()
      val map = Arguments.createMap()
      map.putDouble("freeBytes", freeBytes.toDouble())
      map.putDouble("offlineBytes", offlineBytes.toDouble())
      map.putInt("offlineCount", offlineFiles.size)
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("STORAGE_INFO_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun readFileAsBase64(filePath: String, promise: Promise) {
    try {
      val cleanPath = filePath.removePrefix("file://")
      val file = File(cleanPath)
      if (!file.exists()) {
        promise.reject("FILE_NOT_FOUND", "File does not exist at path: $cleanPath")
        return
      }
      val bytes = file.readBytes()
      val encoded = Base64.encodeToString(bytes, Base64.NO_WRAP)
      promise.resolve(encoded)
    } catch (e: Exception) {
      promise.reject("READ_BASE64_ERROR", e.message, e)
    }
  }

  @ReactMethod
  fun extractDocumentText(filePath: String, mimeType: String, promise: Promise) {
    Thread {
      try {
        val cleanPath = filePath.removePrefix("file://")
        val file = File(cleanPath)
        if (!file.exists()) {
          promise.reject("FILE_NOT_FOUND", "File not found at: $cleanPath")
          return@Thread
        }
        val lower = file.name.lowercase()
        val mime = mimeType.lowercase()
        var extracted = ""
        var pageCount = 1

        if (mime.contains("pdf") || lower.endsWith(".pdf")) {
          PDFBoxResourceLoader.init(reactContext)
          PDDocument.load(file).use { doc ->
            pageCount = doc.numberOfPages.coerceAtLeast(1)
            val stripper = PDFTextStripper().apply { sortByPosition = true }
            extracted = stripper.getText(doc) ?: ""
          }
        } else if (mime.startsWith("text/") || lower.endsWith(".txt")) {
          extracted = file.readText(Charsets.UTF_8)
          pageCount = ((extracted.length / 2200) + 1).coerceAtLeast(1)
        } else if (
          mime.contains("wordprocessingml") ||
          lower.endsWith(".docx")
        ) {
          java.util.zip.ZipFile(file).use { zip ->
            val entry = zip.getEntry("word/document.xml")
            if (entry != null) {
              val xml = zip.getInputStream(entry).bufferedReader(Charsets.UTF_8).use { it.readText() }
              val withBreaks = xml
                .replace(Regex("</w:p>"), "\n")
                .replace(Regex("<w:br[^>]*/>"), "\n")
                .replace(Regex("<[^>]+>"), " ")
                .replace("&amp;", "&")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&quot;", "\"")
                .replace("&apos;", "'")
              extracted = withBreaks
              pageCount = ((extracted.length / 2200) + 1).coerceAtLeast(1)
            }
          }
        }

        val trimmed = extracted.replace(Regex("[ \\t]+"), " ").replace(Regex("\\n{3,}"), "\n\n").trim()
        val capped = if (trimmed.length > 60000) trimmed.substring(0, 60000) else trimmed
        val map = Arguments.createMap()
        map.putString("text", capped)
        map.putInt("pageCount", pageCount)
        map.putBoolean("isScanned", capped.length < 20)
        promise.resolve(map)
      } catch (e: Exception) {
        promise.reject("DOC_TEXT_EXTRACT_ERROR", e.message, e)
      }
    }.start()
  }

  @ReactMethod
  fun extractPdfText(filePath: String, promise: Promise) {
    Thread {
      try {
        val cleanPath = filePath.removePrefix("file://")
        val file = File(cleanPath)
        if (!file.exists()) {
          promise.reject("FILE_NOT_FOUND", "PDF file not found at: $cleanPath")
          return@Thread
        }
        PDFBoxResourceLoader.init(reactContext)
        PDDocument.load(file).use { doc ->
          val pageCount = doc.numberOfPages
          val stripper = PDFTextStripper().apply {
            sortByPosition = true
          }
          val rawText = stripper.getText(doc) ?: ""
          val trimmed = rawText.replace(Regex("[ \\t]+"), " ").replace(Regex("\\n{3,}"), "\n\n").trim()
          val capped = if (trimmed.length > 60000) trimmed.substring(0, 60000) else trimmed
          val map = Arguments.createMap()
          map.putString("text", capped)
          map.putInt("pageCount", pageCount)
          map.putBoolean("isScanned", capped.length < 25)
          promise.resolve(map)
        }
      } catch (e: Exception) {
        promise.reject("PDF_TEXT_EXTRACT_ERROR", e.message, e)
      }
    }.start()
  }

  @ReactMethod
  fun downloadUrlToFile(url: String, noteId: String, fileName: String, promise: Promise) {
    Thread {
      try {
        val safeId = noteId.replace(Regex("[^a-zA-Z0-9_-]"), "_")
        val ext = File(fileName).extension.ifBlank { "pdf" }
        val dest = File(getOfflineDir(), "${safeId}.$ext")
        val conn = java.net.URL(url).openConnection() as java.net.HttpURLConnection
        conn.connectTimeout = 15000
        conn.readTimeout = 30000
        conn.requestMethod = "GET"
        conn.connect()
        if (conn.responseCode !in 200..299) {
          promise.reject("DOWNLOAD_HTTP_ERROR", "HTTP ${conn.responseCode}")
          return@Thread
        }
        conn.inputStream.use { input ->
          FileOutputStream(dest).use { output ->
            input.copyTo(output)
          }
        }
        val map = Arguments.createMap()
        map.putString("localPath", dest.absolutePath)
        map.putString("uri", "file://${dest.absolutePath}")
        map.putDouble("fileSize", dest.length().toDouble())
        promise.resolve(map)
      } catch (e: Exception) {
        promise.reject("DOWNLOAD_URL_ERROR", e.message, e)
      }
    }.start()
  }
}
