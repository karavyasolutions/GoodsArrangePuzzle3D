package com.karavyasolutions.goodsarrangepuzzle3d;

import android.util.DisplayMetrics;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.ads.AdSize;

/** Tells the game which ad IDs this build was made with. */
@CapacitorPlugin(name = "BuildInfo")
public class BuildInfoPlugin extends Plugin {
    @PluginMethod
    public void get(PluginCall call) {
        JSObject o = new JSObject();
        o.put("debug", BuildConfig.DEBUG);
        o.put("testAds", BuildConfig.TEST_ADS);
        o.put("banner", BuildConfig.AD_BANNER);
        o.put("full", BuildConfig.AD_FULL);
        o.put("reward", BuildConfig.AD_REWARD);
        // Same size the ads plugin will ask for, so the game can keep exactly this much room free.
        DisplayMetrics m = getContext().getResources().getDisplayMetrics();
        o.put("bannerHeight", AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(getContext(), (int) (m.widthPixels / m.density)).getHeight());
        call.resolve(o);
    }
}
