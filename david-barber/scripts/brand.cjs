// Renders src/icon.png and src/og.jpg from the brand type. Run after a build: node scripts/brand.cjs
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const r = path.join(__dirname, '..'), b64 = f => fs.readFileSync(path.join(r, f)).toString('base64');
const font = `@font-face{font-family:B;src:url(data:font/woff2;base64,${b64('node_modules/@fontsource/bellefair/files/bellefair-latin-400-normal.woff2')})}*{margin:0}body{background:#000;color:#ece6da;font-family:B;overflow:hidden}`;
(async () => {
  const b = await chromium.launch();
  let p = await b.newPage({ viewport: { width: 512, height: 512 } });
  await p.setContent(`<style>${font}div{position:absolute;inset:0;display:grid;place-items:center;font-size:430px;line-height:1}.a{clip-path:polygon(0 0,100% 0,100% 36%,0 62%)}.b{clip-path:polygon(0 63.4%,100% 37.4%,100% 100%,0 100%);transform:translate(20px,-5px)}</style><div class=a>D</div><div class=b>D</div>`);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200); await p.screenshot({ path: path.join(r, 'src/icon.png') });
  p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(`<style>${font}img{position:absolute;width:100%;height:100%;object-fit:cover;filter:saturate(.45)}i{position:absolute;inset:0;background:linear-gradient(to top,#000d,#0004)}h1{position:absolute;left:56px;bottom:52px;font:400 158px/.88 B}</style><img src="data:image/jpeg;base64,${b64('photos/hero.jpg')}"><i></i><h1>PRECISION<br>IS AN ART.</h1>`);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300); await p.screenshot({ path: path.join(r, 'src/og.jpg'), type: 'jpeg', quality: 86 });
  await b.close();
})();
