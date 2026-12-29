from playwright.sync_api import sync_playwright
ok=bad=0
def cek(n,c):
    global ok,bad
    print(('  ok   ' if c else '  GAGAL ')+n); ok+=bool(c); bad+=(not c)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':1000,'height':800}); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('dialog',lambda d:d.accept())
    pg.route('**/accounts.google.com/**',lambda r:r.abort())
    pg.add_init_script("sessionStorage.setItem('mauth_token','tok:utama@ulm.ac.id');localStorage.setItem('onb_mauth_utama@ulm.ac.id','1')")
    pg.goto('http://localhost:8780/portal/index_mauth_v1.2.html'); pg.wait_for_timeout(1200)
    pg.click('#tabs button[data-t="penetapan"]'); pg.wait_for_timeout(800)
    pg.click('#tbh'); pg.wait_for_selector('#tp')
    cek('peran berupa dropdown (select)', pg.evaluate("document.querySelector('#tp').tagName")=='SELECT')
    opts=pg.locator('#tp option').all_inner_texts(); print('   opsi:',opts)
    cek('opsi pertama = blokir, lalu peran valid AMI', 'blokir' in opts[0] and 'admin' in opts and 'auditor' in opts and 'enumerator' in opts)
    pg.select_option('#te','kaprodi@ulm.ac.id'); pg.select_option('#tp','auditor')
    pg.screenshot(path='/home/claude/shot/penetapan_dropdown_v1.2.png')
    pg.click('#sim'); pg.wait_for_timeout(900)
    cek('tersimpan: baris kaprodi / ami / auditor', 'auditor' in pg.inner_text('tbody') and 'kaprodi@ulm.ac.id' in pg.inner_text('tbody'))
    pg.click('[data-e="kaprodi@ulm.ac.id"]'); pg.wait_for_selector('#tp')
    cek('ubah: nilai awal auditor terpilih', pg.input_value('#tp')=='auditor')
    pg.select_option('#tp',''); pg.click('#sim'); pg.wait_for_timeout(900)
    cek('pilih blokir: tersimpan sebagai blokir', 'blokir' in pg.inner_text('tbody'))
    # lingkup data
    pg.click('#tbh'); pg.wait_for_selector('#l1')
    cek('lingkup: 3 dropdown (prodi, jurusan, fakultas), tanpa kotak teks', pg.locator('details.ms').count()==3 and pg.locator('#l1 input[type=text]').count()==0)
    pg.click('#l1 summary'); pg.check('#l1 input[value="P01"]'); pg.check('#l1 input[value="P02"]')
    pg.click('#l3 summary'); pg.check('#l3 input[value="F01"]')
    cek('ringkasan menampilkan pilihan', 'P01, P02' in pg.inner_text('#l1 summary') and 'F01' in pg.inner_text('#l3 summary'))
    pg.screenshot(path='/home/claude/shot/penetapan_lingkup_v1.2.png')
    pg.select_option('#te','dosen@ulm.ac.id'); pg.select_option('#tp','auditor'); pg.click('#sim'); pg.wait_for_timeout(900)
    t=pg.inner_text('tbody'); cek('tersimpan: P01,P02 / F01', 'P01,P02' in t.replace(' ','') and 'F01' in t)
    pg.click('[data-e="dosen@ulm.ac.id"]'); pg.wait_for_selector('#l1')
    cek('ubah: pilihan lama tercentang', pg.is_checked('#l1 input[value="P01"]') and pg.is_checked('#l1 input[value="P02"]') and pg.is_checked('#l3 input[value="F01"]') and not pg.is_checked('#l2 input >> nth=0'))
    cek('tanpa galat JS', not errs)
    b.close()
print('LULUS',ok,'GAGAL',bad)
