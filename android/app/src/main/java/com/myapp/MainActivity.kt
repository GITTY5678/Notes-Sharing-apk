package com.myapp

import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.WindowManager
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  private var sensitivityLayoutListener: ViewTreeObserver.OnGlobalLayoutListener? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    applyDemoScreenSharePolicy()
  }

  override fun onResume() {
    super.onResume()
    applyDemoScreenSharePolicy()
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) {
      applyDemoScreenSharePolicy()
    }
  }

  override fun onDestroy() {
    sensitivityLayoutListener?.let { listener ->
      window?.decorView?.viewTreeObserver?.removeOnGlobalLayoutListener(listener)
    }
    sensitivityLayoutListener = null
    super.onDestroy()
  }

  /**
   * For development/demo builds only (BuildConfig.ALLOW_SCREEN_SHARE_DEMO),
   * ensures FLAG_SECURE is cleared and opts out of Android 15+ Sensitive Content
   * Protection across all mounted views (including password TextInputs) so
   * Microsoft Teams screen sharing renders the app instead of a black screen.
   */
  private fun applyDemoScreenSharePolicy() {
    if (!BuildConfig.ALLOW_SCREEN_SHARE_DEMO) return

    window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      setRecentsScreenshotEnabled(true)
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) {
      val decor = window.decorView
      markTreeNotSensitive(decor)

      if (sensitivityLayoutListener == null) {
        val listener = ViewTreeObserver.OnGlobalLayoutListener {
          markTreeNotSensitive(decor)
        }
        sensitivityLayoutListener = listener
        decor.viewTreeObserver.addOnGlobalLayoutListener(listener)
      }
    }
  }

  private fun markTreeNotSensitive(view: View) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) return
    if (view.contentSensitivity != View.CONTENT_SENSITIVITY_NOT_SENSITIVE) {
      view.contentSensitivity = View.CONTENT_SENSITIVITY_NOT_SENSITIVE
    }
    if (view is ViewGroup) {
      for (i in 0 until view.childCount) {
        markTreeNotSensitive(view.getChildAt(i))
      }
    }
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "MyApp"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)
}
