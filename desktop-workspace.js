// Actual desktop QWidget geometry and styling, exported without sample data.
import {createWorkspaceViewCache} from './workspace-view-cache.js';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kebab=key=>key.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
function css(node){
 // Exported native paint already contains its surface and outline. Drawing
 // those declarations again produces a second frame around custom widgets.
 const style=node.chrome||node.vector?Object.fromEntries(Object.entries(node.style).filter(([k])=>!/^(?:border|background)/.test(k)||/radius/i.test(k))):node.style;
 const properties={left:node.x+'px',top:node.y+'px',width:node.width+'px',height:node.height+'px',...style};
 if(node.kind==='button'&&style['text-align'])properties.justifyContent=({'left':'flex-start','right':'flex-end','center':'center'})[style['text-align']]||'center';
 if(typeof properties.fontSize==='number')properties.fontSize+='px';
 return Object.entries(properties).map(([k,v])=>`${kebab(k)}:${v}`).join(';');
}
function containerStyle(node){
 // Qt child geometry starts at the parent's outer origin. A CSS border would
 // offset all descendants, so draw container surfaces on a separate layer.
 const inherited=Object.fromEntries(Object.entries(node.style).filter(([k])=>/^font|^color$|^letter|^whiteSpace$/.test(k)));
 return css({...node,style:inherited});
}
function vector(source,prefix){
 // Each native control owns its gradient/clip IDs, even across theme changes.
 const ids=[...source.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 for(const id of ids){source=source.replaceAll(`id="${id}"`,`id="${prefix}-${id}"`).replaceAll(`url(#${id})`,`url(#${prefix}-${id})`).replaceAll(`href="#${id}"`,`href="#${prefix}-${id}"`);}
 return source.replace(/<\?xml[^>]*>/g,'').replace(/<!DOCTYPE[^>]*>/g,'');
}
function rich(text){
 // The source is trusted local Qt markup; never import native resource URLs or
 // an image of the application into this DOM representation.
 return text.replace(/<(script|iframe|object|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<img\b[^>]*>/gi,'').replace(/\son\w+\s*=\s*(["']).*?\1/gi,'').replace(/(?:href|src)\s*=\s*(["']).*?\1/gi,'');
}
export function nodeMarkup(node,prefix='desktop'){
 // Qt exports a viewport and separate scrollbar widgets. The containing
 // scroll area must own browser scrolling, or both native and browser rails
 // appear and the extra gutter forces horizontal overflow.
 const scrollArea=(node.children||[]).some(child=>child.scroll);
 const railContainers=scrollArea?(node.children||[]).filter(child=>(child.children||[]).some(n=>n.class==='QScrollBar')):[];
 const rails=railContainers.flatMap(child=>child.children.filter(n=>n.class==='QScrollBar'));
 const vertical=rails.find(n=>n.height>n.width),horizontal=rails.find(n=>n.width>n.height);
 const railStyle=scrollArea?`;--native-scroll-width:${vertical?.width||22}px;--native-scroll-height:${horizontal?.height||22}px`:'';
 const id=prefix+'-'+node.id,attrs=`class="desktop-node desktop-${node.kind}${scrollArea?' desktop-scroll':''}${node.scroll?' desktop-scroll-viewport':''}${node.scrollChrome?' desktop-scroll-chrome':''}" data-native-class="${escape(node.class)}" data-native-id="${escape(node.id)}" style="${escape((node.kind==='box'?containerStyle(node):css(node))+railStyle)}"${node.name?` data-native-name="${escape(node.name)}"`:''}${scrollArea?' tabindex="0" role="region" aria-label="Scrollable application content"':''}`;
 const label=escape(node.text),chrome=node.chrome?`<span class="desktop-chrome" aria-hidden="true">${vector(node.chrome,id+'-chrome')}</span>`:'';
 const icon=node.icon?`<span class="desktop-icon" style="width:${node.icon.width}px;height:${node.icon.height}px" aria-hidden="true">${vector(node.icon.svg,id+'-icon')}</span>`:'';
 const nativeText=node.textRect?` style="position:absolute;left:${node.textRect[0]}px;top:${node.textRect[1]}px;width:${node.textRect[2]}px;height:${node.textRect[3]}px;display:flex;align-items:center"`:'';
 const inactive=' aria-disabled="true" tabindex="-1"';
 const overlays=(node.overlays||[]).map(overlay=>nodeMarkup(overlay,prefix)).join('');
 switch(node.kind){
  case 'epi':{
   const asset=`assets/native/epi/${escape(node.clip)}`;
   return `<div ${attrs} aria-hidden="true"><picture><source media="(prefers-reduced-motion: reduce)" srcset="${asset}-still.webp"><img src="${asset}.webp" alt="" decoding="async"></picture></div>`;
  }
  case 'label':return `<div ${attrs}><span class="desktop-label-content">${node.rich?rich(node.text):label}</span></div>`;
  case 'button':{
   const captions=node.labels?.map(item=>`<span class="desktop-button-label desktop-button-caption" style="${escape(css(item))}">${escape(item.text)}</span>`).join('');
   return `<button type="button" ${attrs}${inactive} aria-label="${escape(node.text||node.accessible||node.tip)}">${chrome}${icon}${captions??`<span class="desktop-button-label">${label}</span>`}</button>`;
  }
  case 'select':return `<div ${attrs} role="combobox" aria-expanded="false" aria-disabled="true" aria-label="${escape(node.text)}">${chrome}<span${nativeText}>${label}</span>${chrome?'':'<i class="desktop-chevron" aria-hidden="true"></i>'}</div>`;
  case 'check':return `<label ${attrs}>${chrome}${chrome?'':`<input type="${node.radio?'radio':'checkbox'}" ${node.checked?'checked':''} disabled>`}<span${nativeText}>${label}</span></label>`;
  case 'input':return `<input ${attrs} value="${label}" placeholder="${escape(node.placeholder)}" readonly tabindex="-1" aria-label="${escape(node.placeholder||node.name||'Desktop input')}">`;
  case 'textarea':{
   if(overlays){
    const [heading,...details]=(node.text||'').split('\n');
    const guidance=`<div class="desktop-editor-guide" style="padding-top:${Number(node.textTop)||0}px"><p>${escape(heading)}</p><p>${escape(details.join('\n'))}</p></div>`;
    return `<div ${attrs}>${guidance}${overlays}</div>`;
   }
   if(!node.html||!node.text)return `<textarea ${attrs} readonly tabindex="-1" placeholder="${escape(node.placeholder)}" aria-label="${escape(node.name||'Desktop text panel')}">${label}</textarea>`;
   const text=rich(node.html).replace(/^[\s\S]*?<body[^>]*>/i,'').replace(/<\/body>[\s\S]*$/i,'');
   return `<div ${attrs}>${text}</div>`;
  }
  case 'vector':return `<div ${attrs}>${vector(node.vector,id)}</div>`;
  case 'slider':return `<div ${attrs}>${chrome||`<input type="range" min="${node.min}" max="${node.max}" value="${node.value}" disabled aria-label="${escape(node.name||'Desktop slider')}"${node.vertical?' style="writing-mode:vertical-lr"':''}>`}</div>`;
  case 'progress':return `<div ${attrs}>${chrome||`<progress min="${node.min}" max="${node.max}" value="${Math.max(0,node.value)}"></progress>`}${node.textVisible?`<span>${label}</span>`:''}</div>`;
  case 'tabs':return `<div ${attrs} role="tablist">${node.tabs.map(t=>`<button type="button" role="tab" aria-selected="${t.selected}"${inactive} style="left:${t.x}px;top:${t.y}px;width:${t.width}px;height:${t.height}px">${escape(t.text)}</button>`).join('')}</div>`;
  case 'table':{
   const visibleColumns=node.columnWidths.map((width,index)=>({width,index})).filter(column=>column.width>0);
   const headings=visibleColumns.map(({width,index})=>`<th style="width:${width}px">${escape(node.headers[index])}</th>`).join('');
   const rows=node.rows.map(row=>`<tr>${visibleColumns.map(({index})=>`<td>${escape(row[index])}</td>`).join('')}</tr>`).join('');
   return `<div ${attrs}><table>${node.headerVisible?`<thead><tr style="height:${node.headerHeight}px">${headings}</tr></thead>`:''}<tbody>${rows}</tbody></table>${overlays}</div>`;
  }
  case 'list':return `<div ${attrs}>${node.items.map(i=>`<div class="desktop-list-item"${i.selected?' aria-current="true"':''} style="min-height:${i.height}px">${escape(i.text)}</div>`).join('')}</div>`;
  default:return `<div ${attrs}>${node.chrome?'':`<span class="desktop-container-surface" aria-hidden="true" style="${escape(css({...node,x:0,y:0}))}"></span>`}${chrome}${node.title?`<span class="desktop-group-title">${escape(node.title)}</span>`:''}${(node.children||[]).map(child=>nodeMarkup(railContainers.includes(child)?{...child,scrollChrome:true}:child,prefix)).join('')}</div>`;
 }
}
export function layoutVariant(data,theme,width){
 const sizes=data.states.initial;
 const name=Object.keys(sizes).reduce((best,key)=>Math.abs(sizes[key][theme].availableWidth-width)<Math.abs(sizes[best][theme].availableWidth-width)?key:best,'closed');
 return sizes[name][theme];
}
export function desktopWorkspace(shell,model){
 const container=document.createElement('section');container.className='desktop-workspace';container.hidden=true;
 const parent=shell.querySelector('.app-content');parent.append(container);
 const title=shell.querySelector('.app-greeting'),homeTitle=title?.innerHTML;
 const cache=new Map();let active=null,request=0,lastVariant=null;
 let warmScope='',warmHandle=null;
 const views=createWorkspaceViewCache((variant,key)=>{
  const template=document.createElement('template');
  template.innerHTML=nodeMarkup(variant.tree,key);
  return template.content.firstElementChild;
 });
 function stopWarming(){
  if(warmHandle!==null)cancelIdleCallback(warmHandle);
  warmHandle=null;warmScope='';
 }
 function warmArrangements(theme){
  if(typeof requestIdleCallback==='undefined')return;
  const scope=active+'-'+theme;
  if(warmScope===scope)return;
  stopWarming();warmScope=scope;
  const variants=Object.values(cache.get(active).states.initial).map(size=>size[theme]).filter(v=>v!==lastVariant);
  function next(deadline){
   warmHandle=null;
   if(warmScope!==scope||!active||active+'-'+(shell.dataset.theme||model.defaultTheme)!==scope)return;
   if(deadline.timeRemaining()>=8&&!shell.classList?.contains('panels-moving'))views.get(scope,variants.shift());
   if(variants.length)warmHandle=requestIdleCallback(next);
  }
  if(variants.length)warmHandle=requestIdleCallback(next);
 }
 function draw(){
  if(!active||!cache.has(active))return;
  const theme=shell.dataset.theme||model.defaultTheme,variant=layoutVariant(cache.get(active),theme,parent.clientWidth);
  if(lastVariant===variant)return;
  lastVariant=variant;container.replaceChildren(views.get(active+'-'+theme,variant));
  container.setAttribute('aria-label',model.apps.find(a=>a.id===active).name+' — desktop layout');
  warmArrangements(theme);
 }
 function close(){request++;stopWarming();active=null;lastVariant=null;views.clear();container.replaceChildren();container.hidden=true;shell.querySelector('.app-home').classList.remove('workspace-open');shell.querySelectorAll('[data-locate-app]').forEach(b=>b.removeAttribute('aria-current'));shell.querySelector('[data-home]').setAttribute('aria-current','page');if(title){title.innerHTML=homeTitle;title.classList.remove('app-greeting-workspace');}}
 async function open(id){
  const app=model.apps.find(a=>a.id===id);
  if(!app)return;
  stopWarming();views.clear();
  active=id;lastVariant=null;const token=++request;
  if(title){title.textContent=app.name;title.classList.add('app-greeting-workspace');}
  container.hidden=false;container.innerHTML='';shell.querySelector('.app-home').classList.add('workspace-open');shell.querySelector('[data-home]').removeAttribute('aria-current');
  shell.querySelectorAll('[data-locate-app]').forEach(b=>{if(b.dataset.locateApp===id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  if(!cache.has(id)){
   try{const response=await fetch(`content/desktop-layouts/${id}.json?v=20261227-native-epi`);if(!response.ok)throw Error('Layout unavailable');cache.set(id,await response.json());}
   catch{if(active===id&&request===token){const status=document.createElement('p');status.className='desktop-load-error';status.textContent='The desktop layout could not load. Select the application again to retry.';container.append(status);}return;}
  }
  if(active===id&&request===token)draw();
 }
 // This is the desktop's unpopulated interface, not a browser processing demo.
 container.addEventListener('click',e=>{if(e.target.closest('button,input,label,select'))e.preventDefault();});
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>draw()).observe(parent);
 return {open,close,refresh:draw,get active(){return active;}};
}
