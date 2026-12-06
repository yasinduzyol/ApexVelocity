# 💰 Apex Velocity — Monetizasyon (Reklam & IAP) Altyapısı

Tüm reklam ve uygulama içi satın alma kancaları **`src/services/monetization.ts`** içinde hazırlanmıştır ve **varsayılan olarak tamamen devre dışıdır**:
- `MONETIZATION_CONFIG.enabled = false`
- `MONETIZATION_CONFIG.adsEnabled = false`
- `MONETIZATION_CONFIG.iapEnabled = false`

## Hazır Kancalar
- **Ödüllü Video (`RewardPlacement`):** `revive_crash`, `double_credits`, `nitro_refill`
- **Geçiş Reklamı:** `maybeShowInterstitial(totalRaces)` (frekans limitli)
- **IAP Kataloğu:** `starter_supercar`, `vip_adfree`, `neon_season_pass`, `credits_vault_s`

Aktifleştirmek için `src/services/monetization.ts` içindeki `enabled / adsEnabled / iapEnabled` değerlerini `true` yapıp AdMob / StoreKit / Google Play Billing ID'lerinizi girmeniz yeterlidir.
