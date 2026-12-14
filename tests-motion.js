const fs=require('node:fs');
const assert=require('node:assert/strict');
const http=require('node:http');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const video='/assets/dra-rebeca-implante-motion-vertical-30s-whatsapp.mp4',poster='/assets/dra-rebeca-motion-implante-poster.jpg';
const html=fs.readFileSync('experiencia-implantes/index.html','utf8');
assert(html.indexOf('id="situacoes"')<html.indexOf('id="implantMotion"')&&html.indexOf('id="implantMotion"')<html.indexOf('id="mapa"'),'Motion placement');
const section=html.slice(html.indexOf('id="implantMotion"'),html.indexOf('id="mapa"'));
assert(section.includes('controls playsinline preload="none"')&&!/\bautoplay\b/.test(section),'Manual playback only');
for(const label of ['Avaliação do caso','Planejamento','Instalação do implante','Cicatrização e integração','Coroa sobre o implante','Quero entender meu caso'])assert(section.includes(label),'Missing '+label);
for(const f of [video,poster])assert(fs.existsSync('.'+f),'RELEASE BLOCKER: missing reviewed media '+f);
assert(fs.statSync('.'+video).size<1100000,'Video exceeds budget');
assert(fs.statSync('.'+poster).size<80000,'Poster exceeds budget');
const port=34579;
function request(path,headers={},method='GET',body){return new Promise((resolve,reject)=>{const req=http.request({host:'127.0.0.1',port,path,method,headers:{Host:'drarebecamaral.com.br',...headers}},res=>{let bytes=0;res.on('data',chunk=>bytes+=chunk.length);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,bytes}))});req.on('error',reject);req.end(body)})}
(async()=>{const child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
try{for(let i=0;i<30;i++){try{if((await request('/health')).status===200)break}catch(_){}await new Promise(r=>setTimeout(r,100))}
const full=await request(video);assert.equal(full.status,200);assert.equal(full.headers['content-type'],'video/mp4');assert.equal(full.headers['accept-ranges'],'bytes');
const partial=await request(video,{Range:'bytes=0-99'});assert.equal(partial.status,206);assert.equal(partial.bytes,100);assert.match(partial.headers['content-range'],/^bytes 0-99\//);
assert.equal((await request(video,{Range:'bytes=999999999-'})).status,416);
const head=await request(video,{},'HEAD');assert.equal(head.status,200);assert.equal(head.bytes,0);assert.equal(Number(head.headers['content-length']),full.bytes);
assert.equal((await request(poster)).headers['content-type'],'image/jpeg');
const headers={Origin:'https://drarebecamaral.com.br','Content-Type':'text/plain'};
for(const event of ['implant_motion_view','implant_motion_play:manual','implant_motion_progress:25','implant_motion_progress:50','implant_motion_progress:75','implant_motion_complete:watched','implant_motion_cta_click','implant_map_start:motion_watched','implant_map_complete:motion_watched'])assert.equal((await request('/api/implant-motion-event',headers,'POST',event)).status,204);
assert.equal((await request('/api/implant-motion-event',headers,'POST','unapproved_event')).status,400);
assert.equal((await request('/api/implant-motion-event',{...headers,Origin:'https://example.com'},'POST','implant_motion_view')).status,403);
console.log('OK - motion placement, asset budget, byte-range, media MIME and anonymous events');
}finally{child.kill()}})().catch(error=>{console.error(error);process.exitCode=1});
