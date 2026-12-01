import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.optiontamiltraider.app',
  appName: 'Option Tamil Trader',
  webDir: 'dist',
  server: {
    url: 'https://app.optiontamiltrader.sbs',
    cleartext: false,
    androidScheme: 'https',
    allowNavigation: [
      'app.optiontamiltrader.sbs',
      '*.optiontamiltrader.sbs',
      'vowsjebbiusziwotxfhz.supabase.co',
      '*.supabase.co',
      'accounts.google.com',
      '*.google.com',
      '*.googleapis.com',
      '*.gstatic.com',
      '*.googleusercontent.com',
      'checkout.razorpay.com',
      'api.razorpay.com',
      '*.razorpay.com',
    ],
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
