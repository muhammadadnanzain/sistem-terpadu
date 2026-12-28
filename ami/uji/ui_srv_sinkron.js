process.env.MOCK_AUD='436540061691-7kmrc1l897odv6v2tsti1772l5tm8q9a.apps.googleusercontent.com';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const makeEnv=require('/home/claude/ami_test/gas_mock_v1.19.js');
const SECRET='kunci-rahasia-uji-0123456789',ROOT='/home/claude/sistem-terpadu/ami';
const M=makeEnv('/home/claude/sistem-terpadu/backend/mauth_v1.1',{ADMIN_UTAMA_EMAIL:'utama@ulm.ac.id',MAUTH_SECRET:SECRET});M.ctx.setup();
M.call('tok:utama@ulm.ac.id','unitImpor',{rows:[
 {unit_id:'F01',tingkat:'FAK',nama:'Fakultas Perikanan dan Ilmu Kelautan',induk_id:'UNIV'},
 {unit_id:'J01',tingkat:'JUR',nama:'Jurusan Sosial Ekonomi Perikanan',induk_id:'F01'},
 {unit_id:'P01',tingkat:'PRODI',nama:'S-1 Sosial Ekonomi Perikanan',induk_id:'J01'},
 {unit_id:'P09',tingkat:'PRODI',nama:'Tanpa Jenjang',induk_id:'J01'}]});
const A=makeEnv('/home/claude/sistem-terpadu/backend/ami_v1.19',{AUTH_MODE:'mauth',MAUTH_SECRET:SECRET,MAUTH_URL:'https://script.google.com/macros/s/TEST/exec'},(u,o)=>({getResponseCode:()=>200,getContentText:()=>M.ctx.doPost({postData:{contents:o.payload}}).getContent()}));
A.ctx.setupSheets();A.ctx.isiDataContoh();
http.createServer((q,s)=>{
  if(q.method==='OPTIONS'){s.writeHead(204,{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'});return s.end();}
  if(q.method==='POST'){let b='';q.on('data',d=>b+=d);q.on('end',()=>{const out=A.ctx.doPost({postData:{contents:b}}).getContent();s.writeHead(200,{'Content-Type':'application/json','Access-Control-Allow-Origin':'*'});s.end(out);});return;}
  let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index_v1.19.html';
  if(!f.startsWith(ROOT)||!fs.existsSync(f)){s.writeHead(404);return s.end();}
  let c=fs.readFileSync(f);if(f.endsWith('config_v1.19.js'))c=c.toString().replace(/API_URL: '[^']*'/,"API_URL: 'http://localhost:8770/api'");
  s.writeHead(200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':'text/plain'});s.end(c);
}).listen(8770);
