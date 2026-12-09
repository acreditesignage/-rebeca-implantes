const fs=require('fs');
const http=require('http');
const {spawn}=require('child_process');

function assert(condition,message){if(!condition)throw new Error(message)}
function request(port,path,headers={}){return new Promise((resolve,reject)=>{const req=http.get({host:'127.0.0.1',port,path,headers},res=>{res.resume();res.on('end',()=>resolve({status:res.statusCode,headers:res.headers}))});req.on('error',reject)})}
function delay(ms){return new Promise(resolve=>setTimeout(resolve,ms))}

(async()=>{
  const domain='https://drarebecamaral.com.br';
  const whatsapp='5522992152206';
  const formattedWhatsapp='(22) 99215-2206';
  const assetVersion='cidade-praiana-20261209';
  const pages=[
    ['index.html',domain+'/'],
    ['implante-dentario-rio-das-ostras/index.html',domain+'/implante-dentario-rio-das-ostras/'],
    ['quanto-custa-implante-dentario/index.html',domain+'/quanto-custa-implante-dentario/'],
    ['implante-dentario-doi/index.html',domain+'/implante-dentario-doi/'],
    ['enxerto-osseo-implante/index.html',domain+'/enxerto-osseo-implante/'],
    ['cirurgia-siso-rio-das-ostras/index.html',domain+'/cirurgia-siso-rio-das-ostras/']
  ];
  const files=[...pages.map(([f])=>f),'assets/styles.css','assets/app.js','server.js','robots.txt','sitemap.xml','favicon.svg'];
  for(const f of files)assert(fs.existsSync(f),'Missing '+f);

  const expected=['CRO-RJ 55986',whatsapp,'Cidade Praiana','Rua Santa Catarina, 619'];
  for(const [f,canonical] of pages){
    const html=fs.readFileSync(f,'utf8');
    for(const value of expected)assert(html.includes(value),`${f} missing ${value}`);
    assert(!html.includes('[PREENCHER]'),`${f} still has placeholder`);
    assert(!html.includes('Conectar WhatsApp'),`${f} still has placeholder CTA`);
    assert(!html.includes('Agendar avaliação'),`${f} still has old CTA label`);
    assert(!html.includes('Agendar pelo WhatsApp'),`${f} still has old WhatsApp CTA label`);
    assert(html.includes('Agende uma consulta'),`${f} missing new CTA label`);
    assert(!html.includes('noindex,nofollow'),`${f} must be indexable on official domain`);
    assert(html.includes('index,follow'),`${f} missing index directive`);
    assert(html.includes(`<link rel="canonical" href="${canonical}">`),`${f} missing canonical ${canonical}`);
    assert(html.includes('<link rel="icon" href="/favicon.svg" type="image/svg+xml">'),`${f} missing favicon link`);
    assert(html.includes('<meta property="og:title"'),`${f} missing Open Graph title`);
    assert(html.includes('<meta property="og:description"'),`${f} missing Open Graph description`);
    assert(html.includes(`<meta property="og:url" content="${canonical}">`),`${f} missing Open Graph canonical URL`);
    assert(html.includes('<meta property="og:image" content="https://drarebecamaral.com.br/assets/'),`${f} missing absolute Open Graph image`);
    assert(html.includes('<meta name="twitter:card" content="summary_large_image">'),`${f} missing Twitter card metadata`);
    assert(html.includes(`/assets/styles.css?v=${assetVersion}`),`${f} missing versioned stylesheet`);
    assert(html.includes(`/assets/app.js?v=${assetVersion}`),`${f} missing versioned script`);
  }

  const robots=fs.readFileSync('robots.txt','utf8');
  assert(robots.includes('Allow: /'),'robots must allow crawling');
  assert(robots.includes('Sitemap: https://drarebecamaral.com.br/sitemap.xml'),'robots missing sitemap');
  const sitemap=fs.readFileSync('sitemap.xml','utf8');
  for(const [,canonical] of pages)assert(sitemap.includes(`<loc>${canonical}</loc>`),`sitemap missing ${canonical}`);

  const home=fs.readFileSync('index.html','utf8');
  assert(home.includes('Rebeca Amaral | Centro de Implantes'),'New brand name missing');
  assert(home.includes('Cirurgia Oral e Planejamento Digital'),'Brand subtitle missing');
  assert(home.includes('Implantes') && home.includes('Cirurgia de Siso'),'Home must position implants and wisdom tooth surgery');
  assert(home.includes('/cirurgia-siso-rio-das-ostras/'),'Wisdom tooth surgery article link missing');
  assert(home.includes('sisos inclusos') || home.includes('siso incluso'),'Home must mention included/impacted wisdom teeth');
  assert(home.includes('/assets/hero-rebeca.webp'),'Hero portrait missing');
  assert(home.includes('/assets/dra-rebeca.webp'),'Professional portrait missing');
  assert(home.includes('/assets/planejamento-digital.webp'),'Planning image missing');
  assert(home.includes('/assets/cirurgia-oral.webp'),'Surgery image missing');
  assert(home.includes('"@type":"Dentist"') || home.includes('"@type": "Dentist"'),'Dentist schema missing');
  assert(home.includes('"@type":"Person"') || home.includes('"@type": "Person"'),'Person schema missing');
  assert(home.includes('https://drarebecamaral.com.br/#centro'),'Schema official URL missing');
  assert(home.includes('"address":{"@type":"PostalAddress"'),'Dentist schema must expose a postal address');
  assert(home.includes('"image":"https://drarebecamaral.com.br/assets/hero-rebeca.webp"'),'Dentist schema must expose an image');
  assert(home.includes('/implante-dentario-doi/'),'Pain article link missing');
  assert(home.includes('/enxerto-osseo-implante/'),'Bone graft article link missing');
  assert(home.includes('CardioMed'),'CardioMed unit missing');
  assert(home.includes('Rua Santa Catarina, 619'),'CardioMed address missing');
  assert(home.includes('2º andar'),'CardioMed floor missing');
  assert(home.includes('Forte Farma'),'CardioMed location reference missing');
  assert(home.includes(formattedWhatsapp),'Dra. Rebeca WhatsApp missing');
  assert(home.includes('"telephone":"+55 22 99215-2206"'),'Dentist schema WhatsApp must match public contact');

  // Premium visual system: preserve SEO/content while elevating hierarchy and motion.
  assert(home.includes('class="premium-trust"'),'Home missing premium trust strip');
  assert(home.includes('class="section split planning-premium reveal"'),'Planning section missing premium dark treatment');
  assert(home.includes('class="hero reveal"'),'Hero missing reveal treatment');
  assert(home.includes('Diagnóstico • Tecnologia • Clareza'),'Premium positioning line missing');

  const styles=fs.readFileSync('assets/styles.css','utf8');
  assert(styles.includes('--deep:#0b1714'),'Premium deep color token missing');
  assert(styles.includes('.planning-premium'),'Premium planning section styles missing');
  assert(styles.includes('.premium-trust'),'Premium trust strip styles missing');
  assert(styles.includes('@media (prefers-reduced-motion:reduce)'),'Reduced-motion accessibility styles missing');

  const app=fs.readFileSync('assets/app.js','utf8');
  assert(app.includes("whatsapp.href='https://wa.me/"+whatsapp+"'"),'Floating button must open the current WhatsApp');
  assert(app.includes('Falar com a Dra. Rebeca pelo WhatsApp') && app.includes('<svg'),'Floating icon must have an accessible name and visible symbol');
  assert(!app.includes('Solicitar contato') && !styles.includes('odontoflow-contact-shortcut'),'Old floating contact shortcut must be removed');
  assert(/\.whatsapp-float\{[^}]*position:fixed;right:18px;bottom:18px;/.test(styles),'WhatsApp icon must be fixed at bottom right');
  assert(!app.includes('contact-unit') && app.includes("unit:'Cidade Praiana'"),'Contact form must route only to Cidade Praiana');
  assert(app.includes('IntersectionObserver'),'Scroll reveal observer missing');
  assert(app.includes('prefers-reduced-motion'),'Motion preference handling missing');

  for(const image of ['hero-rebeca.webp','dra-rebeca.webp','planejamento-digital.webp','cirurgia-oral.webp'])assert(fs.existsSync(`assets/${image}`),`Missing assets/${image}`);

  const price=fs.readFileSync('quanto-custa-implante-dentario/index.html','utf8');
  assert(price.includes('FAQPage'),'FAQ schema missing');
  const pain=fs.readFileSync('implante-dentario-doi/index.html','utf8');
  assert(pain.includes('Implante dentário dói?'),'Pain article title missing');
  const graft=fs.readFileSync('enxerto-osseo-implante/index.html','utf8');
  assert(graft.includes('enxerto ósseo'),'Bone graft content missing');
  const siso=fs.readFileSync('cirurgia-siso-rio-das-ostras/index.html','utf8');
  assert(siso.includes('Cirurgia de siso em Rio das Ostras'),'Wisdom tooth surgery SEO title missing');
  assert(siso.includes('inclusos') || siso.includes('impactados'),'Wisdom tooth surgery page must cover included or impacted cases');
  assert(siso.includes('consulta clínica'),'Wisdom tooth surgery page must preserve individualized evaluation language');

  const whiteningUrl=domain+'/clareamento-dental-rio-das-ostras/';
  const whitening=fs.readFileSync('clareamento-dental-rio-das-ostras/index.html','utf8');
  for(const value of [whiteningUrl,'index,follow','/assets/styles.css?v='+assetVersion,'/assets/app.js?v='+assetVersion,'CRO-RJ 55986',whatsapp,'Cidade Praiana','moldeira'])assert(whitening.includes(value),'Whitening page missing '+value);
  for(const [file] of [...pages,['clareamento-dental-rio-das-ostras/index.html']]){
    const html=fs.readFileSync(file,'utf8');
    assert(html.includes('Rua Santa Catarina, 619') && !/Cidade Praiana e Centro|Duas unidades|Nova Igua[cç]|99243-5006/.test(html),file+' must advertise only the active clinic');
    const waLinks=[...html.matchAll(/https:\/\/wa\.me\/(\d+)(?:\?text=([^"<>]+))?/g)];
    assert(waLinks.length>0 && waLinks.every(([,number,message])=>number===whatsapp && !/avaliação/i.test(decodeURIComponent(message||''))),file+' has an outdated WhatsApp link');
    assert(html.includes(formattedWhatsapp) && !/(?:98818-7903|99923-4261|5522988187903|5522999234261)/.test(html),file+' must display only the current contact');
  }
  assert(home.includes('/clareamento-dental-rio-das-ostras/'),'Home missing whitening link');
  assert(sitemap.includes(`<loc>${whiteningUrl}</loc>`),'Sitemap missing whitening URL');

  const port=34567;
  const child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});
  try{
    await delay(300);
    assert((await request(port,'/health')).status===200,'Health endpoint failed');
    assert((await request(port,'/clareamento-dental-rio-das-ostras/',{Host:'drarebecamaral.com.br'})).status===200,'Whitening route failed');
    assert((await request(port,'/%')).status===400,'Malformed URL encoding must return 400');
    const staging=await request(port,'/',{Host:'rebeca-implantes-app-production.up.railway.app'});
    assert(staging.headers['x-robots-tag']==='noindex, nofollow','Railway hostname must remain noindex');
    const official=await request(port,'/',{Host:'drarebecamaral.com.br'});
    assert(!official.headers['x-robots-tag'],'Official domain must not receive noindex header');
    const www=await request(port,'/cirurgia-siso-rio-das-ostras/?utm_source=test',{Host:'www.drarebecamaral.com.br'});
    assert(www.status===301,'www hostname must redirect permanently');
    assert(www.headers.location==='https://drarebecamaral.com.br/cirurgia-siso-rio-das-ostras/?utm_source=test','www redirect must preserve path and query');
    const webp=await request(port,'/assets/hero-rebeca.webp',{Host:'drarebecamaral.com.br'});
    assert(webp.headers['content-type']==='image/webp','WebP assets must use image/webp content type');
    const favicon=await request(port,'/favicon.svg',{Host:'drarebecamaral.com.br'});
    assert(favicon.status===200,'SVG favicon must be served');
    assert(favicon.headers['content-type']==='image/svg+xml','SVG favicon must use image/svg+xml content type');
    const legacyFavicon=await request(port,'/favicon.ico',{Host:'drarebecamaral.com.br'});
    assert(legacyFavicon.status===301,'Legacy favicon.ico must redirect');
    assert(legacyFavicon.headers.location==='/favicon.svg','Legacy favicon.ico must redirect to favicon.svg');
    assert(child.exitCode===null,'Server crashed after malformed URL');
  } finally { child.kill(); }
  console.log('OK - domínio oficial, SEO técnico, visual premium, cache bust, favicon, Open Graph, schema, sitemap, CTA e servidor validados');
})().catch(err=>{console.error(err);process.exit(1)});
