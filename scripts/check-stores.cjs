const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');

const dist = path.resolve('.vitepress/dist');
const output = path.resolve(process.env.SSC_STORE_AUDIT_OUTPUT || '.codex/audit-evidence/website-china-stores');
const base = '/';
const expectedApple = 'https://apps.apple.com/cn/app/%E8%8B%8D%E8%93%9D%E6%98%9F%E5%9B%BE%E9%89%B4/id6834761179';
const expectedAndroid = 'https://appgallery.huawei.com/app/C120046431';
const expected = 'https://appgallery.huawei.com/app/detail?id=com.eurekaffeine.monsterhunterdex&channelId=SHARE&source=appshare';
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
    for (const locale of ['']) {
      for (const width of [320,390,768,1440]) {
        for (const theme of ['light','dark']) {
          await page.setViewportSize({width,height:900});
          const response=await page.goto(origin+locale,{waitUntil:'networkidle'});
          assert(response?.ok(),`Failed page response: ${locale||'zh-Hans/'}`);
          await page.evaluate(theme=>{
            document.documentElement.classList.toggle('dark',theme==='dark');
            localStorage.setItem('vitepress-theme-appearance',theme);
          },theme);
          const section=page.locator('#download');
          await section.scrollIntoViewIfNeeded();
          assert.equal(await section.locator('img').count(),3);
          assert.equal(await section.locator('a').count(),3);
          for (const [store, url] of [['apple', expectedApple], ['android', expectedAndroid], ['harmony', expected]]) {
            const link = section.locator(`[data-store="${store}"] a`);
            assert.equal(await link.getAttribute('href'),url);
            assert.equal(await link.getAttribute('target'),'_blank');
            assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
          }
          assert.equal(await page.locator('.ssc-updates').count(),0);
          assert.equal(await section.locator('.ssc-store-status').count(),0);
          assert(!/尚未上架|Google Play/.test(await section.innerText()));
          assert.equal(await section.locator('.ssc-store-pending, .pending').count(),0);
          const images=section.locator('img');
          const names=['app-store-badge-zh-hans.svg','appgallery-icon.png','harmonyos-next-badge.webp'];
          for (let i=0;i<names.length;i++) {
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
          const android=section.getByRole('link',{name:'打开商店: Android 国内版（华为应用市场）',exact:true});
          assert.equal(await android.innerText(),'华为应用市场');
          assert.deepEqual(await android.locator('img').evaluate(img=>[img.width,img.height,img.alt]),[32,32,'']);
          assert.equal(await android.locator('.ssc-appgallery-badge').evaluate(badge=>getComputedStyle(badge).borderTopStyle),'solid');
          const harmony=section.getByRole('link',{name:'打开商店: HarmonyOS NEXT',exact:true});
          const wordmark=harmony.getByRole('img',{name:'HarmonyOS NEXT',exact:true});
          assert.deepEqual(await wordmark.evaluate(img=>[img.naturalWidth,img.naturalHeight,img.getBoundingClientRect().height]),[464,70,26]);
          assert.equal(await harmony.locator('.ssc-harmony-badge').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
          await section.getByRole('link',{name:'打开商店: App Store',exact:true}).focus();
          await page.keyboard.press('Tab');
          assert.equal(await android.evaluate(link=>document.activeElement===link),true);
          await page.keyboard.press('Tab');
          assert.equal(await page.evaluate(()=>document.activeElement?.closest('[data-store]')?.getAttribute('data-store')),'harmony');
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Page overflow');
          report.states.push({locale:locale||'zh-Hans/',width,theme,links:[expectedApple,expectedAndroid,expected]});
          const save = [390,1440].includes(width);
          if (save) await section.screenshot({path:path.join(output,`${locale?locale.slice(0,-1):'zh-hans'}-${width}-${theme}.jpg`),type:'jpeg',quality:78});
        }
      }
      for (const route of ['faq/','others/']) {
        await page.goto(origin+locale+route,{waitUntil:'networkidle'});
        assert.equal(await page.locator(`.vp-doc a[href="${expectedApple}"]`).count(),1);
        assert.equal(await page.locator(`.vp-doc a[href="${expectedAndroid}"]`).count(),1);
        assert.equal(await page.locator(`.vp-doc a[href="${expected}"]`).count(),1);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      }
    }
    assert.deepEqual(report.errors,[]);
    await fs.writeFile(path.join(output,'results.json'),JSON.stringify(report,null,2));
    console.log(`Verified ${report.states.length} China responsive/theme store states and 2 availability pages.`);
  } finally { await browser.close(); await new Promise(resolve=>server.close(resolve)); }
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
