import links from './store-links.json'

export function storeBadges() {
  return [
    { id: 'apple', name: 'App Store', badge: 'app-store-badge-zh-hans.svg', url: links.appStore, imageHeight: 48 },
    { id: 'android', name: 'Android 国内版（华为应用市场）', badge: 'appgallery-icon.png', url: links.androidChina, imageHeight: 32 },
    { id: 'harmony', name: 'HarmonyOS NEXT', badge: 'harmonyos-next-badge.webp', url: links.appGallery, imageHeight: 26 },
  ]
}
