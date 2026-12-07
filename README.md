# 苍蓝星图鉴 — China website

The `china-version` branch is the Simplified Chinese edition of Sapphire Star Codex.
It follows [Pocket Gallery China](https://www.pocket-gallery.cn/): Chinese content at
the site root, a link to the global website, domestic download information and the
original China-edition Alipay/WeChat support codes.

```sh
cd sapphire-star-codex
npm ci
npm run dev
npm run build
npm run preview
```

Only five content routes are generated: `/`, `/faq/`, `/others/`, `/support/` and
`/privacy/`, plus a Chinese 404 page. There is no language selector or alternate
locale payload. The app code and its supported languages are unchanged.

## Repository

This is the canonical standalone website source repository. `main` contains the
global edition, `china-version` contains this China edition, and `gh-pages` serves
the compiled global site. Run commands at this repository root; the website no
longer lives inside the app monorepo.

## Hosting

The China edition is hosted at `https://sapphire-star-codex.pocket-gallery.cn/`
on Alibaba Cloud ECS. Default builds are previews: no canonical URL or sitemap, and
`noindex` metadata plus `Disallow: /` in robots.txt.

For production, build with its HTTPS origin:

```sh
SSC_SITE_ORIGIN=https://sapphire-star-codex.pocket-gallery.cn npm run build
```

That value supplies canonical/social URLs, sitemap and robots.txt. Publish only
the built `.vitepress/dist/` site through the Sapphire ECS release process, without
overlaying another footer. The homepage alone links to 苏ICP备2023003413号-1 and
苏公网安备32059002005040号. The global GitHub Pages deploy command is deliberately
absent from this regional branch.

The global website remains at <https://eurekaffeine.github.io/sapphire-star-codex/>.
`.github/workflows/website.yml` validates this branch and produces a
`website-china-preview` artifact. The [China ECS publishing workflow](ops/CHINA-ECS.md)
builds the production site into `china-dist` for the ECS receiver.

## Content and assets

- `.vitepress/theme/content.ts`: Chinese metadata and landing copy.
- `.vitepress/config.mts`: root routes, Chinese search/chrome and optional host metadata.
  Chinese characters are tokenized consistently in Node and browsers so help search
  finds words inside unspaced text.
- `.vitepress/theme/store-links.json`: the mainland App Store listing and separate
  Huawei AppGallery listings for Android and HarmonyOS.
- `public/screenshots/zh-Hans/`: all five native Chinese captures, with original
  provenance in `public/screenshots/manifest.json`.
- `public/support/`: exact China QR JPEGs. Their source commit, Git blobs, dimensions,
  sizes and SHA-256 are pinned in `manifest.json`; these differ from the global codes.
- `SupportPayments.vue`: original images and download links. Payments occur in the
  selected payment app; the website has no checkout, SDK or feature entitlement.
- `scripts/prepare-assets.py`: regenerate only Chinese captures using their recorded
  sources. `--refresh-branding` also rebuilds the Chinese social image; set
  `SSC_CJK_FONT` to a CJK font path off macOS. Raw captures remain in the private app repo; pass its populated checkout with
  `--source-root /path/to/MonsterHunterDex`.

Public derivatives are ordinary Git objects, outside LFS; building requires no
mobile builds or game-data checkout. See `ASSETS.md` for source/license details.

## Verification

`npm run build` checks the six-page contract, internal links/anchors, preview or
production metadata, mainland store states, original QR hashes and five framed
Chinese screenshots. `npm run audit:ux` checks the desktop feature story and mobile carousel,
keyboard/touch, search, themes, navigation and both QR downloads. `npm run audit:stores`
checks downloads at 320/390/768/1440px in light/dark mode.

The browser audits use installed Google Chrome by default. Alternatively, install
Playwright Chromium and set `PLAYWRIGHT_CHANNEL=chromium`. Evidence is written under
`.codex/audit-evidence/website-china-ux/` and `website-china-stores/`.


## Landing scaffold

The landing page follows Pocket Gallery's centered hero, desktop sticky feature
story, mobile scroll-snap carousel, centered download badges and branded footer.
`LandingScaffold.vue` and `FeatureStory.vue` are shared by both editions; the thin
`LandingPage.vue` supplies locale/store data and the China registration slot.
The hero keeps three real overlapping phone screenshots with their original
bezels. Light-mode surfaces are white; primary rust #B8533A is from the existing
app-icon palette. Screenshot assets, payment codes and regional routes remain
owned by each branch. The current UX audit checks this story/carousel behavior,
not the retired compact tab gallery or fixed four-size landing scale.


The app now supports fourteen languages. This China website remains Simplified
Chinese-only and uses fresh zh-Hans screenshots from the same native capture run
as the global edition. The global site's expanded language routes are independent.
