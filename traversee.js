/*!
 * Traversée sous la Manche — couche indépendante et réutilisable.
 * Intégration : <script src="traversee.js" data-sw="sw.js"></script> à la fin du <body>.
 * - Ne modifie jamais le DOM ni le style du site hôte (Shadow DOM).
 * - Traduction optionnelle du site : ajoutez data-tr-en="English text" sur un élément.
 * - Événements : window.addEventListener('traversee', e => e.detail.type)
 *   types : start, tunnel-in, remous, border, family-break, tunnel-out, arrival,
 *           offline, online, degraded, lang, mode
 * - API : UnderwaterLayer.open() / openCompact() / start() / close() / mode()
 */
(()=>{
'use strict';
if(window.UnderwaterLayer)return;

/* ---------- helpers ---------- */
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd=(a,b)=>a+Math.random()*(b-a);
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{const v=localStorage.getItem('uw.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('uw.'+k,JSON.stringify(v))}catch(e){}}};
let lang='fr';
/* Real LeShuttle timeline (platform to platform, 35 min): tunnel entry ≈ min 6.5, exit ≈ min 28.5 */
const T_IN=6.5/35*100,T_OUT=28.5/35*100,RM=1/35*100; // RM: about 1 minute of turbulence at each portal
const L=(fr,en)=>lang==='fr'?fr:en;

/* ---------- styles (scoped to the shadow root) ---------- */
const css=`
:host{all:initial}
*{box-sizing:border-box;min-width:0}
[hidden]{display:none!important}
.root{--abyss:#021526;--navy:#04294a;--ocean:#0b5d8f;--blue:#1386c4;--turq:#22d3d0;--aqua:#5ef2c6;--foam:#d8fbf5;--lav:#8fa8ff;--mut:rgba(216,251,245,.72);
 --hf:"Avenir Next","Segoe UI Variable Display","Segoe UI",system-ui,-apple-system,sans-serif;
 position:fixed;inset:0;font:16px/1.55 var(--hf);color:var(--foam);pointer-events:none;visibility:hidden;-webkit-font-smoothing:antialiased}
.root.on{visibility:visible}
button{font-family:inherit}
:focus-visible{outline:3px solid var(--aqua);outline-offset:3px}

/* tide transition */
.tide{position:absolute;inset:0;transform:translateY(108%);transition:transform 2.6s cubic-bezier(.62,.04,.28,1);background:linear-gradient(180deg,#1aa6c9 0%,#0b6f9e 25%,#06406b 65%,#021a33)}
.up .tide{transform:none}
.crest{position:absolute;left:0;right:0;top:-56px;height:80px;overflow:hidden;pointer-events:none}
.crest svg{position:absolute;left:0;top:0;width:200%;height:80px;animation:crest 3.2s linear infinite}
.crest svg.b{animation-duration:5.5s;animation-direction:reverse;top:-10px;opacity:.55}
@keyframes crest{to{transform:translateX(-50%)}}
.tb{position:absolute;bottom:-30px;border-radius:50%;border:1.5px solid rgba(216,251,245,.7);background:radial-gradient(circle at 30% 30%,rgba(255,255,255,.8),rgba(255,255,255,.06) 40%,transparent 70%);animation:tbub var(--t) cubic-bezier(.4,0,.6,1) infinite;animation-delay:var(--dl)}
@keyframes tbub{0%{transform:translate(0,0)}50%{transform:translate(14px,-55vh)}100%{transform:translate(-8px,-115vh)}}

/* stage, world */
.stage{position:absolute;inset:0}
.sea{position:absolute;inset:0}
.shake .sea{animation:quakeW 1.5s ease-in-out}
.shake .journey{animation:quake 1.3s ease-in-out .08s}
.shake .hero{animation:quake 1.3s ease-in-out .16s}
@keyframes quakeW{0%,100%{translate:0 0;rotate:0deg}20%{translate:-4px 2px;rotate:-.25deg}40%{translate:4px -2px;rotate:.2deg}60%{translate:-3px 1px;rotate:-.12deg}80%{translate:1px 0;rotate:0deg}}
@keyframes quake{0%,100%{translate:0 0;rotate:0deg}25%{translate:-2px 1px;rotate:-.12deg}50%{translate:2px -1px;rotate:.1deg}75%{translate:-1px 0;rotate:0deg}}
.world{position:absolute;inset:0;overflow:hidden;opacity:0;transition:opacity .9s ease;background:linear-gradient(180deg,#0e7fae 0%,#0a5486 32%,#05325c 68%,#021a33 100%)}
.open .world{opacity:1}
.rays{position:absolute;top:-12%;left:-25%;width:150%;height:85%;background:repeating-linear-gradient(105deg,rgba(216,251,245,0) 0 70px,rgba(216,251,245,.1) 95px,rgba(216,251,245,0) 130px 210px);-webkit-mask-image:linear-gradient(180deg,#000,transparent);mask-image:linear-gradient(180deg,#000,transparent);animation:rays 12s ease-in-out infinite alternate}
@keyframes rays{from{transform:translateX(-3%) skewX(-5deg)}to{transform:translateX(3%) skewX(5deg)}}
.caustic{position:absolute;inset:0;opacity:.2;background-image:radial-gradient(ellipse 44px 16px at 30% 40%,#d8fbf5,transparent 70%),radial-gradient(ellipse 30px 12px at 70% 70%,#a6f7dc,transparent 70%);background-size:230px 160px,170px 130px;animation:caus 16s linear infinite;-webkit-mask-image:linear-gradient(180deg,#000,transparent 55%);mask-image:linear-gradient(180deg,#000,transparent 55%)}
@keyframes caus{to{background-position:230px 80px,-170px 130px}}
.layer{position:absolute;inset:-40px;transform:translate3d(calc(var(--mx,0)*var(--d)),calc(var(--my,0)*var(--d)),0);transition:transform .9s cubic-bezier(.2,.8,.2,1)}
.back{filter:blur(1.6px);opacity:.5}
.front{opacity:.95}
.fish{position:absolute;left:0;top:var(--y);width:var(--w);animation:swimL var(--t) linear infinite;animation-delay:var(--dl);will-change:transform}
.fish.r{animation-name:swimR}
.fish svg{display:block;width:100%;animation:wig 1.1s ease-in-out infinite alternate}
@keyframes swimL{from{transform:translateX(112vw)}to{transform:translateX(-30vw)}}
@keyframes swimR{from{transform:translateX(-30vw) scaleX(-1)}to{transform:translateX(112vw) scaleX(-1)}}
@keyframes wig{from{transform:translateY(-3px) rotate(-2deg)}to{transform:translateY(3px) rotate(2deg)}}
.school{display:grid;grid-template-columns:repeat(3,1fr);gap:4px 10px}
.school svg:nth-child(2n){transform:translateX(14px)}
.ray svg{animation:flap 3s ease-in-out infinite alternate}
@keyframes flap{from{transform:scaleY(1)}to{transform:scaleY(.8) translateY(4px)}}
.jelly{position:absolute;left:var(--x);top:0;width:var(--w);animation:jrise var(--t) linear infinite;animation-delay:var(--dl);filter:drop-shadow(0 0 12px var(--c))}
.jelly svg{display:block;width:100%;animation:jpulse 2.6s ease-in-out infinite;transform-origin:50% 25%}
.jelly .tent{animation:tent 2.6s ease-in-out infinite;transform-origin:50% 30%;transform-box:fill-box}
@keyframes jrise{from{transform:translate(0,112vh)}50%{transform:translate(34px,40vh)}to{transform:translate(-12px,-45vh)}}
@keyframes jpulse{0%,100%{transform:scale(1,1)}50%{transform:scale(1.08,.9) translateY(-5px)}}
@keyframes tent{0%,100%{transform:skewX(4deg)}50%{transform:skewX(-6deg)}}
.wb{position:absolute;bottom:-30px;left:var(--x);width:var(--s);height:var(--s);border-radius:50%;border:1px solid rgba(216,251,245,.55);background:radial-gradient(circle at 30% 30%,rgba(255,255,255,.7),rgba(255,255,255,.05) 40%,transparent 70%);animation:tbub var(--t) linear infinite;animation-delay:var(--dl)}
.seabed{position:absolute;left:0;right:0;bottom:0;height:24vh;min-height:140px}
.seabed svg{width:100%;height:100%;display:block}
.kelp{transform-box:fill-box;transform-origin:50% 100%;animation:sway ease-in-out infinite alternate}
@keyframes sway{from{transform:rotate(-5deg)}to{transform:rotate(5deg)}}
.surge{position:absolute;inset:-20% -60%;opacity:var(--wv,0);background:repeating-linear-gradient(172deg,transparent 0 120px,rgba(94,242,198,.12) 150px,transparent 190px 260px);animation:surge 2.4s linear infinite;transition:opacity .5s}
@keyframes surge{to{transform:translate(-258px,36px)}}
.shade{position:absolute;inset:0;background:radial-gradient(ellipse 70% 60% at 50% 45%,rgba(1,10,22,.55),#010811 78%);opacity:var(--dk,0)}
.walls{position:absolute;inset:0;opacity:var(--tun,0);background:linear-gradient(180deg,rgba(0,4,10,.75),transparent 20%,transparent 80%,rgba(0,4,10,.75))}
.lamps{position:absolute;left:0;right:0;top:9%;height:8px;opacity:var(--tun,0);background:radial-gradient(circle,rgba(200,252,255,.95) 0 2px,rgba(94,242,198,.35) 3px,transparent 7px) 0 0/96px 8px repeat-x;filter:drop-shadow(0 0 8px #5ef2c6);animation:lamps .45s linear infinite}
.lamps.l2{top:auto;bottom:22%;opacity:calc(var(--tun,0)*.55)}
.rev .lamps{animation-direction:reverse}
@keyframes lamps{to{background-position:-96px 0}}

/* UI */
.ui{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;opacity:0;transition:opacity .6s;pointer-events:none}
.open .ui{opacity:1;transition-delay:.35s;pointer-events:auto}
.top{display:flex;align-items:center;gap:10px;padding:14px max(4vw,16px);flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:10px;font:700 17px/1.2 var(--hf);margin-right:auto}
.brand svg{width:34px;height:34px}
.chip{display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:99px;font-size:13px;background:rgba(3,32,56,.5);border:1px solid rgba(166,240,224,.18);white-space:nowrap}
.chip i{width:8px;height:8px;border-radius:50%;background:var(--aqua);box-shadow:0 0 8px var(--aqua)}
.chip.off i{background:#9fb3c8;box-shadow:none}
.x{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border-radius:99px;border:1px solid rgba(166,240,224,.3);background:rgba(3,32,56,.55);color:var(--foam);font-size:14px;font-weight:600;cursor:pointer;transition:background .3s}
.x:hover{background:rgba(34,211,208,.22)}
.x svg{width:16px;height:16px}
.views{transition:opacity .3s,filter .3s}
.swap .views{opacity:0;filter:blur(6px)}
.view{transition:opacity .45s,transform .5s cubic-bezier(.2,.8,.2,1),filter .45s}
.view.leave{opacity:0;transform:translateY(-26px) scale(.98);filter:blur(6px)}
.view.enter{opacity:0;transform:translateY(34px);filter:blur(6px);transition:none}
.sweep{position:absolute;inset:0;pointer-events:none;transform:translateX(-110%);background:linear-gradient(100deg,transparent 30%,rgba(34,211,208,.3) 46%,rgba(216,251,245,.55) 50%,rgba(94,242,198,.3) 54%,transparent 70%)}
.sweep.go{animation:sweep .95s cubic-bezier(.6,0,.3,1)}
@keyframes sweep{to{transform:translateX(110%)}}
.glass{background:rgba(3,32,56,.55);-webkit-backdrop-filter:blur(14px) saturate(1.2);backdrop-filter:blur(14px) saturate(1.2);border:1px solid rgba(166,240,224,.16);border-radius:22px;box-shadow:0 20px 60px rgba(0,10,25,.35)}

.journey{max-width:940px;margin:4px auto 0;padding:18px 22px 14px;width:calc(100% - 32px)}
.where{display:flex;justify-content:space-between;gap:6px 14px;align-items:baseline;flex-wrap:wrap}
.where b{font:700 clamp(17px,2.3vw,21px)/1.3 var(--hf);transition:opacity .3s}
.meta{font-size:14px;color:var(--mut);white-space:nowrap;font-variant-numeric:tabular-nums}
.track{position:relative;height:30px;margin:46px 14px 12px;border-radius:99px;background:rgba(2,21,38,.65);box-shadow:inset 0 2px 8px rgba(0,0,0,.45),0 0 0 1px rgba(166,240,224,.22)}
.track .wat{position:absolute;inset:0;border-radius:inherit;overflow:hidden}
.track .wat::before{content:"";position:absolute;inset:0 -40px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='30'%3E%3Cg fill='%2322d3d0' fill-opacity='.28'%3E%3Crect x='0' y='11' width='40' height='1.6'/%3E%3Crect x='0' y='17.4' width='40' height='1.6'/%3E%3Crect x='6' y='9.5' width='3' height='11' rx='1'/%3E%3Crect x='26' y='9.5' width='3' height='11' rx='1'/%3E%3C/g%3E%3C/svg%3E") repeat-x 0 0/40px 30px;animation:trk 3s linear infinite}
@keyframes trk{to{transform:translateX(-40px)}}
.zone{position:absolute;top:0;bottom:0;background:repeating-linear-gradient(-55deg,rgba(143,168,255,.22) 0 5px,transparent 5px 11px)}
.fill{position:absolute;top:3px;bottom:3px;left:3px;width:max(0px,calc(var(--g,0%) - 6px));border-radius:99px;overflow:hidden;background:linear-gradient(90deg,#139fb3,#22d3d0 60%,#5ef2c6);box-shadow:0 0 22px rgba(94,242,198,.55)}
.fill::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(-60deg,rgba(255,255,255,.22) 0 7px,transparent 7px 18px);background-size:36px 100%;animation:flow .9s linear infinite}
.fill::after{content:"";position:absolute;top:2px;left:8px;right:8px;height:5px;border-radius:9px;background:rgba(255,255,255,.35)}
@keyframes flow{to{background-position:36px 0}}
.rev .fill{left:auto;right:3px;background:linear-gradient(270deg,#139fb3,#22d3d0 60%,#5ef2c6)}
.rev .fill::before{animation-direction:reverse}
.cp{position:absolute;top:50%;left:var(--at);width:22px;height:22px;transform:translate(-50%,-50%);border-radius:50%;display:grid;place-items:center;background:#04294a;box-shadow:0 0 0 2px rgba(166,240,224,.35);color:rgba(216,251,245,.6);transition:background .4s,color .4s,box-shadow .4s}
.cp svg{width:13px;height:13px}
.cp.on{background:var(--aqua);color:#04294a;box-shadow:0 0 0 2px #d8fbf5,0 0 14px var(--aqua)}
.buoy{position:absolute;left:50%;bottom:calc(100% - 6px);width:22px;transform:translateX(-50%);animation:buoy 2.4s ease-in-out infinite;transform-origin:50% 100%}
@keyframes buoy{0%,100%{rotate:-8deg;translate:0 0}50%{rotate:8deg;translate:0 -3px}}
.pod{position:absolute;top:50%;left:var(--p,0%);width:64px;height:38px;transform:translate(-50%,-50%);z-index:2}
.pod .sub{position:absolute;inset:0;filter:drop-shadow(0 0 10px rgba(94,242,198,.75))}
.run .pod .sub{animation:bobp .45s ease-in-out infinite}
.pod svg{width:100%;height:100%;display:block}
.rev .pod .sub svg{transform:scaleX(-1)}
@keyframes bobp{0%,100%{translate:0 0}50%{translate:0 -1px}}
.whl{transform-box:fill-box;transform-origin:50% 50%}
.run .whl{animation:whl .5s linear infinite}
@keyframes whl{to{transform:rotate(360deg)}}
.trail{position:absolute;top:50%;right:92%;width:40px;height:20px;transform:translateY(-50%)}
.rev .trail{right:auto;left:92%}
.trail i{position:absolute;top:50%;right:0;width:7px;height:7px;border-radius:50%;border:1.5px solid rgba(216,251,245,.85);opacity:0}
.run .trail i{animation:trail 1.1s ease-out infinite}
.trail i:nth-child(2){animation-delay:.37s!important;width:5px;height:5px}.trail i:nth-child(3){animation-delay:.74s!important;width:9px;height:9px}
@keyframes trail{0%{opacity:.9;transform:translate(0,-50%)}100%{opacity:0;transform:translate(-34px,-120%) scale(.5)}}
.rev .trail i{right:auto;left:0}
.rev.run .trail i{animation-name:trailR}
@keyframes trailR{0%{opacity:.9;transform:translate(0,-50%)}100%{opacity:0;transform:translate(34px,-120%) scale(.5)}}
.pct{position:absolute;left:50%;bottom:calc(100% + 2px);transform:translateX(-50%);padding:3px 9px;border-radius:99px;background:var(--foam);color:#04294a;font:700 12px/1.2 var(--hf);white-space:nowrap;font-variant-numeric:tabular-nums}
.pct::after{content:"";position:absolute;left:50%;top:100%;border:5px solid transparent;border-top-color:var(--foam);transform:translateX(-50%)}
.ticks{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;font-size:13px;color:var(--mut)}
.ticks>span{display:inline-flex;align-items:center;gap:6px}
.ticks>span:last-child{justify-content:flex-end}
.ticks svg{width:20px;height:20px;flex:none}

.hero{min-height:max(420px,calc(100svh - 250px));display:grid;place-items:center;padding:24px 16px;text-align:center}
.hero h1{font:700 clamp(34px,6vw,58px)/1.05 var(--hf);margin:0 0 14px;text-wrap:balance;letter-spacing:-.01em}
.lead{max-width:560px;margin:0 auto 34px;font-size:17px;color:var(--mut);text-wrap:balance}
.cta{position:relative;width:clamp(180px,34vw,224px);aspect-ratio:1;border-radius:50%;border:0;cursor:pointer;color:#03253d;font:700 18px/1.2 var(--hf);background:radial-gradient(circle at 35% 28%,#c9fbf1,#5ef2c6 38%,#22d3d0 72%,#139fb3);box-shadow:inset 0 0 0 1px rgba(255,255,255,.4),0 22px 70px rgba(34,211,208,.45);transition:transform .45s cubic-bezier(.3,1.6,.5,1),box-shadow .4s}
.cta:hover{transform:scale(1.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.5),0 26px 90px rgba(94,242,198,.6)}
.cta:active{transform:scale(.97)}
.rings i{position:absolute;inset:0;border-radius:50%;border:2px solid rgba(94,242,198,.6);animation:ring 3s ease-out infinite;pointer-events:none}
.rings i:nth-child(2){animation-delay:1s}.rings i:nth-child(3){animation-delay:2s}
@keyframes ring{from{transform:scale(1);opacity:.85}to{transform:scale(1.9);opacity:0}}
.ctxt{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;padding:0 22px}
.ctxt svg{width:30px;height:30px}
.after{display:flex;gap:12px;justify-content:center;margin-top:30px;flex-wrap:wrap}
.stagecard{max-width:580px;width:100%;padding:clamp(22px,4vw,36px);animation:cardIn .7s cubic-bezier(.2,.8,.2,1)}
@keyframes cardIn{from{opacity:0;transform:translateY(24px) scale(.97);filter:blur(4px)}}
.stagecard h2{font:700 clamp(28px,4.4vw,40px)/1.1 var(--hf);margin:6px 0 10px}
.stagecard p{color:var(--mut);margin:0 auto 20px;max-width:440px}
.dots{display:flex;gap:8px;justify-content:center;margin-bottom:6px}
.dots i{width:28px;height:5px;border-radius:5px;background:rgba(166,240,224,.2);transition:background .4s}
.dots i.on{background:var(--aqua);box-shadow:0 0 10px var(--aqua)}
.waveart{height:90px;position:relative;overflow:hidden;margin:4px -10px 18px;border-radius:14px}
.waveart svg{position:absolute;left:0;width:200%;height:100%;animation:crest 2.2s linear infinite}
.waveart svg:nth-child(2){animation-duration:3.4s;animation-direction:reverse;opacity:.6}
.waveart svg:nth-child(3){animation-duration:1.6s;opacity:.35}

.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 22px;border-radius:99px;border:0;background:var(--turq);color:#022236;font:700 15px/1 var(--hf);cursor:pointer;transition:transform .3s cubic-bezier(.3,1.6,.5,1),background .3s}
.btn:hover{transform:translateY(-2px);background:var(--aqua)}
.btn:disabled{opacity:.45;cursor:default;transform:none}
.btn.ghost{background:transparent;color:var(--foam);border:1px solid rgba(166,240,224,.35)}
.btn.ghost:hover{background:rgba(34,211,208,.16)}

.family{max-width:1100px;margin:0 auto 56px;padding:0 16px}
.family.show{animation:famIn 1.1s cubic-bezier(.2,.8,.2,1)}
@keyframes famIn{from{opacity:0;transform:translateY(60px)}}
.fcard{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);align-items:center;gap:24px;width:100%;text-align:left;padding:clamp(22px,4vw,46px);border-radius:30px;border:1px solid rgba(166,240,224,.28);color:var(--foam);cursor:pointer;position:relative;overflow:hidden;background:#0c6684;transition:transform .45s cubic-bezier(.2,.8,.2,1),box-shadow .45s}
.fcard::before{content:"";position:absolute;inset:0;background:radial-gradient(circle at 85% 30%,rgba(94,242,198,.35),transparent 45%),radial-gradient(circle at 10% 110%,rgba(4,41,74,.8),transparent 55%)}
.fcard:hover{transform:translateY(-5px);box-shadow:0 30px 90px rgba(34,211,208,.32)}
.fcard>span{position:relative;display:block}
.ftitle,.fdesc{display:block}
.ftitle{font:700 clamp(30px,4.6vw,46px)/1.05 var(--hf);margin-bottom:12px}
.fdesc{font-size:17px;color:rgba(216,251,245,.85);max-width:480px;margin-bottom:18px}
.tags{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:22px}
.tags span{padding:5px 12px;border-radius:99px;background:rgba(2,21,38,.35);font-size:13px;border:1px solid rgba(166,240,224,.25)}
.fgo{display:inline-flex;align-items:center;gap:10px;font-weight:700;background:var(--foam);color:#04294a;padding:12px 22px;border-radius:99px}
.fgo svg{width:18px;height:18px;transition:transform .3s}
.fcard:hover .fgo svg{transform:translateX(5px)}
.fart svg{width:100%;height:auto;display:block}
.fart .bobA{animation:bob 4s ease-in-out infinite}.fart .bobB{animation:bob 5s ease-in-out -2s infinite}
@keyframes bob{50%{transform:translateY(-8px)}}

.ghead{max-width:1100px;margin:0 auto;padding:6px 16px 0;display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.ghead h2{font:700 clamp(30px,5vw,46px)/1.05 var(--hf);margin:0 auto 0 0}
.seg{display:inline-flex;padding:4px;border-radius:99px;background:rgba(3,32,56,.6);border:1px solid rgba(166,240,224,.2)}
.seg button{min-height:38px;min-width:48px;border:0;border-radius:99px;background:none;color:var(--foam);font-weight:700;cursor:pointer}
.top .seg button{min-height:36px}
@media(max-width:600px){#cNet span{display:none}.chip.side{display:none}}
.seg button.on{background:var(--turq);color:#022236}
.gintro{max-width:1100px;margin:10px auto 0;padding:0 16px;color:var(--mut)}
.ggrid{max-width:1100px;margin:14px auto 8px;padding:0 16px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.ggrid.g4{grid-template-columns:repeat(4,minmax(0,1fr))}
.gsec{max-width:1100px;margin:30px auto 0;padding:0 16px}
.gsec h3{font:700 22px/1.2 var(--hf);margin:0}
.gsec p{margin:4px 0 0;color:var(--mut);font-size:15px}
.lab{font:700 15px/1.3 var(--hf);margin:18px 0 0}
.how{margin:4px 0 20px;padding-left:20px;color:var(--mut)}
.how b{color:var(--foam)}
.wq{margin:6px 0 14px;padding:22px;border-radius:18px;background:rgba(94,242,198,.1);border:1px solid rgba(94,242,198,.3)}
.wq span{color:var(--aqua);font-weight:700}
.wq h3{font:700 clamp(24px,4vw,34px)/1.2 var(--hf);margin:6px 0 0;text-wrap:balance}
.mlist.wl li{align-items:center}
.mlist.wl small{display:block;color:var(--mut);font-size:13px;margin-top:2px}
.fh{position:absolute;inset:0;z-index:30;pointer-events:auto;overflow:hidden;background:#04294a;color:#d8fbf5;user-select:none;-webkit-user-select:none;touch-action:none;-webkit-touch-callout:none;transition:background .25s}
.fr{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:24px}
@media (orientation:portrait){.fh .fr{inset:auto;top:50%;left:50%;width:100vh;width:100dvh;height:100vw;transform:translate(-50%,-50%) rotate(90deg)}}
.fh.ok{background:#0f8f80}.fh.pass{background:#38508f}
.fh .w{font:800 clamp(40px,9vmax,120px)/1.05 var(--hf);text-wrap:balance;max-width:100%;margin:0 auto;overflow-wrap:normal;word-break:normal;hyphens:none}
.fh .fword{width:100%;padding:0 64px}
.fh .w2{font:600 clamp(18px,3.4vmax,32px)/1.25 var(--hf);opacity:.8;margin-top:12px}
.fh .cd{font:800 clamp(90px,20vmax,200px)/1 var(--hf);color:var(--aqua)}
.fh .fx,.fh .zone{touch-action:manipulation}
.fh .tm{position:absolute;top:16px;left:50%;transform:translateX(-50%);pointer-events:none;font:800 30px var(--hf);font-variant-numeric:tabular-nums}
.fh .sc{position:absolute;top:20px;right:24px;pointer-events:none;font:700 20px var(--hf)}
.fh .fx{position:absolute;top:12px;left:12px;z-index:2;width:48px;height:48px;border-radius:50%;border:1px solid rgba(216,251,245,.4);background:rgba(2,21,38,.4);color:inherit;cursor:pointer;display:grid;place-items:center}
.fh .fx svg{width:20px;height:20px}
.fh .zone{position:absolute;top:0;bottom:0;width:50%;border:0;background:transparent;color:inherit;font:700 16px var(--hf);display:flex;align-items:flex-end;justify-content:center;padding-bottom:24px;opacity:.75;cursor:pointer}
.fh .zone:active{background:rgba(216,251,245,.08)}
.fh .zl{left:0}.fh .zr{right:0}
.gcard{text-align:left;border:1px solid rgba(166,240,224,.18);border-radius:24px;padding:22px;background:rgba(3,32,56,.62);color:inherit;cursor:pointer;display:flex;flex-direction:column;gap:8px;position:relative;overflow:hidden;transition:transform .4s cubic-bezier(.3,1.4,.5,1),border-color .3s;min-height:210px}
.gcard::after{content:"";position:absolute;left:-20%;right:-20%;bottom:-70%;height:120%;background:radial-gradient(closest-side,var(--c),transparent);opacity:.2;transition:opacity .4s,transform .6s;pointer-events:none}
.gcard:hover{transform:translateY(-6px);border-color:var(--c)}
.gcard:hover::after{opacity:.4;transform:translateY(-12%)}
.gcard.wide{grid-column:span 2;background:#05213b}
.gart{width:62px;height:62px;color:var(--c)}
.gcard h3{font:700 22px/1.15 var(--hf);margin:6px 0 0}
.gcard p{margin:0;color:var(--mut);font-size:15px}
.gcard .play{margin-top:auto;font-weight:700;color:var(--c);font-size:15px}
.gplay{max-width:840px;margin:18px auto 56px;padding:0 16px}
.gbar{display:flex;align-items:center;gap:12px;margin-bottom:14px;flex-wrap:wrap}
.gbar h3{font:700 24px/1.2 var(--hf);margin:0}
.gpanel{padding:clamp(18px,3.4vw,32px);animation:cardIn .5s cubic-bezier(.2,.8,.2,1)}
.qhead{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;color:var(--mut);font-size:14px;margin-bottom:10px;font-variant-numeric:tabular-nums}
.qhead b{color:var(--foam)}
.qbar{height:6px;border-radius:6px;background:rgba(166,240,224,.15);overflow:hidden;margin-bottom:18px}
.qbar i{display:block;height:100%;background:var(--aqua);transition:width .5s}
.qq{font:700 clamp(20px,3vw,26px)/1.25 var(--hf);margin:0 0 18px;text-wrap:balance}
.opts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.opt{min-height:54px;padding:12px 16px;text-align:left;border-radius:14px;border:1px solid rgba(166,240,224,.22);background:rgba(166,240,224,.07);color:var(--foam);font-size:16px;cursor:pointer;transition:background .25s,transform .25s,border-color .25s}
.opt:hover:not(:disabled){background:rgba(34,211,208,.18);transform:translateY(-2px)}
.opt.ok{background:rgba(94,242,198,.25);border-color:var(--aqua)}
.opt.bad{background:rgba(242,120,154,.2);border-color:#f2789a}
.opt:disabled{cursor:default}
.fact{margin:16px 0;color:var(--mut)}
.gend{text-align:center;padding:10px 0}
.gend h3{font:700 26px/1.2 var(--hf);margin:0}
.big{font:700 clamp(48px,9vw,72px)/1 var(--hf);color:var(--aqua);margin:12px 0}
.pond{position:relative;height:clamp(320px,52vh,460px);border-radius:18px;overflow:hidden;background:linear-gradient(180deg,#0b6f9e,#04294a);touch-action:manipulation;user-select:none;-webkit-user-select:none}
.pondmsg{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;text-align:center;padding:20px;gap:6px}
.pondmsg h3{font:700 26px/1.2 var(--hf);margin:0}
.pondmsg p{color:var(--mut);max-width:380px;margin:0 0 12px}
.bb{position:absolute;bottom:-80px;left:var(--x);width:var(--s);height:var(--s);border-radius:50%;padding:0;cursor:pointer;border:1.5px solid rgba(216,251,245,.8);background:radial-gradient(circle at 30% 30%,rgba(255,255,255,.85),rgba(255,255,255,.08) 35%,rgba(94,242,198,.14) 72%);animation:bbrise var(--t) linear forwards}
.bb.pearl{background:radial-gradient(circle at 35% 30%,#fff,#d8fbf5 30%,#5ef2c6 85%);border-color:#fff;box-shadow:0 0 18px #5ef2c6}
.bb.jel{border:0;background:none;border-radius:0}
.bb.jel svg{width:100%;height:100%}
.bb.pop{animation:popx .25s ease-out forwards}
@keyframes bbrise{to{bottom:108%}}
@keyframes popx{to{transform:scale(1.7);opacity:0}}
.hint{margin:0 0 14px;color:var(--mut)}
.seek{display:grid;grid-template-columns:minmax(0,1fr) 210px;gap:16px;align-items:start}
.scene{position:relative;border-radius:18px;overflow:auto;background:linear-gradient(180deg,#0e7fae,#0a5486 55%,#06395f);box-shadow:inset 0 0 0 1px rgba(166,240,224,.2)}
.scene svg{display:block;width:100%;min-width:620px;height:auto;touch-action:manipulation}
.ob{cursor:pointer}
.ob .rg{fill:none;stroke:none}
.ob.found .rg{stroke:#d8fbf5;stroke-width:3.5;animation:fnd .5s cubic-bezier(.3,1.6,.5,1)}
.ob.hint .rg{stroke:#5ef2c6;stroke-width:3;stroke-dasharray:6 5;animation:hnt 1s ease-in-out infinite alternate}
.ob.miss{animation:miss .4s}
@keyframes fnd{from{transform:scale(.3);opacity:0}}
@keyframes hnt{from{opacity:.3}to{opacity:1}}
@keyframes miss{25%{translate:-3px 0}75%{translate:3px 0}}
.flist{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.flist li{display:flex;align-items:center;gap:10px;padding:6px 10px;border-radius:12px;background:rgba(166,240,224,.07);transition:background .3s,opacity .3s}
.flist li svg{width:34px;height:34px;flex:none;background:rgba(11,84,134,.7);border-radius:9px}
.flist li.ok{background:rgba(94,242,198,.2);opacity:.65;text-decoration:line-through}
@media(max-width:700px){.seek{grid-template-columns:1fr}.flist{grid-template-columns:repeat(2,minmax(0,1fr))}.seek aside{order:-1}}
.sea-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
.tile{aspect-ratio:1;border-radius:12px;border:0;cursor:pointer;background:#2b8a98;background-image:radial-gradient(circle at 30% 35%,rgba(255,255,255,.18) 0 2px,transparent 3px),radial-gradient(circle at 70% 65%,rgba(255,255,255,.12) 0 2px,transparent 3px);display:grid;place-items:center;color:#022236;transition:transform .25s,background-color .3s;padding:0}
.tile:hover:not(:disabled){transform:translateY(-3px)}
.tile:disabled{cursor:default}
.tile .d{display:flex;gap:3px}.tile .d i{width:6px;height:6px;border-radius:50%;background:currentColor}
.tile.hot{background:#5ef2c6}.tile.warm{background:#22d3d0}.tile.tepid{background:#1386c4;color:#d8fbf5}.tile.cold{background:#0b3a5e;color:#8fbfcf}
.tile.found,.tile.reveal{background:#d8fbf5;animation:glow 1.2s ease-in-out infinite alternate}
.tile svg{width:70%;height:70%}
@keyframes glow{to{box-shadow:0 0 24px #5ef2c6}}
.legend{display:flex;flex-wrap:wrap;gap:12px;margin-top:14px;font-size:13px;color:var(--mut)}
.legend span{display:inline-flex;align-items:center;gap:6px}
.legend i{width:14px;height:14px;border-radius:4px}
.mf .names{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px;margin:14px 0}
.mf input{width:100%;min-height:44px;padding:0 12px;border-radius:12px;border:1px solid rgba(166,240,224,.25);background:rgba(2,21,38,.45);color:var(--foam);font:16px var(--hf)}
.mf input::placeholder{color:rgba(216,251,245,.45)}
.stepper{display:inline-flex;align-items:center;gap:12px;font-size:17px}
.stepper button{width:44px;height:44px;border-radius:50%;border:1px solid rgba(166,240,224,.35);background:rgba(3,32,56,.6);color:var(--foam);font-size:22px;cursor:pointer}
.stepper b{font:700 26px var(--hf);min-width:1.4em;text-align:center}
.mf details{margin:6px 0 18px;color:var(--mut)}
.mf summary{cursor:pointer;color:var(--foam);font-weight:600;min-height:32px}
.mf ol{padding-left:20px;margin:8px 0}
.center{text-align:center}
.small{color:var(--mut);margin:0}
.pname{font:700 clamp(30px,5vw,44px)/1.1 var(--hf);margin:6px 0 22px}
.rolecard{border-radius:22px;padding:26px;margin:0 auto 20px;max-width:420px;background:var(--rc);color:#021a30;text-align:center;animation:cardIn .5s cubic-bezier(.2,.8,.2,1)}
.rolecard.dark{color:var(--foam)}
.rolecard svg{width:74px;height:74px}
.rolecard h4{font:700 30px/1.1 var(--hf);margin:8px 0}
.rolecard p{margin:0}
.picks{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:16px 0 20px}
.pk{min-height:50px;border-radius:14px;border:1px solid rgba(166,240,224,.22);background:rgba(166,240,224,.07);color:var(--foam);font-size:16px;cursor:pointer;padding:8px 12px}
.pk.sel{background:rgba(94,242,198,.25);border-color:var(--aqua)}
.mlist{list-style:none;padding:0;margin:14px 0 20px;display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px}
.mlist li{padding:10px 14px;border-radius:12px;background:rgba(166,240,224,.07);display:flex;justify-content:space-between;gap:8px}
.mlist li.dead{opacity:.5;text-decoration:line-through}
.row{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}

@media(max-width:900px){.ggrid,.ggrid.g4{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:600px){.ggrid,.ggrid.g4{grid-template-columns:1fr}.gcard.wide{grid-column:auto}.fcard{grid-template-columns:1fr}.fart{order:-1;max-width:260px}.opts{grid-template-columns:1fr}.brand span{display:none}.sea-grid{gap:4px}}
/* integrated mode: the site stays usable underneath */
.night{position:absolute;inset:0;pointer-events:none;opacity:0;-webkit-backdrop-filter:invert(1) hue-rotate(180deg) brightness(.92);backdrop-filter:invert(1) hue-rotate(180deg) brightness(.92);transition:opacity 1s ease}
.night::after{content:"";position:absolute;inset:0;background:rgba(4,41,74,.16)}
.compact .night{opacity:var(--nt,0)}
.strip{position:absolute;left:0;right:0;bottom:0;height:90px;pointer-events:none;opacity:0;transition:opacity .6s}
.compact .strip{opacity:calc(var(--wv,0) * .9)}
.strip svg{position:absolute;left:0;bottom:0;width:200%;height:90px;animation:crest 2.6s linear infinite}
.strip svg:nth-child(2){animation-duration:4s;animation-direction:reverse;opacity:.6}
.dock{position:absolute;left:50%;bottom:14px;transform:translate(-50%,150%);width:min(820px,calc(100% - 20px));display:flex;align-items:center;gap:12px;padding:10px 10px 10px 14px;border-radius:22px;pointer-events:none;opacity:0;transition:transform .7s cubic-bezier(.2,.9,.2,1),opacity .5s}
.compact .dock{transform:translate(-50%,0);opacity:1;pointer-events:auto}
.compact.shake .dock{animation:quake 1.2s ease-in-out}
.dock .logo svg{width:34px;height:34px;display:block}
.dinfo{flex:1;min-width:0}
.dmsg{font:700 14px/1.3 var(--hf);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dtrack{position:relative;height:8px;border-radius:9px;background:rgba(166,240,224,.16);margin:9px 10px 4px}
.dfill{position:absolute;top:0;bottom:0;left:0;width:var(--g,0%);border-radius:9px;background:linear-gradient(90deg,#139fb3,#5ef2c6);box-shadow:0 0 10px rgba(94,242,198,.5)}
.rev .dfill{left:auto;right:0}
.dpod{position:absolute;top:50%;left:var(--p,0%);width:30px;height:18px;transform:translate(-50%,-50%)}
.dpod svg{width:100%;height:100%;display:block}
.rev .dpod svg{transform:scaleX(-1)}
.dbtns{display:flex;gap:6px;align-items:center}
.ib{min-height:40px;min-width:40px;padding:0 12px;border-radius:99px;border:1px solid rgba(166,240,224,.3);background:rgba(3,32,56,.5);color:var(--foam);font:700 13px/1 var(--hf);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap}
.ib svg{width:16px;height:16px;flex:none}
.ib.pri{background:var(--turq);color:#022236;border-color:transparent}
.dock .seg button{min-height:32px;min-width:38px;font-size:13px}
@media(max-width:680px){.dock{flex-wrap:wrap;gap:8px}.dinfo{flex-basis:calc(100% - 50px)}.dbtns{width:100%;justify-content:space-between}.ib .lbl{display:none}}
.notes{position:absolute;right:16px;top:76px;display:grid;gap:10px;width:min(370px,calc(100% - 32px));pointer-events:none;z-index:5}
.compact .notes{top:16px}
.note{display:grid;grid-template-columns:40px minmax(0,1fr);gap:2px 12px;align-items:start;padding:12px 14px;border-radius:18px;background:rgba(216,251,245,.97);color:#04294a;box-shadow:0 14px 40px rgba(0,10,25,.35);pointer-events:auto;animation:noteIn .5s cubic-bezier(.2,.9,.2,1)}
.note.out{animation:noteOut .35s ease-in forwards}
@keyframes noteIn{from{opacity:0;transform:translateX(30px)}}
@keyframes noteOut{to{opacity:0;transform:translateX(30px)}}
.note .ni{grid-row:span 3;width:40px;height:40px;border-radius:12px;display:grid;place-items:center;background:#04294a;color:#5ef2c6;font:800 13px var(--hf)}
.note .ni svg{width:22px;height:22px}
.note b{font:700 15px/1.3 var(--hf)}
.note p{margin:0;font-size:14px;line-height:1.4;color:#0b3a5e}
.note .na{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}
.note .na button{min-height:36px;padding:0 14px;border-radius:99px;border:0;font:700 13px var(--hf);cursor:pointer;background:#04294a;color:#d8fbf5}
.note .na button.sec{background:transparent;color:#04294a;box-shadow:inset 0 0 0 1px rgba(4,41,74,.3)}
@media(max-width:600px){.notes{right:10px;width:calc(100% - 20px);top:66px}}
.settings{display:flex;flex-wrap:wrap;gap:10px 14px;justify-content:center;align-items:center;margin:22px auto 0;font-size:14px;color:var(--mut);max-width:640px}
.settings .seg button{min-height:36px;padding:0 12px;font-size:13px}
.gpsl{flex-basis:100%;margin:0;display:flex;align-items:center;justify-content:center;gap:8px;font-size:14px;color:var(--foam);text-align:center}
.gpsl i{width:9px;height:9px;border-radius:50%;flex:none;background:#8fa8ff}
.gpsl.near i,.gpsl.fix i{background:var(--aqua);box-shadow:0 0 8px var(--aqua)}
.gpsl.lost i{background:#f2789a}
.gpsl small{display:block;color:var(--mut);font-size:13px}
.sw{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 14px;border-radius:99px;border:1px solid rgba(166,240,224,.3);background:rgba(3,32,56,.5);color:var(--foam);font:600 13px var(--hf);cursor:pointer}
.sw i{width:30px;height:18px;border-radius:99px;background:rgba(166,240,224,.25);position:relative;transition:background .3s;flex:none}
.sw i::after{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#d8fbf5;transition:transform .3s}
.sw[aria-pressed=true] i{background:var(--turq)}.sw[aria-pressed=true] i::after{transform:translateX(12px)}
.chip.slow i{background:#8fa8ff;box-shadow:0 0 8px #8fa8ff}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.2s!important}.tide{transition-duration:.5s!important}}
`;

/* ---------- SVG pieces ---------- */
function wavePath(amp,len,base,color){let d=`M0 ${base}`;for(let x=0;x<=2880;x+=20)d+=` L${x} ${(base+Math.sin(x/len*Math.PI*2)*amp).toFixed(1)}`;return `<svg viewBox="0 0 2880 80" preserveAspectRatio="none"><path d="${d} L2880 80 L0 80Z" fill="${color}"/></svg>`}
const fishSVG=c=>`<svg viewBox="0 0 60 30"><path d="M44 15 L58 4 L54 15 L58 26Z" fill="${c[1]}"/><path d="M4 15 C12 3 32 1 46 15 C32 29 12 27 4 15Z" fill="${c[0]}"/><path d="M21 6 C25 10 25 20 21 24" stroke="${c[1]}" stroke-width="1.6" fill="none" opacity=".75"/><circle cx="12" cy="13" r="2.2" fill="#021526"/><circle cx="11.4" cy="12.4" r=".7" fill="#fff"/></svg>`;
const jellySVG=c=>`<svg viewBox="0 0 60 110"><g class="tent" stroke="${c}" stroke-opacity=".65" fill="none" stroke-width="1.6" stroke-linecap="round"><path d="M16 32 q-6 14 0 28 t0 28"/><path d="M26 33 q6 16 0 32 t0 34"/><path d="M36 33 q-6 14 0 30 t0 30"/><path d="M45 32 q6 12 0 24 t0 22"/></g><path d="M6 34 C6 8 54 8 54 34 C46 30 40 36 30 33 C20 36 14 30 6 34Z" fill="${c}" fill-opacity=".5" stroke="${c}" stroke-opacity=".9" stroke-width="1.2"/><path d="M16 20 C20 14 28 12 34 13" stroke="#fff" stroke-opacity=".6" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
const raySVG=`<svg viewBox="0 0 120 50"><path d="M0 18 Q28 2 58 16 Q62 10 66 16 Q92 2 120 18 Q92 26 66 24 Q64 34 62 48 Q60 34 56 24 Q28 26 0 18Z" fill="#0a3b5f" opacity=".8"/></svg>`;
const ICON={
 arrow:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
 back:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>`,
 close:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>`,
 tunnel:`<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 26V16a12 12 0 0 1 24 0v10"/><path d="M10 26v-9a6 6 0 0 1 12 0v9"/><path d="M2 26h28"/></svg>`,
 logo:`<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="#0b5d8f"/><path d="M4 22c4-4 8-4 12 0s8 4 12 0 6-3 8-1" stroke="#5ef2c6" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M7 29c4-3 7-3 11 0s7 3 11 0" stroke="#22d3d0" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/><circle cx="24" cy="12" r="2.4" fill="#d8fbf5"/><circle cx="29" cy="9" r="1.4" fill="#d8fbf5"/></svg>`,
 chest:`<svg viewBox="0 0 40 40"><rect x="5" y="16" width="30" height="18" rx="3" fill="#0b5d8f"/><path d="M5 18a15 9 0 0 1 30 0z" fill="#1386c4"/><rect x="5" y="17" width="30" height="3" fill="#5ef2c6"/><rect x="17" y="19" width="6" height="7" rx="1.5" fill="#d8fbf5"/><circle cx="12" cy="12" r="2" fill="#fff"/><circle cx="29" cy="9" r="1.5" fill="#fff"/></svg>`,
 pod:`<svg viewBox="0 0 46 28"><rect x="2" y="5" width="42" height="18" rx="9" fill="#d8fbf5"/><path d="M36 5h2a9 9 0 0 1 0 18h-2z" fill="#5ef2c6"/><rect x="9" y="10" width="7" height="6" rx="2" fill="#0b5d8f"/><rect x="19" y="10" width="7" height="6" rx="2" fill="#0b5d8f"/><rect x="29" y="10" width="5" height="6" rx="2" fill="#0b5d8f"/></svg>`
};

Object.assign(ICON,{
 wave:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M2 9c3-3 5-3 8 0s5 3 8 0 3-2 4-1M2 16c3-3 5-3 8 0s5 3 8 0 3-2 4-1"/></svg>`,
 sun:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>`,
 pin:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>`,
 wifi:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1.2" fill="currentColor"/></svg>`,
 wifioff:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M2 9a15 15 0 0 1 6-3.4M22 9a15 15 0 0 0-9.5-3.9M5 12.5a10 10 0 0 1 4-2.3M19 12.5a10 10 0 0 0-2.6-1.8M8.5 16a5 5 0 0 1 7 0M3 3l18 18"/><circle cx="12" cy="19.5" r="1.2" fill="currentColor"/></svg>`,
 dice:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="4.5"/><circle cx="8" cy="8" r="1.5" fill="currentColor"/><circle cx="16" cy="16" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="16" cy="8" r="1.5" fill="currentColor"/><circle cx="8" cy="16" r="1.5" fill="currentColor"/></svg>`,
 play:`<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></svg>`,
 pause:`<svg viewBox="0 0 24 24"><rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor"/><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor"/></svg>`,
 expand:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>`,
 shrink:`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14h6v6M20 10h-6V4M10 14l-7 7M14 10l7-7"/></svg>`});
const SUB=`<svg viewBox="0 0 64 38"><rect x="0" y="33" width="64" height="1.6" rx=".8" fill="#5ef2c6" opacity=".55"/>
<path d="M4 11h17a4 4 0 0 1 4 4v13H0V15a4 4 0 0 1 4-4z" fill="#d8fbf5"/><rect x="0" y="23" width="25" height="5" fill="#a6f7dc"/><rect x="3" y="9" width="19" height="2.4" rx="1.2" fill="#5ef2c6"/>
<circle cx="7" cy="18" r="3.2" fill="#0b5d8f" stroke="#22d3d0" stroke-width="1.5"/><circle cx="17" cy="18" r="3.2" fill="#0b5d8f" stroke="#22d3d0" stroke-width="1.5"/>
<rect x="24" y="22" width="4" height="2.4" rx="1" fill="#22d3d0"/>
<path d="M31 11h17c9 0 15 6 15 13v4H27V15a4 4 0 0 1 4-4z" fill="#d8fbf5"/><path d="M27 23h36v5H27z" fill="#a6f7dc"/><rect x="30" y="9" width="16" height="2.4" rx="1.2" fill="#5ef2c6"/>
<path d="M50 13.5c5 1.3 8.5 4.6 10 9H50z" fill="#0b5d8f" stroke="#22d3d0" stroke-width="1.4" stroke-linejoin="round"/>
<circle cx="34" cy="18" r="3.2" fill="#0b5d8f" stroke="#22d3d0" stroke-width="1.5"/><circle cx="43" cy="18" r="3.2" fill="#0b5d8f" stroke="#22d3d0" stroke-width="1.5"/>
<circle cx="61" cy="25.5" r="1.4" fill="#fff"/>
<g fill="#04294a" stroke="#5ef2c6" stroke-width="1.2"><g class="whl"><circle cx="6" cy="30.5" r="2.6"/><path d="M4 30.5h4"/></g><g class="whl"><circle cx="19" cy="30.5" r="2.6"/><path d="M17 30.5h4"/></g><g class="whl"><circle cx="33" cy="30.5" r="2.6"/><path d="M31 30.5h4"/></g><g class="whl"><circle cx="45" cy="30.5" r="2.6"/><path d="M43 30.5h4"/></g><g class="whl"><circle cx="56" cy="30.5" r="2.6"/><path d="M54 30.5h4"/></g></g></svg>`;
const BUOY=`<svg class="buoy" viewBox="0 0 22 30"><path d="M11 0v8" stroke="#d8fbf5" stroke-width="1.5"/><circle cx="11" cy="3" r="2.5" fill="#5ef2c6"/><path d="M4 22l3-14h8l3 14z" fill="#d8fbf5"/><path d="M5 17h12l1 5H4z" fill="#8fa8ff"/><ellipse cx="11" cy="24" rx="10" ry="3" fill="#22d3d0" opacity=".7"/></svg>`;
const LIGHTHOUSE=`<svg viewBox="0 0 20 20"><path d="M7 18l1.5-12h3L13 18z" fill="#d8fbf5"/><path d="M7.6 13h4.8l.4 3H7.2z" fill="#1386c4"/><rect x="7.5" y="3" width="5" height="3" rx="1" fill="#5ef2c6"/><path d="M12.5 4.5 19 2v5z" fill="#5ef2c6" opacity=".45"/><path d="M2 18h16" stroke="#22d3d0" stroke-width="1.6" stroke-linecap="round"/></svg>`;
const CLIFF=`<svg viewBox="0 0 20 20"><path d="M2 18V9l3-2 3 2 3-3 3 2 4-1v11z" fill="#d8fbf5"/><path d="M2 18h16" stroke="#22d3d0" stroke-width="1.6" stroke-linecap="round"/><path d="M4 12v4M9 11v5M14 11v5" stroke="#8fbfcf" stroke-width="1"/></svg>`;
/* ---------- world generation ---------- */
const FC=[['#22d3d0','#5ef2c6'],['#1386c4','#7fd6ff'],['#3ee0a8','#a6f7dc'],['#8fa8ff','#c3d0ff'],['#cfe9f2','#8fbfcf']];
function creatures(){
 let back='',mid='',front='';
 for(let i=0;i<7;i++){const c=FC[i%5];back+=`<div class="fish${i%2?' r':''}" style="--y:${rnd(8,62).toFixed(0)}%;--w:${rnd(22,34).toFixed(0)}px;--t:${rnd(30,48).toFixed(0)}s;--dl:-${rnd(0,40).toFixed(0)}s">${fishSVG(c)}</div>`}
 back+=`<div class="fish ray" style="--y:22%;--w:190px;--t:70s;--dl:-20s">${raySVG}</div>`;
 for(let i=0;i<3;i++){const c=i%2?'#8fa8ff':'#5ef2c6';back+=`<div class="jelly" style="--x:${(15+i*32+rnd(-6,6)).toFixed(0)}%;--w:${rnd(34,50).toFixed(0)}px;--t:${rnd(34,48).toFixed(0)}s;--dl:-${rnd(0,40).toFixed(0)}s;--c:${c}">${jellySVG(c)}</div>`}
 for(let i=0;i<6;i++){const c=FC[(i+2)%5];mid+=`<div class="fish${i%3===0?' r':''}" style="--y:${rnd(18,70).toFixed(0)}%;--w:${rnd(42,64).toFixed(0)}px;--t:${rnd(20,30).toFixed(0)}s;--dl:-${rnd(0,30).toFixed(0)}s">${fishSVG(c)}</div>`}
 mid+=`<div class="fish r" style="--y:48%;--w:110px;--t:34s;--dl:-8s"><div class="school">${Array.from({length:6},(_,k)=>fishSVG(FC[k%2?0:2])).join('')}</div></div>`;
 mid+=`<div class="jelly" style="--x:72%;--w:64px;--t:40s;--dl:-14s;--c:#c3d0ff">${jellySVG('#c3d0ff')}</div>`;
 for(let i=0;i<2;i++){front+=`<div class="fish${i?'':' r'}" style="--y:${i?72:30}%;--w:${i?96:84}px;--t:${i?18:22}s;--dl:-${i?4:12}s">${fishSVG(FC[i?1:0])}</div>`}
 for(let i=0;i<18;i++){const s=rnd(5,16);front+=`<span class="wb" style="--x:${rnd(0,100).toFixed(1)}%;--s:${s.toFixed(0)}px;--t:${rnd(9,18).toFixed(1)}s;--dl:-${rnd(0,18).toFixed(1)}s"></span>`}
 return {back,mid,front};
}
function seabed(){let k='';for(let i=0;i<28;i++){const x=10+i*44+rnd(-12,12),h=rnd(60,180),c=i%3?'#0f6b5c':'#1f9e7a',w=rnd(4,8);k+=`<path class="kelp" style="animation-duration:${rnd(4,8).toFixed(1)}s;animation-delay:-${rnd(0,6).toFixed(1)}s" d="M${x.toFixed(0)} 220 Q${(x-18).toFixed(0)} ${(220-h*.5).toFixed(0)} ${(x+4).toFixed(0)} ${(220-h*.75).toFixed(0)} T${(x-2).toFixed(0)} ${(220-h).toFixed(0)}" stroke="${c}" stroke-width="${w.toFixed(1)}" fill="none" stroke-linecap="round"/>`}
 return `<svg viewBox="0 0 1200 220" preserveAspectRatio="none">${k}<path d="M0 190 Q150 170 300 186 T600 182 T900 188 T1200 178 V220 H0Z" fill="#06304d"/><path d="M0 205 Q200 192 420 204 T820 200 T1200 206 V220 H0Z" fill="#04192d"/></svg>`}
const cr=creatures();
let tideBubbles='';for(let i=0;i<26;i++){const s=rnd(6,22);tideBubbles+=`<span class="tb" style="left:${rnd(0,100).toFixed(1)}%;width:${s.toFixed(0)}px;height:${s.toFixed(0)}px;--t:${rnd(2.4,5).toFixed(1)}s;--dl:-${rnd(0,4).toFixed(1)}s"></span>`}

/* ---------- mount ---------- */
const host=document.createElement('div');
host.setAttribute('data-underwater-layer','');
host.style.cssText='position:fixed;inset:0;z-index:2147483000;pointer-events:none;display:none';
document.body.appendChild(host);
const sr=host.attachShadow({mode:'open'});
sr.innerHTML=`<style>${css}</style>
<div class="root" id="root">
 <div class="night"></div>
 <div class="tide"><div class="crest">${wavePath(10,480,34,'#5ef2c6').replace('<svg','<svg class="b"')}${wavePath(12,360,40,'#1aa6c9')}</div>${tideBubbles}</div>
 <div class="stage" id="stage">
  <div class="world" id="world">
   <div class="sea"><div class="rays"></div><div class="caustic"></div>
   <div class="layer back" style="--d:6px">${cr.back}</div>
   <div class="layer mid" style="--d:14px">${cr.mid}</div>
   <div class="seabed">${seabed()}</div>
   <div class="layer front" style="--d:26px">${cr.front}</div>
   <div class="surge"></div></div><div class="shade"></div><div class="walls"></div>
   <div class="lamps"></div><div class="lamps l2"></div>
  </div>
  <div class="ui" id="ui">
   <header class="top">
    <div class="brand">${ICON.logo}<span id="bTxt"></span></div>
    <span class="chip side" id="cSide"></span><div class="seg" id="lsw" role="group" aria-label="Langue / Language"><button data-act="lang" data-l="fr">FR</button><button data-act="lang" data-l="en">EN</button></div>
    <span class="chip" id="cNet"><i></i><span></span></span>
    <button class="x" data-act="close">${ICON.close}<span id="xTxt"></span></button>
   </header>
   <div class="views">
    <section class="view" id="vHome">
     <div class="journey glass" id="jr">
      <div class="where"><b id="wTxt"></b><span class="meta" id="wMeta"></span></div>
      <div class="track" role="progressbar" aria-valuemin="0" aria-valuemax="100" id="trk"><div class="wat"><div class="zone" style="left:${T_IN.toFixed(1)}%;width:${RM.toFixed(1)}%"></div><div class="zone" style="left:${(T_OUT-RM).toFixed(1)}%;width:${RM.toFixed(1)}%"></div></div><div class="fill"></div>${BUOY}
       <span class="cp" data-at="${T_IN.toFixed(1)}" style="--at:${T_IN.toFixed(1)}%">${ICON.tunnel}</span><span class="cp" data-at="50" style="--at:50%"><svg viewBox="0 0 16 16"><path d="M3 2v12M3 3h9l-2 3 2 3H3" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg></span><span class="cp" data-at="${T_OUT.toFixed(1)}" style="--at:${T_OUT.toFixed(1)}%">${ICON.tunnel}</span>
       <div class="pod"><span class="trail"><i></i><i></i><i></i></span><span class="sub">${SUB}</span><span class="pct" id="pPct">0 %</span></div></div>
      <div class="ticks"><span>${LIGHTHOUSE}Coquelles</span><span id="tBorder"></span><span>Folkestone${CLIFF}</span></div>
     </div>
     <div class="hero" id="hero"></div>
     <section class="family" id="fam" hidden></section>
    </section>
    <section class="view" id="vGames" hidden></section>
   </div>
  </div>
 </div>
 <div class="strip">${wavePath(14,360,40,'#22d3d0')}${wavePath(10,240,46,'#5ef2c6')}</div>
 <div class="dock glass" id="dock" role="region" aria-label="Traversée">
  <span class="logo">${ICON.logo}</span>
  <div class="dinfo"><div class="dmsg" id="dMsg"></div><div class="dtrack" id="dTrk"><div class="dfill"></div><div class="dpod">${SUB}</div></div></div>
  <div class="dbtns">
   <button class="ib" id="dP" data-act="dplay"></button>
   <div class="seg" id="dlsw" role="group" aria-label="Langue / Language"><button data-act="lang" data-l="fr">FR</button><button data-act="lang" data-l="en">EN</button></div>
   <button class="ib" data-act="dGames">${ICON.dice}<span class="lbl" id="dG"></span></button>
   <button class="ib pri" data-act="immersive">${ICON.expand}<span class="lbl" id="dI"></span></button>
   <button class="ib" data-act="close" id="dX">${ICON.close}</button>
  </div>
 </div>
 <div class="sweep" id="sweep"></div>
 <div class="notes" id="notes" aria-live="polite"></div>
</div>`;
const $=s=>sr.querySelector(s);
const root=$('#root'),stage=$('#stage'),ui=$('#ui'),world=$('#world'),hero=$('#hero'),fam=$('#fam'),vHome=$('#vHome'),vGames=$('#vGames'),jr=$('#jr'),trk=$('#trk'),dTrk=$('#dTrk');

/* launcher (also part of the layer, in its own shadow root) */
const lh=document.createElement('div');
lh.setAttribute('data-underwater-launcher','');
lh.style.cssText='position:fixed;right:20px;bottom:20px;z-index:2147482999';
document.body.appendChild(lh);
const ls=lh.attachShadow({mode:'open'});
ls.innerHTML=`<style>:host{all:initial}button{display:flex;align-items:center;gap:10px;min-height:52px;padding:0 20px 0 8px;border-radius:99px;border:0;cursor:pointer;background:#04294a;color:#d8fbf5;font:700 15px/1 "Avenir Next","Segoe UI",system-ui,sans-serif;box-shadow:0 12px 34px rgba(4,41,74,.35);transition:transform .35s cubic-bezier(.3,1.6,.5,1)}button:hover{transform:translateY(-3px) scale(1.03)}button:focus-visible{outline:3px solid #22d3d0;outline-offset:3px}svg{width:38px;height:38px}</style><button type="button" aria-label="Activer le mode sous-marin">${ICON.logo}<span>Mode sous-marin</span></button>`;
ls.querySelector('button').addEventListener('click',()=>open());

/* ---------- journey state ---------- */
const ME=document.currentScript;
const DEMO=/[?&#]demo\b/.test(location.search+location.hash);
const dur=()=>DEMO?30000:35*60000;
const gpsOn=()=>GPS.watch!=null||GPS.sim;
const J={p:store.get('pos',0),dir:store.get('dir',1),running:false,paused:false,stage:-1,arrived:store.get('arrived',false),lastShake:0,swapping:false,side:null,runMode:'demo',evStage:0,offered:false,dm:''};
if(J.p!==0&&J.p!==100)J.p=0;
lang=J.p>=100?'en':'fr';
let famShown=false,isOpen=false,mode='closed',simOff=false,view='home',last=0,curGame=null;

const g=()=>J.dir>0?J.p:100-J.p;
function stageOf(){if(!J.running)return J.p>=100?6:0;const t=g();if(t<T_IN)return 1;if(t<T_IN+RM)return 2;if(t<T_OUT-RM)return 3;if(t<T_OUT)return 4;return 5}
function whereText(s){
 if(s===0)return J.dir<0&&g()===100?L('De retour à Coquelles · côté français','Back in Coquelles · French side'):L('Terminal de Coquelles · côté français','Coquelles terminal · French side');
 if(s===6)return L('Terminal de Folkestone · côté britannique','Folkestone terminal · British side');
 return [0,L('En route vers l’entrée du tunnel','Heading to the tunnel entrance'),L('Entrée du tunnel · remous','Tunnel entrance · turbulence'),L('Sous la Manche · en profondeur','Beneath the Channel · deep below'),L('Sortie du tunnel · remous','Tunnel exit · turbulence'),J.dir>0?L('Arrivée à Folkestone dans quelques minutes','Arriving in Folkestone in a few minutes'):L('Arrivée à Coquelles dans quelques minutes','Arriving in Coquelles in a few minutes')][s];
}
const STG=()=>[0,
 [L('Vers le tunnel','To the tunnel'),L('Le train quitte le quai. Dans quelques minutes, il plongera sous la Manche.','The train leaves the platform. In a few minutes it will dive under the Channel.')],
 [L('Entrée du tunnel','Into the tunnel'),L('Le train s’engouffre dans le tunnel : ça secoue un peu, la lumière s’éteint et l’eau se referme au-dessus de nous.','The train rushes into the tunnel: a little bumpy, the light fades and the water closes above us.')],
 [L('Sous la Manche','Beneath the Channel'),L('Le tunnel descend jusqu’à 75 m sous le niveau de la mer. Des bancs de poissons nous escortent.','The tunnel dips to 75 m below sea level. Shoals of fish escort us.')],
 [L('Sortie du tunnel','Out of the tunnel'),L('Dernières secousses avant la sortie : accrochez-vous, la lumière revient !','Last bumps before the exit: hold on, the light is coming back!')],
 [J.dir>0?L('Vers Folkestone','To Folkestone'):L('Vers Coquelles','To Coquelles'),L('Le train a quitté le tunnel. Plus que quelques minutes avant le quai.','The train has left the tunnel. Just a few minutes to the platform.')]];

function apply(now){
 const t=g(),cl=x=>Math.max(0,Math.min(1,x));
 const dk=J.running?cl((t-T_IN)/1.5)*cl((T_OUT-t)/1.5):0;
 const s0=J.running?stageOf():0,wv=s0===2||s0===4?1:0;
 root.style.setProperty('--dk',(dk*.82).toFixed(3));
 root.style.setProperty('--tun',dk.toFixed(3));
 root.style.setProperty('--wv',wv.toFixed(3));
 jr.style.setProperty('--p',J.p.toFixed(2)+'%');
 jr.style.setProperty('--g',t.toFixed(2)+'%');
 root.classList.toggle('rev',J.dir<0);root.classList.toggle('run',J.running&&!J.paused);
 trk.setAttribute('aria-valuenow',Math.round(t));
 dTrk.style.setProperty('--p',J.p.toFixed(2)+'%');dTrk.style.setProperty('--g',t.toFixed(2)+'%');
 root.style.setProperty('--nt',J.running&&dk>.5?'1':'0');
 const km=Math.round((100-t)*.584);
 $('#wMeta').textContent=`${Math.round(t)} % · ${km} km ${L('restants','to go')}`;
 const s=stageOf();
 if(s!==J.stage){J.stage=s;$('#wTxt').textContent=whereText(s);renderHero()}
 const dm=`${whereText(s)} · ${Math.round(t)} %`;if(dm!==J.dm){J.dm=dm;$('#dMsg').textContent=dm}
 if(J.running&&s!==J.evStage){J.evStage=s;stageEvent(s)}
 if(J.running&&!J.offered&&s===3&&t>=55){J.offered=true;notify('dice',L('Pause en famille','Family break'),L('Encore un bon quart d’heure de trajet : une activité hors connexion ?','Still a good quarter of an hour to go: fancy an offline activity?'),[[L('Jouer','Play'),openGamesAny],[L('Plus tard','Later')]]);emit('family-break',{})}
 if(s!==2&&s!==4)J.shakes=0;
 if((s===2||s===4)&&!reduce&&!J.paused&&(J.shakes||0)<3&&now-J.lastShake>2500){J.lastShake=now;J.shakes=(J.shakes||0)+1;root.classList.remove('shake');void root.offsetWidth;root.classList.add('shake');clearTimeout(J.shT);J.shT=setTimeout(()=>root.classList.remove('shake'),1600);if(mode==='compact')shakeHost()}
 const side=J.p<50?'fr':'en';
 if(side!==J.side){J.side=side;renderChrome();if(J.running){if(side!==lang)swapLang(side);
  if(side==='en')notify('GB','Contrôle britannique · UK border','The interface is now in English. Welcome to the United Kingdom!');
  else notify('FR','Retour côté français','L’interface repasse en français. Bienvenue en France !');
  emit('border',{side})}}
 const pp=$('#pPct');if(pp)pp.textContent=Math.round(t)+' %';
 for(const cp of sr.querySelectorAll('.cp'))cp.classList.toggle('on',J.dir>0?J.p>=+cp.dataset.at:J.p<=+cp.dataset.at);
}
function tick(now){
 if(!J.running)return;
 const dt=Math.min(60000,now-last);last=now;
 if(!J.paused){J.p+=J.dir*dt/dur()*100;J.p=Math.max(0,Math.min(100,J.p))}
 const done=(J.dir>0&&J.p>=100)||(J.dir<0&&J.p<=0);
 if(done){J.running=false;arrive()}
 apply(now);
 if(J.running)requestAnimationFrame(tick);
}
function startJourney(kind,atTunnel){
 J.runMode=kind==='auto'?'real':'demo';
 if(J.running)return;
 J.dir=J.p>=100?-1:1;if(atTunnel)J.p=J.dir>0?T_IN:100-T_IN;J.running=true;J.paused=false;J.stage=-1;J.evStage=0;J.offered=false;emit('start',{});renderDock();
 ui.scrollTo({top:0,behavior:reduce?'auto':'smooth'});
 last=performance.now();apply(last);requestAnimationFrame(tick);
}
function arrive(){
 J.stage=-1;store.set('pos',J.p);store.set('dir',J.dir);
 notify('pin',J.p>=100?'Welcome to Folkestone!':'Bienvenue à Coquelles !',L('Traversée terminée. Merci d’avoir voyagé sous la Manche.','Crossing complete. Thanks for travelling under the Channel.'));
 emit('arrival',{});renderDock();
}
function stageEvent(s){
 if(s===2){notify('tunnel',L('Entrée dans le tunnel','Entering the tunnel'),L('Ça secoue un peu (remous) et le mode sombre s’active. Le réseau peut couper : tout reste disponible.','A little bumpy (turbulence) and dark mode turns on. The network may drop: everything stays available.'));emit('tunnel-in',{});emit('remous',{at:'entry'})}
 else if(s===4){notify('wave',L('Remous à la sortie du tunnel','Turbulence at the tunnel exit'),L('L’écran tremble légèrement : la sortie approche.','The screen shakes slightly: the exit is near.'));emit('remous',{at:'exit'})}
 else if(s===5){notify('sun',L('Sortie du tunnel','Leaving the tunnel'),L('Retour au mode clair.','Back to light mode.'));emit('tunnel-out',{})}
}
function emit(type,d){try{window.dispatchEvent(new CustomEvent('traversee',{detail:Object.assign({type,lang,progress:Math.round(g()),side:J.p<50?'fr':'gb'},d)}))}catch(e){}}
function notify(ic,title,text,actions){
 const box=$('#notes');if(!box)return;
 const n=document.createElement('div');n.className='note';
 const icon=ICON[ic]||`<span>${esc(ic)}</span>`;
 n.innerHTML=`<span class="ni">${icon}</span><b>${esc(title)}</b>${text?`<p>${esc(text)}</p>`:''}${actions?`<div class="na">${actions.map((a,i)=>`<button type="button" class="${i?'sec':''}" data-i="${i}">${esc(a[0])}</button>`).join('')}</div>`:''}`;
 const kill=()=>{if(!n.isConnected)return;n.classList.add('out');setTimeout(()=>n.remove(),360)};
 n.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const f=actions[+b.dataset.i][1];kill();if(f)f()});
 box.prepend(n);while(box.children.length>3)box.lastChild.remove();
 setTimeout(kill,actions?12000:5200);
}
const hostOrig=new WeakMap();
function hostLang(l){
 try{document.querySelectorAll('[data-tr-en]').forEach(el=>{if(!hostOrig.has(el))hostOrig.set(el,el.textContent);el.textContent=l==='en'?el.getAttribute('data-tr-en'):hostOrig.get(el)})}catch(e){}
 emit('lang',{lang:l==='en'?'en':'fr'});
}
function shakeHost(){
 if(reduce||!Element.prototype.animate)return;
 for(const el of document.body.children){if(el===host||el===lh||el.tagName==='SCRIPT')continue;
  try{el.animate([{translate:'0 0'},{translate:'-3px 1px'},{translate:'3px -1px'},{translate:'-2px 1px'},{translate:'1px 0'},{translate:'0 0'}],{duration:900,easing:'ease-in-out'})}catch(e){}}
}
function renderDock(){
 $('#dG').textContent=L('Jeux','Games');$('#dI').textContent=L('Immersion','Immersive');
 $('#dX').setAttribute('aria-label',L('Quitter le mode Traversée','Exit crossing mode'));
 const p=$('#dP');
 p.hidden=J.running;
 if(!J.running){p.innerHTML=ICON.play;p.setAttribute('aria-label',J.p>=100?L('Retour vers la France','Back to France'):L('Démarrer la traversée','Start the crossing'))}
 sr.querySelectorAll('#dlsw button').forEach(b=>{b.classList.toggle('on',b.dataset.l===lang);b.setAttribute('aria-pressed',b.dataset.l===lang)});
}
/* ---- network: offline / degraded / simulated ---- */
const netState=()=>{if(simOff||navigator.onLine===false)return 'off';const c=navigator.connection;if(c&&(c.saveData||/2g$/.test(c.effectiveType||'')||c.rtt>1200))return 'slow';return 'on'};
let lastNet=netState();
function onNet(){
 const st=netState();if(st===lastNet)return;const prev=lastNet;lastNet=st;
 if(st==='off'){
  if(mode==='closed')toCompact();
  notify('wifioff',L('Connexion perdue','Connection lost'),L('Mode Traversée activé : le site et les jeux restent disponibles hors connexion.','Crossing mode on: the site and games stay available offline.'),[[L('Jeux en famille','Family games'),openGamesAny],[L('OK','OK')]]);
  if(!J.running)startJourney('auto',true);emit('offline',{});
 }else if(mode!=='closed'){
  if(st==='slow')notify('wifi',L('Connexion faible','Weak connection'),L('Mode dégradé : les contenus déjà chargés restent accessibles.','Degraded mode: content already loaded stays available.'));
  else if(prev==='off')notify('wifi',L('Connexion rétablie','Back online'),L('Vous êtes de nouveau en ligne.','You are back online.'));
  emit(st==='slow'?'degraded':'online',{});
 }
 if(mode!=='closed'){renderChrome();renderHero()}
}
addEventListener('online',onNet);addEventListener('offline',onNet);
try{navigator.connection&&navigator.connection.addEventListener('change',onNet)}catch(e){}
/* ---- real offline: service worker (needs http(s); refused silently in sandboxes) ---- */
try{if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){const swUrl=(ME&&ME.dataset.sw)||'sw.js';addEventListener('load',()=>navigator.serviceWorker.register(swUrl).catch(()=>{}))}}catch(e){}
function swapLang(to){
 J.swapping=true;root.classList.add('swap');
 setTimeout(()=>{lang=to;renderAll();root.classList.remove('swap');J.swapping=false},300);
}

/* ---------- rendering ---------- */
function renderChrome(){
 $('#bTxt').textContent=L('Traversée de la Manche','Crossing the Channel');
 $('#xTxt').textContent=L('Quitter','Exit');
 $('#cSide').textContent=J.p<50?L('Côté français','French side'):L('Côté britannique','British side');
 sr.querySelectorAll('#lsw button').forEach(b=>{b.classList.toggle('on',b.dataset.l===lang);b.setAttribute('aria-pressed',b.dataset.l===lang)});
 const st=netState(),n=$('#cNet');n.classList.toggle('off',st==='off');n.classList.toggle('slow',st==='slow');
 n.querySelector('span').textContent=st==='on'?L('En ligne','Online'):st==='slow'?L('Connexion faible','Weak connection'):(simOff?L('Hors ligne (simulé)','Offline (simulated)'):L('Hors ligne · tout reste disponible','Offline · everything still works'));
 renderDock();
 $('#tBorder').textContent=L('Frontière','Border');
 $('#wTxt').textContent=whereText(stageOf());
}
const waveArt=`<div class="waveart">${wavePath(14,240,30,'#22d3d0')}${wavePath(10,360,38,'#5ef2c6')}${wavePath(18,180,44,'#1386c4')}</div>`;
function renderHero(){
 const s=J.stage;
 if(J.running){
  const [h,d]=STG()[s]||['',''];
  hero.innerHTML=`<div class="stagecard glass"><div class="dots">${[1,2,3,4,5].map(i=>`<i class="${i<=s?'on':''}"></i>`).join('')}</div><h2>${h}</h2>${s===2||s===4?waveArt:''}<p>${d}</p><div class="row"><button class="btn ghost" data-act="compact">${ICON.shrink.replace('<svg','<svg width="16" height="16"')}${L('Continuer sur le site','Keep using the site')}</button></div></div>`;
  return;
 }
 if(J.p>=100){
  hero.innerHTML=`<div><h1 style="margin-bottom:34px">${L('Bienvenue à Folkestone !','Welcome to Folkestone!')}</h1>
  <button class="cta" data-act="go"><span class="rings"><i></i><i></i><i></i></span><span class="ctxt">${ICON.tunnel}${L('Retour vers la France','Back to France')}</span></button>
  <div class="after"><button class="btn ghost" data-act="compact">${L('Continuer sur le site','Keep using the site')}</button></div>${settingsHTML()}</div>`;
  return;
 }
 const back=J.dir<0&&g()===100;
 hero.innerHTML=`<div><h1>${back?L('Bon retour en France !','Welcome back to France!'):L('Traversez la Manche… par-dessous','Cross the Channel… from below')}</h1>
 <p class="lead">${back?L('Le voyage est terminé. Repartez quand vous voulez, ou jouez en famille ci-dessous.','The trip is over. Set off again whenever you like, or play together below.'):L('Votre train file sous la mer : 50 km de tunnel, dont 38 sous l’eau. La frontière au milieu, l’océan tout autour.','Your train races under the sea: 50 km of tunnel, 38 of them underwater. The border in the middle, the ocean all around.')}</p>
 <button class="cta" data-act="go"><span class="rings"><i></i><i></i><i></i></span><span class="ctxt">${ICON.tunnel}${L('Passer en mode tunnel','Go to tunnel mode')}</span></button>
 <div class="after"><button class="btn ghost" data-act="compact">${L('Continuer sur le site','Keep using the site')}</button></div>${settingsHTML()}</div>`;
}
/* ---- GPS mode: real position at the terminals, signal loss = tunnel entrance ---- */
const TERM={fr:{lat:50.9285,lon:1.8125,n:'Coquelles'},en:{lat:51.0955,lon:1.1340,n:'Folkestone'}};
const NEAR_KM=6,LOST_MS=25000;
const GPS={watch:null,state:'off',last:0,near:null,nearAt:0,dist:0,side:null,timer:0,sim:false};
function km(a,b){const t=Math.PI/180,dLa=(b.lat-a.lat)*t,dLo=(b.lon-a.lon)*t,x=Math.sin(dLa/2)**2+Math.cos(a.lat*t)*Math.cos(b.lat*t)*Math.sin(dLo/2)**2;return 12742*Math.asin(Math.sqrt(x))}
function gpsText(){
 const priv=`<small>${L('Votre position reste sur cet appareil.','Your location stays on this device.')}</small>`;
 const nm=GPS.side?TERM[GPS.side].n:'';
 const t={off:L('GPS inactif','GPS off'),wait:L('GPS : recherche de votre position…','GPS: finding your location…'),
  fix:L(`GPS : à ${GPS.dist.toFixed(1)} km du terminal de ${nm}`,`GPS: ${GPS.dist.toFixed(1)} km from the ${nm} terminal`),
  near:L(`GPS : vous êtes au terminal de ${nm}. La traversée démarrera toute seule à l’entrée du tunnel.`,`GPS: you are at the ${nm} terminal. The crossing will start by itself at the tunnel entrance.`),
  lost:L('GPS : signal perdu, vous êtes dans le tunnel.','GPS: signal lost, you are in the tunnel.')}[GPS.state]||'';
 return `<i></i><span>${t}${priv}</span>`}
function gpsLine(){const el=$('#gpsl');if(el){el.className='gpsl '+GPS.state;el.innerHTML=gpsText()}}
function gpsStart(){
 if(GPS.watch!=null||GPS.sim)return true;
 if(!('geolocation' in navigator)){notify('pin',L('GPS indisponible','GPS unavailable'),L('Cet appareil ne fournit pas de position : le mode « Réelle · 35 min » est utilisé.','This device gives no location: “Real · 35 min” mode is used.'));return false}
 GPS.state='wait';
 try{GPS.watch=navigator.geolocation.watchPosition(p=>gpsFix({lat:p.coords.latitude,lon:p.coords.longitude}),e=>{
   if(e.code===1){gpsStop();notify('pin',L('Localisation refusée','Location denied'),L('La traversée démarrera quand la connexion coupera, ou avec le bouton.','The crossing will start when the connection drops, or with the button.'));renderHero()}
  },{enableHighAccuracy:true,maximumAge:5000,timeout:20000})}catch(e){return false}
 clearInterval(GPS.timer);GPS.timer=setInterval(gpsWatchdog,4000);gpsLine();return true}
function gpsStop(){try{if(GPS.watch!=null)navigator.geolocation.clearWatch(GPS.watch)}catch(e){}GPS.watch=null;GPS.sim=false;clearInterval(GPS.timer);GPS.state='off'}
function gpsFix(pos){
 const first=GPS.state==='wait'||GPS.state==='off',prevSide=GPS.side;
 GPS.last=Date.now();
 const dF=km(pos,TERM.fr),dU=km(pos,TERM.en);GPS.side=dU<dF?'en':'fr';GPS.dist=Math.min(dF,dU);
 if(GPS.dist<=NEAR_KM){GPS.near=GPS.side;GPS.nearAt=Date.now()}
 GPS.state=GPS.dist<=NEAR_KM?'near':'fix';
 if(J.running&&gpsOn()){
  const from=J.dir>0?'fr':'en';
  if(GPS.side!==from){J.p=J.dir>0?100:0;J.running=false;apply(performance.now());arrive();renderHero();if(GPS.side!==lang)swapLang(GPS.side);emit('border',{side:GPS.side})}
  else if(g()<T_IN+5){J.running=false;J.p=J.dir>0?0:100;J.stage=-1;apply(performance.now());renderHero();
   notify('pin',L('Signal GPS retrouvé','GPS signal back'),L('Toujours au terminal : la traversée démarrera à l’entrée du tunnel.','Still at the terminal: the crossing will start at the tunnel entrance.'))}
 }else if(!J.running){
  J.dir=1;J.p=GPS.side==='en'?100:0;J.stage=-1;apply(performance.now());renderHero();
  if(prevSide&&prevSide!==GPS.side&&GPS.side!==lang)swapLang(GPS.side);
  else if(!prevSide&&GPS.side!==lang&&mode!=='closed')swapLang(GPS.side);
 }
 if(first&&mode!=='closed')notify('pin',L('Position trouvée','Location found'),GPS.state==='near'?L(`Terminal de ${TERM[GPS.side].n} : la traversée démarrera à l’entrée du tunnel.`,`${TERM[GPS.side].n} terminal: the crossing will start at the tunnel entrance.`):L(`À ${GPS.dist.toFixed(1)} km du terminal de ${TERM[GPS.side].n}.`,`${GPS.dist.toFixed(1)} km from the ${TERM[GPS.side].n} terminal.`));
 gpsLine();emit('gps',{state:GPS.state,km:Math.round(GPS.dist*10)/10});
}
function gpsWatchdog(){
 if(!gpsOn())return;const now=Date.now();
 if(!J.running&&GPS.near&&now-GPS.nearAt<180000&&GPS.last&&now-GPS.last>LOST_MS){
  GPS.state='lost';J.dir=1;J.p=GPS.near==='en'?100:0;GPS.near=null;
  if(mode==='closed')toCompact();
  notify('tunnel',L('Signal GPS perdu','GPS signal lost'),L('Entrée dans le tunnel détectée : la traversée commence.','Tunnel entrance detected: the crossing begins.'));
  emit('gps',{state:'lost'});startJourney('auto',true);
 }
 gpsLine();
}
try{if(navigator.permissions)navigator.permissions.query({name:'geolocation'}).then(p=>{if(p.state==='granted')gpsStart()}).catch(()=>{})}catch(e){}
function settingsHTML(){return gpsOn()?`<div class="settings"><p class="gpsl ${GPS.state}" id="gpsl">${gpsText()}</p></div>`:''}
const famArt=`<svg viewBox="0 0 300 200"><circle cx="230" cy="60" r="44" fill="#5ef2c6" opacity=".18"/><g class="bobA"><g transform="translate(40 60) scale(2.6)">${fishSVG(FC[4]).replace(/<\/?svg[^>]*>/g,'')}</g></g><g class="bobB"><g transform="translate(170 110) scale(1.6)">${fishSVG(FC[0]).replace(/<\/?svg[^>]*>/g,'')}</g></g><g class="bobA"><g transform="translate(200 40) scale(1.1)">${fishSVG(FC[3]).replace(/<\/?svg[^>]*>/g,'')}</g></g><g transform="translate(60 140) scale(1.3)">${ICON.chest.replace(/<\/?svg[^>]*>/g,'')}</g><circle cx="150" cy="40" r="6" fill="none" stroke="#d8fbf5" stroke-width="1.5"/><circle cx="162" cy="22" r="4" fill="none" stroke="#d8fbf5" stroke-width="1.5"/><path d="M0 190 Q80 172 160 186 T300 180 V200 H0Z" fill="#04294a" opacity=".6"/></svg>`;
function renderFamily(animate){
 fam.hidden=false;
 fam.innerHTML=`<button class="fcard" data-act="toGames"><span><span class="ftitle">${L('Mode Famille','Family Mode')}</span><span class="fdesc">${L('Un espace de jeux pour petits et grands, jouable même hors ligne.','A games space for kids and grown-ups, playable even offline.')}</span><span class="fgo">${L('Ouvrir les jeux','Open the games')} ${ICON.arrow}</span></span><span class="fart">${famArt}</span></button>`;
 if(animate){fam.classList.remove('show');void fam.offsetWidth;fam.classList.add('show');setTimeout(()=>fam.scrollIntoView({behavior:reduce?'auto':'smooth',block:'center'}),900)}
}
function renderAll(){hostLang(mode==='closed'?'orig':lang);renderChrome();J.stage=-1;apply(performance.now());renderHero();renderFamily(false);if(view==='games')renderGames()}

/* ---------- views ---------- */
function show(v){
 if(v===view)return;
 const from=v==='games'?vHome:vGames,to=v==='games'?vGames:vHome;
 view=v;const sw=$('#sweep');sw.classList.remove('go');void sw.offsetWidth;sw.classList.add('go');
 from.classList.add('leave');
 setTimeout(()=>{from.hidden=true;from.classList.remove('leave');to.hidden=false;to.classList.add('enter');ui.scrollTop=0;
  if(v==='games'){curGame=null;renderGames()}else stopGame()
  requestAnimationFrame(()=>requestAnimationFrame(()=>to.classList.remove('enter')))},reduce?0:380);
}

/* ---------- games ---------- */
const GART={
 quiz:`<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><circle cx="32" cy="32" r="26"/><path d="M25 25a7 7 0 1 1 10 6c-2 1-3 3-3 5"/><circle cx="32" cy="45" r="1.5" fill="currentColor"/></svg>`,
 bubbles:`<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3"><circle cx="24" cy="38" r="14"/><circle cx="44" cy="20" r="9"/><circle cx="48" cy="44" r="5"/><path d="M17 33a8 8 0 0 1 6-5" stroke-linecap="round"/></svg>`,
 treasure:`<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><circle cx="27" cy="27" r="16"/><path d="M39 39l15 15"/><path d="M20 24a8 8 0 0 1 8-6"/></svg>`,
 bilingual:`<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><path d="M8 12h28v20H22l-8 7v-7H8z"/><path d="M28 36h28v18h-6v7l-8-7H28z"/><path d="M15 26l5-10 5 10M17 23h6M36 41h12M42 41c0 5-3 8-7 9M42 46c2 2 4 3 6 4" stroke-linecap="round"/></svg>`,
 mafia:`<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="M6 46c10-4 20-4 28 0s18 4 24 0"/><path d="M20 44L34 12l8 32"/><path d="M6 54c10-4 20-4 28 0s18 4 24 0" opacity=".5"/></svg>`,
 forehead:`<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="44" r="14"/><rect x="17" y="5" width="30" height="19" rx="4"/><path d="M27 14h10"/><path d="M26 47q6 5 12 0"/><circle cx="27" cy="41" r="1" fill="currentColor"/><circle cx="37" cy="41" r="1" fill="currentColor"/></svg>`,
 whous:`<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="14" cy="34" r="6"/><circle cx="50" cy="34" r="6"/><circle cx="32" cy="18" r="7"/><path d="M4 56c1-7 5-11 10-11s9 4 10 11M40 56c1-7 5-11 10-11s9 4 10 11M22 41c2-7 6-10 10-10s8 3 10 10"/><path d="M24 50l8 6 8-6"/></svg>`
};
const GAMES=()=>[
 {id:'quiz',c:'#22d3d0',t:L('Quiz de la Manche','Channel quiz'),d:L('8 questions sur le tunnel, la mer et ses habitants.','8 questions about the tunnel, the sea and its creatures.')},
 {id:'bubbles',c:'#7fd6ff',t:L('Éclate-bulles','Bubble pop'),d:L('30 secondes pour éclater un maximum de bulles.','30 seconds to pop as many bubbles as you can.')},
 {id:'treasure',c:'#5ef2c6',t:L('Objets cachés','Hidden objects'),d:L('Un fond marin rempli de choses : retrouve les 8 objets de ta liste.','A seabed full of things: find the 8 objects on your list.')},
 {id:'bilingual',c:'#8fa8ff',t:L('Défi bilingue','Bilingual challenge'),d:L('Français ↔ English : traduis les mots de la mer.','Français ↔ English: translate words from the sea.')},
 {id:'mafia',grp:'all',c:'#b9c6ff',t:L('Mafia des profondeurs','Deep-sea Mafia'),d:L('Jeu de rôles à faire tourner : 4 à 12 joueurs sur un seul appareil. Les requins se cachent parmi les plongeurs…','Pass-the-device role game: 4 to 12 players on one device. Sharks hide among the divers…')},
 {id:'forehead',grp:'all',c:'#5ef2c6',t:L('Sur ton front !','On your forehead!'),d:L('Le téléphone sur le front, devine le mot grâce aux indices des autres. Penche pour valider !','Phone on your forehead, guess the word from the others’ clues. Tilt to answer!')},
 {id:'whous',grp:'all',c:'#7fd6ff',t:L('Qui de nous ?','Who among us?'),d:L('« Qui de nous va s’endormir en premier ? » 1, 2, 3… tout le monde pointe !','“Who among us will fall asleep first?” 1, 2, 3… everybody point!')}];
function renderGames(){
 const head=`<div class="ghead"><button class="btn ghost" data-act="${curGame?'gback':'toHome'}">${ICON.back.replace('<svg','<svg width="18" height="18"')}${curGame?L('Tous les jeux','All games'):L('Retour au voyage','Back to the journey')}</button></div>
 <div class="ghead" style="margin-top:14px"><h2>${L('Mode Famille','Family Mode')}</h2></div>`;
 if(!curGame){
  vGames.innerHTML=head+`<p class="gintro">${L('Choisissez une activité. Tout fonctionne sans connexion, et vos meilleurs scores restent sur cet appareil.','Pick an activity. Everything works without a connection, and your best scores stay on this device.')}</p>
  ${[['all',L('Tous ensemble','All together'),L('Pour jouer à plusieurs avec un seul téléphone.','For playing as a group with a single phone.')],['solo',L('Seul ou à deux','Solo or in pairs'),L('Pour s’occuper tranquillement pendant le trajet.','For a quiet moment during the trip.')]].map(([k,h,p])=>{const list=GAMES().filter(x=>(x.grp||'solo')===k);return `<section class="gsec"><h3>${h}</h3><p>${p}</p></section><div class="ggrid g${list.length}">${list.map(x=>`<button class="gcard" style="--c:${x.c}" data-act="game" data-id="${x.id}"><span class="gart">${GART[x.id]}</span><h3>${x.t}</h3><p>${x.d}</p><span class="play">${L('Jouer','Play')} →</span></button>`).join('')}</div>`}).join('')}<div style="height:40px"></div>`;
  return;
 }
 const meta=GAMES().find(x=>x.id===curGame);
 vGames.innerHTML=head+`<div class="gplay"><div class="gbar"><span class="gart" style="--c:${meta.c};width:40px;height:40px;color:${meta.c}">${GART[curGame]}</span><h3>${meta.t}</h3></div><div class="gpanel glass" id="gbody"></div></div>`;
 G[curGame].render();
}
function openGame(id){stopGame();curGame=id;renderGames();G[id].start();ui.scrollTo({top:0,behavior:'smooth'})}
function stopGame(){Object.values(G).forEach(x=>x.stop&&x.stop())}
const gb=()=>$('#gbody');

/* Quiz */
const QZ=[
 {q:['En quelle année le tunnel sous la Manche a-t-il ouvert ?','In what year did the Channel Tunnel open?'],o:[['1994','1994'],['1987','1987'],['2001','2001'],['1975','1975']],a:0,f:['Il a été inauguré le 6 mai 1994.','It was officially opened on 6 May 1994.']},
 {q:['Quelle est la longueur totale du tunnel ?','How long is the tunnel in total?'],o:[['Environ 50 km','About 50 km'],['Environ 12 km','About 12 km'],['Environ 120 km','About 120 km'],['Environ 5 km','About 5 km']],a:0,f:['Environ 50 km, dont près de 38 km sous la mer.','About 50 km, nearly 38 km of it under the sea.']},
 {q:['Quelle part du tunnel passe sous la mer ?','How much of the tunnel runs under the sea?'],o:[['Environ 38 km','About 38 km'],['Environ 3 km','About 3 km'],['Tout le tunnel','The whole tunnel'],['Environ 20 km','About 20 km']],a:0,f:['Près de 38 km : c’est le plus long tronçon sous-marin de tunnel au monde.','Nearly 38 km: the longest undersea tunnel section in the world.']},
 {q:['À quelle profondeur descend le tunnel au plus bas ?','How deep does the tunnel go at its lowest point?'],o:[['75 m sous le niveau de la mer','75 m below sea level'],['15 m','15 m'],['300 m','300 m'],['1 km','1 km']],a:0,f:['Le point le plus bas est à environ 75 m sous le niveau de la mer.','The lowest point is about 75 m below sea level.']},
 {q:['Où se trouve le terminal français ?','Where is the French terminal?'],o:[['Coquelles, près de Calais','Coquelles, near Calais'],['Le Havre','Le Havre'],['Brest','Brest'],['Cherbourg','Cherbourg']],a:0,f:['Le terminal français est à Coquelles, juste à côté de Calais.','The French terminal is in Coquelles, right next to Calais.']},
 {q:['Et le terminal britannique ?','And the British terminal?'],o:[['Folkestone','Folkestone'],['Londres','London'],['Brighton','Brighton'],['Southampton','Southampton']],a:0,f:['Côté britannique, le tunnel arrive à Folkestone, dans le Kent.','On the British side, the tunnel arrives in Folkestone, Kent.']},
 {q:['Comment appelle-t-on la Manche en anglais ?','What is La Manche called in English?'],o:[['The English Channel','The English Channel'],['The North Sea','The North Sea'],['The Irish Sea','The Irish Sea'],['The Celtic Sea','The Celtic Sea']],a:0,f:['« La Manche » signifie « la manche » d’un vêtement, à cause de sa forme.','“La Manche” means “the sleeve” in French, because of its shape.']},
 {q:['Quelle largeur fait la Manche au plus étroit (Pas de Calais) ?','How wide is the Channel at its narrowest (Strait of Dover)?'],o:[['Environ 33 km','About 33 km'],['Environ 3 km','About 3 km'],['Environ 150 km','About 150 km'],['Environ 80 km','About 80 km']],a:0,f:['Environ 33 km : par temps clair, on voit les falaises anglaises depuis la France.','About 33 km: on a clear day you can see the English cliffs from France.']},
 {q:['Quel animal marin n’a pas de cerveau ?','Which sea creature has no brain?'],o:[['La méduse','The jellyfish'],['La pieuvre','The octopus'],['Le dauphin','The dolphin'],['Le requin','The shark']],a:0,f:['La méduse n’a pas de cerveau, mais un réseau de nerfs dans tout le corps.','Jellyfish have no brain, just a net of nerves across the body.']},
 {q:['Quel est le plus grand poisson du monde ?','What is the biggest fish in the world?'],o:[['Le requin-baleine','The whale shark'],['La baleine bleue','The blue whale'],['Le thon rouge','The bluefin tuna'],['Le grand requin blanc','The great white shark']],a:0,f:['Le requin-baleine. La baleine bleue est plus grande, mais c’est un mammifère !','The whale shark. The blue whale is bigger, but it’s a mammal!']}];
const G={};
G.quiz={st:null,
 start(){this.st={i:0,score:0,picked:null,qs:shuffle(QZ).slice(0,8).map(q=>({...q,ord:shuffle([0,1,2,3])}))};this.render()},
 render(){const s=this.st,b=gb();if(!b||!s)return;const li=lang==='fr'?0:1;
  if(s.i>=s.qs.length){const best=Math.max(store.get('quizBest',0),s.score);store.set('quizBest',best);
   b.innerHTML=`<div class="gend"><h3>${L('Score final','Final score')}</h3><div class="big">${s.score}/${s.qs.length}</div><p class="small">${L('Meilleur score','Best score')} : ${best}/${s.qs.length}</p><div class="row" style="margin-top:18px"><button class="btn" data-g="again">${L('Rejouer','Play again')}</button></div></div>`;return}
  const q=s.qs[s.i];
  b.innerHTML=`<div class="qhead"><span>Question ${s.i+1}/${s.qs.length}</span><span>Score <b>${s.score}</b></span></div><div class="qbar"><i style="width:${s.i/s.qs.length*100}%"></i></div>
  <h3 class="qq">${q.q[li]}</h3><div class="opts">${q.ord.map(k=>{let c='';if(s.picked!=null){if(k===q.a)c=' ok';else if(k===s.picked)c=' bad'}return `<button class="opt${c}" data-g="pick" data-k="${k}"${s.picked!=null?' disabled':''}>${q.o[k][li]}</button>`}).join('')}</div>
  ${s.picked!=null?`<p class="fact">${s.picked===q.a?L('Bravo ! ','Well done! '):L('Presque ! ','Almost! ')}${q.f[li]}</p><button class="btn" data-g="next">${s.i+1<s.qs.length?L('Question suivante','Next question'):L('Voir le score','See my score')}</button>`:''}`},
 on(a,el){const s=this.st;if(a==='pick'&&s.picked==null){s.picked=+el.dataset.k;if(s.picked===s.qs[s.i].a)s.score++;this.render()}else if(a==='next'){s.i++;s.picked=null;this.render()}else if(a==='again')this.start()}};

/* Bubble pop */
G.bubbles={st:null,spawnT:0,clock:0,
 start(){this.stop();this.st={score:0,time:30,on:false,over:false};this.render()},
 render(){const s=this.st,b=gb();if(!b||!s)return;
  if(s.on){const h=b.querySelector('.qhead');if(h)h.innerHTML=this.hud();return}
  b.innerHTML=`<div class="qhead">${this.hud()}</div><div class="pond" id="pond"><div class="pondmsg">${s.over?`<h3>${L('Temps écoulé !','Time’s up!')}</h3><div class="big">${s.score}</div>`:`<h3>${L('Éclate les bulles','Pop the bubbles')}</h3><p>${L('+1 par bulle, +3 pour les perles brillantes. Attention aux méduses : −2 !','+1 per bubble, +3 for shiny pearls. Watch out for jellyfish: −2!')}</p>`}<button class="btn" data-g="play">${s.over?L('Rejouer','Play again'):L('Commencer','Start')}</button></div></div>`},
 hud(){const s=this.st;return `<span>Score <b id="bs">${s.score}</b></span><span>${L('Temps','Time')} <b id="bt">${s.time}</b> s</span><span>${L('Record','Best')} <b>${store.get('bubBest',0)}</b></span>`},
 on(a){if(a!=='play')return;const s=this.st;Object.assign(s,{score:0,time:30,on:true,over:false});
  gb().innerHTML=`<div class="qhead">${this.hud()}</div><div class="pond" id="pond"></div>`;
  this.spawnT=setInterval(()=>this.spawn(),430);
  this.clock=setInterval(()=>{s.time--;const t=$('#bt');if(t)t.textContent=s.time;if(s.time<=0)this.end()},1000)},
 spawn(){const pond=$('#pond'),s=this.st;if(!pond||!s.on){this.stop();return}
  const r=Math.random(),type=r<.13?'jel':r<.23?'pearl':'bub',size=type==='pearl'?rnd(26,34):rnd(36,70);
  const el=document.createElement('button');el.type='button';el.className='bb '+type;
  el.setAttribute('aria-label',type==='jel'?L('Méduse','Jellyfish'):L('Bulle','Bubble'));
  el.style.cssText=`--x:${rnd(2,88).toFixed(1)}%;--s:${size.toFixed(0)}px;--t:${(type==='pearl'?rnd(2.4,3.2):rnd(3.2,5.8)).toFixed(2)}s`;
  if(type==='jel')el.innerHTML=jellySVG('#c3d0ff');
  el.addEventListener('pointerdown',e=>{e.preventDefault();if(el.dataset.done||!s.on)return;el.dataset.done=1;s.score=Math.max(0,s.score+(type==='jel'?-2:type==='pearl'?3:1));const bs=$('#bs');if(bs)bs.textContent=s.score;el.style.bottom=getComputedStyle(el).bottom;el.classList.add('pop');setTimeout(()=>el.remove(),260)});
  el.addEventListener('animationend',e=>{if(e.animationName==='bbrise')el.remove()});
  pond.appendChild(el)},
 end(){this.stop();const s=this.st;s.on=false;s.over=true;if(s.score>store.get('bubBest',0))store.set('bubBest',s.score);this.render()},
 stop(){clearInterval(this.spawnT);clearInterval(this.clock);if(this.st)this.st.on=false}};

/* Hidden objects (seek-and-find in a cluttered seabed) */
const K='#04294a';
const OB={
 anchor:[['Ancre','Anchor'],f=>`<g fill="none" stroke="${f}" stroke-width="4" stroke-linecap="round"><circle cx="0" cy="-16" r="4"/><path d="M0-12V18M-10-4H10M-16 6c2 10 10 13 16 12 6 1 14-2 16-12"/></g>`],
 key:[['Clé','Key'],f=>`<g fill="none" stroke="${f}" stroke-width="4" stroke-linecap="round"><circle cx="-12" cy="0" r="7"/><path d="M-5 0H18M12 0v7M18 0v5"/></g>`],
 bottle:[['Bouteille','Bottle'],f=>`<path d="M-4-18h8v7c5 3 7 6 7 11v18h-22V0c0-5 2-8 7-11z" fill="${f}" stroke="${K}" stroke-width="1.5"/><rect x="-5" y="-23" width="10" height="6" rx="1.5" fill="${K}"/><rect x="-7" y="3" width="14" height="8" fill="#d8fbf5" opacity=".75"/>`],
 starfish:[['Étoile de mer','Starfish'],f=>{let p='';for(let i=0;i<10;i++){const r=i%2?8:21,a=-Math.PI/2+i*Math.PI/5;p+=(i?'L':'M')+(r*Math.cos(a)).toFixed(1)+' '+(r*Math.sin(a)).toFixed(1)}return `<path d="${p}Z" fill="${f}" stroke="${K}" stroke-width="1.5" stroke-linejoin="round"/><circle r="2" fill="${K}" opacity=".5"/>`}],
 shell:[['Coquillage','Shell'],f=>`<path d="M-18 8C-18-8-8-18 0-18S18-8 18 8L6 14H-6Z" fill="${f}" stroke="${K}" stroke-width="1.5"/><path d="M0-17V12M-9-14-3 12M9-14 3 12M-15-3-5 13M15-3 5 13" stroke="${K}" stroke-width="1.2" opacity=".55"/><rect x="-6" y="13" width="12" height="5" rx="2" fill="${f}" stroke="${K}" stroke-width="1.5"/>`],
 crab:[['Crabe','Crab'],f=>`<path d="M-14 6l-8 8M14 6l8 8M-11 10l-5 9M11 10l5 9" fill="none" stroke="${f}" stroke-width="3" stroke-linecap="round"/><g fill="${f}" stroke="${K}" stroke-width="1.5"><ellipse cx="0" cy="4" rx="16" ry="10"/><path d="M-13-2c-7-4-9-12-5-16 2 4 6 4 8 2-2 6-1 10-3 14zM13-2c7-4 9-12 5-16-2 4-6 4-8 2 2 6 1 10 3 14z"/></g><circle cx="-5" cy="-3" r="2.4" fill="${K}"/><circle cx="5" cy="-3" r="2.4" fill="${K}"/>`],
 octopus:[['Pieuvre','Octopus'],f=>`<g fill="none" stroke="${f}" stroke-width="4" stroke-linecap="round"><path d="M-10 2c-4 8-12 8-14 14M-4 4c-2 8-4 12-2 18M4 4c2 8 4 12 2 18M10 2c4 8 12 8 14 14"/></g><ellipse cx="0" cy="-6" rx="13" ry="14" fill="${f}" stroke="${K}" stroke-width="1.5"/><circle cx="-5" cy="-5" r="2.2" fill="${K}"/><circle cx="5" cy="-5" r="2.2" fill="${K}"/>`],
 boot:[['Botte','Boot'],f=>`<path d="M-10-20h12v22l14 6c4 2 4 10 0 10h-26z" fill="${f}" stroke="${K}" stroke-width="1.5" stroke-linejoin="round"/><path d="M-10 12h26M-10-14h12" stroke="${K}" stroke-width="2"/>`],
 glasses:[['Lunettes','Glasses'],f=>`<g fill="none" stroke="${f}" stroke-width="4" stroke-linecap="round"><circle cx="-11" cy="2" r="8"/><circle cx="11" cy="2" r="8"/><path d="M-3 0q3-4 6 0M-19 0l-3-8M19 0l3-8"/></g>`],
 crown:[['Couronne','Crown'],f=>`<path d="M-18 12V-10l9 9 9-14 9 14 9-9v22z" fill="${f}" stroke="${K}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="0" cy="4" r="3" fill="${K}"/>`],
 compass:[['Boussole','Compass'],f=>`<circle r="17" fill="${f}" stroke="${K}" stroke-width="2"/><circle r="12" fill="#d8fbf5"/><path d="M0-11 4 0 0 11-4 0z" fill="${K}"/><path d="M0-11 4 0H-4z" fill="#1386c4"/>`],
 ring:[['Bague','Ring'],f=>`<circle cy="5" r="12" fill="none" stroke="${f}" stroke-width="4.5"/><path d="M-6-8 0-16 6-8 0-4z" fill="#d8fbf5" stroke="${K}" stroke-width="1.5"/>`],
 trident:[['Trident','Trident'],f=>`<g fill="none" stroke="${f}" stroke-width="4" stroke-linecap="round"><path d="M0-20V22M-12-20v8c0 5 5 8 12 8s12-3 12-8v-8"/></g>`],
 bell:[['Cloche','Bell'],f=>`<path d="M-15 12c3-4 3-8 3-14 0-8 5-14 12-14s12 6 12 14c0 6 0 10 3 14z" fill="${f}" stroke="${K}" stroke-width="1.5"/><circle cy="16" r="4" fill="${K}"/><rect x="-3" y="-20" width="6" height="5" rx="2" fill="${K}"/>`],
 fishbone:[['Arête de poisson','Fish bone'],f=>`<g fill="none" stroke="${f}" stroke-width="3" stroke-linecap="round"><path d="M-14 0H14M-8-8v16M-1-9V9M6-8V8M14 0l7-7M14 0l7 7"/><circle cx="-18" cy="0" r="4.5"/></g>`],
 boat:[['Bateau en papier','Paper boat'],f=>`<path d="M-21 4h42L12 16h-24z" fill="${f}" stroke="${K}" stroke-width="1.5" stroke-linejoin="round"/><path d="M-6 4 2-18 10 4z" fill="#d8fbf5" stroke="${K}" stroke-width="1.5" stroke-linejoin="round"/>`],
 turtle:[['Tortue','Turtle'],f=>`<path d="M-9-9l-8-7M-9 9l-8 7M8-9l6-8M8 9l6 8" stroke="${f}" stroke-width="5" stroke-linecap="round"/><ellipse cx="19" cy="0" rx="6" ry="5" fill="${f}" stroke="${K}" stroke-width="1.5"/><ellipse rx="15" ry="12" fill="${f}" stroke="${K}" stroke-width="1.5"/><path d="M-8-5h16M-8 5h16M0-11v22" stroke="${K}" stroke-width="1.2" opacity=".5"/>`],
 mug:[['Tasse','Mug'],f=>`<path d="M8-8h4a6 6 0 0 1 0 12h-4" fill="none" stroke="${f}" stroke-width="4"/><path d="M-14-14h22v24a6 6 0 0 1-6 6h-10a6 6 0 0 1-6-6z" fill="${f}" stroke="${K}" stroke-width="1.5"/>`],
 chest:[['Coffre','Chest'],f=>`<rect x="-16" y="-4" width="32" height="18" rx="3" fill="${f}" stroke="${K}" stroke-width="1.5"/><path d="M-16-2a16 10 0 0 1 32 0z" fill="${f}" stroke="${K}" stroke-width="1.5"/><rect x="-16" y="-3" width="32" height="3" fill="${K}" opacity=".5"/><rect x="-3" y="-1" width="6" height="7" rx="1.5" fill="#d8fbf5" stroke="${K}"/>`],
 umbrella:[['Parapluie','Umbrella'],f=>`<path d="M0 0v15q0 5-5 5" fill="none" stroke="${K}" stroke-width="2.6" stroke-linecap="round"/><path d="M-20 0a20 18 0 0 1 40 0q-5-4-10 0-5-4-10 0-5-4-10 0-5-4-10 0z" fill="${f}" stroke="${K}" stroke-width="1.5"/>`]
};
const OFILL=['#7fd6ff','#5ef2c6','#22d3d0','#c3d0ff','#a6f7dc','#8fbfcf','#d8fbf5','#3ee0a8'];
const icon=(k,f)=>`<svg viewBox="-26 -26 52 52">${OB[k][1](f||'#a6f7dc')}</svg>`;
function seekScene(){
 // clutter that is never on the list
 let back='',front='';
 for(let i=0;i<16;i++){const x=rnd(0,800),y=rnd(60,470),r=rnd(14,40);back+=`<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${r.toFixed(0)}" ry="${(r*.6).toFixed(0)}" fill="${['#0a4a77','#0c5a86','#083c63'][i%3]}" opacity=".85"/>`}
 for(let i=0;i<14;i++){const x=rnd(10,790),h=rnd(50,140),c=i%2?'#0f6b5c':'#1f9e7a';back+=`<path d="M${x.toFixed(0)} 500 Q${(x-16).toFixed(0)} ${(500-h*.5).toFixed(0)} ${(x+5).toFixed(0)} ${(500-h*.8).toFixed(0)} T${x.toFixed(0)} ${(500-h).toFixed(0)}" stroke="${c}" stroke-width="${rnd(4,8).toFixed(0)}" fill="none" stroke-linecap="round"/>`}
 for(let i=0;i<9;i++){const x=rnd(20,780),y=rnd(40,460),c=FC[i%5];back+=`<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${rnd(.6,1).toFixed(2)})" opacity=".9">${fishSVG(c).replace(/<\/?svg[^>]*>/g,'')}</g>`}
 for(let i=0;i<12;i++){const x=rnd(10,790),y=rnd(20,480),b=['#5ef2c6','#7fd6ff','#c3d0ff'][i%3];back+=`<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)})" stroke="${b}" stroke-width="3" stroke-linecap="round" fill="none" opacity=".55"><path d="M0 14V-6M0 2l-8-8M0-2l7-9"/></g>`}
 for(let i=0;i<22;i++){const s=rnd(3,10);front+=`<circle cx="${rnd(0,800).toFixed(0)}" cy="${rnd(0,500).toFixed(0)}" r="${s.toFixed(1)}" fill="rgba(216,251,245,.12)" stroke="rgba(216,251,245,.5)" stroke-width="1"/>`}
 // place every object in a jittered grid cell
 const keys=shuffle(Object.keys(OB)),cells=shuffle(Array.from({length:24},(_,i)=>i));
 const items=keys.map((k,i)=>{const c=cells[i],cx=(c%6)*133+66,cy=Math.floor(c/6)*120+70;return {k,x:cx+rnd(-34,34),y:cy+rnd(-30,30),r:rnd(-40,40),s:rnd(1.05,1.4),f:OFILL[Math.floor(Math.random()*OFILL.length)]}});
 return {back,front,items};
}
G.treasure={st:null,timer:0,
 start(){this.stop();const sc=seekScene();this.st={sc,targets:shuffle(sc.items.map(o=>o.k)).slice(0,8),found:{},misses:0,hints:3,hint:null,t0:Date.now(),secs:0,done:false};
  this.timer=setInterval(()=>{const s=this.st;if(!s||s.done)return;s.secs=Math.floor((Date.now()-s.t0)/1000);const el=$('#skT');if(el)el.textContent=this.fmt(s.secs)},1000);this.render()},
 fmt(n){return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')},
 render(){const s=this.st,b=gb();if(!b||!s)return;const li=lang==='fr'?0:1;
  const left=s.targets.filter(k=>!s.found[k]).length;
  if(s.done){const best=store.get('seekBest',0);
   b.innerHTML=`<div class="gend"><h3>${L('Tous les objets sont retrouvés !','You found every object!')}</h3><div class="big">${this.fmt(s.secs)}</div><p class="small">${L('Erreurs','Misses')} : ${s.misses} · ${L('Meilleur temps','Best time')} : ${this.fmt(best)}</p><div class="row" style="margin-top:18px"><button class="btn" data-g="again">${L('Nouvelle image','New picture')}</button></div></div>`;return}
  const objs=s.sc.items.map(o=>`<g class="ob${s.found[o.k]?' found':''}${s.hint===o.k?' hint':''}" data-g="hit" data-o="${o.k}" transform="translate(${o.x.toFixed(0)} ${o.y.toFixed(0)})"><g transform="rotate(${o.r.toFixed(0)}) scale(${o.s.toFixed(2)})"><circle r="26" fill="transparent"/>${OB[o.k][1](o.f)}</g><circle class="rg" r="${(30*o.s).toFixed(0)}"/></g>`).join('');
  b.innerHTML=`<div class="qhead"><span>${L('Temps','Time')} <b id="skT">${this.fmt(s.secs)}</b></span><span>${L('À trouver','To find')} <b>${left}</b>/8</span><span>${L('Erreurs','Misses')} <b>${s.misses}</b></span></div>
  <p class="hint" id="skMsg">${L('Touche dans l’image les objets de ta liste. Attention : les autres objets ne comptent pas !','Tap the objects from your list in the picture. Careful: the other objects don’t count!')}</p>
  <div class="seek"><div class="scene"><svg viewBox="0 0 800 500" role="img" aria-label="${L('Fond marin rempli d’objets','Seabed full of objects')}"><path d="M0 430 Q120 410 260 428 T540 420 T800 432 V500 H0Z" fill="#0b4a5e"/>${s.sc.back}${objs}<g pointer-events="none">${s.sc.front}</g></svg></div>
  <aside><ul class="flist">${s.targets.map(k=>`<li class="${s.found[k]?'ok':''}">${icon(k)}<span>${OB[k][0][li]}</span></li>`).join('')}</ul>
  <div class="row" style="justify-content:flex-start;margin-top:12px"><button class="btn ghost" data-g="hintme"${s.hints?'':' disabled'}>${L('Indice','Hint')} (${s.hints})</button></div></aside></div>`},
 on(a,el){const s=this.st;if(a==='again')return this.start();if(!s||s.done)return;
  if(a==='hintme'&&s.hints>0){const rest=s.targets.filter(k=>!s.found[k]);s.hint=rest[Math.floor(Math.random()*rest.length)];s.hints--;this.render();setTimeout(()=>{if(this.st===s&&s.hint){s.hint=null;const h=sr.querySelector('.ob.hint');if(h)h.classList.remove('hint')}},2600);return}
  if(a!=='hit')return;const k=el.dataset.o;if(s.found[k])return;
  if(s.targets.includes(k)){s.found[k]=1;if(s.hint===k)s.hint=null;
   this.render();
   if(s.targets.every(t=>s.found[t])){s.secs=Math.floor((Date.now()-s.t0)/1000);clearInterval(this.timer);const best=store.get('seekBest',0);if(!best||s.secs<best)store.set('seekBest',s.secs);setTimeout(()=>{if(this.st===s){s.done=true;this.render()}},800)}}
  else{s.misses++;el.classList.remove('miss');void el.getBoundingClientRect();el.classList.add('miss');const m=$('#skMsg');if(m)m.textContent=L(`${OB[k][0][0]} : pas sur ta liste !`,`${OB[k][0][1]}: not on your list!`);const hs=gb().querySelectorAll('.qhead b');if(hs[2])hs[2].textContent=s.misses}},
 stop(){clearInterval(this.timer)}};

/* Bilingual challenge */
const WORDS=[['poisson','fish'],['méduse','jellyfish'],['vague','wave'],['mer','sea'],['bulle','bubble'],['étoile de mer','starfish'],['crabe','crab'],['pieuvre','octopus'],['baleine','whale'],['sable','sand'],['phare','lighthouse'],['bateau','boat'],['trésor','treasure'],['coquillage','shell'],['requin','shark'],['plongeur','diver'],['algue','seaweed'],['tortue','turtle'],['île','island'],['plage','beach']];
G.bilingual={st:null,
 start(){const idx=shuffle(WORDS.map((_,i)=>i)).slice(0,10);this.st={i:0,score:0,streak:0,best:0,picked:null,rounds:idx.map(w=>{const dir=Math.random()<.5?0:1,others=shuffle(WORDS.map((_,i)=>i).filter(i=>i!==w)).slice(0,3);return {w,dir,ord:shuffle([w,...others])}})};this.render()},
 render(){const s=this.st,b=gb();if(!b||!s)return;
  if(s.i>=s.rounds.length){const best=Math.max(store.get('biBest',0),s.score);store.set('biBest',best);
   b.innerHTML=`<div class="gend"><h3>${L('Défi terminé !','Challenge complete!')}</h3><div class="big">${s.score}/10</div><p class="small">${L('Meilleure série','Best streak')} : ${s.best} · ${L('Record','Best score')} : ${best}/10</p><div class="row" style="margin-top:18px"><button class="btn" data-g="again">${L('Rejouer','Play again')}</button></div></div>`;return}
  const r=s.rounds[s.i],src=WORDS[r.w][r.dir],tgt=r.dir===0?1:0;
  b.innerHTML=`<div class="qhead"><span>${s.i+1}/10</span><span>${L('Série','Streak')} <b>${s.streak}</b></span><span>Score <b>${s.score}</b></span></div><div class="qbar"><i style="width:${s.i*10}%"></i></div>
  <p class="small">${r.dir===0?L('Comment dit-on en anglais :','How do you say it in English:'):L('Comment dit-on en français :','How do you say it in French:')}</p>
  <h3 class="qq" style="font-size:clamp(28px,5vw,40px);margin-top:6px">« ${esc(src)} »</h3>
  <div class="opts">${r.ord.map(k=>{let c='';if(s.picked!=null){if(k===r.w)c=' ok';else if(k===s.picked)c=' bad'}return `<button class="opt${c}" data-g="pick" data-k="${k}"${s.picked!=null?' disabled':''}>${esc(WORDS[k][tgt])}</button>`}).join('')}</div>
  ${s.picked!=null?`<p class="fact">${s.picked===r.w?L('Exact ! ','Correct! '):L('Pas tout à fait. ','Not quite. ')}${esc(WORDS[r.w][0])} = ${esc(WORDS[r.w][1])}</p><button class="btn" data-g="next">${L('Suivant','Next')}</button>`:''}`},
 on(a,el){const s=this.st;if(a==='again')return this.start();if(a==='pick'&&s.picked==null){s.picked=+el.dataset.k;const r=s.rounds[s.i];if(s.picked===r.w){s.score++;s.streak++;s.best=Math.max(s.best,s.streak)}else s.streak=0;this.render()}else if(a==='next'){s.i++;s.picked=null;this.render()}}};

/* On your forehead (phone-on-head guessing game) */
const FW={
 sea:[['Requin','Shark'],['Dauphin','Dolphin'],['Baleine','Whale'],['Pieuvre','Octopus'],['Méduse','Jellyfish'],['Tortue de mer','Sea turtle'],['Crabe','Crab'],['Homard','Lobster'],['Hippocampe','Seahorse'],['Phoque','Seal'],['Étoile de mer','Starfish'],['Poisson-clown','Clownfish'],['Manchot','Penguin'],['Mouette','Seagull'],['Orque','Orca'],['Crevette','Shrimp'],['Raie','Stingray'],['Calamar','Squid'],['Otarie','Sea lion'],['Morse','Walrus']],
 travel:[['Passeport','Passport'],['Valise','Suitcase'],['Train','Train'],['Tunnel','Tunnel'],['Billet','Ticket'],['Douane','Customs'],['Carte','Map'],['Appareil photo','Camera'],['Ferry','Ferry'],['Frontière','Border'],['Sac à dos','Backpack'],['Lunettes de soleil','Sunglasses'],['Plage','Beach'],['Boussole','Compass'],['Phare','Lighthouse'],['Hôtel','Hotel'],['Aéroport','Airport'],['Parapluie','Umbrella'],['Pique-nique','Picnic'],['Carte postale','Postcard']],
 culture:[['Tour Eiffel','Eiffel Tower'],['Big Ben','Big Ben'],['Croissant','Croissant'],['Fish and chips','Fish and chips'],['Baguette','Baguette'],['Thé','Tea'],['Londres','London'],['Paris','Paris'],['Fromage','Cheese'],['Bus à impériale','Double-decker bus'],['Château','Castle'],['Football','Football'],['Mont-Saint-Michel','Mont-Saint-Michel'],['Crêpe','Pancake'],['Cabine téléphonique rouge','Red phone box'],['Béret','Beret'],['Escargot','Snail'],['Tower Bridge','Tower Bridge'],['Calais','Calais'],['Douvres','Dover']],
 jobs:[['Pilote','Pilot'],['Médecin','Doctor'],['Pompier','Firefighter'],['Cuisinier','Cook'],['Professeur','Teacher'],['Plongeur','Diver'],['Capitaine','Captain'],['Astronaute','Astronaut'],['Boulanger','Baker'],['Policier','Police officer'],['Vétérinaire','Vet'],['Chanteur','Singer'],['Footballeur','Football player'],['Peintre','Painter'],['Magicien','Magician'],['Dentiste','Dentist'],['Jardinier','Gardener'],['Facteur','Postman'],['Pêcheur','Fisherman'],['Architecte','Architect']]};
const FCAT=()=>({sea:L('Animaux marins','Sea creatures'),travel:L('Voyage','Travel'),culture:L('France et Royaume-Uni','France and the UK'),jobs:L('Métiers','Jobs')});
G.forehead={st:null,ov:null,clock:0,cd:0,armed:false,
 start(){this.stop();const p=this.st;this.st={cat:p?p.cat:'sea',wl:p?p.wl:'fr',time:p?p.time:60,phase:'setup',flip:store.get('tiltFlip',false)};this.render()},
 word(){const s=this.st,w=s.words[s.i%s.words.length];return s.wl==='en'?[w[1],'']:s.wl==='bi'?[w[0],w[1]]:[w[0],'']},
 render(){const s=this.st,b=gb();if(!b||!s)return;
  if(s.phase==='end'){const ok=s.res.filter(r=>r[1]).length,best=Math.max(store.get('fhBest',0),ok);store.set('fhBest',best);
   b.innerHTML=`<div class="gend"><h3>${L('Mots trouvés','Words guessed')}</h3><div class="big">${ok}</div><p class="small">${L('Record','Best')} : ${best} · ${FCAT()[s.cat]}</p></div>
   <ul class="mlist">${s.res.map(r=>`<li class="${r[1]?'':'dead'}"><span>${esc(r[0])}</span><span>${r[1]?'✓':'—'}</span></li>`).join('')}</ul>
   <div class="row"><button class="btn" data-g="go">${L('Joueur suivant','Next player')}</button><button class="btn ghost" data-g="setup">${L('Changer les réglages','Change settings')}</button></div>`;return}
  const pick=(g,v,lab)=>`<button class="pk${s[g]===v?' sel':''}" data-g="set" data-k="${g}" data-v="${v}">${lab}</button>`;
  b.innerHTML=`<p class="small">${L('Un joueur pose le téléphone sur son front, écran tourné vers les autres. Les autres lui font deviner le mot… sans jamais le dire !','One player holds the phone on their forehead, screen facing the others. Everyone else gets them to guess the word… without ever saying it!')}</p>
  <h4 class="lab">${L('Catégorie','Category')}</h4><div class="picks">${Object.entries(FCAT()).map(([k,v])=>pick('cat',k,v)).join('')}</div>
  <h4 class="lab">${L('Langue du mot','Word language')}</h4><div class="picks">${pick('wl','fr','Français')}${pick('wl','en','English')}${pick('wl','bi',L('Défi bilingue','Bilingual challenge'))}</div>
  ${s.wl==='bi'?`<p class="small" style="margin:-8px 0 16px">${L('Le mot s’affiche dans les deux langues : donnez les indices en anglais, le devineur répond en français.','The word shows in both languages: give the clues in English, the guesser answers in French.')}</p>`:''}
  <h4 class="lab">${L('Durée','Time')}</h4><div class="picks">${pick('time',60,'60 s')}${pick('time',90,'90 s')}</div>
  <ul class="how"><li><b>${L('Trouvé','Got it')}</b> : ${L('penche le téléphone vers le bas, ou touche la droite de l’écran.','tilt the phone down, or tap the right side of the screen.')}</li><li><b>${L('Passer','Pass')}</b> : ${L('penche-le vers le haut, ou touche la gauche.','tilt it up, or tap the left side.')}</li></ul>
  <div class="row" style="justify-content:flex-start"><button class="btn" data-g="go">${L('C’est parti !','Let’s go!')}</button><button class="sw" data-g="flip" aria-pressed="${s.flip}"><i></i>${L('Inverser l’inclinaison','Reverse the tilt')}</button></div>`},
 motion(e){const s=this.st,a=e.accelerationIncludingGravity;if(!s||s.phase!=='play'||!a||a.z==null)return;const z=a.z*(s.flip?-1:1);
  if(this.armed){if(z<-6.5)this.mark(true);else if(z>6.5)this.mark(false)}else if(Math.abs(z)<3)this.armed=true},
 begin(){const s=this.st;this.stop();Object.assign(s,{words:shuffle(FW[s.cat]),i:0,res:[],left:s.time,phase:'count',lock:false});this.armed=false;
  this.onM=this.onM||(e=>this.motion(e));
  try{if(typeof DeviceMotionEvent!=='undefined'&&typeof DeviceMotionEvent.requestPermission==='function')DeviceMotionEvent.requestPermission().then(r=>{if(r==='granted')addEventListener('devicemotion',this.onM)}).catch(()=>{});else addEventListener('devicemotion',this.onM)}catch(e){}
  const ov=document.createElement('div');ov.className='fh';root.appendChild(ov);this.ov=ov;
  ov.addEventListener('pointerdown',e=>{const t=e.target.closest('[data-g]');if(!t||e.pointerType==='mouse')return;e.preventDefault();this.tapAt=Date.now();this.on(t.dataset.g,t)});
  ov.addEventListener('click',e=>{if(Date.now()-(this.tapAt||0)<600){e.stopPropagation();e.preventDefault()}},true);
  try{ov.requestFullscreen&&ov.requestFullscreen().then(()=>screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape').catch(()=>{})).catch(()=>{})}catch(e){}
  let n=3;const tick=()=>{if(!this.ov)return;ov.innerHTML=`<div class="fr"><button class="fx" data-g="quit" aria-label="${L('Arrêter','Stop')}">${ICON.close}</button><div class="fword"><div class="cd">${n}</div><p class="w2">${L('Pose le téléphone sur ton front, à l’horizontale !','Hold the phone sideways on your forehead!')}</p></div></div>`;
   if(n--===0){s.phase='play';this.draw();this.clock=setInterval(()=>{s.left--;const t=this.ov&&this.ov.querySelector('.tm');if(t)t.textContent=s.left;if(s.left<=0)this.finish()},1000)}else this.cd=setTimeout(tick,1000)};tick()},
 draw(){const s=this.st,ov=this.ov;if(!ov)return;const [w,w2]=this.word();ov.className='fh';
  ov.innerHTML=`<div class="fr"><div class="fword"><div class="w">${esc(w)}</div>${w2?`<div class="w2">${esc(w2)}</div>`:''}</div>
  <button class="zone zl" data-g="pass">← ${L('Passer','Pass')}</button><button class="zone zr" data-g="ok">${L('Trouvé','Got it')} →</button>
  <div class="tm">${s.left}</div><div class="sc">✓ ${s.res.filter(r=>r[1]).length}</div><button class="fx" data-g="quit" aria-label="${L('Arrêter','Stop')}">${ICON.close}</button></div>`},
 mark(ok){const s=this.st;if(s.phase!=='play'||s.lock||!this.ov)return;s.lock=true;this.armed=false;
  s.res.push([this.word().filter(Boolean).join(' / '),ok]);try{navigator.vibrate&&navigator.vibrate(ok?60:[30,40,30])}catch(e){}
  this.ov.classList.add(ok?'ok':'pass');const w=this.ov.querySelector('.w');if(w)w.textContent=ok?L('Trouvé !','Got it!'):L('Passé','Passed');const w2=this.ov.querySelector('.w2');if(w2)w2.remove();
  setTimeout(()=>{if(s.phase!=='play')return;s.i++;s.lock=false;this.draw()},650)},
 finish(){const s=this.st;s.phase='end';this.stop();this.render()},
 on(a,el){const s=this.st;
  if(a==='set'){s[el.dataset.k]=el.dataset.k==='time'?+el.dataset.v:el.dataset.v;this.render()}
  else if(a==='flip'){s.flip=!s.flip;store.set('tiltFlip',s.flip);this.render()}
  else if(a==='go')this.begin();
  else if(a==='ok'||a==='pass')this.mark(a==='ok');
  else if(a==='quit'||a==='setup'){this.stop();s.phase='setup';this.render()}},
 stop(){clearInterval(this.clock);clearTimeout(this.cd);try{removeEventListener('devicemotion',this.onM)}catch(e){}
  if(this.ov){this.ov.remove();this.ov=null}try{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})}catch(e){}}};

/* Who among us? */
const WQ=[['va s’endormir en premier pendant le voyage ?','will fall asleep first during the trip?'],['oublierait son passeport ?','would forget their passport?'],['mangerait tous les croissants en cachette ?','would secretly eat all the croissants?'],['parlerait aux poissons ?','would talk to the fish?'],['chanterait le plus fort dans le train ?','would sing the loudest on the train?'],['se perdrait à Londres ?','would get lost in London?'],['deviendrait capitaine de bateau ?','would become a ship captain?'],['fait la meilleure grimace ?','makes the best funny face?'],['rirait au pire moment ?','would laugh at the worst moment?'],['deviendra le plus célèbre ?','will become the most famous?'],['oserait nager avec les requins ?','would dare to swim with sharks?'],['prendrait 100 photos pendant le trajet ?','would take 100 photos during the trip?'],['raconte les meilleures blagues ?','tells the best jokes?'],['ferait le meilleur espion ?','would make the best spy?'],['gagnerait un concours de danse ?','would win a dance contest?'],['adopterait un phoque ?','would adopt a seal?'],['met le plus de temps à faire sa valise ?','takes the longest to pack?'],['parlerait anglais avec l’accent parfait ?','would speak English with a perfect accent?'],['mangerait des escargots sans hésiter ?','would eat snails without hesitating?'],['organiserait les meilleures vacances ?','would plan the best holiday?'],['trouverait un trésor au fond de la mer ?','would find a treasure at the bottom of the sea?'],['pleure devant les dessins animés ?','cries at cartoons?'],['se réveille le plus tôt ?','wakes up the earliest?'],['serait le meilleur prof ?','would be the best teacher?'],['survivrait sur une île déserte ?','would survive on a desert island?'],['a le rire le plus contagieux ?','has the most contagious laugh?'],['demanderait « on arrive bientôt ? » toutes les 5 minutes ?','would ask “are we there yet?” every 5 minutes?'],['deviendrait ami avec le contrôleur ?','would make friends with the ticket inspector?'],['goûterait l’eau de mer ?','would taste the sea water?'],['dormirait volontiers dans un sous-marin ?','would happily sleep in a submarine?']];
G.whous={st:null,
 start(){const names=store.get('players',[]);this.st={n:Math.max(3,Math.min(12,names.length||4)),names:names.slice(),rounds:10,phase:'setup'};this.render()},
 nm(i){const s=this.st;return (s.names[i]||'').trim()||`${L('Joueur','Player')} ${i+1}`},
 render(){const s=this.st,b=gb();if(!b||!s)return;const li=lang==='fr'?0:1;
  if(s.phase==='setup'){b.innerHTML=`<div class="mf"><p class="small">${L('Une question s’affiche. Tout le monde compte jusqu’à 3 et pointe du doigt la personne qui correspond le mieux. Celle qui reçoit le plus de doigts gagne la manche… et un titre !','A question appears. Everyone counts to 3 and points at whoever fits best. The person with the most fingers wins the round… and a title!')}</p>
   <div style="margin:16px 0 4px" class="stepper"><button data-g="minus" aria-label="${L('Moins de joueurs','Fewer players')}">−</button><b>${s.n}</b>${L('joueurs','players')}<button data-g="plus" aria-label="${L('Plus de joueurs','More players')}">+</button></div>
   <div class="names">${Array.from({length:s.n},(_,i)=>`<input data-wi="${i}" maxlength="18" value="${esc(s.names[i]||'')}" placeholder="${L('Joueur','Player')} ${i+1}" aria-label="${L('Nom du joueur','Player name')} ${i+1}">`).join('')}</div>
   <h4 class="lab">${L('Nombre de questions','Number of questions')}</h4><div class="picks">${[10,15,20].map(v=>`<button class="pk${s.rounds===v?' sel':''}" data-g="rounds" data-v="${v}">${v}</button>`).join('')}</div>
   <button class="btn" data-g="go">${L('Commencer','Start')}</button></div>`;return}
  if(s.phase==='end'){const order=Array.from({length:s.n},(_,i)=>i).sort((a,c)=>s.wins[c].length-s.wins[a].length);const top=s.wins[order[0]].length;
   b.innerHTML=`<div class="gend"><p class="small">${L('Fin de la partie','Game over')}</p><h3>${top?order.filter(i=>s.wins[i].length===top).map(i=>esc(this.nm(i))).join(' & '):L('Égalité générale !','Everyone tied!')}</h3><p class="small" style="margin:6px 0 0">${top?L('Champion de la Traversée','Champion of the Crossing'):''}</p></div>
   <ul class="mlist wl">${order.map(i=>`<li><span><b>${esc(this.nm(i))}</b>${s.wins[i].length?`<small>${L('Qui de nous','Who among us')} ${WQ[s.wins[i][0]][li]}</small>`:''}</span><span>${s.wins[i].length}</span></li>`).join('')}</ul>
   <div class="row"><button class="btn" data-g="go">${L('Nouvelles questions','New questions')}</button><button class="btn ghost" data-g="setup">${L('Changer les joueurs','Change players')}</button></div>`;return}
  const q=WQ[s.qs[s.i]];
  b.innerHTML=`<div class="qhead"><span>Question ${s.i+1}/${s.qs.length}</span></div><div class="qbar"><i style="width:${s.i/s.qs.length*100}%"></i></div>
  <div class="wq"><span>${L('Qui de nous…','Who among us…')}</span><h3>${q[li]}</h3></div>
  <p class="small">${L('1, 2, 3… tout le monde pointe ! Qui a reçu le plus de doigts ?','1, 2, 3… everybody point! Who got the most fingers?')}</p>
  <div class="picks">${Array.from({length:s.n},(_,i)=>`<button class="pk" data-g="who" data-i="${i}">${esc(this.nm(i))}</button>`).join('')}</div>
  <button class="btn ghost" data-g="who" data-i="-1">${L('Égalité, on passe','A tie, skip it')}</button>`},
 on(a,el){const s=this.st;
  if(a==='plus'&&s.n<12){s.n++;this.render()}else if(a==='minus'&&s.n>3){s.n--;this.render()}
  else if(a==='rounds'){s.rounds=+el.dataset.v;this.render()}
  else if(a==='setup'){s.phase='setup';this.render()}
  else if(a==='go'){store.set('players',s.names.slice(0,s.n));Object.assign(s,{phase:'play',i:0,qs:shuffle(WQ.map((_,i)=>i)).slice(0,s.rounds),wins:Array.from({length:s.n},()=>[])});this.render()}
  else if(a==='who'){const i=+el.dataset.i;if(i>=0)s.wins[i].push(s.qs[s.i]);s.i++;if(s.i>=s.qs.length)s.phase='end';this.render()}}};

/* Mafia */
const RI={
 mafia:{c:'#0b2a4a',dark:1,svg:`<svg viewBox="0 0 64 64" fill="none" stroke="#c3d0ff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="M6 46c10-4 20-4 28 0s18 4 24 0"/><path d="M20 44L34 12l8 32"/></svg>`,n:()=>L('Requin mafieux','Mafia shark'),d:()=>L('Chaque nuit, avec ton équipe, choisis en secret un joueur à éliminer. Le jour, fais semblant d’être innocent.','Each night, with your team, secretly pick a player to eliminate. By day, act innocent.')},
 doctor:{c:'#5ef2c6',svg:`<svg viewBox="0 0 64 64"><rect x="26" y="10" width="12" height="44" rx="3" fill="#04294a"/><rect x="10" y="26" width="44" height="12" rx="3" fill="#04294a"/></svg>`,n:()=>L('Médecin','Doctor'),d:()=>L('Chaque nuit, choisis une personne à protéger (toi compris).','Each night, choose one person to protect (yourself included).')},
 detective:{c:'#22d3d0',svg:`<svg viewBox="0 0 64 64" fill="none" stroke="#04294a" stroke-width="5" stroke-linecap="round"><circle cx="27" cy="27" r="15"/><path d="M38 38l14 14"/></svg>`,n:()=>L('Détective','Detective'),d:()=>L('Chaque nuit, enquête sur un joueur pour savoir s’il fait partie de la Mafia.','Each night, investigate one player to learn whether they are Mafia.')},
 citizen:{c:'#d8fbf5',svg:`<svg viewBox="0 0 64 64" fill="none" stroke="#04294a" stroke-width="4" stroke-linejoin="round"><rect x="10" y="20" width="44" height="22" rx="11"/><path d="M32 20v22"/><path d="M50 14v12" stroke-linecap="round"/></svg>`,n:()=>L('Plongeur','Diver'),d:()=>L('Pas de pouvoir spécial, mais ton vote compte : démasque les requins !','No special power, but your vote counts: unmask the sharks!')}};
const comp=n=>({m:n>=9?3:n>=6?2:1,doc:n>=4?1:0,det:n>=5?1:0});
G.mafia={st:null,
 start(){const p=this.st,saved=store.get('players',[]);this.st={n:p?p.n:Math.max(4,Math.min(12,saved.length||6)),names:p?p.names:saved.slice(),phase:'setup'};this.render()},
 deal(){const s=this.st,c=comp(s.n);let roles=[...Array(c.m).fill('mafia'),...Array(c.doc).fill('doctor'),...Array(c.det).fill('detective')];while(roles.length<s.n)roles.push('citizen');roles=shuffle(roles);
  s.players=roles.map((r,i)=>({name:(s.names[i]||'').trim()||`${L('Joueur','Player')} ${i+1}`,role:r,alive:true}));Object.assign(s,{i:0,phase:'pass',round:1,sel:null,kill:null,save:null,check:null,endNote:null});this.render()},
 alive(f){return this.st.players.map((p,i)=>({...p,i})).filter(p=>p.alive&&(!f||f(p)))},
 win(){const a=this.alive(),m=a.filter(p=>p.role==='mafia').length;if(m===0)return 'town';if(m>=a.length-m)return 'mafia';return null},
 picks(list){const s=this.st;return `<div class="picks">${list.map(p=>`<button class="pk${s.sel===p.i?' sel':''}" data-g="sel" data-i="${p.i}">${esc(p.name)}</button>`).join('')}</div>`},
 next(after){const s=this.st;s.sel=null;const has=r=>this.alive(p=>p.role===r).length>0;
  const order=['mafia','doctor','detective'];let k=order.indexOf(after)+1;while(k<order.length&&!has(order[k]))k++;
  if(k<order.length){s.phase=order[k]+'Intro'}else this.dawn();this.render()},
 dawn(){const s=this.st;const v=s.kill!==s.save?s.kill:null;if(v!=null)s.players[v].alive=false;s.victim=v;s.endNote=v!=null?['n',v]:null;s.phase=this.win()?'end':'morning'},
 render(){const s=this.st,b=gb();if(!b||!s)return;const P=s.players;
  const rc=r=>`<div class="rolecard${RI[r].dark?' dark':''}" style="--rc:${RI[r].c}">${RI[r].svg}<h4>${RI[r].n()}</h4><p>${RI[r].d()}</p></div>`;
  const ph=s.phase;let h='';
  if(ph==='setup'){const c=comp(s.n);
   h=`<div class="mf"><p class="small">${L('Un seul appareil qu’on se passe de main en main. Il faut un meneur ? Non : l’écran guide tout le monde.','One device passed from hand to hand. Need a game master? No: the screen guides everyone.')}</p>
   <div style="margin:16px 0 4px" class="stepper"><button data-g="minus" aria-label="${L('Moins de joueurs','Fewer players')}">−</button><b>${s.n}</b>${L('joueurs','players')}<button data-g="plus" aria-label="${L('Plus de joueurs','More players')}">+</button></div>
   <div class="names">${Array.from({length:s.n},(_,i)=>`<input data-ni="${i}" maxlength="18" value="${esc(s.names[i]||'')}" placeholder="${L('Joueur','Player')} ${i+1}" aria-label="${L('Nom du joueur','Player name')} ${i+1}">`).join('')}</div>
   <p class="small">${L('Rôles','Roles')} : ${c.m} ${RI.mafia.n()}${c.m>1?'s':''}${c.doc?' · 1 '+RI.doctor.n():''}${c.det?' · 1 '+RI.detective.n():''} · ${s.n-c.m-c.doc-c.det} ${RI.citizen.n()}${s.n-c.m-c.doc-c.det>1?'s':''}</p>
   <details><summary>${L('Règles du jeu','How to play')}</summary><ol>
   <li>${L('Chacun découvre son rôle en secret, puis passe l’appareil.','Everyone sees their role in secret, then passes the device.')}</li>
   <li>${L('La nuit, tout le monde ferme les yeux : la Mafia élimine, le Médecin protège, le Détective enquête.','At night everyone closes their eyes: the Mafia eliminates, the Doctor protects, the Detective investigates.')}</li>
   <li>${L('Le jour, tout le monde discute puis vote pour éliminer un suspect.','By day, everyone discusses and votes to eliminate a suspect.')}</li>
   <li>${L('Les plongeurs gagnent quand tous les requins sont éliminés. La Mafia gagne quand elle est aussi nombreuse que les autres.','The divers win when every shark is gone. The Mafia wins once it equals the rest in number.')}</li></ol></details>
   <button class="btn" data-g="deal">${L('Distribuer les rôles','Deal the roles')}</button></div>`}
  else if(ph==='pass')h=`<div class="center"><p class="small">${L('Passe l’appareil à','Pass the device to')}</p><h3 class="pname">${esc(P[s.i].name)}</h3><button class="btn" data-g="see">${L('Voir mon rôle en secret','See my role in secret')}</button></div>`;
  else if(ph==='role'){const me=P[s.i];let mates='';if(me.role==='mafia'){const o=P.filter((p,j)=>p.role==='mafia'&&j!==s.i).map(p=>esc(p.name));if(o.length)mates=`<p class="small" style="margin-bottom:16px">${L('Tes complices','Your partners')} : ${o.join(', ')}</p>`}
   h=`<div class="center"><p class="small">${esc(me.name)}, ${L('tu es…','you are…')}</p>${rc(me.role)}${mates}<button class="btn" data-g="hide">${s.i<P.length-1?L('Cacher et passer','Hide and pass on'):L('Cacher et commencer la nuit','Hide and start the night')}</button></div>`}
  else if(ph.endsWith('Intro')){const r=ph.replace('Intro','');const first=r==='mafia';
   h=`<div class="center"><p class="small">${first?L(`Nuit ${s.round}`,`Night ${s.round}`):''}</p><h3 class="pname">${first?L('Tout le monde ferme les yeux…','Everyone close your eyes…'):L('On se rendort…','Back to sleep…')}</h3><p style="margin:0 0 20px">${L('Passe l’appareil','Pass the device to the')} ${r==='mafia'?L('à la Mafia','Mafia'):r==='doctor'?L('au Médecin','Doctor'):L('au Détective','Detective')}.</p><button class="btn" data-g="wake" data-r="${r}">${r==='mafia'?L('Nous sommes la Mafia','We are the Mafia'):r==='doctor'?L('Je suis le Médecin','I am the Doctor'):L('Je suis le Détective','I am the Detective')}</button></div>`}
  else if(ph==='mafia')h=`<h3 class="qq">${L('Mafia, qui éliminez-vous cette nuit ?','Mafia, who do you eliminate tonight?')}</h3>${this.picks(this.alive(p=>p.role!=='mafia'))}<button class="btn" data-g="ok" data-r="mafia"${s.sel==null?' disabled':''}>${L('Confirmer','Confirm')}</button>`;
  else if(ph==='doctor')h=`<h3 class="qq">${L('Médecin, qui protèges-tu ?','Doctor, who do you protect?')}</h3>${this.picks(this.alive())}<button class="btn" data-g="ok" data-r="doctor"${s.sel==null?' disabled':''}>${L('Confirmer','Confirm')}</button>`;
  else if(ph==='detective')h=`<h3 class="qq">${L('Détective, sur qui enquêtes-tu ?','Detective, who do you investigate?')}</h3>${this.picks(this.alive(p=>p.role!=='detective'))}<button class="btn" data-g="ok" data-r="detective"${s.sel==null?' disabled':''}>${L('Enquêter','Investigate')}</button>`;
  else if(ph==='detResult'){const p=P[s.check],m=p.role==='mafia';h=`<div class="center"><p class="small">${L('Résultat de l’enquête','Investigation result')}</p><h3 class="pname">${esc(p.name)}</h3><p style="font-size:20px;font-weight:700;color:${m?'#f2789a':'#5ef2c6'};margin:0 0 22px">${m?L('fait partie de la Mafia !','is in the Mafia!'):L('n’est pas de la Mafia.','is not in the Mafia.')}</p><button class="btn" data-g="ok" data-r="detDone">${L('Garder le secret et finir la nuit','Keep it secret and end the night')}</button></div>`}
  else if(ph==='morning')h=`<div class="center"><p class="small">${L('Le jour se lève. Tout le monde se réveille !','Day breaks. Everyone wake up!')}</p><h3 class="pname">${s.victim!=null?L(`${esc(P[s.victim].name)} a été emporté par les requins.`,`${esc(P[s.victim].name)} was taken by the sharks.`):L('Personne n’a disparu cette nuit !','Nobody vanished tonight!')}</h3><p style="margin:0 0 22px" class="small">${s.victim!=null?'':L('Le Médecin a sauvé quelqu’un… ou la Mafia a raté son coup.','The Doctor saved someone… or the Mafia missed.')}</p><button class="btn" data-g="toVote">${L('Discuter et voter','Discuss and vote')}</button></div>`;
  else if(ph==='vote')h=`<h3 class="qq">${L('Discutez, puis votez : qui est un requin ?','Discuss, then vote: who is a shark?')}</h3>${this.picks(this.alive())}<div class="row" style="justify-content:flex-start"><button class="btn" data-g="ok" data-r="vote"${s.sel==null?' disabled':''}>${L('Éliminer','Eliminate')}</button><button class="btn ghost" data-g="ok" data-r="skip">${L('Personne aujourd’hui','Nobody today')}</button></div>`;
  else if(ph==='voteResult'){const v=s.voted;h=`<div class="center"><h3 class="pname">${v==null?L('Personne n’est éliminé.','Nobody is eliminated.'):L(`${esc(P[v].name)} quitte la partie.`,`${esc(P[v].name)} leaves the game.`)}</h3>${v!=null?`<p class="small" style="margin-bottom:10px">${L('C’était…','They were…')}</p>${rc(P[v].role)}`:''}<button class="btn" data-g="nextNight">${L('Nuit suivante','Next night')}</button></div>`}
  else if(ph==='end'){const w=this.win();h=`<div class="center"><p class="small">${L('Fin de la partie','Game over')}</p><h3 class="pname">${w==='town'?L('Les plongeurs gagnent !','The divers win!'):L('La Mafia gagne !','The Mafia wins!')}</h3>${s.endNote!=null?`<p class="small">${s.endNote[0]==='n'?L(`${esc(P[s.endNote[1]].name)} a été emporté cette nuit.`,`${esc(P[s.endNote[1]].name)} was taken last night.`):L(`${esc(P[s.endNote[1]].name)} a été éliminé par le vote.`,`${esc(P[s.endNote[1]].name)} was voted out.`)}</p>`:''}
   <ul class="mlist">${P.map(p=>`<li class="${p.alive?'':'dead'}"><span>${esc(p.name)}</span><span>${RI[p.role].n()}</span></li>`).join('')}</ul>
   <div class="row"><button class="btn" data-g="deal">${L('Rejouer avec les mêmes joueurs','Replay with the same players')}</button><button class="btn ghost" data-g="setup">${L('Nouvelle partie','New game')}</button></div></div>`}
  b.innerHTML=h},
 on(a,el){const s=this.st;
  if(a==='plus'&&s.n<12){s.n++;this.render()}else if(a==='minus'&&s.n>4){s.n--;this.render()}
  else if(a==='deal')this.deal();
  else if(a==='setup'){s.phase='setup';this.render()}
  else if(a==='see'){s.phase='role';this.render()}
  else if(a==='hide'){s.i++;s.phase=s.i<s.players.length?'pass':'mafiaIntro';this.render()}
  else if(a==='wake'){s.phase=el.dataset.r;s.sel=null;this.render()}
  else if(a==='sel'){s.sel=+el.dataset.i;this.render()}
  else if(a==='ok'){const r=el.dataset.r;
   if(r==='mafia'){s.kill=s.sel;s.save=null;this.next('mafia')}
   else if(r==='doctor'){s.save=s.sel;this.next('doctor')}
   else if(r==='detective'){s.check=s.sel;s.sel=null;s.phase='detResult';this.render()}
   else if(r==='detDone'){this.next('detective')}
   else if(r==='vote'||r==='skip'){s.voted=r==='vote'?s.sel:null;s.sel=null;if(s.voted!=null)s.players[s.voted].alive=false;s.endNote=s.voted!=null?['v',s.voted]:null;s.phase=this.win()?'end':'voteResult';this.render()}}
  else if(a==='toVote'){s.sel=null;s.phase='vote';this.render()}
  else if(a==='nextNight'){s.round++;s.kill=s.save=null;s.phase='mafiaIntro';this.render()}}};

/* ---------- events ---------- */
sr.addEventListener('click',e=>{
 const a=e.target.closest('[data-act]');
 if(a){const act=a.dataset.act;
  if(act==='go')startJourney();
  else if(act==='pause'||(act==='dplay'&&J.running)){J.paused=!J.paused;J.stage=-1;apply(performance.now());renderDock()}
  else if(act==='dplay'){startJourney();renderDock()}
  else if(act==='compact')toCompact();
  else if(act==='immersive')openImmersive();
  else if(act==='dGames')openGamesAny();
  else if(act==='sim'){simOff=!simOff;onNet()}
  else if(act==='close')close();
  else if(act==='toGames')show('games');
  else if(act==='toHome')show('home');
  else if(act==='game')openGame(a.dataset.id);
  else if(act==='gback'){stopGame();curGame=null;renderGames()}
  else if(act==='lang'&&a.dataset.l!==lang)swapLang(a.dataset.l);
  return}
 const gg=e.target.closest('[data-g]');
 if(gg&&curGame)G[curGame].on(gg.dataset.g,gg);
});
sr.addEventListener('input',e=>{const d=e.target.dataset||{};
 if(d.ni!=null&&G.mafia.st){G.mafia.st.names[+d.ni]=e.target.value;store.set('players',G.mafia.st.names.slice(0,G.mafia.st.n))}
 if(d.wi!=null&&G.whous.st){G.whous.st.names[+d.wi]=e.target.value;store.set('players',G.whous.st.names.slice(0,G.whous.st.n))}});
world.parentElement.addEventListener('pointermove',e=>{if(reduce||e.pointerType!=='mouse')return;root.style.setProperty('--mx',(e.clientX/innerWidth*2-1).toFixed(3));root.style.setProperty('--my',(e.clientY/innerHeight*2-1).toFixed(3))});
document.addEventListener('keydown',e=>{if(mode!=='immersive'||e.key!=='Escape')return;if(curGame){stopGame();curGame=null;renderGames()}else if(view==='games')show('home');else close()});

/* ---------- modes: closed / immersive / compact ---------- */
function mount(){
 if(!gpsOn()&&'geolocation' in navigator){if(matchMedia('(pointer:coarse)').matches)gpsStart();else if(navigator.permissions){try{navigator.permissions.query({name:'geolocation'}).then(p=>{if(p.state==='granted')gpsStart()}).catch(()=>{})}catch(e){}}}
 isOpen=true;lh.style.display='none';host.style.display='block';
 if(!J.running)lang=J.p<50?'fr':'en';J.side=null;
}
function openImmersive(){
 if(mode==='immersive')return;const prev=mode;mode='immersive';
 if(prev==='closed')mount();
 root.classList.remove('compact');renderAll();if(!famShown){famShown=true;fam.classList.add('show')}
 root.classList.add('on');void root.offsetWidth;root.classList.add('up');
 setTimeout(()=>{if(mode!=='immersive')return;root.classList.add('open');$('[data-act="go"]')?.focus({preventScroll:true})},reduce?400:(prev==='compact'?1500:2300));
}
function toCompact(){
 if(mode==='compact')return;const prev=mode;mode='compact';
 if(prev==='closed')mount();
 stopGame();renderAll();
 root.classList.add('on','compact');root.classList.remove('open');
 setTimeout(()=>{if(mode==='compact')root.classList.remove('up')},reduce?100:650);
 emit('mode',{mode:'compact'});
}
function openGamesAny(){openImmersive();setTimeout(()=>show('games'),view==='games'?0:(mode==='immersive'&&root.classList.contains('open')?0:1600))}
function close(){
 if(mode==='closed')return;const prev=mode;mode='closed';isOpen=false;
 if(J.running){J.running=false;J.p=J.dir>0?0:100;J.stage=-1}
 lang=J.p>=100?'en':'fr';J.paused=false;stopGame();root.classList.remove('shake','open','compact');
 hostLang('orig');$('#notes').innerHTML='';
 setTimeout(()=>root.classList.remove('up'),reduce?200:650);
 setTimeout(()=>{if(mode!=='closed')return;root.classList.remove('on');host.style.display='none';lh.style.display='';if(view!=='home'){vGames.hidden=true;vHome.hidden=false;view='home';curGame=null}},reduce?800:(prev==='compact'?800:3350));
 emit('mode',{mode:'closed'});
}
const open=openImmersive;
window.UnderwaterLayer={open,openCompact:toCompact,close,isOpen:()=>mode!=='closed',mode:()=>mode,start:kind=>{if(mode==='closed')toCompact();startJourney(kind)},
 /* demo helpers: simulate the GPS without travelling */
 simulateGps:(lat,lon)=>{gpsStop();GPS.sim=true;clearInterval(GPS.timer);GPS.timer=setInterval(gpsWatchdog,4000);gpsFix({lat,lon});renderHero()},
 simulateGpsLoss:()=>{GPS.last=Date.now()-LOST_MS-1;gpsWatchdog()}};
})();
