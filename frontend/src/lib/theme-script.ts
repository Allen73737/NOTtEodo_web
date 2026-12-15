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
 */
export const themeScript = `(function(){var d=document.documentElement;d.classList.remove('no-js');d.classList.add('js');
try{var t=localStorage.getItem('nt-theme');var v=localStorage.getItem('nt-view');
if(t==='light'||t==='dark'){d.dataset.theme=t;}
if(v==='cards'||v==='editorial'){d.dataset.view=v;}else{d.dataset.view='cards';}
if(localStorage.getItem('nt-motion')==='reduced'){d.classList.add('reduced');}}catch(e){d.dataset.view='cards';}
var dark=d.dataset.theme?d.dataset.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;
d.dataset.mode=dark?'dark':'light';
var m=document.querySelector('meta[name="theme-color"]:not([media])');if(m)m.setAttribute('content',dark?'${colors.dark.canvas}':'${colors.light.canvas}');
if(matchMedia('(prefers-reduced-motion: reduce)').matches)d.classList.add('reduced');
try{var sq=matchMedia('(prefers-color-scheme: dark)');sq.addEventListener('change',function(){if(d.dataset.theme)return;var k=sq.matches;d.dataset.mode=k?'dark':'light';if(m)m.setAttribute('content',k?'${colors.dark.canvas}':'${colors.light.canvas}');window.dispatchEvent(new CustomEvent('nt:theme',{detail:d.dataset.mode}));});}catch(e){}
try{var n=performance.getEntriesByType('navigation')[0],ty=n?n.type:'navigate',r=document.referrer,same=false;try{same=!!r&&new URL(r).origin===location.origin;}catch(e){}
if(location.pathname!=='/'||ty==='back_forward'||(ty!=='reload'&&(same||sessionStorage.getItem('nt-intro'))))d.classList.add('intro-skip');}catch(e){d.classList.add('intro-skip');}})();`;
