import hmac,hashlib,base64,json,time,urllib.request
from playwright.sync_api import sync_playwright
B='http://localhost:8780'
def b64(b): return base64.urlsafe_b64encode(b).rstrip(b'=').decode()
def amitok(peran,**k):
    p=b64(json.dumps(dict(sub='x@ulm.ac.id',nama='Uji AMI',aud='ami',iat=int(time.time()),exp=int(time.time())+3600,peran=peran,**k)).encode())
    return p+'.'+b64(hmac.new(b'kunci-rahasia-uji-0123456789',p.encode(),hashlib.sha256).digest())
def fault(t,m): urllib.request.urlopen(B+'/fault?t=%s&mode=%s'%(t,m)).read()
def api(a,tok): 
    r=urllib.request.Request(B+'/m',data=json.dumps({'action':a,'token':tok}).encode()); return json.loads(urllib.request.urlopen(r).read())
ok=bad=0
def cek(n,c):
    global ok,bad
    print(('  ok   ' if c else '  GAGAL ')+n); ok+=bool(c); bad+=(not c)
def ctxpage(b,email=None,timeout=None,url='/portal/index_mauth_v1.2.html',amitoken=None,onb=False):
    ctx=b.new_context(viewport={'width':1200,'height':800}); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.on('dialog',lambda d:d.accept())
    pg.route('**/accounts.google.com/**',lambda r:r.abort())
    pg.route('**/cdn.jsdelivr.net/**',lambda r:r.fulfill(path='/home/claude/ami_test/chart.umd.min.js',content_type='text/javascript'))
    js=''
    if timeout: js+='window.UIS_TIMEOUT_MS=%d;'%timeout
    if email: js+="try{sessionStorage.setItem('mauth_token','tok:%s')}catch(e){}"%email
    if not onb: js+="try{['utama@ulm.ac.id','kaprodi@ulm.ac.id','x@ulm.ac.id'].forEach(function(e){localStorage.setItem('onb_mauth_'+e,'1');localStorage.setItem('onb_ami_'+e,'1')})}catch(e){}"
    if js: pg.add_init_script(js)
    return ctx,pg,errs
