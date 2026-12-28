import hmac,hashlib,base64,json,time
from playwright.sync_api import sync_playwright
def b64(b): return base64.urlsafe_b64encode(b).rstrip(b'=').decode()
def tok(peran,**k):
    p=b64(json.dumps(dict(sub='x@ulm.ac.id',nama='Uji Portal',aud='ami',iat=int(time.time()),exp=int(time.time())+3600,peran=peran,**k)).encode())
    return p+'.'+b64(hmac.new(b'kunci-rahasia-uji-0123456789',p.encode(),hashlib.sha256).digest())
ok=bad=0
def cek(n,c):
    global ok,bad
    print(('  ok   ' if c else '  GAGAL ')+n); ok+=bool(c); bad+=(not c)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    def page():
        pg=b.new_page(viewport={'width':1300,'height':1000}); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.route('**/accounts.google.com/**',lambda r:r.abort())
        pg.route('**/cdn.jsdelivr.net/**',lambda r:r.fulfill(path='/home/claude/ami_test/chart.umd.min.js',content_type='text/javascript'))
        return pg,errs
    pg,errs=page(); pg.goto('http://localhost:8770/#token='+tok('admin')); pg.wait_for_timeout(2000)
    pg.get_by_text('Data Prodi',exact=False).first.click(); pg.wait_for_timeout(1200)
    cek('tombol Sinkronkan dari portal tampil', pg.locator('#mSync').count()==1)
    pg.click('#mSync'); pg.wait_for_selector('#skGo',timeout=8000)
    t=pg.inner_text('#mbox')
    cek('pratinjau memuat unit baru/diubah dan dilewati', 'Tanpa Jenjang' in t and 'Jenjang tidak terbaca' in t and 'Sosial Ekonomi Perikanan' in t)
    cek('daftar hanya-di-AMI tampil', 'tidak ada di portal' in t)
    pg.screenshot(path='/tmp/sinkron_pratinjau.png')
    pg.click('#skGo'); pg.wait_for_timeout(2500)
    pg.click('#mSync'); pg.wait_for_selector('#skGo',timeout=8000)
    cek('setelah terapkan: tidak ada perubahan lagi (tombol terapkan nonaktif)', pg.locator('#skGo').is_disabled())
    pg.click('#skX'); pg.wait_for_timeout(300)
    cek('tabel Data Prodi memuat nama baru', 'S-1 Sosial Ekonomi Perikanan' in pg.inner_text('#view'))
    pg2,e2=page(); pg2.goto('http://localhost:8770/#token='+tok('kajur',jurusan_id='J01')); pg2.wait_for_timeout(2000)
    cek('non-admin tidak melihat menu/tombol sinkron', pg2.locator('#mSync').count()==0)
    cek('tanpa galat JS', not errs and not e2)
    b.close()
print('LULUS',ok,'GAGAL',bad)
