const http=require('http');
const fs=require('fs');
const path=require('path');

const {randomUUID}=require('crypto');
const contactLimits=new Map();
function contactJson(res,status,body){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(JSON.stringify(body));
}
async function websiteContact(req,res){
  const upstream=process.env.ODONTOFLOW_API_URL;
  if(!upstream)return contactJson(res,503,{error:'unavailable'});
  const route=new URL('/api/v1/website/contact',upstream);
  if(req.method==='GET'){
    try{
      const response=await fetch(route,{signal:AbortSignal.timeout(10000)});
      const body=await response.json();
      return contactJson(res,response.ok&&body.available?200:503,{available:Boolean(response.ok&&body.available)});
    }catch{return contactJson(res,503,{available:false})}
  }
  if(req.method!=='POST')return contactJson(res,405,{error:'method_not_allowed'});
  const origin=req.headers.origin;
  if(origin!=='https://drarebecamaral.com.br'&&origin!=='https://www.drarebecamaral.com.br')
    return contactJson(res,403,{error:'invalid_origin'});
  if(!String(req.headers['content-type']||'').startsWith('application/json'))return contactJson(res,415,{error:'invalid_content_type'});
  let size=0,raw='';
  try{
    for await(const chunk of req){
      size+=chunk.length;
      if(size>8192){contactJson(res,413,{error:'too_large'});req.resume();return}
      raw+=chunk.toString('utf8');
    }
  }catch{return contactJson(res,400,{error:'invalid_contact'})}
  let body;
  try{body=JSON.parse(raw)}catch{return contactJson(res,400,{error:'invalid_contact'})}
  if(!body||typeof body!=='object'||Array.isArray(body))return contactJson(res,400,{error:'invalid_contact'});
  const phone=typeof body.phone==='string'?body.phone.replace(/\D/g,''):'';
  const normalized=phone.length===10||phone.length===11?'55'+phone:phone;
  if(typeof body.name!=='string'||body.name.trim().length<2||body.name.length>100||
    !/^55[1-9]\d{9,10}$/.test(normalized)||!['Implante dentário','Cirurgia de siso','Outro atendimento'].includes(body.treatment)||
    !['Centro','Cidade Praiana','Ainda não sei'].includes(body.unit)||typeof body.message!=='string'||
    body.message.trim().length<2||body.message.length>1500||body.consent!==true||
    (body.company!==undefined&&body.company!=='')||typeof body.page!=='string'||body.page.length>250||
    !/^\/(?!\/)[^\r\n]*$/.test(body.page)||
    (body.requestId!==undefined&&(typeof body.requestId!=='string'||!/^([a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12})$/i.test(body.requestId))))
    return contactJson(res,400,{error:'invalid_contact'});
  const now=Date.now();
  for(const [key,value] of contactLimits)if(value.until<now)contactLimits.delete(key);
  const ip=String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'unknown').split(',')[0].trim().slice(0,100);
  const quota=contactLimits.get(ip)||{until:now+3600000,count:0};
  if(quota.count>=20||(!contactLimits.has(ip)&&contactLimits.size>=10000))return contactJson(res,429,{error:'contact_limit'});
  quota.count++;contactLimits.set(ip,quota);
  const payload={requestId:body.requestId||randomUUID(),name:body.name.trim(),phone:normalized,
    treatment:body.treatment,unit:'Cidade Praiana',message:body.message.trim(),page:body.page,consent:true,company:''};
  try{
    const response=await fetch(route,{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://drarebecamaral.com.br'},
      body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
    const result=await response.json();
    if(!response.ok||result.received!==true)return contactJson(res,response.status===429?429:503,{error:response.status===429?'contact_limit':'unavailable'});
    return contactJson(res,200,{received:true,requestId:payload.requestId});
  }catch{return contactJson(res,503,{error:'unavailable'})}
}

const root=path.resolve(__dirname);
const officialHost='drarebecamaral.com.br';
const mimes={
  '.html':'text/html; charset=utf-8',
  '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8',
  '.txt':'text/plain; charset=utf-8',
  '.xml':'application/xml; charset=utf-8',
  '.webp':'image/webp',
  '.svg':'image/svg+xml',
  '.ico':'image/x-icon',
  '.png':'image/png',
  '.jpg':'image/jpeg',
  '.jpeg':'image/jpeg',
  '.mp4':'video/mp4'
};

function fileForRequest(rawUrl){
  let pathname;
  try{pathname=decodeURIComponent(rawUrl.split('?')[0])}catch{return {status:400}}
  // One source of truth for the primary cinematic homepage; legacy home kept unlisted.
  if(pathname==='/')pathname='/experiencia-implantes/index.html';
  else if(pathname==='/site-anterior/'||pathname==='/site-anterior')pathname='/index.html';
  let file=path.resolve(root,'.'+pathname);
  if(!path.extname(file))file=path.join(file,'index.html');
  if(file!==root&&!file.startsWith(root+path.sep))return {status:403};
  return {file};
}

http.createServer((req,res)=>{
  const host=(req.headers.host||'').split(':')[0].toLowerCase();
  if(host===`www.${officialHost}`){
    res.writeHead(301,{Location:`https://${officialHost}${req.url}`});
    return res.end();
  }
  if(req.url==='/health'){res.writeHead(200);return res.end('ok')}
  const queryStart=req.url.indexOf('?');
  const requestPath=queryStart===-1?req.url:req.url.slice(0,queryStart);
  if((req.method==='GET'||req.method==='HEAD')&&['/experiencia-implantes','/experiencia-implantes/','/experiencia-implantes/index.html','/index.html'].includes(requestPath)){
    res.writeHead(301,{Location:'/'+(queryStart===-1?'':req.url.slice(queryStart)),'Cache-Control':'no-cache'});
    return res.end();
  }
  if(req.url.split('?')[0]==='/favicon.ico'){
    res.writeHead(301,{Location:'/favicon.svg','Cache-Control':'public, max-age=86400'});
    return res.end();
  }
  if(req.url.split('?')[0]==='/api/review-position-event'){
    if(req.method!=='POST')return contactJson(res,405,{error:'method_not_allowed'});
    if(req.headers.origin!=='https://drarebecamaral.com.br')return contactJson(res,403,{error:'invalid_origin'});
    if(!String(req.headers['content-type']||'').startsWith('text/plain'))return contactJson(res,415,{error:'invalid_content_type'});
    let raw='',size=0;
    (async()=>{try{for await(const chunk of req){size+=chunk.length;if(size>128){contactJson(res,413,{error:'too_large'});req.resume();return}raw+=chunk.toString('utf8')}
    const m=/^(top|bottom):(view|whatsapp)$/.exec(raw);if(!m)return contactJson(res,400,{error:'invalid_event'});
    // Only anonymous experiment events; no IDs, IPs, health details, answers, names, or contact data are recorded here.
    console.log('review_position_v1 '+m[1]+' '+m[2]);res.writeHead(204,{'Cache-Control':'no-store'});res.end();
    }catch{if(!res.headersSent)contactJson(res,400,{error:'invalid_event'})}})();return;
  }

  if(req.url.split('?')[0]==='/api/implant-motion-event'){
    if(req.method!=='POST')return contactJson(res,405,{error:'method_not_allowed'});
    if(req.headers.origin!=='https://drarebecamaral.com.br')return contactJson(res,403,{error:'invalid_origin'});
    if(!String(req.headers['content-type']||'').startsWith('text/plain'))return contactJson(res,415,{error:'invalid_content_type'});
    let raw='',size=0;
    (async()=>{try{
      for await(const chunk of req){size+=chunk.length;if(size>128){contactJson(res,413,{error:'too_large'});req.resume();return}raw+=chunk.toString('utf8')}
      const allowed=/^(?:implant_motion_view|implant_motion_play:manual|implant_motion_progress:(?:25|50|75)|implant_motion_complete:watched|implant_motion_cta_click|implant_map_(?:start|complete):motion_(?:watched|partial|not_played|unseen))$/;
      if(!allowed.test(raw))return contactJson(res,400,{error:'invalid_event'});
      // Fixed whitelist only: never log request headers, IP, IDs, or patient information.
      console.log('implant_motion_v1 '+raw);res.writeHead(204,{'Cache-Control':'no-store'});res.end();
    }catch{if(!res.headersSent)contactJson(res,400,{error:'invalid_event'})}})();return;
  }
  if(req.url.split('?')[0]==='/api/odontoflow/contact'){websiteContact(req,res).catch(()=>contactJson(res,503,{error:'unavailable'}));return;}
  const resolved=fileForRequest(req.url);
  if(resolved.status){res.writeHead(resolved.status);return res.end(resolved.status===400?'Bad request':'Forbidden')}
  fs.readFile(resolved.file,(error,data)=>{
    if(error){res.writeHead(404);return res.end('Not found')}
    const ext=path.extname(resolved.file).toLowerCase();
    const headers={
      'Content-Type':mimes[ext]||'application/octet-stream',
      'Cache-Control':['.html','.js','.css'].includes(ext)?'no-cache':'public, max-age=86400',
      'X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'strict-origin-when-cross-origin'
    };
    if((host&&host!==officialHost)||requestPath==='/site-anterior/'||requestPath==='/site-anterior')headers['X-Robots-Tag']='noindex, nofollow';

    if(ext==='.mp4'){
      headers['Accept-Ranges']='bytes';headers['Content-Length']=data.length;
      const requested=req.headers.range;
      if(requested){
        const match=/^bytes=(\d*)-(\d*)$/.exec(requested);
        let start,end;
        if(match&&(match[1]||match[2])){
          if(!match[1]){const suffix=Number(match[2]);if(Number.isSafeInteger(suffix)&&suffix>0){start=Math.max(0,data.length-suffix);end=data.length-1}}
          else{start=Number(match[1]);end=match[2]?Math.min(Number(match[2]),data.length-1):data.length-1}
        }
        if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=data.length||end<start){
          headers['Content-Range']='bytes */'+data.length;headers['Content-Length']=0;res.writeHead(416,headers);return res.end();
        }
        const chunk=data.subarray(start,end+1);headers['Content-Range']='bytes '+start+'-'+end+'/'+data.length;headers['Content-Length']=chunk.length;
        res.writeHead(206,headers);return res.end(req.method==='HEAD'?undefined:chunk);
      }
      if(req.method==='HEAD'){res.writeHead(200,headers);return res.end()}
    }
    res.writeHead(200,headers);
    res.end(data);
  });
}).listen(process.env.PORT||3000,()=>console.log('Rebeca Hub running'));