fault('m','none'); fault('a','none')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    print('== Portal v1.2')
    ctx,pg,errs=ctxpage(b,'utama@ulm.ac.id',onb=True)
    pg.goto(B+'/portal/index_mauth_v1.2.html'); pg.wait_for_selector('#uis-onb[open]',timeout=8000)
    pg.wait_for_function("!document.getElementById('uis-splash')",timeout=5000); cek('splash hilang setelah siap', True)
    cek('panduan awal tampil pada login pertama', 'Selamat datang' in pg.inner_text('#uis-onb'))
    pg.screenshot(path='/home/claude/shot/st_onboarding.png')
    pg.click('#uis-onb .uis-ok'); pg.reload(); pg.wait_for_selector('.tabs button',timeout=8000); pg.wait_for_timeout(1200)
    cek('panduan tidak muncul lagi setelah ditutup', not pg.evaluate("!!document.querySelector('#uis-onb[open]')"))
    pg.click('#pdn'); cek('tombol Panduan membuka lagi', pg.evaluate("!!document.querySelector('#uis-onb[open]')")); pg.click('#uis-onb .uis-ok')
    pg.click('#tabs button[data-t="dashboard"]'); pg.wait_for_selector('#mmS',timeout=8000)
    cek('Dashboard: kartu ringkasan + pemeliharaan', 'Pengguna terdaftar' in pg.inner_text('#view') and 'Mode pemeliharaan' in pg.inner_text('#view'))
    pg.screenshot(path='/home/claude/shot/st_dashboard.png')
    # skeleton saat lambat
    fault('m','slow'); pg.click('#tabs button[data-t="pengguna"]'); pg.wait_for_timeout(500)
    cek('skeleton tampil saat memuat', pg.locator('.uis-sk').count()>0)
    pg.screenshot(path='/home/claude/shot/st_skeleton.png'); pg.wait_for_selector('#view table',timeout=15000); fault('m','none')
    # 500
    fault('m','500'); pg.click('#tabs button[data-t="pengguna"]'); pg.wait_for_selector('.uis-state',timeout=8000)
    cek('server 500: halaman galat + Coba lagi', '500' in pg.inner_text('.uis-state') and pg.locator('[data-uis=coba]').count()==1)
    pg.screenshot(path='/home/claude/shot/st_500.png')
    fault('m','none'); pg.click('[data-uis=coba]'); pg.wait_for_selector('#view table',timeout=8000); cek('Coba lagi memulihkan tampilan', pg.locator('.uis-state').count()==0)
    fault('m','bad'); pg.click('#tabs button[data-t="log"]'); pg.wait_for_selector('.uis-state',timeout=8000)
    cek('respon bukan JSON: galat server', 'server' in pg.inner_text('.uis-state').lower()); fault('m','none')
    # offline
    ctx.set_offline(True); pg.click('#tabs button[data-t="pengguna"]'); pg.wait_for_selector('.uis-state',timeout=8000)
    cek('offline: halaman "Anda sedang offline"', 'offline' in pg.inner_text('.uis-state').lower()); pg.screenshot(path='/home/claude/shot/st_offline.png'); ctx.set_offline(False)
    cek('tanpa galat JS (portal admin)', not errs); ctx.close()
    # timeout
    ctx,pg,errs=ctxpage(b,'utama@ulm.ac.id',timeout=1500)
    pg.goto(B+'/portal/index_mauth_v1.2.html'); pg.wait_for_selector('.tabs button',timeout=8000)
    fault('m','slow'); pg.click('#tabs button[data-t="pengguna"]'); pg.wait_for_selector('.uis-state',timeout=8000)
    cek('timeout: halaman "Server tidak merespons"', 'tidak merespons' in pg.inner_text('.uis-state')); pg.screenshot(path='/home/claude/shot/st_timeout.png'); fault('m','none'); ctx.close()
    # pemeliharaan
    ctx,pg,errs=ctxpage(b,'utama@ulm.ac.id')
    pg.goto(B+'/portal/index_mauth_v1.2.html'); pg.wait_for_selector('.tabs button',timeout=8000)
    pg.evaluate("localStorage.setItem('onb_mauth_utama@ulm.ac.id','1')")
    pg.click('#tabs button[data-t="dashboard"]'); pg.wait_for_selector('#mmS'); pg.check('#mmA'); pg.fill('#mmP','Pemeliharaan sampai pukul 14.00 WITA'); pg.click('#mmS'); pg.wait_for_selector('#uis-banner',timeout=6000)
    cek('Admin Utama: banner pemeliharaan aktif', 'pemeliharaan' in pg.inner_text('#uis-banner').lower())
    cek('status publik melaporkan pemeliharaan', json.loads(urllib.request.urlopen(urllib.request.Request(B+'/m',data=b'{"action":"status"}')).read())['data']['maintenance'] is True)
    r=api('me','tok:kaprodi@ulm.ac.id'); cek('backend menolak non-admin saat pemeliharaan (MAINTENANCE)', r.get('error')=='MAINTENANCE')
    r=api('me','tok:utama@ulm.ac.id'); cek('backend tetap melayani Admin Utama', r.get('ok') is True)
    ctx2,pg2,e2=ctxpage(b,'kaprodi@ulm.ac.id'); pg2.goto(B+'/portal/index_mauth_v1.2.html'); pg2.wait_for_selector('.uis-state.maint',timeout=8000)
    cek('non-admin melihat halaman pemeliharaan + pesan', 'pukul 14.00' in pg2.inner_text('.uis-state')); pg2.screenshot(path='/home/claude/shot/st_maint.png')
    ctx3,pg3,e3=ctxpage(b); pg3.goto(B+'/portal/index_mauth_v1.2.html'); pg3.wait_for_selector('.uis-state.maint',timeout=8000); cek('belum login: halaman pemeliharaan', True)
    # AMI saat pemeliharaan
    ctx4,pg4,e4=ctxpage(b); pg4.goto(B+'/ami/index_v1.20.html#token='+amitok('enumerator',prodi_id='P01')); pg4.wait_for_selector('.uis-state.maint',timeout=8000); cek('AMI: non-admin melihat pemeliharaan', True)
    ctx5,pg5,e5=ctxpage(b); pg5.goto(B+'/ami/index_v1.20.html#token='+amitok('admin')); pg5.wait_for_selector('#uis-banner',timeout=8000); pg5.wait_for_timeout(1500)
    cek('AMI: admin lolos + banner', pg5.locator('.uis-state.maint').count()==0 and 'pemeliharaan' in pg5.inner_text('#uis-banner').lower())
    pg.click('#mmA'); pg.click('#mmS'); pg.wait_for_timeout(1000)
    cek('dimatikan: banner hilang', pg.locator('#uis-banner').count()==0)
    pg2.reload(); pg2.wait_for_selector('#tabs',timeout=8000); pg2.wait_for_timeout(1000); cek('non-admin kembali normal setelah pemeliharaan dimatikan', pg2.locator('.uis-state.maint').count()==0)
    cek('tanpa galat JS (pemeliharaan)', not (errs or e2 or e3 or e4 or e5))
    for c in (ctx,ctx2,ctx3,ctx4,ctx5): c.close()
    # 404
    ctx,pg,errs=ctxpage(b); r=pg.goto(B+'/portal/tidak-ada.html'); cek('404: halaman tidak ditemukan', r.status==404 and 'Halaman tidak ditemukan' in pg.inner_text('body')); pg.screenshot(path='/home/claude/shot/st_404.png'); ctx.close()
    # landing
    ctx,pg,errs=ctxpage(b); pg.goto(B+'/'); pg.wait_for_function("document.getElementById('st').textContent!='Memeriksa status…'",timeout=9000); cek('landing: status sistem tampil', 'Sistem normal' in pg.inner_text('#st') or 'dapat diperiksa' in pg.inner_text('#st')); print('   landing:',pg.inner_text('#st')); ctx.close()
    print('== AMI v1.20')
    ctx,pg,errs=ctxpage(b,onb=True); pg.goto(B+'/ami/index_v1.20.html#token='+amitok('admin')); pg.wait_for_selector('#uis-onb[open]',timeout=9000)
    pg.wait_for_function("!document.getElementById('uis-splash')",timeout=5000); cek('AMI: splash hilang + panduan awal', 'Selamat datang' in pg.inner_text('#uis-onb')); pg.screenshot(path='/home/claude/shot/st_ami_onb.png'); pg.click('#uis-onb .uis-ok')
    pg.click('#tabs button:has-text("Data Prodi")'); pg.wait_for_timeout(1000); cek('AMI: Data Prodi tetap berfungsi + tombol sinkron', pg.locator('#mSync').count()==1)
    fault('a','500'); pg.click('#tabs button:has-text("Pohon Unit")'); pg.wait_for_selector('.uis-state',timeout=9000)
    cek('AMI: server 500 -> halaman galat + Coba lagi', '500' in pg.inner_text('.uis-state') and pg.locator('[data-uis=coba]').count()==1); pg.screenshot(path='/home/claude/shot/st_ami_500.png')
    fault('a','none'); pg.click('[data-uis=coba]'); pg.wait_for_timeout(1500); cek('AMI: Coba lagi memulihkan', pg.locator('.uis-state').count()==0)
    ctx.set_offline(True); pg.click('#tabs button:has-text("Data Prodi")'); pg.wait_for_selector('.uis-state',timeout=8000); cek('AMI: offline', 'offline' in pg.inner_text('.uis-state').lower()); ctx.set_offline(False)
    cek('AMI: tanpa galat JS', not errs); ctx.close()
    ctx,pg,errs=ctxpage(b,timeout=1500); fault('a','slow'); pg.goto(B+'/ami/index_v1.20.html#token='+amitok('admin')); pg.wait_for_selector('.uis-state',timeout=9000)
    cek('AMI: timeout saat memuat awal', 'tidak merespons' in pg.inner_text('.uis-state')); fault('a','none'); ctx.close()
    b.close()
print('LULUS',ok,'GAGAL',bad)
