/**
 * YD Digital Studio — Racing Monetization Architecture (AdMob + IAP)
 * Pre-integrated and strictly DISABLED (`enabled: false`) by default.
 */

export type RewardPlacement = 'revive_crash' | 'double_credits' | 'nitro_refill';

export interface MonetizationConfig {
  enabled: boolean;
  adsEnabled: boolean;
  iapEnabled: boolean;
  interstitialFrequencyRaces: number;
  admob: {
    androidAppId: string;
    iosAppId: string;
    rewardedAdUnitId: string;
    interstitialAdUnitId: string;
  };
}

export const MONETIZATION_CONFIG: MonetizationConfig = {
  enabled: false,
  adsEnabled: false,
  iapEnabled: false,
  interstitialFrequencyRaces: 3,
  admob: {
    androidAppId: 'ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY',
    iosAppId: 'ca-app-pub-XXXXXXXXXXXXXXXX~ZZZZZZZZZZ',
    rewardedAdUnitId: 'ca-app-pub-XXXXXXXXXXXXXXXX/1111111111',
    interstitialAdUnitId: 'ca-app-pub-XXXXXXXXXXXXXXXX/2222222222'
  }
};

export interface IapProduct {
  id: string;
  skuAndroid: string;
  skuIos: string;
  titleTr: string;
  titleEn: string;
  priceDisplay: string;
  rewardCredits: number;
  grantsVip?: boolean;
}

export const IAP_CATALOG: IapProduct[] = [
  {
    id: 'starter_supercar',
    skuAndroid: 'apex_starter_bundle',
    skuIos: 'com.yddigital.apexvelocity.starter',
    titleTr: 'Başlangıç Süper Araç Paketi',
    titleEn: 'Starter Supercar Bundle',
    priceDisplay: '$1.99',
    rewardCredits: 1500
  },
  {
    id: 'vip_adfree',
    skuAndroid: 'apex_vip_adfree',
    skuIos: 'com.yddigital.apexvelocity.vip',
    titleTr: 'Reklamsız VIP Garaj',
    titleEn: 'Ad-Free VIP Garage',
    priceDisplay: '$3.99',
    rewardCredits: 800,
    grantsVip: true
  },
  {
    id: 'neon_season_pass',
    skuAndroid: 'apex_season_pass',
    skuIos: 'com.yddigital.apexvelocity.pass',
    titleTr: 'Neon Drift Sezon Bileti',
    titleEn: 'Neon Drift Season Pass',
    priceDisplay: '$4.99',
    rewardCredits: 2500
  }
];

class MonetizationService {
  private initialized = false;
  private isVip = false;

  public async init(vipStatus = false): Promise<void> {
    this.isVip = vipStatus;
    if (!MONETIZATION_CONFIG.enabled) {
      this.initialized = false;
      return;
    }
    this.initialized = true;
  }

  public isAdsAvailable(): boolean {
    return MONETIZATION_CONFIG.enabled && MONETIZATION_CONFIG.adsEnabled && this.initialized;
  }

  public isIapAvailable(): boolean {
    return MONETIZATION_CONFIG.enabled && MONETIZATION_CONFIG.iapEnabled && this.initialized;
  }

  public canShowRewarded(_p: RewardPlacement): boolean {
    return this.isAdsAvailable();
  }

  public async showRewarded(p: RewardPlacement): Promise<{ completed: boolean; reason: string }> {
    if (!this.canShowRewarded(p)) return { completed: false, reason: 'disabled' };
    return { completed: false, reason: 'not_ready' };
  }

  public async maybeShowInterstitial(completedRaces: number): Promise<void> {
    if (!this.isAdsAvailable() || this.isVip) return;
    if (completedRaces % MONETIZATION_CONFIG.interstitialFrequencyRaces !== 0) return;
  }

  public async purchaseProduct(productId: string): Promise<{ success: boolean; productId: string }> {
    if (!this.isIapAvailable()) return { success: false, productId };
    return { success: false, productId };
  }
}

export const monetization = new MonetizationService();
