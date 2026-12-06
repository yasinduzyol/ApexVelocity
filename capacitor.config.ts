import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.yddigital.apexvelocity',
  appName: 'Apex Velocity: Neon Drift',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#070414',
      showSpinner: false
    }
  }
};

export default config;
