package com.optiontamiltraider.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import com.google.android.play.core.appupdate.AppUpdateInfo;
import com.google.android.play.core.appupdate.AppUpdateManager;
import com.google.android.play.core.appupdate.AppUpdateManagerFactory;
import com.google.android.play.core.appupdate.AppUpdateOptions;
import com.google.android.play.core.install.model.AppUpdateType;
import com.google.android.play.core.install.model.UpdateAvailability;

public class MainActivity extends BridgeActivity {
  private static final int APP_UPDATE_REQUEST_CODE = 1001;
  private static final String APP_URL = "https://app.optiontamiltrader.sbs";
  private AppUpdateManager appUpdateManager;

  @Override
  public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    // This prevents screenshots and screen recording
    getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);

    checkForPlayStoreUpdate();

    WebView webView = getBridge().getWebView();
    if (webView != null) {
      WebSettings settings = webView.getSettings();
      // Remove "; wv)" token so Google OAuth works inside the in-app WebView and tag our Android app
      String ua = settings.getUserAgentString();
      if (ua == null || ua.isEmpty()) {
        ua = WebSettings.getDefaultUserAgent(this);
      }
      if (ua != null) {
        String cleanUa = ua.replace("; wv)", ")").replace("Version/4.0 ", "");
        if (!cleanUa.contains("OptionTamilTraderApp")) {
          cleanUa = cleanUa + " OptionTamilTraderApp/1.0";
        }
        settings.setUserAgentString(cleanUa);
      }
      settings.setDomStorageEnabled(true);
      settings.setJavaScriptCanOpenWindowsAutomatically(true);
      settings.setSupportMultipleWindows(false);

      CookieManager cookieManager = CookieManager.getInstance();
      cookieManager.setAcceptCookie(true);
      cookieManager.setAcceptThirdPartyCookies(webView, true);

      // Keep app, Google OAuth, Supabase & Razorpay inside WebView; open all other links/apps externally
      webView.setWebViewClient(new BridgeWebViewClient(getBridge()) {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
          Uri url = request.getUrl();
          String scheme = url.getScheme();
          String host = url.getHost();
          if (("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme)) && isInternalHost(host)) {
            return false;
          }
          try {
            Intent intent = new Intent(Intent.ACTION_VIEW, url);
            startActivity(intent);
          } catch (Exception ignored) {
          }
          return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
          if (request != null && request.isForMainFrame()) {
            showNetworkErrorScreen(view);
          } else {
            super.onReceivedError(view, request, error);
          }
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
          // Recover from Android WebView renderer termination instead of leaving a blank white screen
          recreate();
          return true;
        }
      });
    }
  }

  private boolean isInternalHost(String host) {
    if (host == null) return false;
    String h = host.toLowerCase();
    return h.equals("app.optiontamiltrader.sbs")
      || h.endsWith(".optiontamiltrader.sbs")
      || h.endsWith(".supabase.co")
      || h.equals("accounts.google.com")
      || h.endsWith(".google.com")
      || h.endsWith(".googleapis.com")
      || h.endsWith(".gstatic.com")
      || h.endsWith(".googleusercontent.com")
      || h.equals("checkout.razorpay.com")
      || h.equals("api.razorpay.com")
      || h.endsWith(".razorpay.com");
  }

  private void checkForPlayStoreUpdate() {
    try {
      appUpdateManager = AppUpdateManagerFactory.create(this);
      appUpdateManager.getAppUpdateInfo().addOnSuccessListener((AppUpdateInfo info) -> {
        if (info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE
            && info.isUpdateTypeAllowed(AppUpdateType.IMMEDIATE)) {
          try {
            appUpdateManager.startUpdateFlowForResult(
              info,
              this,
              AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build(),
              APP_UPDATE_REQUEST_CODE
            );
          } catch (Exception ignored) {
          }
        }
      });
    } catch (Exception ignored) {
    }
  }

  @Override
  public void onResume() {
    super.onResume();
    try {
      if (appUpdateManager != null) {
        appUpdateManager.getAppUpdateInfo().addOnSuccessListener((AppUpdateInfo info) -> {
          if (info.updateAvailability() == UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS) {
            try {
              appUpdateManager.startUpdateFlowForResult(
                info,
                this,
                AppUpdateOptions.newBuilder(AppUpdateType.IMMEDIATE).build(),
                APP_UPDATE_REQUEST_CODE
              );
            } catch (Exception ignored) {
            }
          }
        });
      }
    } catch (Exception ignored) {
    }
  }

  private void showNetworkErrorScreen(WebView view) {
    String html = "<!DOCTYPE html><html><head><meta name='viewport' content='width=device-width,initial-scale=1'>"
      + "<style>"
      + "body{margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;"
      + "background:#f8faf9;color:#111827;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;text-align:center;}"
      + ".card{background:#fff;border:1px solid #e5e7eb;border-radius:20px;padding:32px 24px;max-width:360px;width:100%;box-shadow:0 12px 30px rgba(0,0,0,0.06);}"
      + ".icon{width:56px;height:56px;border-radius:16px;background:#fef2f2;color:#dc2626;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;font-size:28px;}"
      + "h1{font-size:20px;margin:0 0 8px;}p{font-size:14px;color:#6b7280;line-height:1.5;margin:0 0 24px;}"
      + "button{width:100%;background:#006837;color:#fff;border:none;border-radius:12px;padding:12px 16px;font-size:15px;font-weight:600;cursor:pointer;}"
      + "</style></head><body><div class='card'>"
      + "<div class='icon'>&#9888;</div>"
      + "<h1>No Internet Connection</h1>"
      + "<p>Unable to connect to Option Tamil Trader. Please check your Wi-Fi or mobile data and try again.</p>"
      + "<button onclick=\"window.location.replace('" + APP_URL + "')\">Retry Connection</button>"
      + "</div></body></html>";
    view.loadDataWithBaseURL(APP_URL, html, "text/html", "UTF-8", APP_URL);
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    setIntent(intent);
    Uri data = intent != null ? intent.getData() : null;
    WebView webView = getBridge() != null ? getBridge().getWebView() : null;
    if (data != null && webView != null) {
      String query = data.getEncodedQuery();
      String fragment = data.getEncodedFragment();
      String target = APP_URL + "/";
      if (query != null && !query.isEmpty()) {
        target += "?" + query;
      }
      if (fragment != null && !fragment.isEmpty()) {
        target += "#" + fragment;
      }
      webView.loadUrl(target);
    }
  }

  @Override
  public void onBackPressed() {
    WebView webView = getBridge() != null ? getBridge().getWebView() : null;
    if (webView != null && webView.canGoBack()) {
      webView.goBack();
    } else {
      super.onBackPressed();
    }
  }
}
