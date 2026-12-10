import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.planmymoney.app',
  appName: 'Plan My Money',
  webDir: 'dist',
  android: {
    backgroundColor: '#0B120E',
    allowMixedContent: false
  }
};

export default config;
