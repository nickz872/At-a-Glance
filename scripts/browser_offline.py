"""Run with Python Playwright and a local Chromium. Every request is intercepted."""
from pathlib import Path
from os import getenv
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://glance.test"
SDK = """
window.calls = [];
window.signInForTest = (id) => {
  window.sessionForTest = {access_token:'session-'+id, user:{id,email:id+'@example.test'}};
  window.authChanged('SIGNED_IN', window.sessionForTest);
};
window.supabase = {createClient(_url, _key, options) {
  if (options.auth.flowType !== 'pkce') throw Error('PKCE required');
  return {auth:{
    async getSession(){return {data:{session:window.sessionForTest||null}};},
    onAuthStateChange(cb){window.authChanged=cb;},
    async signInWithOtp(opts){window.calls.push(opts);return {};},
    async signInWithOAuth(opts){window.calls.push(opts);return {data:{url:'https://provider.test'}};},
    async signOut(){window.sessionForTest=null;return {};}
  }}
}};
"""

def check(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 810}, service_workers="block")
    page.set_default_timeout(4000)
    errors, calls = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))

    def route(req):
        url = req.request.url
        if url == ORIGIN + "/":
            req.fulfill(path=ROOT / "index.html")
        elif url == ORIGIN + "/app.js":
            req.fulfill(path=ROOT / "app.js")
        elif url.endswith("/supabase.js"):
            req.fulfill(body=SDK, content_type="application/javascript")
        elif "/functions/v1/" in url:
            name = url.rsplit("/",1)[1]
            if req.request.method == "OPTIONS":
                req.fulfill(status=204, headers={"Access-Control-Allow-Origin":ORIGIN,
                    "Access-Control-Allow-Headers":"authorization, apikey, content-type"})
                return
            account = req.request.headers["authorization"].split("-")[-1]
            payload = req.request.post_data_json
            calls.append((name,account,payload))
            if name == "glance-context":
                response = dict(displays=[dict(position=1,matter_id="item",text="Next "+account,priority=True)],
                    matters=[dict(id="item",title="Private "+account,next_action="Follow up",status="active")],
                    interactions=[],revision=1,subscription=dict(status="none"))
            elif name == "glance-article":
                response = dict(title="Guide "+account, introduction="Test", sections=[],steps=["Do this"])
            elif name == "glance-chat-actions":
                response = dict(reply="Reply",revision=1)
            else:
                errors.append(name)
                req.abort()
                return
            req.fulfill(json=response, headers={"Access-Control-Allow-Origin":ORIGIN})
        else:
            req.abort()
    page.route("**/*",route)
    page.goto(ORIGIN)
    assert not errors,errors
    page.wait_for_function("!!window.authChanged")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
    page.click(".sample-preview summary")
    for i in range(1,6):
        page.click(f"#preview [data-position='{i}']")
        assert "Sample" in page.inner_text("#readerContent")
        if i==1:
            page.keyboard.press("Escape")
        elif i==2:
            box = page.locator("#readerBottomGrip").bounding_box()
            x,y = box["x"]+10, box["y"]+5
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(x,y-110,steps=5)
            page.mouse.up()
        else:
            page.click("#readerClose")
        page.wait_for_selector("#articleSheet",state="hidden")
    assert not calls
    page.fill("#email","test@example.test")
    page.click("#emailAccess")
    page.wait_for_selector("#sent")
    page.click("#backLogin")
    page.click("#googleAccess")
    page.click("#githubAccess")
    auth = page.evaluate("window.calls")
    assert auth[0] == dict(email="test@example.test", options=dict(shouldCreateUser=True, emailRedirectTo=ORIGIN+"/"))
    assert auth[1:] == [dict(provider=provider, options=dict(redirectTo=ORIGIN+"/")) for provider in ("google","github")]
    for account in ("first","second"):
        page.evaluate("id=>window.signInForTest(id)",account)
        page.wait_for_selector(f"#board :text('Next {account}')")
        page.click("#board [data-position='2']")
        assert "How this advice element works" in page.inner_text("#readerContent")
        page.click("#readerClose")
        for _ in range(2):
            page.click("#board [data-position='1']")
            page.wait_for_selector(f"#readerContent :text('Guide {account}')")
            page.click("#readerClose")
        assert len([c for c in calls if c[:2]==("glance-article",account)])==1
        page.fill("#prompt","Synthetic question")
        page.click("#send")
        page.wait_for_function("document.getElementById('prompt').value===''")
        assert any(c[:2]==("glance-chat-actions",account) for c in calls)
        page.click("[data-tab=account]")
        page.click(".matter-link")
        page.click("#closeModal")
        page.click("#signout")
        page.wait_for_selector("#login")
        assert page.locator("#modalContent").text_content()==""
        assert not errors,errors
    page.close()
    print(f"PASS {width}px: samples, dismissal, sign-in options, chat, guide cache, sign-out and account switch")

if __name__ == "__main__":
    with sync_playwright() as p:
        chromium=p.chromium.launch(executable_path=getenv("CHROMIUM_EXECUTABLE"),headless=True)
        for width in [320,360,390,768,1280]:
            check(chromium,width)
        chromium.close()
