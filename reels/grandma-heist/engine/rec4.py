from playwright.sync_api import sync_playwright
import base64,json,urllib.request,subprocess,os,glob
S="/tmp/claude-0/s/859457835183/scratchpad/"
A="https://david-barber.davidbarber.workers.dev/api/"
def route(r):
    q=r.request;p=q.url.split("/api/")[1]
    if q.method=="GET" and p.startswith("free"): d=subprocess.run(["curl","-s",A+p],capture_output=True).stdout
    elif p.startswith("hold"): d=json.dumps(dict(hold="x",secs=300)).encode()   # never reaches the real calendar
    else: print("blocked",q.method,p); return r.abort()
    r.fulfill(status=200,body=d,headers={"content-type":"application/json","access-control-allow-origin":"*"})
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/opt/pw-browsers/chromium");c=b.new_context(viewport=dict(width=390,height=693),device_scale_factor=2,is_mobile=True,has_touch=True);g=c.new_page()
    g.route("**/api/**",route);g.goto("http://localhost:8123/index.html");g.wait_for_timeout(1500)
    fr=[];s=c.new_cdp_session(g)
    def f(e):
        fr.append((e["metadata"]["timestamp"],e["data"]))
        try: s.send("Page.screencastFrameAck",dict(sessionId=e["sessionId"]))
        except Exception: pass
    s.on("Page.screencastFrame",f);s.send("Page.startScreencast",dict(format="jpeg",quality=95,maxWidth=780,maxHeight=1386))
    vis="[...document.querySelectorAll('#diary button')].filter(e=>e.offsetParent).map(e=>e.id+'|'+e.className+'|'+e.innerText.trim().replace(/\\n/g,' ').slice(0,24)).join('; ')"
    sh=lambda n:g.screenshot(path=S+f"b{n}.png")
    g.click("button.seat",force=True);g.wait_for_timeout(1800)
    g.click("#hello");g.wait_for_timeout(1500);sh(0);print(g.evaluate(vis)[:700])
    for i,sel in enumerate((os.environ.get("CL") or "").split("@@")):
        if sel: g.click(sel);g.wait_for_timeout(1300);sh(i+1);print(i+1,g.evaluate(vis)[:900])
    s.send("Page.stopScreencast")
    for x in glob.glob(S+"sc/*"): os.remove(x)
    t0=fr[0][0]
    with open(S+"sc/list.txt","w") as o:
        for i,(t,d) in enumerate(fr):
            open(S+f"sc/{i:04d}.jpg","wb").write(base64.b64decode(d));n=fr[i+1][0] if i+1<len(fr) else t+.5;o.write(f"file {i:04d}.jpg\nduration {n-t:.4f}\n")
    print(len(fr),fr[-1][0]-t0)
