import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import sharp from 'sharp';
import {createHash} from 'node:crypto';

const model=JSON.parse(await fs.readFile('content/apps.json','utf8'));
const html=await fs.readFile('index.html','utf8').then(value=>value.replace(/<svg class="native-text" data-native-copy="([^"]*)"[\s\S]*?<\/svg>/g,'$1'));

test('Canonical collection is unique, ordered and complete within one product window',()=>{
 const ids=new Set(model.apps.map(a=>a.id));
 assert.equal(ids.size,model.apps.length);
 assert.equal(html.split('data-gallery-app="').length-1,ids.size);
 assert.equal(html.split('data-page="').length-1,0);
 assert.equal(new Set(model.apps.map(app=>app.order)).size,model.apps.length);
 assert.deepEqual([...html.matchAll(/data-gallery-app="([^"]+)"/g)].map(match=>match[1]),[...model.apps].sort((a,b)=>a.order-b.order).map(app=>app.id));
 for(const {id:mode} of model.modes){
  const members=model.expeditions.filter(e=>e.mode===mode).flatMap(e=>e.apps);
  assert.equal(new Set(members).size,members.length);
  members.forEach(id=>assert.ok(ids.has(id),id));
 }
 assert.deepEqual(new Set(model.expeditions.flatMap(e=>e.apps)),ids);
 for(const app of model.apps)assert.equal(html.split(`data-gallery-app="${app.id}"`).length-1,1,app.name);
});

test('All explicitly mapped captures decode, preserve composition and have no missing derivatives',async()=>{
 const names=new Set();
 for(const app of model.apps){
  assert.ok(app.images.length>0,app.name);
  assert.ok(app.images.some(i=>i.theme==='pentimento'),app.name);
  await fs.access(app.icon);
  for(const capture of app.images){
   assert.ok(!names.has(capture.sourceFilename),capture.sourceFilename);
   names.add(capture.sourceFilename);
   assert.match(capture.sourceFilename,/^(diafano|original|void|pentimento)\/[a-z0-9_]+\.webp$/);
   assert.ok(!/empty|homepage/i.test(capture.sourceFilename));
   assert.match(capture.sha256,/^[a-f0-9]{64}$/);
   if(capture.theme==='diafano'){
    assert.match(capture.sourceSha256,/^[a-f0-9]{64}$/);
    assert.ok(capture.width>=1200&&capture.height>=750,`Native display capture: ${capture.sourceFilename}`);
   }else{
    assert.ok(capture.width>=3072&&capture.height>=2048,`High-resolution capture: ${capture.sourceFilename}`);
    assert.ok(Math.abs(capture.width/capture.height-1.5)<.005,`Full-window framing: ${capture.sourceFilename}`);
   }
   assert.equal(createHash('sha256').update(await fs.readFile(`${capture.base}/full.webp`)).digest('hex'),capture.sha256,`HD master identity: ${capture.sourceFilename}`);
   for(const {src,width} of [...capture.sources,{src:`${capture.base}/full.webp`,width:capture.width}]){
    const meta=await sharp(src).metadata();
    assert.equal(meta.width,width,src);
    assert.ok(Math.abs(meta.height-meta.width*capture.height/capture.width)<=1,src);
    assert.ok(meta.width<=capture.width,src);
   }
  }
 }
 assert.equal(names.size,model.apps.reduce((count,app)=>count+app.images.length,0));
});

test('The gallery offers every appearance and three dark HD Data Lens wafer grids',()=>{
 const picker=html.match(/<select data-gallery-theme>([\s\S]*?)<\/select>/)?.[1];
 assert.ok(picker);
 assert.deepEqual([...picker.matchAll(/<option value="([^"]+)"( selected)?>([^<]+)<\/option>/g)]
  .map(([,id,selected,name])=>({id,name,selected:Boolean(selected)})),
  model.themes.map(({id,name})=>({id,name,selected:id==='diafano'})));
 const app=model.apps.find(app=>app.id==='data-lens');
 for(const {id} of model.themes.filter(theme=>theme.id!=='diafano')){
  const capture=app.images.filter(capture=>capture.theme===id)[1];
  assert.equal(capture.caption,'Three rows of five wafer heatmaps with per-wafer colour scales');
  assert.deepEqual([capture.width,capture.height],[3312,2204]);
  assert.deepEqual(capture.sources.map(source=>source.width),[768,1280,1920,2560]);
 }
});

test('Built page links resolve under a Pages subpath as well as the custom domain',async()=>{
 const ids=new Set([...html.matchAll(/\bid="([^" ]+)"/g)].map(m=>m[1]));
 const urls=new Set([...html.matchAll(/(?:src|href)="([^"<>]+)"/g)].map(m=>m[1]));
 for(const url of urls){
  if(/^(https?:|mailto:|data:)/.test(url))continue;
  if(url.startsWith('#')){assert.ok(ids.has(url.slice(1)),url);continue;}
  assert.ok(!url.startsWith('/'),`Root-relative path: ${url}`);
  await fs.access(url.split('?')[0]);
 }
 assert.equal((await fs.readFile('CNAME','utf8')).trim(),'latticesbygene.com');
 assert.match(html,/<title>Lattices by Gene<\/title>/);
 const social=html.match(/property="og:image" content="([^"]+)"/);
 assert.ok(social);
 const shareImage=new URL(social[1]);
 assert.equal(shareImage.origin,'https://latticesbygene.com');
 assert.equal(shareImage.pathname,'/assets/social-preview.png');
 const shareBytes=await fs.readFile(shareImage.pathname.slice(1));
 assert.equal(shareImage.searchParams.get('v'),createHash('sha256').update(shareBytes).digest('hex').slice(0,10));
 const {width,height}=await sharp(shareBytes).metadata();
 assert.deepEqual([width,height],[1200,630]);
 assert.match(html,/property="og:image:width" content="1200"/);
 assert.match(html,/property="og:image:height" content="630"/);
 assert.match(html,/property="og:image:alt" content="Lattices logo and wordmark beside the Diafano Home window"/);
 assert.doesNotMatch(html.match(/<head>[\s\S]*?<\/head>/)[0],/engineering applications/i);
 assert.doesNotMatch(html,/C:[\\/]|<canvas|<iframe|experience\.js|image-viewer\.js|three years|I built|WebGL/i);
 assert.match(html,/Built against inefficiency\./);
 assert.match(html,/mailto:weigenekhor@gmail\.com/);
 assert.match(html,/https:\/\/www.linkedin.com\/in\/weigenekhor\//);
});

test('Mode and theme switch independently; captures follow theme and blocked storage is safe',async()=>{
 const events=[];
 const context={JSON,CustomEvent:class{constructor(name,options){this.detail=options.detail;}},localStorage:{getItem(){throw Error('Disabled');},setItem(){throw Error('Disabled');}},document:{querySelector(){return {textContent:JSON.stringify(model)};},querySelectorAll(){return [];},dispatchEvent(e){events.push(e);}}};
 vm.createContext(context);
 vm.runInContext((await fs.readFile('state.js','utf8')).replaceAll('export ',''),context);
 for(const [mode,theme] of [['legacy','tenebrismo'],['legacy','imprimatura'],['pentimento','imprimatura'],['pentimento','pentimento']]){
  const priorTheme=vm.runInContext('state.theme',context);
  vm.runInContext(`setEdition('${mode}');`,context);
  assert.equal(vm.runInContext('state.theme',context),priorTheme,'Mode must preserve theme');
  vm.runInContext(`setTheme('${theme}');setTheme('unknown');setEdition('unknown');`,context);
  assert.equal(vm.runInContext('state.theme',context),theme);
  assert.equal(vm.runInContext('state.mode',context),mode,'Theme must preserve mode');
  assert.ok(vm.runInContext('model.apps.every(app=>themedCaptures(app).length>0&&themedCaptures(app).every(c=>c.theme===state.theme))',context));
 }
 assert.equal(events.length,5);
 const count=events.length;vm.runInContext("setEdition('pentimento');setTheme('pentimento')",context);assert.equal(events.length,count);
 assert.equal(html.split('class="product-state"').length-1,1);
 assert.match(html,/data-theme="diafano" data-mode="pentimento"/);
});

test('Native panel cache coalesces first decode, reuses ready imagery and evicts old entries',async()=>{
 const {createPanelCache}=await import('../panel-cache.js');
 const calls=[];const cache=createPanelCache(async key=>{calls.push(key);if(key==='bad')throw Error('missing');return {key};},2);
 const first=cache.get('a');assert.equal(cache.get('a'),first);await first.promise;
 assert.equal(first.ready,true);assert.equal(cache.get('a').image,first.image);
 await cache.get('b').promise;cache.get('a');await cache.get('c').promise;
 assert.equal(cache.size,2);assert.deepEqual(calls,['a','b','c']);
 await cache.get('b').promise;assert.deepEqual(calls,['a','b','c','b']);
 await assert.rejects(cache.get('bad').promise);await assert.rejects(cache.get('bad').promise);
 assert.equal(calls.filter(x=>x==='bad').length,2);
});

test('Carousel touch intent preserves vertical scroll and ignores mouse/cancelled gestures',async()=>{
 const source=await fs.readFile('gallery.js','utf8');
 const handlers={},moves=[];
 const element={dataset:{},addEventListener(name,handler){handlers[name]=handler;}};
 const context={element,moves,setTimeout(fn){fn();}};vm.createContext(context);
 vm.runInContext(source.slice(source.indexOf('function swipe('),source.indexOf('const observer='))+"swipe(element,direction=>moves.push(direction));",context);
 const start=()=>handlers.pointerdown({pointerType:'touch',clientX:180,clientY:200});
 start();handlers.pointerup({clientX:172,clientY:450});assert.equal(moves.length,0);
 start();handlers.pointerup({clientX:70,clientY:205});assert.deepEqual(moves,[1]);
 start();handlers.pointerup({clientX:295,clientY:195});assert.deepEqual(moves,[1,-1]);
 start();handlers.pointercancel();handlers.pointerup({clientX:50,clientY:200});assert.equal(moves.length,2);
 handlers.pointerdown({pointerType:'mouse',clientX:180,clientY:200});handlers.pointerup({clientX:50,clientY:200});assert.equal(moves.length,2);
});

test('Autoplay pauses for visibility, interaction, loading, modal and reduced motion',async()=>{
 const source=await fs.readFile('gallery.js','utf8');
 const context={document:{hidden:false},viewer:{open:false},reduced:{matches:false}};vm.createContext(context);
 vm.runInContext(source.slice(source.indexOf('function eligible('),source.indexOf('function schedule(')),context);
 const card={app:{images:[{},{}]},visible:true,paused:false,hovered:false,focused:false,loading:false};context.card=card;
 const eligible=()=>vm.runInContext('eligible(card)',context);
 assert.equal(eligible(),true);
 for(const key of ['paused','hovered','focused','loading']){card[key]=true;assert.equal(eligible(),false,key);card[key]=false;}
 card.visible=false;assert.equal(eligible(),false);card.visible=true;
 context.viewer.open=true;assert.equal(eligible(),false);context.viewer.open=false;
 context.document.hidden=true;assert.equal(eligible(),false);context.document.hidden=false;
 context.reduced.matches=true;assert.equal(eligible(),false);
});

test('Closing the viewer restores gallery focus after the selected frame has rendered',async()=>{
 const source=await fs.readFile('gallery.js','utf8');
 const body={},other={},card={};
 const document={body,activeElement:body,documentElement:{style:{overflow:'hidden'}},querySelector(){
  return {removeAttribute(){}};
 }};
 let close,ready,scheduled=0;
 const trigger={disabled:false,focus(){if(!this.disabled)document.activeElement=this;}};
 const viewer={open:false,addEventListener(_,listener){close=listener;}};
 const changeSlide=(owner,index)=>{
  assert.equal(owner,card);
  assert.equal(index,1);
  trigger.disabled=true;
  return new Promise(resolve=>{ready=()=>{trigger.disabled=false;resolve();};});
 };
 const context=vm.createContext({document,viewer,changeSlide,card,trigger,schedule(){scheduled++;}});
 vm.runInContext('let viewerRequest=0,viewerCard=card,viewerPreview=null,viewerIndex=1,returnFocus=trigger;',context);
 vm.runInContext(source.slice(source.indexOf("viewer.addEventListener('close'"),source.indexOf("window.addEventListener('pagehide'")),context);
 const pending=close();
 assert.equal(document.activeElement,body);
 assert.equal(document.documentElement.style.overflow,'');
 ready();
 await pending;
 assert.equal(document.activeElement,trigger);
 assert.equal(scheduled,1);

 vm.runInContext('viewerCard=card;returnFocus=trigger;',context);
 document.activeElement=body;
 const moved=close();
 document.activeElement=other;
 ready();
 await moved;
 assert.equal(document.activeElement,other);

 vm.runInContext('viewerCard=card;returnFocus=trigger;',context);
 document.activeElement=body;
 const replaced=close();
 vm.runInContext('viewerRequest++;viewer.open=true;',context);
 ready();
 await replaced;
 assert.equal(document.activeElement,body);
 assert.equal(scheduled,2);
});

test('Every native panel geometry keeps its source cards accessible and aligned',async()=>{
 const references=JSON.parse(await fs.readFile('content/home-layouts.json','utf8'));
 assert.equal(Object.keys(references).length,model.themes.length*model.modes.length*4);
 for(const [key,ref] of Object.entries(references)){
  const [,mode]=key.split('-');
  const expected=model.expeditions.filter(e=>e.mode===mode).flatMap(e=>e.apps).map(id=>model.apps.find(a=>a.id===id).sourceKey);
  assert.deepEqual(ref.cards.map(card=>card.key),expected);
  assert.equal(ref.renderDensity,4);assert.equal(ref.materialDensity,2);
  for(const [suffix,width,height,density] of [['field',ref.width,ref.height,ref.materialDensity],['light',ref.width,ref.height,ref.materialDensity],['content',ref.contentWidth,ref.contentHeight,ref.renderDensity]]){
   const meta=await sharp(`assets/native/layouts/${key}-${suffix}.webp`).metadata();
   assert.equal(meta.width,width*density);assert.equal(meta.height,height*density);
  }
  assert.ok(ref.wafer.size>0&&Number.isFinite(ref.wafer.x)&&Number.isFinite(ref.wafer.y),key);
  assert.ok(ref.wafer.originX>0&&ref.wafer.originX<100&&ref.wafer.originY>0&&ref.wafer.originY<100);
  for(const card of ref.cards){
   assert.ok(card.x>=0&&card.y>=0&&card.x+card.width<=ref.contentWidth&&card.y+card.height<=ref.contentHeight,key+' '+card.key);
   const hover=await sharp(`assets/native/layouts/${key}-${card.key}.webp`).metadata();
   assert.equal(hover.width,card.width*ref.renderDensity);assert.equal(hover.height,card.height*ref.renderDensity);
  }
 }
 const body=html.slice(html.indexOf('<section class="principles'));
 assert.doesNotMatch(body,/data-select-mode|data-cycle-mode|data-theme-choice|gallery-expedition/);
});

test('Native details assets match all available tools and retain readable, bounded motion areas',async()=>{
 const references=JSON.parse(await fs.readFile('content/panel-reference.json','utf8'));
 const motionManifest=JSON.parse(await fs.readFile('content/panel-motion-manifest.json','utf8'));
 for(const {id:theme} of model.themes)for(const mode of model.modes){
  for(const id of model.expeditions.filter(e=>e.mode===mode.id).flatMap(e=>e.apps)){
   const app=model.apps.find(a=>a.id===id);
   const key=`${theme}-${mode.id}-${app.sourceKey}`,ref=references[key];
   const pair=app.images.some(capture=>capture.theme===theme&&capture.base===app.heroPreview);
   assert.ok(ref,key);assert.equal(ref.width,372);
   assert.equal(ref.preview.width,336);assert.equal(ref.preview.height,pair?146:227);
   const metadataBottom=Math.max(...ref.text.map(label=>label.y+label.height));
   assert.equal(ref.preview.y-metadataBottom,6,key);
   assert.equal(ref.height-ref.preview.y-ref.preview.height,12,key);
   const meta=await sharp(`assets/native/panels/${key}.webp`).metadata();
   assert.equal(meta.width,ref.width*2);assert.equal(meta.height,ref.height*2);
   const motion=await sharp(`assets/native/panels/${key}-motion.webp`,{animated:true}).metadata();
   assert.equal(motion.pages||1,motionManifest[key].frames);
   if(motionManifest[key].native_appearance){
    const maxFrames=Math.max(1,motionManifest[key].duration_ms/motionManifest[key].frame_ms);
    assert.ok((motion.pages||1)<=maxFrames);
    assert.ok(!motion.delay||motion.delay.every(time=>time%16===0));
   }else if(!motionManifest[key].preserved_discrete_or_static&&!motionManifest[key].coalesced_native_frames){
    assert.equal(motion.pages,112);assert.ok(motion.delay.every(delay=>delay===16));
   }
   if(motion.delay)assert.equal(motion.delay.reduce((sum,time)=>sum+time,0),motionManifest[key].duration_ms);
   assert.equal(motion.width,ref.motion.width*2);
   assert.ok(ref.motion.x>=0&&ref.motion.y>=0&&ref.motion.x+ref.motion.width<=ref.width&&ref.motion.y+ref.motion.height<=ref.height,key);
  }
 }
});

test('Hover positioning keeps full panels inside small, landscape and desktop viewports',async()=>{
 const {panelPosition}=await import('../native-home.js');
 const references=JSON.parse(await fs.readFile('content/panel-reference.json','utf8'));
 const heights=new Set(Object.values(references).map(ref=>ref.height));
 for(const [vw,vh] of [[390,844],[844,390],[1280,900],[2560,1440]]){
  const scale=Math.min(1,(vw-32)/372),w=372*scale;
  for(const height of heights){
   const h=Math.min(height*scale,vh-32);
   for(const [x,y] of [[0,0],[vw/2,vh/2],[vw-40,vh-40]]){
    const point=panelPosition({left:x,right:x+40,top:y,height:40},{left:0,top:0,right:vw,bottom:vh},w,h);
    assert.ok(point.x>=12&&point.y>=12&&point.x+w<=vw-12+.001&&point.y+h<=vh-12+.001);
   }
  }
 }
});

test('Hero opens desktop layouts without replacing the screenshot gallery or approved closing credit',async()=>{
 const shell=await fs.readFile('native-shell.js','utf8');
 assert.match(shell,/workspaces\.open\(appId\)/);
 assert.doesNotMatch(shell,/showCapture|product-capture/);
 assert.doesNotMatch(html,/Lattices for Gene/);
 assert.match(html,/data-product-status>Pentimento</);
 const credit=html.slice(html.indexOf('<section class="authorship'),html.indexOf('<footer class="ending'));
 const words=credit.replace(/<svg[\s\S]*?<\/svg>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
 assert.equal(words,'BUILT BY GENE The work is personal. The standard isn’t. Wei Gene Khor | LatticesByGene.com Email LinkedIn');
});

test('Gallery body clicks advance while the dedicated expand control remains separate',async()=>{
 const card=html.slice(html.indexOf('<article class=\"gallery-app'),html.indexOf('</article>')+10);
 assert.match(card,/class=\"open-capture\" data-lightbox/);
 assert.match(card,/class=\"gallery-image\" data-advance/);
 assert.doesNotMatch(card,/class=\"gallery-image\" data-lightbox/);
 const source=await fs.readFile('gallery.js','utf8');
 assert.match(source,/card\.imageButton\.addEventListener\('click',\(\)=>[^;]*manual\(card,1\)/s);
 assert.match(source,/event\.stopPropagation\(\)/);
 assert.match(source,/positions:\{\}/);
});

test('Empty workspace captures are omitted from every gallery and the no-script links',()=>{
 let hidden=0;
 for(const app of model.apps){
  const start=html.indexOf(`data-gallery-app="${app.id}"`);
  const article=html.slice(start,html.indexOf('</article>',start));
  for(const capture of app.images){
   if(capture.gallery!==false)continue;
   hidden++;
   assert.ok(!article.includes(capture.base+'/'),capture.base);
  }
  for(const theme of model.themes)assert.ok(app.images.some(c=>c.theme===theme.id&&c.gallery!==false),app.id);
 }
 assert.ok(hidden>0);
});

test('Thinking graphics use one coordinated motion controller and native windows remain pointer-active',async()=>{
 const source=await fs.readFile('experience-motion.js','utf8');
 const motion=await fs.readFile('thinking-motion.js','utf8');
 const shell=await fs.readFile('shell.css','utf8');
 assert.match(source,/animateThinking\(cycle\)/);
 assert.match(motion,/One score, one playhead/);
 assert.match(motion,/\.layer-\$\{i\}/);
 assert.match(motion,/\.block-\$\{name\}/);
 assert.match(motion,/\.sheet-\$\{i\}/);
 assert.match(source,/productVisibility\.observe\(product\)/);
 assert.match(source,/setPointerCapture/);
 assert.doesNotMatch(shell,/\.app-shell\{pointer-events:none\}/);
});

test('Requested gallery emphasis, exact supporting copy and theme-free captions survive the build',()=>{
 assert.deepEqual(model.apps.filter(app=>app.featured).map(app=>app.id),['topotracer','gan-met-compiler','gan-temp-diagnoser','aix-dt-assistant','metria-spc','data-lens','manufacts','aix-recipe-analyzer']);
 const analyzer=model.apps.find(app=>app.id==='aix-recipe-analyzer');
 for(const capture of analyzer.images.filter(capture=>capture.theme!=='diafano')) {
  assert.deepEqual([capture.width,capture.height],[3075,2050],capture.base);
 }
 assert.match(html,/A coherent system of tools for analysis, diagnosis, automation, and engineering workflows\./);
 for(const caption of html.matchAll(/<span data-slide-caption>(.*?)<\/span>/g))assert.doesNotMatch(caption[1],/Origin|Pentimento/);
 assert.doesNotMatch(html,/data-shell=|app-workspace|shellPath/);
});

test('All 21 apps have a Diafano sequence and preserve their three original sequences',()=>{
 assert.equal(model.apps.length,21);
 assert.deepEqual(model.themes.map(t=>t.name),['Diafano','Imprimatura','Tenebrismo','Pentimento']);
 assert.equal(model.defaultTheme,'diafano');
 assert.equal(model.previewDisplayWidth,1920);
 assert.equal(model.apps.flatMap(a=>a.images).filter(image=>image.theme!=='diafano').length,279);
 assert.equal(model.apps.flatMap(a=>a.images).filter(image=>image.theme==='diafano').length,83);
 for(const [id,source] of [
  ['aperture-spc','aperture_spc7'],
  ['telemetry','telemetry7'],
  ['manufacts','manufacts12'],
 ])assert.ok(model.apps.find(app=>app.id===id).images.some(image=>
  image.theme==='diafano'&&image.sourceFilename===`diafano/${source}.webp`),id);
 assert.equal(model.apps.find(a=>a.id==='lt-zone-assistant').images.filter(image=>image.theme==='diafano').length,3);
 assert.deepEqual(model.apps.find(a=>a.id==='anko-helper').images.filter(image=>image.theme==='diafano').map(image=>image.base),
  ['assets/screens/anko-helper/diafano-1','assets/screens/anko-helper/diafano-3']);
 assert.deepEqual(model.apps.find(a=>a.id==='lt-report-compiler').memberships,['monolith']);
 const previousThemes=model.themes.filter(theme=>theme.id!=='diafano');
 const expeditionSixCounts=new Map([
  ['gan-met-compiler',6], ['metria-spc',9], ['aperture-spc',8],
  ['data-lens',11], ['telemetry',9], ['manufacts',14], ['aix-recipe-analyzer',3],
 ]);
 for(const app of model.apps){
  assert.ok(app.images.some(image=>image.theme==='diafano'),app.name);
  const counts=previousThemes.map(t=>app.images.filter(image=>image.theme===t.id).length);
  assert.ok(counts[0]>0,app.name);assert.ok(counts.every(n=>n===counts[0]),app.name);
  if(expeditionSixCounts.has(app.id)) assert.equal(counts[0],expeditionSixCounts.get(app.id),app.name);
  const captions=previousThemes.map(({id})=>app.images.filter(image=>image.theme===id).map(image=>image.caption));
  for(const captionSequence of captions.slice(1)) assert.deepEqual(captionSequence,captions[0],app.name);
  for(const {id} of model.themes){
   const captures=app.images.filter(image=>image.theme===id);
   assert.equal(new Set(captures.map(image=>image.sha256)).size,captures.length,`${app.name} ${id}`);
  }
 }
 assert.ok(model.apps.find(a=>a.id==='aperture-spc'));
 assert.ok(model.apps.find(a=>a.id==='telemetry'));
 const reportGalleries=[
  ['metria-spc',['Specification Exceptions','Compare Reactors']],
  ['manufacts',['State History','Reactor Performance']],
 ];
 for(const [id,views] of reportGalleries){
  const app=model.apps.find(candidate=>candidate.id===id);
  for(const theme of previousThemes){
   const captures=app.images.filter(image=>image.theme===theme.id);
   views.forEach((view,index)=>{
    assert.ok(captures[index+2].caption.endsWith(view+' (demonstration data)'),view);
   });
  }
 }
 for(const id of ['metria-spc','aperture-spc','data-lens','telemetry','manufacts']){
  const app=model.apps.find(candidate=>candidate.id===id);
  for(const theme of previousThemes){
   const captures=app.images.filter(image=>image.theme===theme.id);
   const moonstone=captures.findIndex(image=>image.caption.endsWith('(Moonstone)'));
   assert.ok(moonstone>=0,id);
   assert.equal(captures[moonstone+1]?.caption,captures[moonstone].caption.replace('Moonstone','Nocturne'));
   assert.notEqual(captures[moonstone].sha256,captures[moonstone+1].sha256);
  }
 }
 assert.match(html,/data-inspect-app="manufacts"/);
 assert.match(html,/id="app-manufacts"/);
});

test('Every new page load starts in Diafano regardless of old saved appearance',async()=>{
 const source=(await fs.readFile('state.js','utf8')).replaceAll('export ','');
 for(const stored of ['origin','original','void','pentimento','imprimatura','tenebrismo','invalid','constructor',null]){
  const values={'lattices-theme':stored,'lattices-mode':'legacy'};
  const context={JSON,CustomEvent:class{constructor(name,options){this.detail=options.detail;}},localStorage:{getItem:key=>values[key],setItem:(key,value)=>values[key]=value},document:{querySelector:()=>({textContent:JSON.stringify(model)}),querySelectorAll:()=>[],dispatchEvent(){}}};
  vm.createContext(context);vm.runInContext(source,context);
  assert.equal(vm.runInContext('state.theme',context),'diafano',stored);
  assert.equal(vm.runInContext('state.mode',context),'legacy');
  vm.runInContext("setTheme('pentimento')",context);assert.equal(vm.runInContext('state.theme',context),'pentimento');assert.equal(values['lattices-theme'],stored);
  const reload={...context};vm.createContext(reload);vm.runInContext(source,reload);assert.equal(vm.runInContext('state.theme',reload),'diafano');
 }
});

test('GNX shares the gallery without requiring Lattices edition controls',async()=>{
 const dashboard=await fs.readFile('gnx/index.html','utf8');
 const data=dashboard.match(/<script type="application\/json" id="lattices-data">([^<]+)<\/script>/)?.[1];
 assert.ok(data);
 const context=vm.createContext({document:{querySelector:()=>({textContent:data}),querySelectorAll:()=>[]}});
 vm.runInContext((await fs.readFile('state.js','utf8')).replaceAll('export ',''),context);
 assert.equal(vm.runInContext('state.theme',context),JSON.parse(data).defaultTheme);
 assert.ok(vm.runInContext('themedCaptures(model.apps[0]).length',context)>1);
});

test('Age uses local calendar anniversaries, leap years and years/months only',async()=>{
 const {calendarAge}=await import('../application-age.js');
 for(const [date,expected] of [[[2026,9,1],'4y 2m'],[[2026,9,28],'4y 2m'],[[2026,10,30],'4y 3m'],[[2026,11,1],'4y 4m'],[[2026,11,31],'4y 4m'],[[2027,0,1],'4y 5m'],[[2024,1,29],'1y 6m'],[[2022,6,31],'0y 0m'],[[2023,7,1],'1y 0m']])assert.equal(calendarAge(new Date(...date)),expected);
});

test('Notification samples filter, read, delete and reset without mutating the source',async()=>{
 const {createNotificationState,sampleNotifications}=await import('../notification-centre.js');
 const notifications=createNotificationState();
 assert.equal(notifications.items.length,3);assert.equal(notifications.unread,2);
 notifications.select('unread');assert.equal(notifications.visible.length,2);
 notifications.read('pressure');assert.deepEqual(notifications.visible.map(item=>item.id),['temperature']);
 notifications.remove('temperature');assert.equal(notifications.unread,0);assert.equal(notifications.visible.length,0);
 notifications.select('invalid');assert.equal(notifications.filter,'unread');
 notifications.select('all');assert.equal(notifications.visible.length,2);
 notifications.remove();assert.equal(notifications.items.length,0);
 notifications.reset();assert.equal(notifications.items.length,3);assert.equal(notifications.unread,2);assert.equal(notifications.filter,'all');
 notifications.read();assert.equal(notifications.unread,0);
 assert.equal(sampleNotifications.filter(item=>item.unread).length,2);
 assert.equal(createNotificationState().unread,2);
});

test('Notification centre opens, stays open internally, dismisses outside and restores keyboard focus',async()=>{
 const {notificationCentre}=await import('../notification-centre.js');
 const listeners={};let focused;
 const node=()=>({hidden:true,attrs:{},handlers:{},dataset:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,v){this.handlers[k]=v;},contains(target){return this===target;},focus(){focused=this;}});
 const trigger=node(),panel=node(),list=node(),close=node(),clear=node(),read=node(),enabled=node(),bell=node(),headerIcon=node(),badge=node(),count=node(),status=node();
 const tabs=['all','unread'].map(filter=>Object.assign(node(),{dataset:{notificationFilter:filter}}));
 const nodes={'[data-notification-list]':list,'[data-close-notifications]':close,'[data-delete-notifications]':clear,'[data-read-notifications]':read,'[data-notifications-enabled]':enabled,'[data-notification-header-icon]':headerIcon,'[data-notification-count]':count,'[data-notification-status]':status};
 panel.querySelector=selector=>nodes[selector];panel.querySelectorAll=()=>tabs;trigger.querySelector=selector=>selector==='[data-notification-badge]'?badge:bell;
 const shell={querySelector:selector=>selector==='[data-notifications]'?trigger:panel};
 const previous=globalThis.document;globalThis.document={addEventListener:(key,fn)=>listeners[key]=fn};
 try{
  notificationCentre(shell);assert.match(badge.innerHTML,/data-native-copy="2"/);assert.match(badge.innerHTML,/font:700 64px/);
  trigger.handlers.click();assert.equal(panel.hidden,false);assert.equal(focused,close);assert.equal(trigger.attrs['aria-expanded'],'true');
  listeners.pointerdown({target:panel});assert.equal(panel.hidden,false);
  panel.handlers.keydown({key:'Escape',preventDefault(){},stopPropagation(){}});assert.equal(panel.hidden,true);assert.equal(focused,trigger);
  trigger.handlers.click();listeners.pointerdown({target:{}});assert.equal(panel.hidden,true);
  trigger.handlers.click();listeners.focusin({target:{}});assert.equal(panel.hidden,true);
  trigger.handlers.click();enabled.handlers.click();assert.equal(enabled.attrs['aria-pressed'],'false');assert.equal(badge.hidden,true);assert.equal(count.hidden,true);assert.match(bell.innerHTML,/M5.4 8/);
  enabled.handlers.click();assert.equal(badge.hidden,false);assert.equal(count.hidden,false);assert.equal(count.textContent,'2 new');
  read.handlers.click();assert.equal(read.disabled,true);assert.equal(badge.hidden,true);
  clear.handlers.click();assert.equal(badge.hidden,true);assert.match(list.innerHTML,/All Caught Up/);
 }finally{globalThis.document=previous;}
 assert.match(html,/data-notification-panel role="dialog"/);
 assert.match(html,/Sample notifications/);
 assert.doesNotMatch(html,/Notifications \(desktop only\)/);
});

test('Appearance menu stays open after click, supports arrows/Escape, and closes after selection',async()=>{
 const {appearanceMenu}=await import('../appearance-menu.js');
 const listeners={};const choices=[];let focused;
 const node=()=>({hidden:true,attrs:{},handlers:{},setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k];},addEventListener(k,v){this.handlers[k]=v;},focus(){focused=this;document.activeElement=this;}});
 const trigger=node(),menu=node(),items=model.themes.map(t=>Object.assign(node(),{dataset:{themeChoice:t.id},closest:()=>items.find(i=>i.dataset.themeChoice===t.id)}));
 items[0].attrs['aria-checked']='true';menu.querySelectorAll=()=>items;
 const shell=Object.assign(node(),{querySelector:selector=>selector==='[data-toggle-theme]'?trigger:menu});
 const prior=globalThis.document;
 globalThis.document={addEventListener:(name,fn)=>listeners[name]=fn};
 try{
  appearanceMenu(shell,value=>choices.push(value));
  trigger.handlers.click();assert.equal(menu.hidden,false);assert.equal(focused,items[0]);assert.equal(trigger.attrs['aria-expanded'],'true');
  const key=value=>menu.handlers.keydown({key:value,preventDefault(){},stopPropagation(){}});
  key('ArrowDown');assert.equal(focused,items[1]);key('ArrowUp');assert.equal(focused,items[0]);
  key('End');assert.equal(focused,items.at(-1));key('ArrowDown');assert.equal(focused,items[0]);
  key('End');key('Home');assert.equal(focused,items[0]);
  key('Escape');assert.equal(menu.hidden,true);assert.equal(focused,trigger);
  trigger.handlers.click();menu.handlers.click({target:items[1]});assert.deepEqual(choices,['imprimatura']);assert.equal(menu.hidden,true);
  trigger.handlers.click();listeners.pointerdown({target:{closest:()=>null}});assert.equal(menu.hidden,true);
  trigger.handlers.click();key('Tab');assert.equal(menu.hidden,true);
 }finally{globalThis.document=prior;}
});
