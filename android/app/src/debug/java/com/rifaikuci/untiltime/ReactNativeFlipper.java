package com.rifaikuci.untiltime.app;

import android.content.Context;
import android.util.Log;
import com.facebook.react.ReactInstanceManager;
import java.lang.reflect.Method;

/**
 * Optional Flipper bootstrap for debug builds.
 *
 * This class intentionally avoids direct Flipper imports so Android builds keep
 * working even when Flipper dependencies are not present.
 */
public class ReactNativeFlipper {
  private static final String TAG = "ReactNativeFlipper";

  public static void initializeFlipper(Context context, ReactInstanceManager reactInstanceManager) {
    try {
      Class<?> flipperUtilsClass = Class.forName("com.facebook.flipper.android.utils.FlipperUtils");
      Method shouldEnableMethod = flipperUtilsClass.getMethod("shouldEnableFlipper", Context.class);
      Object shouldEnableResult = shouldEnableMethod.invoke(null, context);
      boolean shouldEnable = shouldEnableResult instanceof Boolean && (Boolean) shouldEnableResult;

      if (!shouldEnable) return;

      Class<?> androidFlipperClientClass = Class.forName("com.facebook.flipper.android.AndroidFlipperClient");
      Object client = androidFlipperClientClass.getMethod("getInstance", Context.class).invoke(null, context);

      // Start Flipper client if classes exist; if plugins are not on classpath it still stays safe.
      Class<?> flipperClientClass = Class.forName("com.facebook.flipper.core.FlipperClient");
      flipperClientClass.getMethod("start").invoke(client);
    } catch (ClassNotFoundException ignored) {
      Log.i(TAG, "Flipper classes are not on classpath. Skipping initialization.");
    } catch (Throwable error) {
      Log.w(TAG, "Flipper init failed. Continuing without Flipper.", error);
    }
  }
}

