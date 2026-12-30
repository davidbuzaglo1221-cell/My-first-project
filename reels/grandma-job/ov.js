const {chromium}=require('playwright'),fs=require('fs');const D='/home/user/My-first-project/reels/ad-01/public/fonts/';
const b=f=>fs.readFileSync(D+f).toString('base64');
const css=`@font-face{font-family:H;font-weight:800;src:url(data:font/woff2;base64,${b('heebo-hebrew-800-normal.woff2')})}
@font-face{font-family:H4;src:url(data:font/woff2;base64,${b('heebo-hebrew-400-normal.woff2')})}
@font-face{font-family:F;src:url(data:font/woff2;base64,${b('frank-ruhl-libre-hebrew-900-normal.woff2')})}
@font-face{font-family:A;src:url(data:font/woff2;base64,${b('amatic-sc-hebrew-700-normal.woff2')})}
body{margin:0;width:1080px;height:1920px;direction:rtl;text-align:center;color:#fff;position:relative}
.c{position:absolute;left:90px;right:90px;top:1270px;font:800 112px/1.05 H;text-shadow:0 4px 22px #000a,0 1px 3px #000c}
@font-face{font-family:CG;src:url(data:font/woff2;base64,${fs.readFileSync("f/package/files/cormorant-garamond-latin-600-normal.woff2").toString("base64")})}
.lat{font-family:CG,"DejaVu Serif","Liberation Serif",Georgia,serif;direction:ltr}`;
const P={
t1:`<div class=c style="font-size:150px">יאללה, סע!</div>`,
t2:`<div class=c>רק ייראה<br>כמו בן אדם.</div>`,
t3:`<div class=c>עכשיו גם החברים.</div>`,
note:`<div style="position:absolute;left:150px;right:150px;top:500px;font:150px/1.15 A;color:#1d1a22;transform:rotate(-2deg)">הגיע הזמן<br>שמישהו יטפל<br>בשיער של<br>הנכד שלך.</div>`,
e1:`<div class=lat style="position:absolute;left:0;right:0;top:1130px;font-size:96px;letter-spacing:.14em;line-height:.95;text-shadow:0 4px 30px #000c">MAISON<br><span style="font-size:118px">BUZAGLO</span></div>`,
e2:`<div style="position:absolute;left:100px;right:100px;top:1405px;font:62px/1.2 F;text-shadow:0 3px 20px #000d">יש תספורות שמשנות<br>את כל המשחק.</div>`,
e3:`<div style="position:absolute;left:100px;right:100px;top:1575px;font:46px H4;color:#e9dcc3;text-shadow:0 2px 14px #000">לקביעת תור, שלחו הודעה בפרטי</div>`};
(async()=>{const br=await chromium.launch(),p=await br.newPage({viewport:{width:1080,height:1920}});fs.mkdirSync('ov',{recursive:true});
for(const k in P){await p.setContent(`<style>${css}</style>${P[k]}`);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(150);await p.screenshot({path:`ov/${k}.png`,omitBackground:true})}await br.close()})();
