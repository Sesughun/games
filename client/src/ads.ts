export function showInterstitial(): void {
  if (localStorage.getItem('ads-consent') !== 'yes') return
  // TODO: Replace this stub with a consent-aware AdSense for Games or GameDistribution interstitial.
  console.info('Interstitial ad stub')
}

export function showRewarded(cb: () => void): void {
  if (localStorage.getItem('ads-consent') !== 'yes') {
    console.info('Rewarded ad skipped: consent not given')
    return
  }
  // TODO: Invoke cb only after the SDK confirms a completed rewarded ad.
  console.info('Rewarded ad stub: simulating completed ad')
  cb()
}

export function showBanner(): void {
  if (localStorage.getItem('ads-consent') !== 'yes') return
  // TODO: Replace with a consent-aware banner from the chosen ad SDK.
  console.info('Banner ad stub')
}
