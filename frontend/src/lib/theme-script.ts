import { colors } from "@/content/generated/tokens";

/**
 * Runs before first paint (inlined in <head>): applies the saved theme and view so there is
 * never a flash of the wrong one. Stored values: nt-theme = light|dark (absent: follow the system),
 * nt-view = cards|editorial. With no stored theme it also follows the system live: a change of the
 * OS colour scheme updates data-mode and the theme-color, then fires nt:theme so canvases repaint.
 * data-mode is the one source of truth; nothing else asks the OS (see currentTheme in prefs.ts).
 * Wrapped in try/catch because storage can throw (private mode, blocked site data).
 *
 * It also decides whether the opening title plays (Intro): only on a reload, or on a first arrival
 * at the home page in this tab. Back/forward, any other page, and arriving from another page of the
 * site mark <html> with `intro-skip`, so the title never shows, not even for a frame.
 *
 * The marks heal themselves. If React ever has to throw the server page away and draw it again (any
 * text that differs between server and browser does that), it rewrites <html> from the JSX and drops
 * data-mode, data-theme, `js` and the rest: the page then shows the light palette with some parts
 * still dark. An observer notices `no-js` coming back and applies the same marks again at once.
 */
export const themeScript = `(function(){var d=document.documentElement,skip=false,m;
function apply(){d.classList.remove('no-js');d.classList.add('js');var t=null,v=null,r=false;
try{t=localStorage.getItem('nt-theme');v=localStorage.getItem('nt-view');r=localStorage.getItem('nt-motion')==='reduced';}catch(e){}
if(t==='light'||t==='dark'){d.dataset.theme=t;}else{delete d.dataset.theme;}
d.dataset.view=(v==='cards'||v==='editorial')?v:'cards';
if(r||matchMedia('(prefers-reduced-motion: reduce)').matches)d.classList.add('reduced');
if(skip)d.classList.add('intro-skip');
var dark=d.dataset.theme?d.dataset.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;
d.dataset.mode=dark?'dark':'light';
m=document.querySelector('meta[name="theme-color"]:not([media])');if(m)m.setAttribute('content',dark?'${colors.dark.canvas}':'${colors.light.canvas}');}
try{var n=performance.getEntriesByType('navigation')[0],ty=n?n.type:'navigate',r=document.referrer,same=false;try{same=!!r&&new URL(r).origin===location.origin;}catch(e){}
if(location.pathname!=='/'||ty==='back_forward'||(ty!=='reload'&&(same||sessionStorage.getItem('nt-intro'))))skip=true;}catch(e){skip=true;}
apply();
try{new MutationObserver(function(){if(d.classList.contains('no-js')||!d.dataset.mode){apply();window.dispatchEvent(new CustomEvent('nt:theme',{detail:d.dataset.mode}));}}).observe(d,{attributes:true,attributeFilter:['class','data-mode']});}catch(e){}
try{var sq=matchMedia('(prefers-color-scheme: dark)');sq.addEventListener('change',function(){if(d.dataset.theme)return;var k=sq.matches;d.dataset.mode=k?'dark':'light';if(m)m.setAttribute('content',k?'${colors.dark.canvas}':'${colors.light.canvas}');window.dispatchEvent(new CustomEvent('nt:theme',{detail:d.dataset.mode}));});}catch(e){}})();`;
