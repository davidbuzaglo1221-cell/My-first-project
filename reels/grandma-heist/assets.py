import qrcode,base64,os,cv2,zipfile
from playwright.sync_api import sync_playwright
from data import *
F=os.path.abspath("../reel-02/public/")
b=lambda n:base64.b64encode(open(f"{F}/{n}","rb").read()).decode()
face="".join(f"@font-face{{font-family:{f};font-weight:{w};src:url(data:font/woff2;base64,{b(n)})}}" for f,w,n in[("Fr",900,"frank-ruhl-libre-hebrew-900-normal.woff2"),("He",700,"heebo-hebrew-700-normal.woff2"),("He",400,"heebo-hebrew-400-normal.woff2"),("La",500,"heebo-latin-500-normal.woff2")])
q=qrcode.QRCode(border=3,box_size=12);q.add_data(BOOK);q.make_image(fill_color="#14100c",back_color="#efe9dc").save("/tmp/qr.png")
qr=base64.b64encode(open("/tmp/qr.png","rb").read()).decode()
os.makedirs("out/כתוביות",exist_ok=True)
end=f"""<html dir=rtl><style>{face}*{{margin:0;box-sizing:border-box}}body{{width:1080px;height:1920px;background:radial-gradient(900px 900px at 50% 42%,#33271a,#14100c 75%);color:#efe9dc;font-family:He,La;text-align:center;position:relative}}
h1{{position:absolute;top:650px;width:100%;font:900 128px/1.08 Fr}}.q{{position:absolute;top:985px;left:390px;width:300px;border-radius:18px}}
.b{{position:absolute;top:1330px;left:290px;width:500px;height:112px;border-radius:56px;background:#efe9dc;color:#14100c;font:700 50px/108px He}}.u{{position:absolute;top:1474px;width:100%;font:500 30px La;direction:ltr;color:#d9c39a}}.a{{position:absolute;top:1520px;width:100%;font:400 30px He;font-family:He,La;color:#cfc6b4}}</style>
<h1>תזמין תור,<br>לפני שסבתא תזמין</h1><img class=q src="data:image/png;base64,{qr}"><div class=b>הזמנת תור</div><div class=u>{BOOK.replace('https://','').strip('/')}</div><div class=a>סמילנסקי 12, ראשון לציון</div></html>"""
srt=lambda t:f"00:00:{int(t):02d},{round(t%1*1000):03d}"
open("out/כתוביות/כתוביות.srt","w",encoding="utf-8-sig").write("\n".join(f"{i}\n{srt(a)} --> {srt(z)}\n{c}\n" for i,(a,z,c) in enumerate(CAP,1)))
with sync_playwright() as p:
    br=p.chromium.launch(executable_path="/opt/pw-browsers/chromium");pg=br.new_page(viewport=dict(width=1080,height=1920))
    pg.set_content(end);pg.wait_for_timeout(400);pg.screenshot(path="out/מסך-סיום.png")
    for i,(a,z,c) in enumerate(CAP,1):
        s=54 if i==2 else 78
        pg.set_content(f"<html dir=rtl><style>{face}body{{margin:0;background:transparent}}div{{position:absolute;top:1300px;left:90px;width:900px;text-align:center;font:700 {s}px/1.18 He;color:#f6f0e4;text-shadow:0 3px 5px #000c,0 0 34px #000b;text-wrap:balance}}</style><div>{c}</div></html>")
        pg.wait_for_timeout(120);pg.screenshot(path=f"out/כתוביות/{i:02d}.png",omit_background=True)
    br.close()
print(cv2.QRCodeDetector().detectAndDecode(cv2.imread("out/מסך-סיום.png"))[0])
with zipfile.ZipFile("out/כתוביות.zip","w") as z:
    for f in sorted(os.listdir("out/כתוביות")): z.write("out/כתוביות/"+f,f)
