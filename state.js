export const model=JSON.parse(document.querySelector('#lattices-data').textContent);
export const products=[...document.querySelectorAll('.app-shell')];
// Mode and theme are independent controls. The desktop app can show either visual treatment in either mode.
export const modes=Object.fromEntries((model.modes??[]).map(mode=>[mode.id,mode]));
export const themes=Object.fromEntries(model.themes.map(theme=>[theme.id,theme.name]));
// The preview starts in the site's default appearance on each visit.
// Desktop preference persistence is independent and unchanged.
let storedMode=model.defaultMode;
try{storedMode=localStorage.getItem('lattices-mode')||localStorage.getItem('lattices-edition')||storedMode;}catch{}
if(!Object.hasOwn(modes,storedMode))storedMode=model.defaultMode;
export const state={edition:storedMode,mode:storedMode,theme:model.defaultTheme};
export function setEdition(edition){
 if(!Object.hasOwn(modes,edition)||edition===state.mode)return;
 Object.assign(state,{edition,mode:edition});
 try{localStorage.setItem('lattices-mode',edition);localStorage.setItem('lattices-edition',edition);}catch{}
 document.dispatchEvent(new CustomEvent('experience-change',{detail:{...state}}));
}
export const setTheme=theme=>{if(!Object.hasOwn(themes,theme)||theme===state.theme)return;state.theme=theme;document.dispatchEvent(new CustomEvent('experience-change',{detail:{...state}}));};
export const themedCaptures=app=>app.images.filter(image=>image.theme===state.theme);
