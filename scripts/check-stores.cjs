const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');

const dist = path.resolve('.vitepress/dist');
const output = path.resolve(process.env.SSC_STORE_AUDIT_OUTPUT || '.codex/audit-evidence/website-store-badges');
const base = '/sapphire-star-codex/';
const localeMetadata = require('../.vitepress/theme/locales.json');
const localeCopy = require('../.vitepress/theme/copy.json');
const expected = 'https://appgallery.huawei.com/app/detail?id=com.eurekaffeine.monsterhunterdex&channelId=SHARE&source=appshare';
const expectedGooglePlay = 'https://play.google.com/store/apps/details?id=com.eurekaffeine.mhd';
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
const report = { states: [], errors: [] };
const server = http.createServer(async (req,res) => {
  try {
    const url = new URL(req.url,'http://localhost');
    assert(url.pathname.startsWith(base));
    let file = path.resolve(dist,decodeURIComponent(url.pathname.slice(base.length)));
    assert(file===dist || file.startsWith(dist+path.sep));
    if ((await fs.stat(file)).isDirectory()) file=path.join(file,'index.html');
    res.setHeader('Content-Type',mime[path.extname(file)] || 'application/octet-stream');
    res.end(await fs.readFile(file));
  } catch { res.writeHead(404); res.end('Not found'); }
});

(async () => {
  await fs.mkdir(output,{recursive:true});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin=`http://127.0.0.1:${server.address().port}${base}`;
  const browser=await chromium.launch({headless:true,channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome'});
  try {
    const context=await browser.newContext({reducedMotion:'reduce'});
    const page=await context.newPage();
    page.on('pageerror',error=>report.errors.push(error.message));
    page.on('response',response=>{if(response.status()>=400) report.errors.push(`${response.status()} ${response.url()}`);});
    for (const [key, metadata] of Object.entries(localeMetadata)) {
      const locale = metadata.path.slice(1);
      const pending = localeCopy[key].soon;
      const apple = metadata.badgeLocale;
      const appleUrl = key === 'zh-hans' ? 'https://apps.apple.com/cn/app/id6834761179' : 'https://apps.apple.com/app/id6834761179';
      const google = apple === 'jp' ? 'ja' : apple;
      for (const width of [320,390,768,1440]) {
        for (const theme of ['light','dark']) {
          await page.setViewportSize({width,height:900});
          const response=await page.goto(origin+locale,{waitUntil:'networkidle'});
          assert(response?.ok(),`Failed page response: ${locale||'en/'}`);
          await page.evaluate(theme=>{
            document.documentElement.classList.toggle('dark',theme==='dark');
            localStorage.setItem('vitepress-theme-appearance',theme);
          },theme);
          const section=page.locator('#download');
          await section.scrollIntoViewIfNeeded();
          assert.equal(await section.locator('img').count(),3);
          assert.equal(await section.locator('a').count(),3);
          for (const [store, url] of [['apple', appleUrl], ['google', expectedGooglePlay], ['harmony', expected]]) {
            const link = section.locator(`[data-store="${store}"] a`);
            assert.equal(await link.getAttribute('href'),url);
            assert.equal(await link.getAttribute('target'),'_blank');
            assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
          }
          assert.equal(await page.locator('.ssc-updates').count(),0);
          assert.equal(await section.locator('.ssc-store-status').count(),0);
          const visibleText = await section.innerText();
          assert(!visibleText.includes(pending));
          assert.equal(await section.locator('.pending, [aria-disabled="true"]').count(),0);
          assert.equal(await section.locator('[data-store=harmony] h3').innerText(),'HarmonyOS NEXT');
          assert.equal(await section.locator('[data-store=harmony] img').getAttribute('alt'),'HarmonyOS NEXT');
          assert.equal(await section.locator('.ssc-harmony-badge').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
          const images=section.locator('img');
          const names=[`app-store-badge-${apple}.svg`,`google-play-badge-${google}.png`,'harmonyos-next-badge.webp'];
          for (let i=0;i<3;i++) {
            const image=images.nth(i);
            await image.evaluate(img=>img.decode());
            assert.equal(await image.getAttribute('src'),`${base}badges/${names[i]}`);
            const geometry=await image.evaluate(img=>{
              const rect=img.getBoundingClientRect();
              return {left:rect.left,right:rect.right,width:rect.width,height:rect.height,nw:img.naturalWidth,nh:img.naturalHeight};
            });
            assert(geometry.nw>0 && geometry.nh>0);
            assert(geometry.left>=0 && geometry.right<=width+1);
            assert(Math.abs(geometry.width/geometry.height-geometry.nw/geometry.nh)<.02,'Badge distorted');
          }
          await section.getByRole('link',{name:`${localeCopy[key].openStore}: App Store`,exact:true}).focus();
          await page.keyboard.press('Tab');
          assert.equal(await page.evaluate(()=>document.activeElement?.closest('[data-store]')?.getAttribute('data-store')),'google');
          await page.keyboard.press('Tab');
          assert.equal(await page.evaluate(()=>document.activeElement?.closest('[data-store]')?.getAttribute('data-store')),'harmony');
          await page.keyboard.press('Tab');
          assert.equal(await page.evaluate(()=>Boolean(document.activeElement?.closest('.pending'))),false);
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Page overflow');
          report.states.push({locale:locale||'en/',width,theme,links:[appleUrl,expectedGooglePlay,expected]});
          const save=(locale===''&&width===1440&&theme==='light')
            ||(locale==='zh-hans/'&&width===390&&theme==='light')
            ||(locale==='zh-hant/'&&width===1440&&theme==='dark')
            ||(locale==='ja-jp/'&&width===320&&theme==='dark');
          if (save) await section.screenshot({path:path.join(output,`${locale?locale.slice(0,-1):'en'}-${width}-${theme}.jpg`),type:'jpeg',quality:78});
        }
      }
      for (const route of ['faq/','others/']) {
        await page.goto(origin+locale+route,{waitUntil:'networkidle'});
        assert.equal(await page.locator(`.vp-doc a[href="${appleUrl}"]`).count(),1);
        assert.equal(await page.locator(`.vp-doc a[href="${expected}"]`).count(),1);
        assert.equal(await page.locator(`.vp-doc a[href="${expectedGooglePlay}"]`).count(),1);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      }
    }
    assert.deepEqual(report.errors,[]);
    await fs.writeFile(path.join(output,'results.json'),JSON.stringify(report,null,2));
    console.log(`Verified ${report.states.length} localized responsive/theme store states and ${Object.keys(localeMetadata).length * 2} availability pages.`);
  } finally { await browser.close(); await new Promise(resolve=>server.close(resolve)); }
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
