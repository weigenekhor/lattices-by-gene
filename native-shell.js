import {desktopWorkspace} from './desktop-workspace.js?v=20261227-current-previews';
import {model,state,modes,themes,setEdition,setTheme} from './state.js?v=20261223-diafano';
import {appearanceMenu} from './appearance-menu.js';
import {maintainApplicationAge} from './application-age.js?v=20261213-previews';
import {notificationCentre} from './notification-centre.js?v=20261111-native-type';
import {homeMarkup,homeMaterialMarkup,panelPosition} from './native-home.js?v=20261223-diafano';
import {createPanelCache} from './panel-cache.js';
import {createPanelMovies} from './panel-movies.js?v=20261025-fluid-movies';
import {layoutPanelText} from './panel-presentation.js?v=20261111-edge-zoom';
import {nativeText} from './native-text.js?v=20261111-native-type';
import {heroPreviews} from './hero-previews.js';

const stage=document.querySelector('.product-stage');
const viewport=stage.querySelector('.product-viewport');
const shell=document.querySelector('.app-shell');
const stateBox=shell.closest('.product-state');
const home=shell.querySelector('.app-home');
const epi=shell.querySelector('.home-epi');
const drawer=shell.querySelector('.settings-drawer');
const details=document.querySelector('.module-details');
const layouts=JSON.parse(document.querySelector('#native-layout-data').textContent);
const panels=JSON.parse(document.querySelector('#native-panel-data').textContent);
const workspaces=desktopWorkspace(shell,model);
appearanceMenu(shell,setTheme);
notificationCentre(shell);
maintainApplicationAge(drawer.querySelector('[data-info-age]'),value=>{drawer.querySelector('[data-info-age]').innerHTML=nativeText(value,{width:99,height:17,size:11.5});});
drawer.querySelector('[data-close-info]').addEventListener('click',()=>{info=false;updatePanels();shell.querySelector('[data-settings]').focus({preventScroll:true});});
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const panelPreviews=details.querySelector('.hero-preview-pair');
const closeDetailsButton=details.querySelector('[data-close-details]');
const appFor=id=>model.apps.find(app=>app.id===id);
const cache=createPanelCache(async key=>{const image=new Image();image.className='native-panel';image.alt='';image.src=`assets/native/panels/${key}.webp?v=${panels[key].assetVersion||'20261114-previews'}`;await image.decode();return image;});
details.querySelector('.native-panel-motion').remove();
const movies=createPanelMovies({
 allowed:()=>!reduced.matches&&!document.hidden,
 load:async (key,signal)=>{
  const image=new Image();image.className='native-panel-motion';image.alt='';
  image.decoding='async';image.hidden=true;
  const cancel=()=>image.removeAttribute('src');signal.addEventListener('abort',cancel,{once:true});
  image.src=`assets/native/panels/${key}-motion.webp?v=${panels[key].motionVersion||'20261025-fluid-movies'}`;
  try{await image.decode();return image;}catch(error){cancel();throw error;}
  finally{signal.removeEventListener('abort',cancel);}
 },
 attach:image=>details.querySelector('.module-details-body').insertBefore(image,details.querySelector('[data-panel-live]'))
});
const hoverImagePromises=new Map();
function warmHoverImage(source){
 if(!source||hoverImagePromises.has(source))return;
 const image=new Image();image.decoding='async';image.src=source;
 hoverImagePromises.set(source,image.decode().catch(()=>{}));
}
let trigger=null,activeKey='',request=0,timer,placementFrame=0,restoringFocus=false;
const controller={product:shell,theme:shell.dataset.theme,mode:shell.dataset.mode,reference:()=>layouts[`${controller.theme}-${controller.mode}-${expanded?(info?'both':'navigation'):(info?'information':'closed')}`]};
let expanded=false,info=false,layoutTimer,lastScale=0,bounds=null,lastWarmed='',homeKey='';
function closeDetails(){clearTimeout(timer);request++;details.hidden=true;movies.hide();trigger?.removeAttribute('aria-describedby');trigger=null;activeKey='';}
function dismissDetails(restoreFocus){
 const previous=trigger;
 closeDetails();
 if(!restoreFocus||!previous)return;
 restoringFocus=true;
 try{previous.focus({preventScroll:true});}finally{restoringFocus=false;}
}
function renderPanelPreviews(captures){
 const figures=captures.map((capture,index)=>{
  const figure=document.createElement('figure'),label=document.createElement('figcaption'),image=new Image();
  label.textContent=index===0?'Workflow':'Loading state';
  image.alt=capture.caption;
  image.decoding='async';
  const source=capture.sources.find(source=>source.width>=768)?.src||capture.base+'/full.webp';
  image.src=source+'?v='+capture.sha256.slice(0,12);
  figure.append(label,image);
  return figure;
 });
 panelPreviews.replaceChildren(...figures);
 panelPreviews.hidden=!figures.length;
}
function placeDetails(target){
 const ref=panels[activeKey];
 const zoom=Number.parseFloat(getComputedStyle(document.documentElement).zoom)||1;
 const {left,right,top,height:anchorHeight}=target.getBoundingClientRect();
 const anchor={left:left/zoom,right:right/zoom,top:top/zoom,height:anchorHeight/zoom};
 const viewWidth=innerWidth/zoom,viewHeight=innerHeight/zoom;
 // Fit the complete native panel inside short viewports, including the screenshot.
 const scale=Math.min(1,Math.max(1,viewWidth-32)/ref.width,Math.max(1,viewHeight-32)/ref.height);
 const width=ref.width*scale,height=ref.height*scale;
 const position=panelPosition(anchor,{left:0,top:0,right:viewWidth,bottom:viewHeight},width,height);
 details.querySelector('.module-details-body').style.height=`${height}px`;
 Object.assign(details.style,{width:`${width}px`,height:`${height}px`,left:`${position.x}px`,top:`${position.y}px`});
 if(!panelPreviews.hidden){
  const {x,y,width,height}=ref.preview;
  Object.assign(panelPreviews.style,{left:x*scale+'px',top:y*scale+'px',width:width*scale+'px',height:height*scale+'px'});
  panelPreviews.style.setProperty('--preview-scale',scale);
 }
 layoutPanelText(details.querySelector('[data-panel-live]'),ref,scale);
}
function panelKey(app){const mode=model.expeditions.some(e=>e.mode===controller.mode&&e.apps.includes(app.id))?controller.mode:model.expeditions.find(e=>e.apps.includes(app.id)).mode;return `${controller.theme}-${mode}-${app.sourceKey}`;}
async function showDetails(target,id){
 const app=appFor(id||target.dataset.inspectApp);if(!app)return;
 const key=panelKey(app);clearTimeout(timer);if(trigger===target&&activeKey===key)return;
 const entry=cache.get(key),ref=panels[key],token=++request;
 movies.hide();if(ref?.motion)movies.warm(key);
 trigger?.removeAttribute('aria-describedby');trigger=target;activeKey=key;
 try{if(!entry.ready)await entry.promise;}catch{if(token===request)closeDetails();return;}
 if(token!==request)return;
 const current=details.querySelector('.native-panel');if(current!==entry.image)current.replaceWith(entry.image);
 details.querySelector('.module-details-scroll').scrollTop=0;details.querySelector('[data-panel-text]').textContent=`${app.name}. ${app.description} Version ${app.metadata.version}. Release ${app.metadata.release}.`;details.setAttribute('aria-label',`${app.name} information`);trigger.setAttribute('aria-describedby','module-details');
 const live=details.querySelector('[data-panel-live]');live.replaceChildren(...(ref?.text||[]).map(t=>{const span=document.createElement('span');span.innerHTML=nativeText(t.text,{...t,wrap:t.top||t.size>=17,lineHeight:1.2});return span;}));
 renderPanelPreviews(heroPreviews(app,controller.theme));
 placeDetails(target);details.hidden=false;
 if(ref.motion)movies.show(key,{left:`${ref.motion.x/ref.width*100}%`,top:`${ref.motion.y/ref.height*100}%`,width:`${ref.motion.width/ref.width*100}%`,height:`${ref.motion.height/ref.height*100}%`});
 const members=controller.reference().cards||[],index=members.findIndex(card=>card.key===app.sourceKey);for(const adjacent of [members[index-1],members[index+1]])if(adjacent)cache.warm(`${controller.theme}-${controller.mode}-${adjacent.key}`);
}
function scheduleClose(){clearTimeout(timer);timer=setTimeout(()=>{if(trigger===document.activeElement||details.contains(document.activeElement))return;closeDetails();},150);}
function trackPanel(){if(!trigger||placementFrame)return;placementFrame=requestAnimationFrame(()=>{placementFrame=0;if(!trigger)return;const box=trigger.getBoundingClientRect();if((box.bottom<0||box.top>innerHeight)&&trigger!==document.activeElement)closeDetails();else placeDetails(trigger);});}
function clearLocate(){shell.querySelectorAll('.app-tile.is-located').forEach(tile=>tile.classList.remove('is-located'));}
function locate(id){clearLocate();const tile=home.querySelector(`[data-inspect-app="${CSS.escape(id)}"]`);tile?.classList.add('is-located');}
function bindHomeScroll(){home.querySelector('.home-scroll')?.addEventListener('scroll',()=>{if(trigger){if(trigger===document.activeElement)trackPanel();else closeDetails();}},{passive:true});}
function renderHome(){
 const key=`${controller.theme}-${controller.mode}-${expanded?(info?'both':'navigation'):(info?'information':'closed')}`;
 const materialKey=`${controller.theme}-${controller.mode}-closed`;
 if(shell.dataset.materialKey!==materialKey){
  const wafer=shell.querySelector('.home-wafer'),waferTime=wafer?.getAnimations()[0]?.currentTime;
  shell.querySelector('.home-material').outerHTML=homeMaterialMarkup(layouts,materialKey);
  shell.dataset.materialKey=materialKey;
  const rotation=shell.querySelector('.home-wafer')?.getAnimations()[0];
  if(rotation&&waferTime!=null)rotation.currentTime=waferTime;
 }
 // Keep the material's element and rotation playhead intact during panel motion.
 if(workspaces.active||homeKey===key)return;
 const focus=home.contains(document.activeElement)?document.activeElement.dataset.inspectApp:null;
 home.innerHTML=homeMarkup(model,layouts,key);homeKey=key;bindHomeScroll();
 if(focus)home.querySelector(`[data-inspect-app="${CSS.escape(focus)}"]`)?.focus({preventScroll:true});
}
function warmActiveAssets(){
 const cards=controller.reference().cards||[];
 cards.forEach(card=>cache.warm(`${controller.theme}-${controller.mode}-${card.key}`));
 home.querySelectorAll('.app-tile').forEach(tile=>{
  const value=tile.style.getPropertyValue('--hover-render');
  const match=value.match(/url\((?:["']?)(.*?)(?:["']?)\)/);
  if(match)warmHoverImage(match[1]);
 });
}
function updatePanels(){closeDetails();clearTimeout(layoutTimer);shell.classList.toggle('panels-moving',!reduced.matches);bounds=null;controller.product.style.setProperty('--nav-shift',`${expanded?180:0}px`);controller.product.style.setProperty('--panel-shift',`${(expanded?180:0)+(info?218:0)}px`);controller.product.style.setProperty('--info-width',`${info?218:0}px`);controller.product.classList.toggle('nav-expanded',expanded);controller.product.classList.toggle('info-expanded',info);const expand=controller.product.querySelector('[data-expand-nav]');expand.setAttribute('aria-expanded',String(expanded));expand.setAttribute('aria-label',expanded?'Collapse application navigation':'Expand application navigation');controller.product.querySelector('[data-settings]').setAttribute('aria-expanded',String(info));drawer.inert=!info;drawer.setAttribute('aria-hidden',String(!info));if(reduced.matches)renderHome();else layoutTimer=setTimeout(()=>{shell.classList.remove('panels-moving');renderHome();},240);}
// Navigation tint pairs come from the desktop ApplicationInfoPanel, keyed by its tab IDs.
const infoTints={
 home_tab: ['#B5C7BE','#B6A2BD'],
 parser_tab: ['#C9BCA6','#C7B19C'],
 altusanko_tab: ['#AABDC4','#A9B5C6'],
 wafercount_tab: ['#C2BDAF','#C6A3B1'],
 topotracer_tab: ['#A3C1B0','#B0B3A2'],
 xml_tab: ['#BFB4C0','#C3ABB7'],
 path_tab: ['#C2C9B0','#B5B1CB'],
 metro_tab: ['#B7C5C9','#D0BDAA'],
 pyra_tab: ['#B1C9BA','#AD9DBA'],
 dt_tab: ['#CDC0B1','#B6B5A3'],
 laytec_tab: ['#AFBDC1','#CDB6C5'],
 xmlll_tab: ['#C2C9B8','#A6B6B0'],
 dnd_tab: ['#B4C0AB','#C8AEAC'],
 dnd2_tab: ['#C8BDBD','#B5A5C9'],
 plessey_spc_tab: ['#B8C7AE','#BCC2A9'],
 aperture_spc_tab: ['#AEC9C3','#D2B4BD'],
 datalens_tab: ['#CEBEA6','#AFA9BC'],
 sentry_tab: ['#B6C3BB','#C6B9A1'],
 ankohelper_tab: ['#BECEBF','#A6B6BF'],
 sap_tab: ['#C6B9B2','#D1ADB4'],
 manufacts_tab: ['#9DC8C5','#ADC5BE']
};
function updateInfoTint(){
 const key=appFor(workspaces.active)?.sourceKey || 'home_tab';
 const tints=infoTints[key] || infoTints.home_tab;
 if(state.theme==='diafano')drawer.style.removeProperty('--info-shade');
 else drawer.style.setProperty('--info-shade',state.theme==='tenebrismo'?'#BCC9CD':tints[state.theme==='pentimento'?1:0]);
}
function applyEdition(){
 if(controller.mode!==state.mode)workspaces.close();
 closeDetails();movies.clear();lastWarmed='';controller.theme=state.theme;controller.mode=state.mode;
 const {name:modeName,range}=modes[state.mode],themeName=themes[state.theme];
 shell.dataset.theme=state.theme;shell.dataset.mode=state.mode;details.dataset.theme=state.theme;updateInfoTint();
 const epiVariant=state.theme==='diafano'?'diafano':'dark';
 const epiVersion=model.heroEpiVersions?.[epiVariant];
 const sprite=`assets/hero/hero-epi-${epiVariant}.webp${epiVersion?`?v=${epiVersion}`:''}`;
 if(epi.getAttribute('src')!==sprite)epi.src=sprite;
 shell.setAttribute('aria-label',`${modeName} edition, ${themeName} theme, LATTICES application`);
 stateBox.dataset.edition=state.mode;
 stateBox.querySelector('[data-mode-label]').innerHTML=nativeText(modeName,{width:state.mode==='legacy'?50:84,height:24,size:11,weight:500,letterSpacing:.66,family:'Segoe UI'});
 shell.querySelector('[data-mode-range]').innerHTML=nativeText(range,{width:42,height:23,size:11,weight:600,align:'center'});
 shell.querySelector('[data-mode-name]').innerHTML=nativeText(modeName,{width:65,height:30,size:11,weight:600,align:'center'});
 shell.querySelector('[data-cycle-mode]').setAttribute('aria-label',`Switch to ${modes[state.mode==='legacy'?'pentimento':'legacy'].name} edition`);

 shell.querySelectorAll('[data-theme-choice]').forEach(button=>button.setAttribute('aria-checked',String(button.dataset.themeChoice===state.theme)));
 shell.querySelector('[data-toggle-theme]').setAttribute('aria-label',`Global appearance: ${themeName}`);
 shell.querySelector('[data-theme-icon]').src=`assets/native/navigation/${state.theme}-suture.png`;
 renderHome();warmActiveAssets();workspaces.refresh();
}
function fitShell(){
 const scale=viewport.clientWidth/1229;
 if(lastScale&&Math.abs(scale-lastScale)>.0001)closeDetails();
 shell.style.setProperty('--shell-scale',scale);
 shell.style.transform=`scale(${scale})`;
 lastScale=scale;
 bounds=null;
}
fitShell();
new ResizeObserver(fitShell).observe(viewport);
bindHomeScroll();
shell.addEventListener('pointerenter',()=>{bounds=stage.querySelector('.product-viewport').getBoundingClientRect();});
shell.addEventListener('pointermove',e=>{if(!bounds||e.pointerType==='touch'||workspaces.active)return;const viewportScale=lastScale*(viewport.currentCSSZoom||1);const x=(e.clientX-bounds.left)/viewportScale-84-(expanded?180:0)-(info?218:0),y=(e.clientY-bounds.top)/viewportScale-63+home.querySelector('.home-scroll').scrollTop;let nearest=null,distance=Infinity;for(const card of controller.reference().cards||[]){const d=(x-card.x-card.width/2)**2+(y-card.y-card.height/2)**2;if(d<distance){distance=d;nearest=card;}}if(nearest&&nearest.key!==lastWarmed&&distance<85000){lastWarmed=nearest.key;const key=`${controller.theme}-${controller.mode}-${nearest.key}`;cache.warm(key);movies.warm(key);}}, {passive:true});
shell.addEventListener('pointerover',e=>{const locateButton=e.target.closest('[data-locate-app]');if(locateButton){locate(locateButton.dataset.locateApp);return;}const target=e.target.closest('[data-inspect-app]');if(target&&e.pointerType!=='touch')showDetails(target);});
shell.addEventListener('pointerout',e=>{if(e.target.closest('[data-locate-app]')){clearLocate();return;}if(e.target.closest('[data-inspect-app]')&&!e.relatedTarget?.closest('[data-inspect-app],.module-details'))scheduleClose();});
shell.addEventListener('focusin',e=>{if(e.target.matches('[data-locate-app]'))locate(e.target.dataset.locateApp);if(!restoringFocus&&e.target.matches('[data-inspect-app]'))showDetails(e.target);});
shell.addEventListener('keydown',e=>{
 if(e.key==='ArrowDown'&&!details.hidden&&e.target===trigger){
  e.preventDefault();
  closeDetailsButton.focus({preventScroll:true});
 }
});
shell.addEventListener('focusout',e=>{if(e.target.matches('[data-locate-app]'))clearLocate();if(!e.relatedTarget?.closest('[data-inspect-app],.module-details'))scheduleClose();});
shell.addEventListener('click',e=>{const button=e.target.closest('button');if(!button)return;if(button.hasAttribute('data-expand-nav')){expanded=!expanded;updatePanels();}if(button.hasAttribute('data-settings')){info=!info;updatePanels();}if(button.hasAttribute('data-home')){workspaces.close();renderHome();updateInfoTint();closeDetails();home.querySelector('.home-scroll')?.scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'});}if(button.hasAttribute('data-cycle-mode'))setEdition(controller.mode==='legacy'?'pentimento':'legacy');const appId=button.dataset.inspectApp||button.dataset.locateApp;if(appId){closeDetails();workspaces.open(appId);updateInfoTint();}});
shell.querySelectorAll('button:not(.desktop-only)').forEach(button=>button.disabled=false);
controller.warm=warmActiveAssets;
const preloadObserver=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){controller.warm();preloadObserver.disconnect();}},{rootMargin:'350px'});preloadObserver.observe(stage);
details.addEventListener('pointerenter',()=>clearTimeout(timer));details.addEventListener('pointerleave',scheduleClose);details.addEventListener('focusout',e=>{if(!details.contains(e.relatedTarget))scheduleClose();});closeDetailsButton.disabled=false;closeDetailsButton.addEventListener('click',()=>dismissDetails(true));document.addEventListener('keydown',e=>{if(e.key==='Escape'){dismissDetails(details.contains(document.activeElement));if(info){info=false;updatePanels();}}});document.addEventListener('pointerdown',e=>{if(!e.target.closest('.app-shell,.module-details'))closeDetails();});document.addEventListener('visibilitychange',()=>{if(document.hidden){closeDetails();movies.clear();}});window.addEventListener('scroll',trackPanel,{passive:true});document.addEventListener('experience-change',applyEdition);reduced.addEventListener('change',()=>{closeDetails();movies.clear();});applyEdition();document.documentElement.classList.add('native-ready');
