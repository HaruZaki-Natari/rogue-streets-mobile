import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.haruzaki.roguestreets',
  appName: 'Rogue Streets',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#11151d',
    allowMixedContent: false,
  },
};

export default config;
