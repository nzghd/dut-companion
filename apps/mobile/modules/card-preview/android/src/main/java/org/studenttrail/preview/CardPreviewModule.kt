package org.studenttrail.preview

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import java.io.File

/** One-page, bundled study cards only. No arbitrary intents, network, or external files. */
class CardPreviewModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CardPreview")

    AsyncFunction("render") { location: String ->
      val context = requireNotNull(appContext.reactContext)
      val uri = Uri.parse(location)
      require(uri.scheme == "file" && uri.authority.isNullOrEmpty())
      val file = File(requireNotNull(uri.path)).canonicalFile
      require(file.parentFile in listOf(context.filesDir.canonicalFile, context.cacheDir.canonicalFile))
      require(file.name.matches(Regex("dut-card-(linear|net|os|physics)[.]pdf")))
      require(file.length() in 1..4_000_000L)
      ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { descriptor ->
        PdfRenderer(descriptor).use { renderer ->
          require(renderer.pageCount == 1)
          renderer.openPage(0).use { page ->
            val width = 1200
            val height = (page.height.toLong() * width / page.width).toInt()
            require(height in 1..2600)
            val image = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
            try {
              image.eraseColor(Color.WHITE)
              page.render(image, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
              val buffer = ByteArrayOutputStream()
              check(image.compress(Bitmap.CompressFormat.PNG, 100, buffer))
              Base64.encodeToString(buffer.toByteArray(), Base64.NO_WRAP)
            } finally {
              image.recycle()
            }
          }
        }
      }
    }
  }
}
