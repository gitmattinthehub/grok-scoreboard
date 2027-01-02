'use strict';
// LK-SPLIT v2.12.0: js/ui/hud-card.js (hud-livefx, card)

// === hud-livefx ===
var HS_PATH={nfl:'nfl',nba:'nba',nhl:'nhl',cfb:'college-football'};
function rtHex(c){return /^#[0-9a-f]{6}$/i.test(c||'')?c:'#475569'}
function rtA(c,a){const n=parseInt(rtHex(c).slice(1),16);return 'rgba('+((n>>16)&255)+','+((n>>8)&255)+','+(n&255)+','+a+')'}
function rtIni(s){return String(s||'').replace(/[^A-Za-z\u00C0-\u024F .'-]/g,'').split(/\s+/).filter(Boolean).map(w=>w[0]).slice(0,2).join('').toUpperCase()||'?'}
function rtImgFail(img,cls){const s=document.createElement('span');s.className=cls;s.textContent=img.dataset.ini||'?';s.setAttribute('aria-label',img.alt||'');img.replaceWith(s);}
var RT_REG={nfl:[4,900,'Q'],cfb:[4,900,'Q'],nba:[4,720,'Q'],nhl:[3,1200,'P'],mlb:[9,0,'I']};
function rtClockSecs(c){const s=String(c||'');if(/^\d+:\d+(\.\d+)?$/.test(s)){const[a,b]=s.split(':');return +a*60+parseFloat(b)}const n=parseFloat(s);return Number.isFinite(n)?n:null}
function rtElapsed(g,sp){
  const sk=sp||g._laSport||sport;
  const r=RT_REG[sk]; if(!r||g.state!=='in') return null;
  if(sk==='mlb'){
    const p=+g.period||0; if(!p) return null;
    const bot=/bot/i.test(g.detail||'');
    const mid=/mid/i.test(g.detail||'');
    const end=/end/i.test(g.detail||'');
    const frac=end?1:bot?0.75:mid?0.5:0.25;
    return Math.max(2,Math.min(100,((Math.min(p,9)-1)+frac)/9*100));
  }
  if(/half/i.test(g.detail||'')) return 50;
  const p=+g.period||0; if(!p) return null;
  if(p>r[0]) return 100;
  const s=rtClockSecs(g.clock); if(s==null) return null;
  if(/end/i.test(g.detail||'')) return Math.min(100,p/r[0]*100);
  return Math.max(0,Math.min(100,((p-1)*r[1]+(r[1]-s))/(r[0]*r[1])*100));
}
function oddsBarColor(c){
  let h=String(c||'').trim();
  if(/^#?[0-9a-f]{3}$/i.test(h)){ const raw=h.replace('#',''); h='#'+raw[0]+raw[0]+raw[1]+raw[1]+raw[2]+raw[2]; }
  else if(/^[0-9a-f]{6}$/i.test(h)) h='#'+h;
  if(!/^#[0-9a-f]{6}$/i.test(h)) return {hex:'#cbd5e1',H:215,S:0.06,L:0.8,rgb:[203,213,225]};
  let r=parseInt(h.slice(1,3),16)/255,g=parseInt(h.slice(3,5),16)/255,b=parseInt(h.slice(5,7),16)/255;
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn; let L=(mx+mn)/2, S=d===0?0:d/(1-Math.abs(2*L-1)), H=0;
  if(d){H=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;H=(H*60+360)%360;}
  if(S<0.12){S=0.06;H=215;L=Math.max(L,0.78);} else {S=Math.max(S,0.62);L=Math.max(L,0.56);}
  L=Math.min(L,0.8);
  const C=(1-Math.abs(2*L-1))*S,X=C*(1-Math.abs((H/60)%2-1)),m=L-C/2;let q;
  if(H<60)q=[C,X,0];else if(H<120)q=[X,C,0];else if(H<180)q=[0,C,X];else if(H<240)q=[0,X,C];else if(H<300)q=[X,0,C];else q=[C,0,X];
  const out=q.map(v=>Math.round((v+m)*255));
  return {hex:'#'+out.map(v=>v.toString(16).padStart(2,'0')).join(''),H,S,L,rgb:out};
}
function wpBarColors(A,H){
  const a=oddsBarColor(A.color); let b=oddsBarColor(H.color);
  const dist=(x,y)=>Math.hypot(x.rgb[0]-y.rgb[0],x.rgb[1]-y.rgb[1],x.rgb[2]-y.rgb[2]);
  const hueD=(x,y)=>{const d=Math.abs(x.H-y.H)%360;return Math.min(d,360-d)};
  const close=(x,y)=>(x.S>=0.12&&y.S>=0.12&&hueD(x,y)<40)||dist(x,y)<90;
  if(close(a,b)){
    const cands=[H.alt,A.alt].filter(Boolean).map(oddsBarColor);
    const pick=cands.find(c=>!close(a,c)&&dist(a,c)>=90);
    if(pick&&H.alt&&pick===cands[0]) b=pick;
    else { const nl=b.L>0.66?Math.max(0.42,b.L-0.24):Math.min(0.8,b.L+0.24); b=oddsBarColor(hslHex((b.H+ (b.S<0.12?0:0))%360, b.S, nl)); if(close(a,b)) b=oddsBarColor(hslHex((a.H+150)%360,0.7,0.66)); }
  }
  return [a.hex,b.hex];
}
function hslHex(H,S,L){const C=(1-Math.abs(2*L-1))*S,X=C*(1-Math.abs((H/60)%2-1)),m=L-C/2;let q;if(H<60)q=[C,X,0];else if(H<120)q=[X,C,0];else if(H<180)q=[0,C,X];else if(H<240)q=[0,X,C];else if(H<300)q=[X,0,C];else q=[C,0,X];return '#'+q.map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('');}
const liveWPCache=new Map();
const sumWPCache=new Map();
const wpKey=g=>sport+':'+String(g.id);
function wpNum(v){ if(v==null||v==='') return null; const n=typeof v==='number'?v:parseFloat(String(v).replace('%','')); return Number.isFinite(n)?n:null; }
function wpPair(a,h){
  a=wpNum(a); h=wpNum(h);
  if(a==null||h==null) return null;
  if(a>1||h>1){ a/=100; h/=100; }
  if(a<0||h<0||a+h<=0) return null;
  return [a/(a+h)*100, h/(a+h)*100];
}
function wpFromProb(p){
  if(!p||typeof p!=='object') return null;
  const a=wpNum(p.awayWinPercentage), h=wpNum(p.homeWinPercentage);
  const t=wpNum(p.tiePercentage)||0;
  if(h!=null&&a==null) return wpPair(1-h-t,h);
  if(a!=null&&h==null) return wpPair(a,1-a-t);
  return wpPair(a,h);
}
function wpFromSummary(d){
  const arr=Array.isArray(d&&d.winprobability)?d.winprobability:[];
  for(let i=arr.length-1;i>=0;i--){ const w=wpFromProb(arr[i]); if(w) return w; }
  return null;
}
function wpFromPredictor(d){
  const pr=d&&d.predictor; if(!pr) return null;
  return wpPair(pr.awayTeam&&pr.awayTeam.gameProjection, pr.homeTeam&&pr.homeTeam.gameProjection);
}
const SPREAD_SIGMA={nfl:13.5,cfb:16,nba:12};
function mlImpliedPair(a,h){
  a=mlNum(a); h=mlNum(h);
  if(a==null||h==null) return null;
  const imp=m=>m<0?-m/(-m+100):100/(m+100);
  const pa=imp(a), ph=imp(h);
  if(!(pa+ph>0)) return null;
  return [pa/(pa+ph)*100, ph/(pa+ph)*100];
}
function normCdf69(x){
  const t=1/(1+0.2316419*Math.abs(x));
  const d=0.3989422804*Math.exp(-x*x/2);
  const p=d*t*(0.319381530+t*(-0.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
  return x>=0?1-p:p;
}
function spreadInfo(g){
  const s=String(g.spread||'').trim();
  const m=s.match(/^(.+?)\s*([+-]\d+(?:\.\d+)?)$/); if(!m) return null;
  const team=m[1].trim().toUpperCase(), v=parseFloat(m[2]);
  let fi=g.teams.findIndex(t=>t.name.toUpperCase()===team);
  if(fi<0) fi=g.teams.findIndex(t=>[t.nick,t.loc,t.full].filter(Boolean).some(x=>x.toUpperCase()===team));
  if(fi<0||!Number.isFinite(v)||v===0) return null;
  if(v>0) fi=1-fi;
  return {fav:fi, favLine:-Math.abs(v)};
}
function spreadImplied69(g,sp){
  const sig=SPREAD_SIGMA[sp]; if(!sig) return null;
  let fav=-1, mag=null, txt='';
  const si=spreadInfo(g);
  if(si){ fav=si.fav; mag=Math.abs(si.favLine); txt=String(g.spread||'').trim(); }
  else {
    const sm=sumWPCache.get(sp+':'+String(g.id));
    const pc=sm&&sm.pc;
    if(pc&&pc.spread){ const m=String(pc.spread).trim().match(/^(.+?)\s*([+-]\d+(?:\.\d+)?)$/);
      if(m){ const team=m[1].trim().toUpperCase(); let fi=g.teams.findIndex(t=>t.name.toUpperCase()===team);
        if(fi<0) fi=g.teams.findIndex(t=>[t.nick,t.loc,t.full].filter(Boolean).some(x=>x.toUpperCase()===team));
        const v=parseFloat(m[2]); if(fi>=0&&v!==0){ fav=v>0?1-fi:fi; mag=Math.abs(v); txt=String(pc.spread).trim(); } } }
  }
  if(fav<0||!(mag>0)) return null;
  const pf=normCdf69(mag/sig)*100;
  const wp=fav===0?[pf,100-pf]:[100-pf,pf];
  return {wp, txt};
}
function rtWPInfo(g,sp){
  sp=sp||sport;
  if(!g||g.state==='post'||sp==='ufc'||!g.teams||g.teams.length<2) return null;
  if(typeof klOddsEmpty5050==='function' && klOddsEmpty5050(g)) return null;
  const sm=sumWPCache.get(sp+':'+String(g.id));
  if(g.state==='in'){
    const live=rtWP(g);
    if(live) return {wp:live, src:'live', label:'Win probability'};
  } else {
    const a=teamPct(g,g.teams[0]),h=teamPct(g,g.teams[1]);
    if(a!=null&&h!=null&&a+h>0) return {wp:[a/(a+h)*100,h/(a+h)*100], src:'pm', label:'Market odds'};
  }
  let ml=mlImpliedPair(g.teams[0].ml,g.teams[1].ml);
  if(!ml&&sm&&sm.pc) ml=mlImpliedPair(sm.pc.mla,sm.pc.mlh);
  if(ml) return {wp:ml, src:'ml', label:'ESPN ML implied'};
  const spr=spreadImplied69(g,sp);
  if(spr) return {wp:spr.wp, src:'spread', label:'Spread implied'+(spr.txt?' \u00b7 '+spr.txt:'')};
  if(sm&&sm.pred) return {wp:sm.pred, src:'pred', label:'ESPN Predictor'};
  return {wp:null, src:'none', label:'No market line posted'};
}
function rtWPBarHTML(g,info,cls){
  const [A,H]=g.teams;
  if(!info) return '';
  if(!info.wp) return '<div class="'+(cls||'rt-wp')+' rt-wp-none"><div class="rt-wpb rt-wpb-none"></div><div class="rt-wpl rt-wpl-none"><span>No market line posted</span></div></div>';
  const wp=info.wp, bc=wpBarColors(A,H);
  const mid=info.src==='live'&&cls?'ESPN win probability':info.label;
  const nm=t=>cls?(t.nick||t.name):t.name;
  const pa=Math.max(0,Math.min(100,Math.round(wp[0]))), ph=100-pa;
  return '<div class="'+(cls||'rt-wp')+'" data-wp-src="'+info.src+'"><div class="rt-wpb"><i style="width:'+wp[0].toFixed(1)+'%;background:'+bc[0]+'"></i><i style="width:'+(100-wp[0]).toFixed(1)+'%;background:'+bc[1]+'"></i></div><div class="rt-wpl"><span><span style="color:'+oddsTeamColor(A.color)+'">'+esc(nm(A))+'</span> <b class="rt-wpp">'+pa+'%</b></span><span title="'+esc(info.label)+'">'+esc(mid)+'</span><span><b class="rt-wpp">'+ph+'%</b> <span style="color:'+oddsTeamColor(H.color)+'">'+esc(nm(H))+'</span></span></div></div>';
}
function rtWP(g){
  if(g.state==='post'||sport==='ufc') return null;
  if(g.state==='in'){
    const k=wpKey(g);
    const direct=wpPair(g.sit&&g.sit.wpA,g.sit&&g.sit.wpH);
    if(direct){ liveWPCache.set(k,direct); return direct; }
    const sm=sumWPCache.get(k);
    if(sm&&sm.wp){ liveWPCache.set(k,sm.wp); return sm.wp; }
    const c=liveWPCache.get(k); if(c) return c;
    if(sm&&sm.pred) return sm.pred;
    return null;
  }
  const a=teamPct(g,g.teams[0]),h=teamPct(g,g.teams[1]);
  if(a==null||h==null||a+h<=0) return null;
  return [a/(a+h)*100,h/(a+h)*100];
}
function wpNoteSummary(g,d,sp){
  if(!g||!d) return;
  const S=sp||sport;
  const k=S+':'+String(g.id);
  let fbRun=null;
  try{ if(S==='nfl'||S==='cfb') fbRun=fbRunFromSummary(g,d); }catch(e){}
  let pc69=null;
  try{ const p=(Array.isArray(d.pickcenter)&&d.pickcenter[0])||(Array.isArray(d.odds)&&d.odds[0])||null;
    if(p){ const mla=p.moneyline?.away?.close?.odds??p.awayTeamOdds?.moneyLine??'', mlh=p.moneyline?.home?.close?.odds??p.homeTeamOdds?.moneyLine??'';
      pc69={mla,mlh,spread:/[+-]\d/.test(String(p.details||''))?String(p.details):''}; } }catch(e){}
  sumWPCache.set(k,{wp:wpFromSummary(d),pred:wpFromPredictor(d),fbRun:fbRun,pc:pc69,at:Date.now()});
}
function dpWPHTML(g){
  if(!g||g.state==='post'||sport==='ufc') return '';
  const info=rtWPInfo(g); if(!info) return '';
  if(!info.wp) return '<div class="rt-wpb rt-wpb-none"></div><div class="rt-wpl rt-wpl-none"><span>No market line posted</span></div>';
  const wp=info.wp;
  const A=g.teams[0], H=g.teams[1], bc=wpBarColors(A,H);
  const head=g.state==='in'?(info.src==='live'?'Win probability':'Win probability · pregame line'):'Market odds';
  const mid=info.src==='live'?'ESPN win probability':info.label;
  const pa=Math.max(0,Math.min(100,Math.round(wp[0]))), ph=100-pa;
  return '<div class="dp-hk" data-wp-src="'+info.src+'">'+esc(head)+'</div><div class="rt-wpb"><i style="width:'+wp[0].toFixed(1)+'%;background:'+bc[0]+'"></i><i style="width:'+(100-wp[0]).toFixed(1)+'%;background:'+bc[1]+'"></i></div>'
    +'<div class="rt-wpl"><span><span style="color:'+oddsTeamColor(A.color)+'">'+esc(A.nick||A.name)+'</span> <b class="rt-wpp">'+pa+'%</b></span><span>'+esc(mid)+'</span><span><b class="rt-wpp">'+ph+'%</b> <span style="color:'+oddsTeamColor(H.color)+'">'+esc(H.nick||H.name)+'</span></span></div>';
}
function dpWPSync(g){
  const box=document.getElementById('dp-wp'); if(!box) return;
  const h=dpWPHTML(g);
  if(box.innerHTML!==h) box.innerHTML=h;
  box.hidden=!h;
}
function rtLost(g,i){
  if(g.state==='pre') return false;
  if(g.state==='post'&&sport==='ufc') return !!g.teams[1-i].winner;
  if(g.state==='post'&&(g.teams[0].winner||g.teams[1].winner)) return !!g.teams[1-i].winner;
  const a=parseFloat(g.teams[i].score),b=parseFloat(g.teams[1-i].score);
  return Number.isFinite(a)&&Number.isFinite(b)&&a<b;
}
function kickoffLabel(ms){
  if(!(ms>0)) return '';
  const m=Math.max(1,Math.round(ms/60000));
  if(ms<60000) return 'in <1m';
  if(m<60) return 'in '+m+'m';
  const h=Math.floor(m/60), mm=m%60;
  if(h<48) return 'in '+h+'h'+(mm?' '+mm+'m':'');
  return 'in '+Math.floor(h/24)+'d';
}
function tickCountdowns(){
  const now=Date.now();
  for(const el of document.querySelectorAll('[data-cd]')){
    const label=kickoffLabel(+el.dataset.cd-now);
    if(el.textContent!==label) el.textContent=label;
  }
}
function rtBadge(g){
  if(g.state==='in') return '<span class="rt-badge live"><span class="rt-dot"></span><span class="rt-live-txt">LIVE'+(g.detail?' · ':'')+'</span>'+(g.detail?esc(g.detail):'')+'</span>';
  if(g.state==='post'){const d=String(g.detail||'Final');return '<span class="rt-badge final">'+esc(/^final/i.test(d)?d.toUpperCase():'FINAL · '+d)+'</span>';}
  const tbd=typeof klTimeUnknown==='function' && klTimeUnknown(g);
  const t=tbd?(dayText(g.date)+' · TBD'):clockText(g.date);
  const tv=(g.tv||'').split(', ')[0];
  const left=tbd?(typeof klDaysOnlyLabel==='function'?klDaysOnlyLabel(g):''):kickoffLabel(g.date.getTime()-Date.now());
  return '<span class="rt-badge pre">'+esc(t)+(left?'<span class="rt-cd-wrap"> · <span class="rt-cd"'+(tbd?'':' data-cd="'+g.date.getTime()+'"')+'>'+esc(left)+'</span></span>':'')+'</span>';
}
function upsetDogIndex(g, sp){
  const s = sp || g?._laSport || sport;
  if(s==='ufc' || s==='boxing') return -1;
  const [A,H]=g.teams;
  const rk=t=>{const r=+t.rank||0; return r>=1&&r<=25?r:0;};
  const ra=rk(A), rh=rk(H);
  // rankings: unranked leading ranked, or ranked >=5 spots worse
  let rankDog=-1;
  if(rh&&!ra) rankDog=0; else if(ra&&!rh) rankDog=1;
  else if(ra&&rh){ if(ra-rh>=5) rankDog=0; else if(rh-ra>=5) rankDog=1; }
  const od=g.od||g.odds||{};
  let fav=-1; // favorite index
  if(od.fa===true&&od.fh!==true) fav=0; else if(od.fh===true&&od.fa!==true) fav=1;
  let mag=null;
  const spNum=parseFloat(od.sp);
  if(Number.isFinite(spNum)&&spNum!==0) mag=Math.abs(spNum);
  const d=String(od.d||od.details||g.spread||'');
  const m=d.match(/^(.*?)\s*([+-]?\d+(?:\.\d+)?)\s*$/);
  if(m){
    if(mag==null) mag=Math.abs(parseFloat(m[2]));
    if(fav<0){const nm=m[1].trim().toUpperCase(); if(nm){ if(nm===String(A.name).toUpperCase()) fav=0; else if(nm===String(H.name).toUpperCase()) fav=1; }}
  }
  let oddsDog=-1;
  if(fav>=0){
    const dog=1-fav;
    if(s==='nhl'){
      const ml=parseFloat(String(g.teams[dog].ml||'').replace('+',''));
      if((mag!=null&&mag>=1.5)||(Number.isFinite(ml)&&ml>=140)) oddsDog=dog;
    }else if(mag!=null){
      const need=s==='nba'?4.5:3.5;
      if(mag>=need) oddsDog=dog;
    }
  }
  if(oddsDog>=0) return oddsDog;
  return rankDog;
}
function isGameBreak(g){
  if(!g||g.state!=='in') return false;
  if(/STATUS_(HALFTIME|END_PERIOD|DELAYED|RAIN_DELAY|POSTPONED|SUSPENDED)/.test(String(g.stName||''))) return true;
  const t=[g.detail,g.stDesc,g.stDetail].map(x=>String(x||'')).join(' | ').toLowerCase();
  if(/\bhalftime\b|\bhalf\s*time\b|\bintermission\b/.test(t)) return true;
  if(/\bend of\b|\bend (of )?\d+(st|nd|rd|th)\b/.test(t)) return true;
  if(/\bdelayed\b|rain delay|weather delay|\bsuspended\b|\bpostponed\b/.test(t)) return true;
  const sp=g._laSport||sport;
  if(sp==='mlb' && (/^\s*(mid|middle)\b/.test(String(g.detail||'').toLowerCase()) || /^\s*end\b/.test(String(g.detail||'').toLowerCase()))) return true;
  // bare "Half" status (not active "1st Half" / "2nd Half")
  if(/^\s*half\s*$/.test(String(g.detail||'').toLowerCase())) return true;
  return false;
}
function upsetLabel(g, sp){
  const s = sp || g?._laSport || sport;
  if(isGameBreak(g)) return '';
  if(s==='ufc'||s==='boxing'||(g.state!=='in'&&g.state!=='post')) return '';
  const dog=upsetDogIndex(g, s);
  if(dog<0) return '';
  const a=parseFloat(g.teams[0].score), h=parseFloat(g.teams[1].score);
  if(!Number.isFinite(a)||!Number.isFinite(h)||a===h) return '';
  const lead=a>h?0:1;
  if(lead!==dog) return '';
  if(g.state==='post') return (g.teams[dog].winner||lead===dog)?'UPSET':'';
  const p=+g.period||0;
  const need=s==='nhl'?2:(s==='mlb'?6:3);
  return p>=need?'UPSET ALERT':'';
}
function tvShort(n){
  n=String(n||'').trim();
  if(!n) return '';
  const k=n.toLowerCase();
  const map=[[/nba league pass/,'NBA LP'],[/nhl center ice/,'Center Ice'],[/nfl sunday ticket|sunday ticket/,'Sun Ticket'],[/mlb\.tv/,'MLB.TV'],[/fanduel sports|bally sports/,'FanDuel SN'],[/monumental sports/,'Monumental'],[/spectrum sportsnet/,'Spectrum SN'],[/msg\s*sportsnet/,'MSG SN'],[/nbcs\s*bay area/,'NBCS BA'],[/nbcs\s*california/,'NBCS CA'],[/espn\s*deportes/,'ESPN Dep'],[/^prime video|^amazon prime|^prime$/,'Prime'],[/^peacock/,'Peacock'],[/^paramount\+/,'Paramount+'],[/^espn\+|espn plus/,'ESPN+'],[/^espn2/,'ESPN2'],[/^espnu/,'ESPNU'],[/^espn$/,'ESPN'],[/^abc/,'ABC'],[/^cbs sports network|cbssn/,'CBSSN'],[/^cbs/,'CBS'],[/^fox sports 1|fs1/,'FS1'],[/^fox/,'FOX'],[/^nbc/,'NBC'],[/^tnt/,'TNT'],[/^tbs/,'TBS'],[/^nfl network|nfln/,'NFLN'],[/^nba tv/,'NBA TV'],[/^nhl network/,'NHL Net'],[/^usa network|^usa$/,'USA'],[/^trutv/,'truTV'],[/^apple tv/,'Apple TV'],[/^netflix/,'Netflix'],[/^youtube/,'YouTube'],[/^hulu/,'Hulu'],[/^sec network|secn/,'SECN'],[/^acc network|accn/,'ACCN'],[/^big ten network|btn/,'BTN'],[/^cw/,'CW']];
  for(const [re,v] of map) if(re.test(k)) return v;
  if(n.length<=16) return n;
  const cut=n.slice(0,16), spIdx=cut.lastIndexOf(' ');
  return (spIdx>=6?cut.slice(0,spIdx):cut).trim();
}
function tvRawNames(c){
  const raw=[];
  for(const b of c?.broadcasts||[]) for(const n of b.names||[]) raw.push(String(n||'').trim());
  for(const b of c?.geoBroadcasts||[]) { const n=b?.media?.name||b?.media?.shortName; if(n) raw.push(String(n).trim()); }
  if(c?.broadcast) raw.push(String(typeof c.broadcast==='string'?c.broadcast:(c.broadcast.name||'')).trim());
  const out=[];
  for(const n of raw){ if(n&&!out.includes(n)) out.push(n); }
  return out.slice(0,2).join(', ');
}
function tvNames(c){
  const raw=[];
  for(const b of c?.broadcasts||[]) for(const n of b.names||[]) raw.push(n);
  for(const b of c?.geoBroadcasts||[]) { const n=b?.media?.shortName||b?.media?.name; if(n) raw.push(n); }
  if(c?.broadcast) raw.push(typeof c.broadcast==='string'?c.broadcast:(c.broadcast.name||''));
  const out=[];
  for(const n of raw){const sN=tvShort(n); if(sN&&!out.includes(sN)) out.push(sN);}
  return out.slice(0,2).join(', ');
}
function tvPill(g){
  const parts=String(g.tv||'').split(', ').filter(Boolean).slice(0,g.state==='pre'?1:2);
  if(!parts.length) return '';
  const mainNet=parts[0];
  const extraNet=(parts[1] && (mainNet.length + parts[1].length) <= 7)?parts[1]:'';
  const full=g.tvRaw||g.tv||parts.join(' · ');
  return '<span class="tv-pill" title="'+esc(full)+'"><span class="tv-ico" aria-hidden="true">📺 </span><span class="tv-main">'+esc(mainNet)+'</span>'+(extraNet?'<span class="tv-extra"> · '+esc(extraNet)+'</span>':'')+'</span>';
}
function clockSecs(c){
  const m=String(c||'').trim().match(/^(?:(\d+):)?(\d+(?:\.\d+)?)$/);
  if(!m) return null;
  return (m[1]?+m[1]*60:0)+parseFloat(m[2]);
}
function isKickoffState(g){
  const sp=g._laSport||sport;
  if(g.state!=='in'||(sp!=='nfl'&&sp!=='cfb')||!g.sit) return false;
  const s=g.sit;
  const dd=String(s.dd||s.ddLong||'').toLowerCase();
  const pt=String(s.playType||'').toLowerCase();
  const pl=String(s.play||'').toLowerCase();
  const pos=String(s.posTxt||'').toLowerCase();
  if(/kickoff/.test(dd)||/kickoff/.test(pt)) return true;
  const noDown=(s.down!=null&&s.down<=0)||(!dd||!/^(1st|2nd|3rd|4th)\b/i.test(dd));
  const atOwn35=/\b35\b/.test(pos)&&(noDown||Number(s.yl)===65||Number(s.yl)===35);
  const postScore=/(touchdown|extra point|two-point|2-pt|field goal is good|safety)/i.test(pl)||/extra point|kickoff|touchdown|field goal/i.test(pt)||!!s.scoring;
  if(noDown&&(atOwn35||postScore)) return true;
  if(noDown&&/kicks\s+\d+\s+yards|touchback/i.test(pl)) return true;
  return false;
}
function fbBreakInfo(g){
  const sp=g._laSport||sport;
  if(g.state!=='in'||(sp!=='nfl'&&sp!=='cfb')) return null;
  const st=(String(g.stName||'')+' '+String(g.stDesc||'')+' '+String(g.stDetail||'')+' '+String(g.detail||'')).toLowerCase();
  const pl=(String(g.sit?.playType||'')+' '+String(g.sit?.play||'')).toLowerCase();
  if(/commercial|media timeout|tv timeout|official timeout/.test(st)||/commercial|media timeout|tv timeout|official timeout/.test(pl)){
    return {kind:'tv',label:'📺 COMMERCIAL BREAK',cls:'fb-st-tv'};
  }
  if(/two[- ]minute warning/.test(st)||/two[- ]minute warning/.test(pl)){
    return {kind:'tv',label:'📺 2-MIN BREAK',cls:'fb-st-tv'};
  }
  if(/timeout/.test(st)||/^timeout\b|charged timeout|team timeout/.test(pl)){
    const m=/timeout\s*(?:#\d+\s*)?(?:by\s+)?([A-Za-z0-9 .]+?)(?:\s+at|\.|,|$)/i.exec(g.sit?.play||'');
    const who=m&&m[1]?m[1].trim().slice(0,12):'';
    return {kind:'to',label:'⏸ TIMEOUT'+(who?' · '+who.toUpperCase():''),cls:'fb-st-to'};
  }
  return null;
}
function fbSpecialState(g){
  const sp=g._laSport||sport;
  if(g.state!=='in'||(sp!=='nfl'&&sp!=='cfb')||!g.sit) return null;
  const s=g.sit;
  const dd=String(s.dd||s.ddLong||'').toLowerCase();
  const pt=String(s.playType||'').toLowerCase();
  const pl=String(s.play||'').toLowerCase();
  const txt=pt+' '+pl+' '+dd;
  if(/onside kick/.test(txt)) return {label:'🔥 ONSIDE KICK',cls:'fb-st-kick'};
  if(/(kickoff|punt) return.*touchdown|return for a touchdown/.test(txt)) return {label:'⚡ RETURN TD',cls:'fb-st-good'};
  if(/missed.*(extra point|pat|xp)|(extra point|pat|xp).*(no good|missed|wide|failed)/.test(txt)) return {label:'❌ MISSED XP',cls:'fb-st-miss'};
  if(/(missed|no good|wide right|wide left|short).*field goal|field goal.*(no good|missed|wide|short)/.test(txt)) return {label:'❌ MISSED FG',cls:'fb-st-miss'};
  if(/two-point|2-pt|2 point/.test(txt)) return {label:'⚡ 2-PT TRY',cls:'fb-st-kick'};
  if(/extra point|\bpat\b|\bxp\b/.test(pt+' '+dd)||/extra point attempt/.test(pl)) return {label:'🎯 PAT / XP',cls:'fb-st-kick'};
  if(/field goal is good|field goal good/.test(txt)) return {label:'✅ FG GOOD',cls:'fb-st-good'};
  if(/blocked/.test(txt)) return null;
  if(/field goal/.test(pt+' '+dd)||/field goal attempt/.test(pl)) return {label:'🥅 FG ATTEMPT',cls:'fb-st-kick'};
  if(/\bpunt\b/.test(pt+' '+dd)||/punts \d+ yards/.test(pl)) return {label:'🦵 PUNT',cls:'fb-st-ko'};
  if(isKickoffState(g)) return {label:'🏈 KICKOFF',cls:'fb-st-ko'};
  return null;
}
function fbImpactState(g){
  const sp=g._laSport||sport;
  if(g.state!=='in'||(sp!=='nfl'&&sp!=='cfb')||!g.sit) return null;
  const pt=String(g.sit.playType||'').toLowerCase();
  const pl=String(g.sit.play||'').toLowerCase();
  const txt=pt+' '+pl;
  if(/blocked/.test(txt)){
    if(/field goal|\bfg\b/.test(txt)) return {kind:'block',cls:'fb-impact-block',label:'🚫 BLOCKED FG',detail:g.sit.play||''};
    if(/punt/.test(txt)) return {kind:'block',cls:'fb-impact-block',label:'🚫 BLOCKED PUNT',detail:g.sit.play||''};
    if(/extra point|\bxp\b|\bpat\b/.test(txt)) return {kind:'block',cls:'fb-impact-block',label:'🚫 BLOCKED XP',detail:g.sit.play||''};
    return {kind:'block',cls:'fb-impact-block',label:'🚫 BLOCKED KICK',detail:g.sit.play||''};
  }
  // 1. Evaluate ESPN structured playType FIRST (authoritative over prose)
  // Own-team fumble recovery is not a turnover — do not fall through to "recovered by" text.
  if(/fumble/.test(pt) && /\bown\b/.test(pt)) return null;
  if(/fumble/.test(pt)){
    if(/fumble return|opponent|lost|touchdown|turnover|recovery/.test(pt) && !/\bown\b/.test(pt)){
      return {kind:'turnover',cls:'fb-impact-to',label:'🔄 TURNOVER · FUMBLE',detail:g.sit.play||''};
    }
  }
  if(/intercept/.test(pt)) return {kind:'turnover',cls:'fb-impact-to',label:'🔄 TURNOVER · INT',detail:g.sit.play||''};
  if(/muffed/.test(pt)) return {kind:'turnover',cls:'fb-impact-to',label:'🔄 MUFFED KICK',detail:g.sit.play||''};
  if(/turnover on downs/.test(pt)) return {kind:'turnover',cls:'fb-impact-to',label:'🔄 TURNOVER ON DOWNS',detail:g.sit.play||''};
  // 2. Fallback to play text: when both intercept & fumble appear, pick whichever happened LAST
  if(/muffed (punt|kick)/.test(pl)&&/recover/.test(pl)) return {kind:'turnover',cls:'fb-impact-to',label:'🔄 MUFFED KICK',detail:g.sit.play||''};
  const hasInt=/intercept(ed|ion)?/.test(pl);
  const hasFum=/fumble/.test(pl)&&/(lost|recovered by|fumble return)/.test(pl);
  if(hasInt && hasFum){
    const lastIdx=(s,re)=>{let m,pos=-1;while((m=re.exec(s))!==null) pos=m.index; return pos;};
    const iPos=lastIdx(pl,/intercept\w*/g), fPos=lastIdx(pl,/fumble\w*/g);
    return fPos>=iPos
      ? {kind:'turnover',cls:'fb-impact-to',label:'🔄 TURNOVER · FUMBLE',detail:g.sit.play||''}
      : {kind:'turnover',cls:'fb-impact-to',label:'🔄 TURNOVER · INT',detail:g.sit.play||''};
  }
  if(hasFum) return {kind:'turnover',cls:'fb-impact-to',label:'🔄 TURNOVER · FUMBLE',detail:g.sit.play||''};
  if(hasInt) return {kind:'turnover',cls:'fb-impact-to',label:'🔄 TURNOVER · INT',detail:g.sit.play||''};
  if(/turnover on downs/.test(pl)) return {kind:'turnover',cls:'fb-impact-to',label:'🔄 TURNOVER ON DOWNS',detail:g.sit.play||''};
  return null;
}
function fbTimeoutsHTML(g,idx){
  const sp=g._laSport||sport;
  if(g.state!=='in'||(sp!=='nfl'&&sp!=='cfb')||!g.sit) return '';
  const n=idx===0?g.sit.awayTO:g.sit.homeTO;
  if(n==null||!Number.isFinite(n)||n<0||n>3) return '';
  let dots='';
  for(let k=0;k<3;k++) dots+='<i class="'+(k<n?'on':'')+'"></i>';
  return '<span class="fb-tos" title="'+n+' timeout'+(n===1?'':'s')+' left" aria-label="'+n+' timeouts remaining">'+dots+'</span>';
}
function fbDriveContext(g){
  const s=g&&g.sit; if(!s||!Array.isArray(g.teams)||g.teams.length<2) return null;
  const [A,H]=g.teams;
  const possId=s.possId!=null?String(s.possId):'';
  const possA=!!possId && String(A.tid)===possId;
  const possH=!!possId && String(H.tid)===possId;
  if(!possA && !possH) return null;
  const driveRight=possA;
  const txt=String(s.posTxt||'').trim();
  let pos=null;
  const m=/^([A-Za-z]{2,4})\s+(\d{1,2})$/.exec(txt);
  if(m){
    const ab=m[1].toUpperCase(), n=+m[2];
    if(ab===String(A.name||'').toUpperCase()) pos=n;
    else if(ab===String(H.name||'').toUpperCase()) pos=100-n;
  }else if(/^50$/.test(txt)||/^midfield$/i.test(txt)){
    pos=50;
  }
  let yardsToGoal=null;
  if(pos!=null && Number.isFinite(pos)){
    pos=Math.max(0,Math.min(100,pos));
    yardsToGoal=driveRight?(100-pos):pos;
  }else if(s.yl!=null && s.yl!=='' && Number.isFinite(+s.yl) && +s.yl>0 && +s.yl<100){
    // Only trust numeric s.yl when posTxt did not identify a side (ESPN yardLine = yards to opponent goal)
    const yl=+s.yl;
    if(!txt){
      yardsToGoal=yl;
      pos=driveRight?(100-yl):yl;
    }
  }
  return {pos,driveRight,possA,possH,yardsToGoal,possTeam:possA?A:H};
}
function isRedZoneGame(g){
  const sp=g._laSport||sport;
  if(g.state!=='in'||(sp!=='nfl'&&sp!=='cfb')||!g.sit) return false;
  if(isGameBreak(g)) return false;
  if(isKickoffState(g)) return false;
  if(g.sit.down!=null&&g.sit.down<=0) return false;
  const dd=String(g.sit.dd||g.sit.ddLong||'');
  const ctx=fbDriveContext(g);
  if(ctx && ctx.yardsToGoal!=null){
    if(ctx.yardsToGoal>20 && !/goal/i.test(dd)) return false;
    if(ctx.yardsToGoal>0 && ctx.yardsToGoal<=20) return true;
  }
  if(g.sit.rz || g.sit.isRedZone) return true;
  return /goal/i.test(dd);
}
function isCrunchGame(g, sp){
  const s = sp || g?._laSport || sport;
  if(!g || g.state!=='in') return false;
  if(isGameBreak(g)) return false;
  const p=+g.period||0, secs=clockSecs(g.clock);
  const a=parseFloat(g.teams?.[0]?.score), h=parseFloat(g.teams?.[1]?.score);
  if(!Number.isFinite(a)||!Number.isFinite(h)) return false;
  const margin=Math.abs(a-h);
  if(s==='nba') return secs!=null && secs>0 && ((p===4&&secs<=120)||p>4) && margin<=8;
  if(s==='nhl') return secs!=null && secs>0 && ((p===3&&secs<=120)||p>3) && margin<=2;
  if(s==='nfl'||s==='cfb') return secs!=null && secs>0 && ((p===4&&secs<=240)||p>4) && margin<=8;
  if(s==='mlb') return p>=8 && margin<=2;
  return false;
}
function hotLabel(g){
  if(isRedZoneGame(g)) return 'RED ZONE';
  if(isCrunchGame(g)) return 'DOWN TO THE WIRE';
  return '';
}
function liveSitLine(g){
  if(g.state!=='in') return '';
  if(isGameBreak(g)) return '';
  const s=g.sit;
  if(!s) return '';
  const cardSp=g._laSport||sport;
  const trunc=t=>{t=String(t||'').replace(/\s+/g,' ').trim(); const lim=(cardSp==='nfl'||cardSp==='cfb')?180:90; return t.length>lim?t.slice(0,lim-2).trim()+'…':t;};
  if(cardSp==='mlb'){
    const bits=[];
    if(Number.isFinite(+s.balls)&&s.balls!=null) bits.push((+s.balls)+'-'+(Number.isFinite(+s.strikes)?+s.strikes:0));
    if(Number.isFinite(+s.outs)&&s.outs!=null) bits.push((+s.outs)+(+s.outs===1?' out':' outs'));
    const on=[s.on1?'1st':'',s.on2?'2nd':'',s.on3?'3rd':''].filter(Boolean);
    if(s.on1!=null||s.on2!=null||s.on3!=null) bits.push(on.length?(on.length===3?'bases loaded':'runners on '+on.join(' & ')):'bases empty');
    return bits.join(' · ');
  }
  if(cardSp==='nfl'||cardSp==='cfb'){
    const pt=g.teams.find(t=>s.possId&&String(t.tid)===String(s.possId));
    let dd=s.dd||s.ddLong||'';
    const spot=s.posTxt||'';
    if(dd && spot && !/ at | on |goal/i.test(dd)) dd+=' at '+spot;
    const parts=[];
    if(pt) parts.push(pt.name+' ball');
    if(dd) parts.push(dd);
    if(s.play) parts.push(String(s.play).replace(/\s+/g,' ').trim());
    else if(!parts.length && s.play) parts.push(s.play);
    return parts.length?trunc(parts.join(' · ')):'';
  }
  return s.play?trunc(s.play):'';
}
function rtSitParts(g){
  if(g.state!=='in'||!g.sit) return [];
  if(isGameBreak(g)) return g.sit.play?['<span class="rt-play dp-lastplay"><span class="dp-play-meta"><span class="pl-chip pl-per">Last play</span>'+playBadgesHTML(playKind(g.sit.play,'',sport))+'</span><span class="dp-play-txt">'+esc(playCleanText(g.sit.play,true))+'</span></span>']: [];
  const out=[];
  if(sport==='nfl'||sport==='cfb'){
    if(g.sit.dd) out.push('<span>'+esc(g.sit.dd)+'</span>');
    const pt=g.teams.find(t=>g.sit.possId&&String(t.tid)===String(g.sit.possId));
    if(pt) out.push('<span>🏈 '+esc(pt.name)+' ball</span>');
    if(g.sit.rz) out.push('<span class="rt-chip rz">RED ZONE</span>');
  }
  if(g.sit.play){
    const k=playKind(g.sit.play,'',sport);
    const meta='<span class="dp-play-meta"><span class="pl-chip pl-per">Last play</span>'+playBadgesHTML(k)+'</span>';
    out.push('<span class="rt-play dp-lastplay'+playKindCls(k)+'">'+meta+'<span class="dp-play-txt">'+esc(playCleanText(g.sit.play,true))+'</span></span>');
  }
  return out;
}
function rtAccent(g){
  const hasFav=g.teams.some(t=>isFav(t.name));
  const winnerTeam=g.teams.find(t=>t.winner)||g.teams[0];
  const favored=g.state==='pre'&&g.spread?(g.spread.toUpperCase().includes(g.teams[0].name)?g.teams[0]:g.teams[1]):null;
  const accentTeam=g.state==='post'?winnerTeam:(favored||(hasFav?g.teams.find(t=>isFav(t.name)):g.teams[1]));
  return sport==='ufc'?ufcGlow(g):(accentTeam?.color||(g.state==='in'?'#ef4444':'#22d3ee'));
}
const LA_RM=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const laEvents=new Map();
const laRuns=new Map();
const laFinal=new Map();
const LA_FW_GRACE=60000;
const LA_FW_TAKE=4400;
let laFwTimer=0, laFwTimerAt=0;
const laFwKey=(id,sp)=>(sp||sport)+':'+String(id);
function laFinalAt(id,sp){const t=laFinal.get(laFwKey(id,sp));if(!t) return 0;if(Date.now()-t>LA_FW_GRACE){laFinal.delete(laFwKey(id,sp));return 0;}return t;}
function isJustFinal(g,sp){return !!g && g.state==='post' && !!laFinalAt(g.id,sp||g._laSport);}
function laIsLive(g){return g.state==='in' || isJustFinal(g);}
function laFwSchedule(){
  const now=Date.now(); let next=Infinity;
  for(const [k,t] of laFinal){
    if(now-t>LA_FW_GRACE){laFinal.delete(k);continue;}
    const a=t+LA_FW_TAKE+80, b=t+LA_FW_GRACE+40;
    if(a>now && a<next) next=a;
    if(b>now && b<next) next=b;
  }
  if(next===Infinity){clearTimeout(laFwTimer);laFwTimer=0;laFwTimerAt=0;return;}
  if(laFwTimer && laFwTimerAt && laFwTimerAt<=next) return;
  clearTimeout(laFwTimer); laFwTimerAt=next;
  laFwTimer=setTimeout(()=>{laFwTimer=0;laFwTimerAt=0;try{if(!window.__laDemo) render(true);}catch(e){}laFwSchedule();},Math.max(0,next-Date.now()));
}
function laFwWinner(g){
  const t=g.teams||[]; if(t.length<2) return -1;
  if(t[0].winner&&!t[1].winner) return 0; if(t[1].winner&&!t[0].winner) return 1;
  const a=parseFloat(t[0].score), b=parseFloat(t[1].score);
  if(Number.isFinite(a)&&Number.isFinite(b)){ if(a>b) return 0; if(b>a) return 1; }
  return -1;
}
function laFwOverlay(g,at,force,walk){
  const w=laFwWinner(g), t=(g.teams||[])[w];
  const col=w>=0?rtHex(t.color):'#fde68a';
  const d=force!=null?force:Math.max(0,Date.now()-at);
  const win=w>=0?'<em>🏆 '+esc(t.nick||t.name||'')+' win'+(/s$/i.test(String(t.nick||''))?'':'s')+'</em>':'';
  if(walk) return '<i class="la-fw la-fw-wo" aria-hidden="true" style="--fwc:'+col+';--fwd:-'+Math.round(d)+'ms;--fwx:'+(w===0?'28%':w===1?'72%':'50%')+'"><i class="la-fw-burst"></i><i class="la-fw-ring"></i><i class="la-fw-sweep"></i><span class="la-fw-badge"><b>🎉 WALK-OFF</b><small>⚾ WALK-OFF WIN</small>'+win+'</span></i>';
  return '<i class="la-fw" aria-hidden="true" style="--fwc:'+col+';--fwd:-'+Math.round(d)+'ms;--fwx:'+(w===0?'28%':w===1?'72%':'50%')+'"><i class="la-fw-burst"></i><i class="la-fw-ring"></i><i class="la-fw-sweep"></i><span class="la-fw-badge"><b>🏁 FINAL</b><small>FINAL WHISTLE</small>'+win+'</span></i>';
}
function laClockSec(c){const m=/^(\d+):(\d+)/.exec(String(c||''));return m?(+m[1])*60+(+m[2]):null;}
function laIsOT(g,sp){const s=sp||g?._laSport||sport;const d=String(g.detail||'');const p=+g.period||0;if(/\bOT\b|overtime|shootout|\bSO\b/i.test(d)) return true;if(s==='nhl') return p>3;if(s==='mlb') return p>9;return p>4;}
function laIsSO(g,sp){const s=sp||g?._laSport||sport;return s==='nhl'&&(/shootout|\bSO\b/i.test(String(g.detail||''))||(+g.period||0)>4);}
function laScoreLabel(sp,d){
  if(sp==='nfl'||sp==='cfb'){ if(d===6) return 'TD +6'; if(d===3) return 'FG +3'; if(d===2) return '+2'; if(d===1) return '+1'; if(d===7) return 'TD +7'; if(d===8) return 'TD +8'; return '+'+d; }
  if(sp==='nhl') return d===1?'+1 GOAL':'+'+d;
  if(sp==='mlb') return '+'+d;
  return '+'+d;
}
function laIsSlam(sp,d,g){ if(sp!=='mlb') return false; d=Number(d)||0; if(d>=4) return true; return d>=2 && /grand slam/i.test(String(g&&g.sit&&g.sit.play||'')); }
function laTagText(sp,d){
  if(sp==='nfl'||sp==='cfb'){ if(d===6||d===7||d===8) return 'TD'; if(d===3) return 'FG'; return ''; }
  if(sp==='nhl') return d===1?'GOAL':'';
  return '';
}
function laPopColor(c){
  let h=rtHex(c);
  let ch=[0,2,4].map(i=>parseInt(h.slice(1+i,3+i),16));
  const lum=x=>(0.299*x[0]+0.587*x[1]+0.114*x[2])/255;
  // dark navy/black teams: scale channels up (keeps hue) and boost saturation so the tint survives the white mix
  if(lum(ch)<0.5){
    const mx=Math.max(...ch,1), f=Math.min(6,200/mx);
    ch=ch.map(v=>v*f);
    const avg=(ch[0]+ch[1]+ch[2])/3;
    ch=ch.map(v=>Math.max(0,Math.min(255,Math.round(avg+(v-avg)*1.35))));
  }
  return '#'+ch.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
}
function laScoreSwapHTML(laPop,d,score){
  const curSc=Number(score), delta=Number(d);
  if(laPop&&delta>0&&Number.isFinite(curSc)){
    const oldSc=curSc-delta;
    if(Number.isInteger(oldSc)&&oldSc>=0) return '<span class="la-sc-swap"><i class="la-sc-old">'+oldSc+'</i><i class="la-sc-new">'+esc(String(score))+'</i></span>';
  }
  return esc(String(score??''));
}
function laRunNeed(sp){return (sp==='nfl'||sp==='cfb')?6:sp==='nba'?8:sp==='nhl'?2:99;}
function laTrack(prev,found,updated,sp){
  const now=Date.now();
  const fresh=!!(updated && isSnapshotFresh(updated));
  for(const g of found){
    const id=String(g.id), o=prev.get(g.id);
    const sc=[parseFloat(g.teams[0]?.score)||0, parseFloat(g.teams[1]?.score)||0];
    if(!fresh){
      if(g.state!=='in'){ laRuns.delete(id); laFinal.delete(laFwKey(id,sp)); }
      continue;
    }
    if(updated && o){
      if(o.state==='in' && g.state==='post'){ laFinal.set(laFwKey(id,sp),now); laFwSchedule(); }
      if(o.state==='in' && g.state==in_()){
        const osc=[parseFloat(o.teams?.[0]?.score)||0, parseFloat(o.teams?.[1]?.score)||0];
        for(let i=0;i<2;i++){
          const d=sc[i]-osc[i];
          if(d>0){
            laEvents.set(id,{i,d,label:laScoreLabel(sp,d),at:now});
            const r=laRuns.get(id);
            const fb=sp==='nfl'||sp==='cfb';
            const per=String(g.period==null?'':g.period);
            if(r && r.team===i && sc[1-i]===osc[1-i]){
              r.pts+=d;
              if(fb){
                // TD (+6) followed by PAT (+1) / 2-pt (+2) on the same possession = ONE scoring possession
                const samePoss=!!r.tdPend && (d===1||d===2) && (now-(r.tdAt||0)<=180000) && r.per===per;
                if(!samePoss) r.poss=(r.poss||0)+1;
                r.tdPend = samePoss ? false : d===6;
                r.tdAt=now; r.per=per;
              }
            } else {
              laRuns.set(id,{team:i,pts:d,at:now,poss:1,tdPend:fb&&d===6,tdAt:now,per:per});
            }
            const rr=laRuns.get(id); rr.at=now;
            if(sc[1-i]!==osc[1-i]) laRuns.set(id,{team:i,pts:d,at:now,poss:1,tdPend:fb&&d===6,tdAt:now,per:per});
          }
        }
        if(sc[0]!==osc[0] && sc[1]!==osc[1]) laRuns.delete(id);
      }
      if(g.state!=='in'){ laRuns.delete(id); }
    }
  }
}
function in_(){return 'in';}
const laSit=new Map();
const laSitSeen=new Map();
const laWalk=new Map();
const laLeadMem=new Map();
const laLeadEvt=new Map();
const LA_SIT_MS=6000, LA_HAT_MS=5200, LA_LEAD_MS=5000;
let laSitTimer=0;
const laSitKey=(id,sp)=>(sp||sport)+':'+String(id);
function laSitSchedule(ms){
  if(window.__laDemo) return;
  clearTimeout(laSitTimer);
  laSitTimer=setTimeout(()=>{laSitTimer=0;try{if(!window.__laDemo) render(true);}catch(e){}},Math.max(50,ms));
}
function laSitGet(id,sp){
  const k=laSitKey(id,sp), e=laSit.get(k); if(!e) return null;
  const dur=e.kind==='hat'?LA_HAT_MS:LA_SIT_MS;
  if(Date.now()-e.at>dur){laSit.delete(k);return null;}
  return e;
}
const LA_TO_RE=/intercepted|\bINT\b|interception|fumble.*(?:recover|return)|turnover on downs/i;
const LA_FUM_TD_RE=/scoop[- ]?(?:and|&)[- ]?score|fumble.*(?:return.*touchdown|touchdown)|touchdown.*fumble/i;
const LA_INT_TD_RE=/pick[- ]?six|intercept(?:ed|ion).*(?:return.*touchdown|touchdown)|touchdown.*interception/i;
const LA_P6_RE=/pick[- ]?six|scoop[- ]?(?:and|&)[- ]?score|returned.*for.*touchdown|(?:interception|fumble).*touchdown|touchdown.*(?:interception|fumble)/i;
function laSitDetect(prev,found,updated,sp){
  const now=Date.now();
  const fb=sp==='nfl'||sp==='cfb';
  for(const g of found){
    const id=String(g.id), o=prev.get(g.id), k=laSitKey(id,sp);
    const sc=[parseFloat(g.teams[0]?.score)||0, parseFloat(g.teams[1]?.score)||0];
    const play=String(g.sit?.play||'');
    if(!updated || !o){
      // first sight: remember current play so a stale last-play text never fires later
      if(fb) laSitSeen.set(k, LA_TO_RE.test(play)?play:'');
      if(sp==='nba'){ const l=sc[0]>sc[1]?0:sc[1]>sc[0]?1:-1; laLeadMem.set(id,{lead:l,lastNonZero:l}); }
      continue;
    }
    if(o.state==='in' && g.state==='in'){
      const osc=[parseFloat(o.teams?.[0]?.score)||0, parseFloat(o.teams?.[1]?.score)||0];
      // 1. NFL/CFB turnover / Pick-6
      if(fb && LA_TO_RE.test(play) && laSitSeen.get(k)!==play){
        laSitSeen.set(k,play);
        const d=[sc[0]-osc[0], sc[1]-osc[1]];
        const scorer=d[0]>0?0:d[1]>0?1:-1;
        const oPoss=String(o.sit?.possId||''); const oi=o.teams.findIndex(t=>String(t.tid)===oPoss);
        const nPoss=String(g.sit?.possId||''); const ni=g.teams.findIndex(t=>String(t.tid)===nPoss);
        const defense = oi>=0 ? 1-oi : -1;
        const td = scorer>=0 && (d[scorer]===6||d[scorer]===7||d[scorer]===8) && (defense<0 || defense===scorer);
        const ptLow = String(g.sit?.playType||'').toLowerCase();
        const isFumTd = LA_FUM_TD_RE.test(play) || (/fumble/.test(ptLow) && (td || /touchdown/.test(ptLow)));
        const isIntTd = !isFumTd && (LA_INT_TD_RE.test(play) || (/intercept/.test(ptLow) && (td || /touchdown/.test(ptLow))) || (!/fumble/i.test(play) && (LA_P6_RE.test(play) || td)));
        const defTd = isFumTd || isIntTd;
        const team = defTd && scorer>=0 ? scorer : (ni>=0 ? ni : defense);
        laSit.set(k,{kind:isFumTd?'scoop':(isIntTd?'pick6':'to'),at:now,i:team,key:play});
        laSitSchedule(LA_SIT_MS+80);
      } else if(fb && !LA_TO_RE.test(play) && play && laSitSeen.get(k)) {
        laSitSeen.delete(k);
      }
      // 4b. NHL hat trick
      if(sp==='nhl'){
        const d=[sc[0]-osc[0], sc[1]-osc[1]];
        const scorer=d[0]>0?0:d[1]>0?1:-1;
        const hk=k+'|hat';
        if(scorer>=0 && /hat[- ]?trick|3rd goal of the game|third goal/i.test(play) && laSitSeen.get(hk)!==play+'|'+sc.join('-')){
          laSitSeen.set(hk,play+'|'+sc.join('-'));
          laSit.set(k,{kind:'hat',at:now,i:scorer,key:play});
          laSitSchedule(LA_HAT_MS+80);
        }
      }
      // 5. NBA late lead change (final 2:00 of Q4 / OT)
      if(sp==='nba'){
        const l=sc[0]>sc[1]?0:sc[1]>sc[0]?1:-1;
        const mem=laLeadMem.get(id)||{lead:l,lastNonZero:l};
        const per=+g.period||0, sec=laClockSec(g.clock);
        const late=per>=4 && sec!=null && sec<=120;
        let flip=false;
        if(l!==mem.lead){
          if(mem.lead!==-1 && l!==-1) flip=true;                                  // direct flip
          else if(mem.lead===-1 && l!==-1 && mem.lastNonZero!==-1 && l!==mem.lastNonZero) flip=true; // tie broken by the other team
        }
        if(flip && late){ laLeadEvt.set(id,{i:l,at:now}); laSitSchedule(LA_LEAD_MS+80); }
        laLeadMem.set(id,{lead:l,lastNonZero:l!==-1?l:mem.lastNonZero});
      }
    }
    // 3. MLB walk-off: in -> post, home wins in the 9th or extras
    if(sp==='mlb' && o.state==='in' && g.state==='post'){
      const hs=parseFloat(g.teams[1]?.score), as=parseFloat(g.teams[0]?.score);
      const per=Math.max(+g.period||0, +o.period||0);
      const op=String(o.sit?.play||'')+' '+String(o.detail||'');
      const txt=play+' '+String(g.detail||'')+' '+op;
      const ohs=parseFloat(o.teams?.[1]?.score)||0, oas=parseFloat(o.teams?.[0]?.score)||0;
      const bottom=/bottom|bot\b/i.test(op);
      const wonRightThere = hs>ohs && ohs<=oas && (bottom || (+o.period||0)>=9);
      if(hs>as && per>=9 && (/walk[- ]?off/i.test(txt) || wonRightThere)){
        laWalk.set(k,{at:now});
      }
    }
    if(g.state!=='in' && sp!=='mlb'){ laLeadMem.delete(id); }
  }
}
function laLeadGet(id){const e=laLeadEvt.get(String(id));if(!e) return null;if(Date.now()-e.at>LA_LEAD_MS){laLeadEvt.delete(String(id));return null;}return e;}
function laIsWalk(g){ const sp=g._laSport||sport; if(sp!=='mlb'||g.state!=='post') return false; const w=laWalk.get(laSitKey(g.id,sp)); return !!w && !!laFinalAt(g.id,sp); }
function la4thInfo(g){
  const sp=g._laSport||sport;
  if(g.state!=='in' || !(sp==='nfl'||sp==='cfb') || !g.sit) return null;
  const dd=String(g.sit.dd||g.sit.ddLong||'').trim();
  if(!/^4th\b/i.test(dd)) return null;
  if(laTheme(g)==='blow') return null;
  const ctx=typeof fbDriveContext==='function'?fbDriveContext(g):null;
  const rz=isRedZoneGame(g) || (ctx&&ctx.yardsToGoal!=null&&ctx.yardsToGoal>0&&ctx.yardsToGoal<=20) || /goal/i.test(dd);
  const a=parseFloat(g.teams[0]?.score)||0, h=parseFloat(g.teams[1]?.score)||0, m=Math.abs(a-h);
  const per=+g.period||0, sec=laClockSec(g.clock);
  const late=per>=4 && (m<=8 || (sec!=null && sec<=300));
  if(!rz && !late) return null;
  return {goal:/goal/i.test(dd)};
}
function laPP53(g){
  const sp=g._laSport||sport;
  if(g.state!=='in' || sp!=='nhl') return false;
  const txt=String(g.sit?.play||'')+' '+String(g.detail||'')+' '+String(g.sit?.dd||'');
  return /5[- ]on[- ]3|two[- ]man advantage|5v3/i.test(txt);
}
function laEvent(id){const e=laEvents.get(String(id));if(!e) return null;if(Date.now()-e.at>2600){laEvents.delete(String(id));return null;}return e;}
function fbRunFromSummary(g,d){
  const drives=[];
  const dr=(d&&d.drives)||{};
  for(const x of dr.previous||[]) drives.push(x);
  if(dr.current && !drives.some(x=>String(x.id)===String(dr.current.id))) drives.push(dr.current);
  const seq=[]; let last=[0,0];
  const add=(team,drive,pts)=>{ const L=seq[seq.length-1]; if(L&&L.team===team&&L.drive===drive){L.pts+=pts;return;} seq.push({team:team,drive:drive,pts:pts}); };
  if(drives.length){
    for(const x of drives){
      for(const p of x.plays||[]){
        const a=parseFloat(p.awayScore), h=parseFloat(p.homeScore);
        if(!Number.isFinite(a)||!Number.isFinite(h)) continue;
        const da=a-last[0], dh=h-last[1];
        if(da>0) add(0,String(x.id),da);
        if(dh>0) add(1,String(x.id),dh);
        last=[a,h];
      }
    }
  }else{
    let k2=0;
    for(const p of (d&&d.scoringPlays)||[]){
      const a=parseFloat(p.awayScore), h=parseFloat(p.homeScore);
      if(!Number.isFinite(a)||!Number.isFinite(h)) continue;
      const da=a-last[0], dh=h-last[1];
      if(da>0) add(0,'s'+(k2++),da);
      if(dh>0) add(1,'s'+(k2++),dh);
      last=[a,h];
    }
  }
  if(!seq.length) return null;
  const team=seq[seq.length-1].team; let poss=0, pts=0;
  for(let i=seq.length-1;i>=0&&seq[i].team===team;i--){poss++;pts+=seq[i].pts;}
  return {team:team,poss:poss,pts:pts};
}
function laRun(id,sp){
  const r=laRuns.get(String(id));
  if(sp==='nfl'||sp==='cfb'){
    // Football run stays marked while the unanswered 3+ scoring-possession streak stands (cleared when the opponent scores or the game ends).
    const sm0=sumWPCache.get(sp+':'+String(id));
    const sm=sm0&&sm0.fbRun;
    if(sm && (!r || sm0.at>=(r.at||0))){
      if(sm.poss<3) return null;
      return {team:sm.team,pts:sm.pts,poss:sm.poss,at:sm0.at};
    }
    if(!r) return null;
    if((r.poss||0)<3) return null;
    return r;
  }
  if(!r) return null;if(r.pts<laRunNeed(sp)) return null;if(Date.now()-r.at>45000) return null;return r;
}
function laFinalFx(id,sp){const t=laFinalAt(id,sp);return !!t && Date.now()-t<=LA_FW_TAKE;}
function laTheme(g){
  if(g._laTheme!==undefined) return g._laTheme;
  if(isGameBreak(g)) return null;
  const sp=g._laSport||sport;
  if(sp==='ufc'||g.state!=='in') return null;
  const a=parseFloat(g.teams[0].score)||0, h=parseFloat(g.teams[1].score)||0, m=Math.abs(a-h), tot=a+h;
  const p=+g.period||0, sec=laClockSec(g.clock), ot=laIsOT(g), fb=(sp==='nfl'||sp==='cfb');
  // upset
  let upset=false;
  if(a!==h){
    const dog=upsetDogIndex(g);
    if(dog>=0 && ((a>h?0:1)===dog)){
      const late = sp==='nhl' ? p>=3 : p>=3;
      const ml=parseFloat(String(g.teams[dog].ml||'').replace('+',''));
      const strong = (Number.isFinite(ml)&&ml>=150) || sp==='cfb' || ml!==ml;
      if(late && strong) upset=true;
    }
  }
  if(upset) return 'upset';
  if(ot) return 'ot';
  // clutch
  let clutch=false;
  if(fb && p>=4 && m<=8) clutch=true;
  if(fb && p>=4 && g.sit?.rz && m<=8) clutch=true;
  if(sp==='nba' && p>=4 && sec!=null && sec<=300 && m<=6) clutch=true;
  if(sp==='nhl' && p>=3 && m<=1) clutch=true;
  if(clutch) return 'fire';
  // blowout
  let blow=false;
  if(fb && ((p>=3&&m>=21)||(p===2&&m>=24))) blow=true;
  if(sp==='nba' && ((p===3&&m>=22)||(p>=4&&m>=18))) blow=true;
  if(sp==='nhl' && p>=2 && m>=4) blow=true;
  if(blow) return 'blow';
  // frozen
  let cold=false;
  const half2 = p>2 || (p===2 && sec!=null && sec<= (fb?450:360));
  if(fb && half2 && tot<=13) cold=true;
  if(sp==='nba' && p>=2 && tot<= (p===2?80: p===3?120:160)) cold=true;
  if(sp==='nhl' && p>=2 && tot<=1) cold=true;
  if(cold) return 'cold';
  return null;
}
function laPill(cls,txt){return '<span class="la-pill '+cls+'">'+txt+'</span>';}
function laDecor(g){
  if(isGameBreak(g)) return {cls:'',layers:'',pills:'',style:'',poss:-1,rteam:-1,fxk:'',pp:-1};
  const th=laTheme(g), id=String(g.id);
  const out={cls:'',layers:'',pills:'',style:'',poss:-1,rteam:-1,fxk:'',pp:-1};
  if(th==='upset'){out.cls=' la-upset';out.layers='<i class="la-laser" aria-hidden="true"><i></i></i>';out.pills=laPill('la-p-upset','UPSET ALERT');}
  else if(th==='ot'){out.cls=' la-ot';out.layers='<i class="la-laser" aria-hidden="true"><i></i></i>';out.pills=laPill('la-p-ot',laIsSO(g)?'SHOOTOUT':'OT');}
  else if(th==='fire'){out.cls=' la-fire';out.pills=laPill('la-p-clutch','🔥 CLUTCH');}
  else if(th==='blow'){const a=parseFloat(g.teams[0].score)||0,h=parseFloat(g.teams[1].score)||0;out.cls=' la-blow'+(a>=h?' la-tilt-l':' la-tilt-r');out.layers='';out.pills=laPill('la-p-blow','BLOWOUT');}
  else if(th==='cold'){out.cls=' la-cold';out.pills=laPill('la-p-cold','❄️ COLD · SLOW');}
  const run=g.state==='in'?laRun(id,g._laSport||sport):null;
  if(run){out.cls+=' la-run';out.rteam=run.team;out.style+='--runc:'+rtHex(g.teams[run.team].color)+';';out.layers+='<i class="la-laser" aria-hidden="true"><i></i></i>';out.pills+=laPill('la-p-run','⚡ RUN');}
  const ev=laEvent(id);
  if(ev && g.state==='in'){out.cls+=' la-flash'+(ev.i?' la-flash-h':' la-flash-a');out.style+='--fc:'+rtHex(g.teams[ev.i].color)+';--fd:-'+(Date.now()-ev.at)+'ms;';out.fxk=String(ev.at);}
  const sp=g._laSport||sport, sec=laClockSec(g.clock), per=+g.period||0;
  if(g.state==='in' && !th){
    if((sp==='nfl'||sp==='cfb') && g.sit?.rz){out.cls+=' la-rz';}
    if(sp==='nhl' && per>=3 && /empty net|pulled/i.test(String(g.sit?.play||'')+' '+String(g.detail||''))){out.cls+=' la-en';out.pills+=laPill('la-p-en','🥅 EMPTY NET');}
  }
  if(g.state==='in' && sp==='nba' && per>=4 && sec!=null && sec>0 && sec<=120 && Math.abs((parseFloat(g.teams[0].score)||0)-(parseFloat(g.teams[1].score)||0))<=5){out.cls+=' la-buzzer';out.pills+=laPill('la-p-buzz','🔥 DOWN TO THE WIRE');}
  if(g.sit?.possId){const pi=g.teams.findIndex(t=>String(t.tid)===String(g.sit.possId)); if(pi>=0) out.poss=pi;}
  // NFL/CFB two-minute drill (Q2/Q4/OT, clock <= 2:00; skip Q4/OT if leading team is up >8 pts and has the ball)
  if(g.state==='in' && (sp==='nfl'||sp==='cfb') && sec!=null && sec>0 && sec<=120 && (per===2||per>=4) && !/la-blow/.test(out.cls)){
    const _a=parseFloat(g.teams[0]?.score)||0, _h=parseFloat(g.teams[1]?.score)||0, _lead=_a>_h?0:(_h>_a?1:-1);
    const _iced = per>=4 && Math.abs(_a-_h)>8 && _lead>=0 && out.poss===_lead;
    if(!_iced){out.cls+=' la-2min';out.pills+=laPill('la-p-2min','⏱ 2-MIN DRILL');}
  }
  // NHL power play
  if(g.state==='in' && sp==='nhl'){
    const txt=String(g.sit?.play||'')+' '+String(g.detail||'')+' '+String(g.sit?.dd||'');
    if(/power[ -]?play|\bPP\b|advantage/i.test(txt) && !/power play goal|\bPPG\b/i.test(String(g.sit?.play||''))){
      out.cls+=' la-pp';out.pills+=laPill('la-p-pp','PP');
      const ab=g.teams.map(t=>String(t.name||'').toUpperCase());
      const m=/([A-Z]{2,4})\s+(?:on the\s+)?power[ -]?play/i.exec(txt);
      if(m){const k=ab.indexOf(m[1].toUpperCase()); if(k>=0) out.pp=k;}
      if(out.pp==null||out.pp<0){ if(g.sit?.ppId){const k=g.teams.findIndex(t=>String(t.tid)===String(g.sit.ppId)); if(k>=0) out.pp=k;} }
    }
  }
  if(g.state==='post'){
    const fwAt=laFinalAt(id,g._laSport);
    if(fwAt){
      const w=laFwWinner(g); out.style+='--fwc:'+(w>=0?rtHex(g.teams[w].color):'#fde68a')+';';
      out.cls+=' la-fwkeep';
      if(Date.now()-fwAt<=LA_FW_TAKE && !LA_RM()){out.cls+=' la-finalfx';out.layers=laFwOverlay(g,fwAt);}
    }
  }
  if(/la-rz/.test(out.cls)) out.layers+='<i class="la-laser" aria-hidden="true"><i></i></i>';
  else if(/la-(buzzer|en|2min|pp)/.test(out.cls) && !/la-laser/.test(out.layers)) out.layers+='<i class="la-laser" aria-hidden="true"><i></i></i>';
  // MLB: runners in scoring position / bases loaded, no-hitter watch
  if(sp==='mlb' && g.state==='in' && g.sit){
    if(g.sit.on2||g.sit.on3){out.cls+=' la-risp'; if(!/la-laser/.test(out.layers)) out.layers+='<i class="la-laser" aria-hidden="true"><i></i></i>';}
    const hits=(g.teams||[]).map(t=>t.hits).filter(h=>h!=null);
    if(hits.length===2 && hits.some(h=>+h===0) && (+g.period||0)>=6) out.cls+=' la-nohit';
  }
  // SD-63 high-leverage situations
  const sitEv=g.state==='in'?laSitGet(id,sp):null;
  if(sitEv && (sitEv.kind==='to'||sitEv.kind==='pick6'||sitEv.kind==='scoop')){
    const isScoop=sitEv.kind==='scoop';
    const p6=sitEv.kind==='pick6'||isScoop;
    out.cls+=' la-to'+(p6?' la-pick6':'');
    out.style+='--tod:-'+(Date.now()-sitEv.at)+'ms;';
    if(p6 && sitEv.i>=0){ out.style+='--fc:'+rtHex(g.teams[sitEv.i].color)+';'; if(!out.fxk){ out.cls+=' la-flash'+(sitEv.i?' la-flash-h':' la-flash-a'); out.fxk='p6'+sitEv.at; } }
    out.p6=p6; out.sitAt=sitEv.at;
    out.pills+=laPill(p6?'la-p-pick6':'la-p-to',isScoop?'🚨 SCOOP & SCORE':(p6?'🚨 PICK-6':'🚨 TURNOVER'));
  }
  if(sitEv && sitEv.kind==='hat'){
    out.hat=true; out.hatI=sitEv.i; out.hatAt=sitEv.at;
    out.cls+=' la-hat';
    if(!out.fxk){ out.cls+=' la-flash'+(sitEv.i?' la-flash-h':' la-flash-a'); out.style+='--fc:'+rtHex(g.teams[sitEv.i].color)+';--fd:-'+(Date.now()-sitEv.at)+'ms;'; out.fxk='hat'+sitEv.at; }
  }
  const f4=la4thInfo(g);
  if(f4){ out.cls+=' la-4th'; out.pills+=laPill('la-p-4th',f4.goal?'🔥 4TH &amp; GOAL':'🔥 4TH DOWN'); }
  if(laPP53(g)){
    out.cls=out.cls.replace(/ la-pp(?!\w)/g,'');
    out.pills=out.pills.replace(/<span class="la-pill la-p-pp">PP<\/span>/,'');
    out.cls+=' la-pp la-pp53'; out.pills+=laPill('la-p-pp53','⚡⚡ 5-ON-3 PP');
    if(!/la-laser/.test(out.layers)) out.layers+='<i class="la-laser" aria-hidden="true"><i></i></i>';
  }
  const lc=sp==='nba'&&g.state==='in'?laLeadGet(id):null;
  if(lc){
    out.cls+=' la-leadchg'; out.style+='--lcc:'+rtHex(g.teams[lc.i]?.color)+';--lcd:-'+(Date.now()-lc.at)+'ms;';
    out.pills+=laPill('la-p-leadchg','🔄 LEAD CHANGE');
  }
  if(g.state==='post' && laIsWalk(g)){
    out.cls+=' la-walkoff';
    const fwAt=laFinalAt(id,sp);
    if(Date.now()-fwAt<=LA_FW_TAKE && !LA_RM()){ out.layers=laFwOverlay(g,fwAt,null,true); }
  }
  return out;
}
function laPlusKind(sp){return sp==='nhl'?' la-plus-ice':'';}
function laPing(cls){return /la-(rz|ot|buzzer|en|run|2min|pp|upset|risp)/.test(cls||'');}
function hudFieldPos(g){
  const s=g.sit; if(!s) return null;
  const A=g.teams[0],H=g.teams[1];
  const txt=String(s.posTxt||'').trim();
  let pos=null;
  const m=/^([A-Za-z]{2,4})\s+(\d{1,2})$/.exec(txt);
  if(m){
    const ab=m[1].toUpperCase(), n=+m[2];
    if(ab===String(A.name).toUpperCase()) pos=n;
    else if(ab===String(H.name).toUpperCase()) pos=100-n;
  }else if(/^50$/.test(txt)||/^midfield$/i.test(txt)) pos=50;
  if(pos==null&&s.yl!=null&&s.yl!==''&&Number.isFinite(+s.yl)) pos=100-(+s.yl);
  if(pos==null||!Number.isFinite(pos)) return null;
  return Math.max(0,Math.min(100,pos));
}
function fmFail(img){const m=img.closest('.fmkr');if(m)m.classList.add('nologo');img.remove();}
function tugFail(img){const m=img.closest('.tug-puck');if(m)m.classList.add('nologo');img.remove();}
function segFail(img){const m=img.closest('.seg-mk');if(m)m.classList.add('nologo');img.remove();}
function nbaHudHTML(g){
  if(!g.period) return '';
  let out=''; // v2.2: bottom CLOCK row removed from live NBA cards (top-right LIVE pill is the only clock)
  // Real scoring run ONLY from live score-delta tracker (laRun) or explicit ESPN play text
  let runHTML='';
  const r=laRun(g.id,'nba');
  if(r&&g.teams[r.team]){
    runHTML='<span class="hud-run">🔥 '+esc(g.teams[r.team].name)+' '+r.pts+'-0 RUN ▶</span>';
  }else{
    const txt=String(g.sit?.play||'')+' '+String(g.sit?.dd||'');
    const rm=/\b(\d{1,2})\s*[-–]\s*(\d{1,2})\s+run\b/i.exec(txt);
    if(rm){
      const before=txt.slice(0,rm.index), after=txt.slice(rm.index+rm[0].length);
      let tm='';
      for(const t of g.teams){
        const names=[t.name,t.nick,t.loc,t.full].map(x=>String(x||'').trim()).filter(Boolean);
        if(names.some(n=>{const re=new RegExp('\\b'+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i');return re.test(before)||re.test(after);})){ tm=String(t.name).toUpperCase(); break; }
      }
      runHTML='<span class="hud-run">🔥 '+(tm?esc(tm)+' ':'')+rm[1]+'-'+rm[2]+' RUN ▶</span>';
    }
  }
  if(runHTML) out+='<div class="hudrow hudsub"><span class="hudtag">RUN</span>'+runHTML+'</div>';
  return out;
}
function mlbHudHTML(g){
  const s=g.sit, d=String(g.detail||'');
  const hasSit=s&&(s.on1||s.on2||s.on3||Number.isFinite(+s.balls)||Number.isFinite(+s.strikes)||Number.isFinite(+s.outs));
  const halfM=/\b(top|bot(?:tom)?|mid|end)\b/i.exec(d);
  if(!hasSit&&!halfM) return '';
  const o1=!!s?.on1, o2=!!s?.on2, o3=!!s?.on3;
  const base=(x,y,on)=>'<rect x="'+(x-6.5)+'" y="'+(y-6.5)+'" width="13" height="13" rx="1.8" transform="rotate(45 '+x+' '+y+')" class="mb-b'+(on?' on':'')+'"/>';
  const dia='<svg class="mb-dia" viewBox="0 0 64 64" aria-hidden="true">'
    +'<path d="M32 13 L51 32 L32 51 L13 32 Z" fill="rgba(16,185,129,.12)" stroke="rgba(148,163,184,.38)" stroke-width="1.5"/>'
    +base(32,13,o2)+base(13,32,o3)+base(51,32,o1)
    +'<polygon points="32,46 37,50 35,55 29,55 27,50" fill="rgba(226,232,240,.65)" stroke="#94a3b8" stroke-width="1"/>'
    +'</svg>';
  const dots=(n,max,cls)=>{
    let h='<span class="mb-dots '+cls+'">';
    for(let i=0;i<max;i++) h+='<b'+(i<n?' class="on"':'')+'></b>';
    return h+'</span>';
  };
  const bN=s&&s.balls!=null&&s.balls!==''&&Number.isFinite(+s.balls)?Math.max(0,Math.min(3,+s.balls)):null;
  const sN=s&&s.strikes!=null&&s.strikes!==''&&Number.isFinite(+s.strikes)?Math.max(0,Math.min(2,+s.strikes)):null;
  const oN=s&&s.outs!=null&&s.outs!==''&&Number.isFinite(+s.outs)?Math.max(0,Math.min(2,+s.outs)):null;
  const cnt=(bN!=null||sN!=null||oN!=null)?'<div class="mb-cnt">'
    +(bN!=null?'<span class="k">B</span>'+dots(bN,3,'b'):'')
    +(sN!=null?'<span class="k">S</span>'+dots(sN,2,'s'):'')
    +(oN!=null?'<span class="k">O</span>'+dots(oN,2,'o'):'')
    +'</div>':'';
  const [A,H]=g.teams;
  let bat='';
  if(halfM){
    const h0=halfM[1].toLowerCase();
    const isTop=h0==='top', isBot=h0.startsWith('bot');
    const bt=isTop?A:(isBot?H:null);
    const tri=isTop?'▲ ':(isBot?'▼ ':'');
    const lg=bt&&bt.logo?'<img src="'+esc(bt.logo)+'" alt="" loading="lazy" onerror="this.remove()">':'';
    bat='<div class="mb-bat">'+lg+'<div class="t"><span>'+tri+esc(d)+'</span>'+(bt?'<small>'+esc(bt.name)+' at bat</small>':'')+'</div></div>';
  }
  let inn='';
  const ip=+g.period||0;
  if(ip>0){
    const tot=Math.max(9,ip);
    const hm=/\b(top|bot(?:tom)?|mid|end)\b/i.exec(d);
    const halfDone=hm&&/^(mid|end)/i.test(hm[1]);
    let cells='';
    for(let i=1;i<=tot;i++) cells+='<i class="'+(i<ip?'done':(i===ip?(halfDone?'done':'cur'):''))+'"></i>';
    inn='<div class="hudrow mb-inn"><span class="hudtag">INN</span><div class="mb-innb" style="--n:'+tot+'">'+cells+'</div><span class="hudclk">'+esc(d||('Inn '+ip))+'</span></div>';
  }
  return '<div class="hudrow hudmlb">'+dia+cnt+bat+'</div>'+inn;
}
function nhlHudHTML(g){
  const per=+g.period||0; if(!per) return '';
  const isSO=laIsSO(g);
  const tot=isSO?4:Math.max(3,per);
  const dur=per>3?300:1200;
  const rem=clockSecs(g.clock);
  const frac=isSO?1:(rem==null?0.5:Math.max(0,Math.min(1,1-rem/dur)));
  const [A,H]=g.teams;
  const sa=parseFloat(A.score)||0, sh=parseFloat(H.score)||0;
  const lead=sa>sh?A:(sh>sa?H:null);
  const col=lead&&/^#[0-9a-f]{6}$/i.test(lead.color||'')?lead.color:'#38bdf8';
  const logo=lead&&lead.logo?'<img src="'+esc(lead.logo)+'" alt="" loading="lazy" onerror="segFail(this)">':'';
  const mk='<span class="seg-mk ice'+(logo?'':' nologo')+'" style="left:'+Math.max(6,Math.min(94,frac*100)).toFixed(1)+'%;--sgc:'+col+'" aria-hidden="true">'+logo+'</span>';
  let labs='', bars='';
  for(let i=1;i<=tot;i++){
    const lb=i<=3?'P'+i:(isSO&&i===4?'SO':(i===4?'OT':(i-3)+'OT'));
    labs+='<span'+(i===per?' class="on"':'')+'>'+lb+'</span>';
    const w=i<per?100:(i===per?+(frac*100).toFixed(1):0);
    bars+='<div class="s"><div class="f nhl" style="width:'+w+'%"></div>'+(i===per?mk:'')+'</div>';
  }
  const perLbl=isSO?'SO':(per<=3?'P'+per:(per===4?'OT':(per-3)+'OT'));
  const clk=[g.clock,perLbl].filter(Boolean).join(' · ');
  let out='<div class="hudrow hudseg"><span class="hudtag">ICE</span><div class="seg"><div class="labs">'+labs+'</div><div class="bars">'+bars+'</div></div><span class="hudclk">'+esc(clk)+'</span></div>';
  // Real Power Play / Empty Net ONLY from ESPN situation or status text
  const txt=String(g.sit?.play||'')+' '+String(g.detail||'')+' '+String(g.sit?.dd||'');
  const isPP=!!g.sit?.pp || (/power[ -]?play|\bPP\b|advantage/i.test(txt) && !/power play goal|\bPPG\b/i.test(String(g.sit?.play||'')));
  const isEN=per>=3 && /empty net|pulled/i.test(txt);
  const pills=[];
  if(isPP){
    let pt='';
    if(g.sit?.ppId){ const f=g.teams.find(t=>String(t.tid)===String(g.sit.ppId)); if(f) pt=f.name; }
    if(!pt){ const m=/([A-Z]{2,4})\s+(?:on the\s+)?power[ -]?play/i.exec(txt); if(m){ const ab=g.teams.map(t=>String(t.name||'').toUpperCase()); if(ab.includes(m[1].toUpperCase())) pt=m[1].toUpperCase(); } }
    pills.push('<span class="hud-pp">⚡ '+(pt?esc(pt)+' ':'')+'POWER PLAY'+(g.sit?.ppClock?' · '+esc(g.sit.ppClock):'')+'</span>');
  }
  if(isEN) pills.push('<span class="hud-en">🥅 EMPTY NET</span>');
  if(pills.length) out+='<div class="hudrow hudsub"><span class="hudtag">ALERT</span>'+pills.join('')+'</div>';
  return out;
}
function ufcHudHTML(g){
  if(g.state!=='in') return '';
  const per=+g.period||0; if(!per) return '';
  const lt=ufcCardType(g);
  const tot=Math.max(per, g.rounds>=5?5:(g.rounds===3?3:(lt==='champ'||lt==='main'?5:3)));
  const secs=clockSecs(g.clock);
  // ESPN MMA clock counts down from 5:00 (300s) — bar shows time remaining in the round
  const left=secs==null?50:Math.max(0,Math.min(100,(Math.min(300,secs)/300)*100));
  const clap=secs!=null && secs<=10;
  const champR=tot>=5 && per>=4;
  let oct='';
  for(let i=1;i<=tot;i++){
    const cr=tot>=5 && i>=4?' cr':'';
    if(i<per) oct+='<div class="o done'+cr+'"><span>R'+i+' ✓</span></div>';
    else if(i===per) oct+='<div class="o cur'+cr+'"><span>R'+i+'</span></div>';
    else oct+='<div class="o'+cr+'"><span>R'+i+'</span></div>';
  }
  const clk=g.clock?esc(g.clock):'—';
  return '<div class="hudt hud-ufc'+(champR?' hud-cr':'')+(clap?' hud-clap':'')+'" aria-label="Round progress"><i class="uf-cage" aria-hidden="true"></i>'
    +'<div class="hudrow ufh-top"><span class="ufh-rd">ROUND '+per+'<small>/'+tot+'</small></span>'+(champR?'<span class="ufh-cr">🏆 CHAMPIONSHIP ROUNDS</span>':'<span class="ufh-cr bout">OCTAGON</span>')+(clap?'<span class="ufh-clap">🔔 10-SEC</span>':'')+'</div>'
    +'<div class="hudrow"><div class="oct">'+oct+'</div></div>'
    +'<div class="hudrow ufh-clkrow"><span class="ufh-clk">'+clk+'<small> left</small></span><div class="ufh-bar" role="progressbar" aria-label="Round clock"><i style="width:'+left.toFixed(1)+'%"></i></div><span class="ufh-tot">5:00</span></div></div>';
}
function ufSubFxHTML(g){
  return '<i class="uf-subfx" aria-hidden="true"><i class="uf-subwave"></i><i class="uf-subshock"></i><b class="uf-subbadge">🔒 SUBMISSION</b></i>';
}
function hudDupCls(g){
  if(g.state!=='in'||!['nba','mlb','nhl'].includes(sport)) return '';
  const hud=hudTrayHTML(g,rtWP(g)); if(!hud) return '';
  if(sport==='mlb') return hud.includes('hudmlb')?' hud-dup':'';
  if(sport==='nba') return hud.includes('hud-run')?' hud-dup':'';
  if(sport==='nhl'){ const t=String(liveSitLine(g)); return (hud.includes('hud-pp')&&/power[ -]?play|\bPP\b/i.test(t))||(hud.includes('hud-en')&&/empty net|pulled/i.test(t))?' hud-dup':''; }
  return '';
}
function hudDDInfo(g){
  const dd=String(g.sit?.dd||g.sit?.ddLong||'').replace(/\s+/g,' ').trim();
  if(!dd) return null;
  const m=/^\s*(1st|2nd|3rd|4th)\b/i.exec(dd);
  const dm=/&\s*(\d{1,2})\b/.exec(dd);
  const goal=/goal/i.test(dd);
  const short=dd.replace(/\s+(at|on)\s+.*$/i,'').trim();
  return {txt:short||dd, down:m?m[1].toLowerCase():'', dist:dm?+dm[1]:null, goal};
}
function hudTrayHTML(g,wp){
  if(g.state!=='in') return '';
  let h='';
  // v2.3: Legacy grey .hudfield removed for NFL/CFB (single green __v3TurfHTML is the sole field tracker). NBA/MLB/NHL HUDs kept.
  if(sport==='nba'){
    // SD-100: the hardwood .v3-court tracker replaces the legacy NBA RUN row (no duplicate run/momentum bar).
    if(!(typeof window.__v3CourtHTML==='function'&&window.__v3CourtHTML(g,g._laSport||sport))) h+=nbaHudHTML(g);
  }else if(sport==='mlb'){
    h+=mlbHudHTML(g);
  }else if(sport==='nhl'){
    h+=nhlHudHTML(g);
  }
  if(!h) return '';
  const sp=g._laSport||sport;
  const hc=['hudt'];
  if(sp==='nfl'||sp==='cfb'){ hc.push('hud-fb','hud-'+sp); if(isRedZoneGame(g)) hc.push('hud-rz'); }
  else if(sp==='nba'){ hc.push('hud-nba'); if(isCrunchGame(g)) hc.push('hud-clutch'); }
  else if(sp==='nhl'){ hc.push('hud-nhl'); if(h.includes('hud-pp')) hc.push('hud-ppx'); if(laPP53(g)) hc.push('hud-pp53x'); if(h.includes('hud-en')) hc.push('hud-enx'); }
  else if(sp==='mlb'){ hc.push('hud-mlb'); }
  return '<div class="'+hc.join(' ')+'" aria-label="Live game tracker">'+h+'</div>';
}
function enrichmentTagsHTML(g, sp) {
  const pills = [];
  if (g.series) pills.push('<span class="enr-pill ser">🏆 ' + esc(g.series) + '</span>');
  if (g.neutral) pills.push('<span class="enr-pill">NEUTRAL</span>');
  else if (g.confComp && (sp === 'cfb' || sp === 'nfl')) pills.push('<span class="enr-pill">CONF</span>');
  let prob = '';
  if (g.state === 'pre') {
    const ps = (g.probables || []).map((p, i) => p && p.name ? (g.teams[i].name + ': ' + p.name + (p.stat ? ' (' + p.stat + ')' : '')) : '').filter(Boolean);
    if (ps.length) prob = '<div class="enr-prob">' + (sp === 'nhl' ? '🥅 ' : '⚾ ') + esc(ps.join(' · ')) + '</div>';
    else {
      const aH = g.teams[0]?.road, hH = g.teams[1]?.home;
      if (aH && hH) prob = '<div class="enr-prob">Road ' + esc(aH) + ' · Home ' + esc(hH) + '</div>';
    }
  }
  return (pills.length ? '<div class="enr-tags">' + pills.join('') + '</div>' : '') + prob;
}
function finalSummaryStyleAHTML(g, sp) {
  if (!FEATURES.styleASummaries || g.state !== 'post') return '';
  const a = g.teams[0], h = g.teams[1];
  const sa = parseFloat(a?.score), sh = parseFloat(h?.score);
  const diff = (Number.isFinite(sa) && Number.isFinite(sh)) ? Math.abs(sa - sh) : null;
  const winIdx = h?.winner ? 1 : (a?.winner ? 0 : (sh > sa ? 1 : 0));
  const winTeam = g.teams[winIdx] || a;
  let badge = '📊 FINAL', bCls = '', stat = '';
  const det = String(g.detail || g.stDetail || '').toUpperCase();

  if (sp === 'ufc') {
    const fd = (g.fightDetails || []).join(' ');
    if (/KO|TKO/i.test(fd)) { badge = '💥 ' + (g.period ? 'R' + g.period + ' ' : '') + 'KO/TKO'; bCls = 'ko'; }
    else if (/SUB/i.test(fd)) { badge = '🥋 ' + (g.period ? 'R' + g.period + ' ' : '') + 'SUB'; bCls = 'hot'; }
    else { badge = '⚖️ DECISION'; }
    stat = winTeam.full + (g.clock ? ' · ' + g.clock : '');
  } else {
    if ((sa === 0 || sh === 0) && (sa > 0 || sh > 0)) { badge = '🧱 SHUTOUT'; bCls = 'shutout'; }
    else if (/OT|SO|F\/\d+/.test(det)) { badge = '🔥 ' + (det.includes('SO') ? 'SHOOTOUT' : 'OT'); bCls = 'hot'; }
    else if (diff !== null && ((sp === 'nhl' || sp === 'mlb') ? diff <= 1 : (sp === 'nfl' || sp === 'cfb') ? diff <= 3 : diff <= 4)) { badge = '⚡ THRILLER'; bCls = 'hot'; }
    else if (diff !== null && ((sp === 'nba') ? diff >= 20 : (sp === 'nfl' || sp === 'cfb') ? diff >= 17 : diff >= 4)) { badge = '💨 BLOWOUT'; }

    // Key stat from ESPN leaders or teamStats or headline (0 extra API calls)
    const wLeads = (g.leaders && g.leaders[winIdx]) || [];
    const topL = wLeads[0];
    if (topL && topL.who) {
      stat = topL.who + ' ' + topL.val + (topL.cat ? ' ' + topL.cat : '');
      if (wLeads[1] && wLeads[1].who === topL.who) stat += ', ' + wLeads[1].val + ' ' + wLeads[1].cat;
    } else if (g.headline) {
      stat = g.headline;
    } else {
      const ts = (g.teamStats && g.teamStats[winIdx]) || {};
      const fg = ts.fieldGoalPct || ts.savePct || ts.hits;
      if (fg) stat = winTeam.name + ' ' + fg + (ts.savePct ? ' SV%' : ts.fieldGoalPct ? '% FG' : ' H');
      else stat = winTeam.name + ' wins ' + (winIdx === 1 ? sh + '–' + sa : sa + '–' + sh);
    }
  }
  return '<div class="fs-line"><span class="fs-badge ' + bCls + '">' + esc(badge) + '</span><span class="fs-stat">' + esc(stat) + '</span></div>';
}
function marketPulseHTML(g, sp) {
  if (!FEATURES.marketPulse) return '';
  const cardSp = sp || g._laSport || sport;
  if (g.state === 'in' && typeof carryClosingLines === 'function') carryClosingLines([g], cardSp);
  const a = g.teams[0], h = g.teams[1];
  const hasOdds = g.spread || g.total || a?.ml || h?.ml || g.poly;
  if (!hasOdds) return '';
  if (typeof klOddsEmpty5050 === 'function' && klOddsEmpty5050(g)) return '';

  const rep = typeof window.__v3VegasReport === 'function' ? window.__v3VegasReport(g, cardSp) : null;

  // Compact single-row Vegas Recap strip on finished games (when odds were posted)
  if (g.state === 'post') {
    if (!rep || !rep.verdict) return '';
    const bits = [];
    if (rep.spread) bits.push('<span class="v3-vgf-item ' + rep.spread.cls + '"><b>' + esc(rep.spread.label) + '</b> ' + esc(rep.spread.short) + '</span>');
    if (rep.total) bits.push('<span class="v3-vgf-item ' + rep.total.cls + '"><b>' + esc(rep.total.label) + '</b> ' + esc(rep.total.short) + '</span>');
    return '<div class="v3-vg-final ' + rep.verdict.cls + '"><span class="v3-vgf-bits">' + bits.join('') + '</span></div>';
  }

  // Parse implied probabilities from Polymarket or Moneyline
  let pA = null, pH = null, src = 'Vegas ML';
  if (g.poly) {
    const ms = [...String(g.poly).matchAll(/(\d+)%/g)].map(m => +m[1]);
    if (ms.length >= 2) { pA = Math.max(0, Math.min(100, ms[0])); pH = 100 - pA; src = 'Market'; }
  }
  if (pA == null && a?.ml && h?.ml) {
    const mlToP = v => { const n = parseFloat(v); if (!Number.isFinite(n) || n === 0) return null; return n < 0 ? (-n) / (-n + 100) : 100 / (n + 100); };
    const pa0 = mlToP(a.ml), ph0 = mlToP(h.ml);
    if (pa0 && ph0) { const tot = pa0 + ph0; pA = Math.round((pa0 / tot) * 100); pH = 100 - pA; }
  }

  // SD-103: richer bar colors; lifts very dark team colors and separates similar pairs.
  const [colA, colH] = typeof wpBarColors === 'function' ? wpBarColors(a || {}, h || {}) : [oddsBarColor(a?.color).hex, oddsBarColor(h?.color).hex];
  const verdictHTML = '<span class="mp-src">' + src + '</span>'; // v2.1.1: Vegas-verdict badge (ON PAR etc.) removed

  let bar = '';
  if (pA != null && pH != null) {
    bar = '<div class="mp-bar-hdr"><span>' + esc(a.name) + ' ' + pA + '%</span>' + verdictHTML + '<span>' + pH + '% ' + esc(h.name) + '</span></div>'
      + '<div class="mp-bar" style="--split:' + pA + '%"><div class="mp-seg" style="width:' + pA + '%;background:' + colA + '"></div><div class="mp-seg" style="width:' + pH + '%;background:' + colH + '"></div><i class="mp-tick" aria-hidden="true"></i></div>';
  } else if (g.state === 'in' && rep && rep.verdict) {
    bar = '<div class="mp-bar-hdr"><span>Vegas Line Check</span>' + verdictHTML + '</div>';
  }

  // Subtle line-movement arrows from g.lm
  const mv = (o, c) => {
    const a0 = parseFloat(o), b0 = parseFloat(c);
    if (!Number.isFinite(a0) || !Number.isFinite(b0) || Math.abs(b0 - a0) < 0.4) return '';
    return b0 > a0 ? '<span class="mp-mv up">↑</span>' : '<span class="mp-mv dn">↓</span>';
  };
  const spMv = mv(g.lm?.ho, g.lm?.hc) || mv(g.lm?.ao, g.lm?.ac);
  const totMv = mv(g.lm?.to, g.lm?.tc);
  const mlHTML = (a?.ml || h?.ml)
    ? ((a.ml ? '<span class="ml-side">' + esc(a.name) + ' <b>' + esc(a.ml) + '</b></span>' : '')
      + (a.ml && h.ml ? '<span class="ml-sep" aria-hidden="true">·</span>' : '')
      + (h.ml ? '<span class="ml-side">' + esc(h.name) + ' <b>' + esc(h.ml) + '</b></span>' : ''))
    : '';

  const chip = (label, val, liveTrack, extraCls) => {
    if (!val) return '';
    const cls = (liveTrack ? (' vg-' + liveTrack.cls) : '') + (extraCls ? (' ' + extraCls) : '');
    const sub = liveTrack ? '<em class="v3-vg-sub ' + liveTrack.cls + '">' + esc(liveTrack.short) + '</em>' : '';
    return '<div class="mp-chip' + cls + '"' + (liveTrack ? ' title="' + esc(liveTrack.detail) + '"' : '') + '>'
      + '<small>' + label + '</small><span>' + val + '</span>' + sub + '</div>';
  };

  const spreadVal = g.state === 'in' && rep ? (rep.spread?.label || g.spread || '') : (g.spread || '');
  const chips = chip('Spread', spreadVal ? (esc(spreadVal) + spMv) : '', g.state === 'in' && rep ? rep.spread : null, 'mp-sp')
    + chip('Total O/U', g.total ? (esc(String(g.total)) + totMv) : '', g.state === 'in' && rep ? rep.total : null, 'mp-ou')
    + chip('Moneyline', mlHTML, null, 'mp-ml');
  if (!bar && !chips) return '';
  return '<div class="mp-wrap' + (g.state === 'in' && rep ? ' v3-vg-live' : '') + '">' + bar
    + (chips ? '<div class="mp-chips">' + chips + '</div>' : '')
    + '</div>';
}
function klVibrantTeamHex(t){
  const pick=c=>{ const h=rtHex(c).replace('#',''); if(h.length!==6) return {hex:'#38bdf8',lum:0.3}; const ch=i=>{const v=parseInt(h.slice(i,i+2),16)/255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);}; return {hex:'#'+h,lum:0.2126*ch(0)+0.7152*ch(2)+0.0722*ch(4)}; };
  const p=pick(t&&t.color);
  if(p.lum>=0.014 && p.lum<=0.78) return p.hex;
  if(t&&t.alt){ const a=pick(t.alt); if(a.lum>=0.06 && a.lum<=0.86) return a.hex; }
  return p.lum>0.78 ? '#94a3b8' : '#64748b';
}
function klColorState(g, sp){
  const empty={state:'',wpA:null,wpH:null,hasOdds:false};
  if(!FEATURES.colorMixB||!g||g.state==='post'||!Array.isArray(g.teams)||g.teams.length<2) return empty;
  const s=sp||g._laSport||sport;
  if(s==='ufc'||s==='boxing'||s==='racing'||s==='pga') return empty;
  let info=null;
  try{ info=typeof rtWPInfo==='function'?rtWPInfo(g,s):null; }catch{}
  if(!info||!Array.isArray(info.wp)||info.wp.length<2||info.src==='none') return empty;
  const wpA=Math.max(1,Math.min(99,Math.round(info.wp[0]))), wpH=100-wpA;
  const hi=Math.max(wpA,wpH);
  let state='';
  if(g.state==='in'){
    let dog=-1;
    try{ dog=typeof upsetDogIndex==='function'?upsetDogIndex(g,s):-1; }catch{}
    const sa=parseFloat(g.teams[0].score), sh=parseFloat(g.teams[1].score);
    const dogLeads=dog>=0&&Number.isFinite(sa)&&Number.isFinite(sh)&&(dog===0?sa>sh:sh>sa);
    const dogFavNow=dog>=0&&(dog===0?wpA>=54:wpH>=54);
    if(dogLeads||dogFavNow){
      state='upset';
    }else if(hi>=85){
      state='heavy';
    }else{
      let crunch=false, rz=false;
      try{ crunch=typeof isCrunchGame==='function'&&isCrunchGame(g,s); }catch{}
      try{ rz=typeof isRedZoneGame==='function'&&isRedZoneGame(g); }catch{}
      if(hi<=68||crunch||rz) state='close';
    }
  }else if(g.state==='pre'){
    if(hi>=76) state='heavy';
    else if(hi<=58) state='close';
  }
  return {state,wpA,wpH,hasOdds:true};
}
if(typeof registerFeature==='function') registerFeature('colorMixB',{classify:klColorState});

// === card ===
function card(g){
  const cardSp=g._laSport||sport;
  if(cardSp==='ufc') return ufcCard(g);
  const hasFav=g.teams.some(t=>isFav(t.name));
  const fl=flashInfo(g);
  const [A,H]=g.teams, ca=klVibrantTeamHex(A), ch=klVibrantTeamHex(H);
  const accentColor=rtAccent(g);
  const bg='linear-gradient(180deg,#10182b 0%,#080d18 100%)';
  const klSt=klColorState(g,cardSp);
  const favored=g.state==='pre'&&g.spread?(g.spread.toUpperCase().includes(g.teams[0].name)?g.teams[0]:g.teams[1]):null;
  const kh=kalshiHref(g);
  const laD=laDecor(g);
  const laSlamEv=laEvent(g.id), laSlamCard=!!(laSlamEv&&g.state==='in'&&laIsSlam(g._laSport||sport,laSlamEv.d,g));
  const rows=g.teams.map((t,i)=>{
    const lost=rtLost(g,i);
    const rowCol=klVibrantTeamHex(t);
    const logo=t.logo?'<img class="rt-logo" src="'+esc(espnImg(t.logo,g.state==='post'?96:116))+'" alt="" loading="lazy" data-team="'+esc(t.name)+'" data-game="'+esc(g.id)+'">':'<span class="rt-ab" style="background:'+rowCol+'" data-team="'+esc(t.name)+'" data-game="'+esc(g.id)+'">'+esc(t.name)+'</span>';
    const poss=g.state==='in'&&g.sit?.possId&&String(g.sit.possId)===String(t.tid)&&(cardSp==='nfl'||cardSp==='cfb')?'<span class="rt-poss" title="Possession">🏈</span>':'';
    const tos=fbTimeoutsHTML(g,i);
    const laT=laTheme(g), laEv=laEvent(g.id);
    const laSA=parseFloat(g.teams[0].score)||0, laSH=parseFloat(g.teams[1].score)||0;
    const laTrail=laT==='blow' && ((i===0&&laSA<laSH)||(i===1&&laSH<laSA));
    const laLead=laT==='blow' && ((i===0&&laSA>laSH)||(i===1&&laSH>laSA));
    const laPop=laEv&&laEv.i===i&&g.state==='in';
    const laHatRow=!!(laD.hat&&laD.hatI===i&&g.state==='in');
    let right='';
    if(g.state==='pre'){
      const isF=favored&&t.name===favored.name;

      // SD-103: team-row ML pills removed (duplicate of the MONEYLINE box in the odds strip below); keep line-move arrows.
      const pm=pctMove(g,i);
      right=pm?'<span class="rt-ml">'+pm+'</span>':'';
    }else{
      const flash=fl&&fl.ch[i]&&g.state==='in';
      right=(laLead?'<span class="la-margin">+'+Math.abs(laSA-laSH)+'</span>':'')+(laHatRow?'<b class="la-plus la-plus-hat">🎩 HAT TRICK</b>':'')+(laPop&&laIsSlam(g._laSport||sport,laEv.d,g)?'<b class="la-plus la-plus-slam">GRAND SLAM</b>':!laHatRow&&laPop&&laTagText(g._laSport||sport,laEv.d)?'<b class="la-plus'+laPlusKind(g._laSport||sport)+'">'+esc(laTagText(g._laSport||sport,laEv.d))+'</b>':'')+'<span class="score rt-score'+(flash?' score-flash score-red':'')+(laPop?' la-pop':'')+'" data-open="'+esc(g.id)+'"'+(laPop?' style="--popc:'+laPopColor(t.color)+';--v22-fd:-'+Math.max(0,Date.now()-laEv.at)+'ms'+'"':(flash?' style="animation-delay:-'+fl.el+'ms"':''))+'>'+laScoreSwapHTML(laPop,laPop?laEv.d:0,t.score)+'</span>';
    }
    const laSide=(laLead?'<i class="la-accent" aria-hidden="true"></i>':'')+(/(^| )la-run( |$)/.test(laD.cls)&&laD.rteam===i?'<i class="la-accent la-accent-run" aria-hidden="true"></i>':'')+(/la-pp/.test(laD.cls)&&laD.pp===i?'<i class="la-poss la-poss-pp" aria-hidden="true"></i>':'')+(/la-(rz|run|en|buzzer|2min)/.test(laD.cls)&&laD.poss===i?'<i class="la-poss" aria-hidden="true"></i>':'');
    const isLeadRow=g.state!=='pre'&&!lost&&laSA!==laSH&&((i===0&&laSA>laSH)||(i===1&&laSH>laSA));
    return '<div class="rt-row'+(lost?' dim':'')+(isLeadRow?' kl-lead':'')+(laTrail?' la-trail':'')+'" style="--rc:'+rowCol+'">'+laSide+'<button class="star '+(isFav(t.name)?'on':'')+'" data-fav="'+esc(t.name)+'" aria-label="Favorite '+esc(t.name)+'">'+(isFav(t.name)?'★':'☆')+'</button>'+logo+'<span class="rt-name"><span class="team-hit" data-team="'+esc(t.name)+'" data-game="'+esc(g.id)+'" style="cursor:pointer"><b class="kl-tm-code">'+esc(t.name)+'</b>'+(t.record?' <small>'+esc(t.record)+'</small>':'')+'</span>'+poss+tos+'</span>'+right+'</div>';
  }).join('');
  const wp=rtWP(g);
  const wpi=g.state==='post'?null:rtWPInfo(g);
  // One win-chance bar per card: Market Pulse wins when it renders a probability bar; otherwise keep the older rtWPBarHTML bar.
  const mpHTML=marketPulseHTML(g,cardSp);
  const wpHTML=mpHTML.includes('class="mp-bar"')?'':rtWPBarHTML(g,wpi);
  const sitLine=liveSitLine(g);
  const hot=hotLabel(g);
  const upset=upsetLabel(g,cardSp);
  const el=rtElapsed(g);
  const ou=g.total?'O/U '+g.total:'';
  const line=g.state==='pre'?[g.spread,ou].filter(Boolean).join(' · '):'';
  // indoor football: weather text already ends with 🏟️; if there's no forecast (e.g. >7 days out) still show the indoor icon
  const wxTxt=g.weather||(g.indoor?'🏟️':'');
  const wxTop=(!indoorSport(cardSp)&&wxTxt)?'<span class="rt-wx"> · '+esc(wxTxt)+'</span>':'';
  const ps='';
  // odds line only when there is no parlay strip (the strip already shows spread/total); no Details link
  const meta=(!ps&&line)?'<div class="meta" style="flex-wrap:nowrap;overflow:hidden;gap:6px"><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+line.split(' · ').map(x=>/^O\/U\s/i.test(x)?'<span class="od-tot">O/U</span> <span class="od-totn">'+esc(x.replace(/^O\/U\s*/i,''))+'</span>':oddsLegHTML(g,x)).join('<span class="od-sep"> · </span>')+(g.state==='pre'?spreadMove(g):'')+'</span></div>':'';
  const fbSp=fbSpecialState(g);
  const fbBrk=fbBreakInfo(g);
  const fbImp=fbImpactState(g);
  const sw=g.state==='in'?computeSweatIndex(g,cardSp):0;
  const wOn=!!watchedGames[cardSp+':'+String(g.id)];
  const wBtn=g.state!=='post'?'<button type="button" class="watch-btn'+(wOn?' on':'')+'" data-watch-game="'+esc(g.id)+'" data-watch-sp="'+esc(cardSp)+'" aria-pressed="'+wOn+'" title="'+(wOn?'Alerts ON (tap to mute)':'Crunch-time / Red Zone alerts')+'">🔔</button>':'';
  const momentBanner=(typeof window.__v3MomentStripHTML==='function')?window.__v3MomentStripHTML(g,cardSp,{hot,upset,fbSp,fbBrk,fbImp,laD,sw}):'';
  const swPill=smartTabRowHTML(smartStatePills(g,cardSp,sw,hot,upset,laD,momentBanner));
  const jumboHTML=(typeof window.__v3JumboHTML==='function')?window.__v3JumboHTML(g,cardSp):'';
  const turfHTML=(g.state==='in'&&(cardSp==='nfl'||cardSp==='cfb')&&typeof window.__v3TurfHTML==='function')?window.__v3TurfHTML(g,cardSp):'';
  const hasMarketBar=mpHTML.includes('class="mp-bar"');
  const courtHTML=(g.state==='in'&&!(cardSp==='nba'&&hasMarketBar)&&typeof window.__v3CourtHTML==='function')?window.__v3CourtHTML(g,cardSp):'';
  const sparkHTML=(g.state==='in'&&typeof window.__v3SparklineHTML==='function')?window.__v3SparklineHTML(g,cardSp):'';
  const saN=parseFloat(A.score)||0, shN=parseFloat(H.score)||0;
  const leadAttr=g.state==='in'?(saN>shN?' data-lead="a"':shN>saN?' data-lead="h"':' data-lead="t"'):'';
  const impBanner=!momentBanner&&fbImp?'<div class="fb-impact-banner '+fbImp.kind+'"><span>'+esc(fbImp.label)+'</span>'+(fbImp.detail?'<small>'+esc(fbImp.detail.slice(0,56))+'</small>':'')+'</div>':'';
  // Keep top-right header crisp & uncluttered: Sweat + TV channel + Bell + Live Clock (big moments live in the dedicated colorful Moment Strip!)
  const topRight=(momentBanner?'':(hot?'<span class="hot-pill">'+hot+'</span>':'')+(upset&&laTheme(g)!=='upset'?'<span class="upset-pill">'+upset+'</span>':'')+laD.pills)+tvPill(g)+wBtn+rtBadge(g);
  const cls=g.state==='in'?' live':g.state==='post'?' final':' pre';
  const evt=classifyEventTheme(g,cardSp);
  const evtHTML=evt?eventDecoHTML(evt):'';
  const wxProg=(typeof window.__klGameProg==='function')?window.__klGameProg(g,cardSp,el):null;
  const wxProgAttrs=wxProg?(
    (wxProg.wx?' data-wx-prog="'+esc(wxProg.wx)+'" data-wx-stage="'+wxProg.wxStage+'"':'')
    +(wxProg.duskStage?' data-dusk-stage="'+wxProg.duskStage+'"':'')
  ):'';
  const wxProgHTML=(wxProg && (wxProg.wx || wxProg.duskStage))?wxProg.html:'';
  return '<article class="game rt'+cls+(hasFav?' fav':'')+(fl?' flash':'')+(hot?' hot':'')+(sw>=75?' v3-sweat-hot':'')+(swPill?' has-smart-tab':'')+(jumboHTML?' v3-has-jumbo':'')+(fbImp?' '+fbImp.cls:'')+laD.cls+(laD.fxk&&laSlamCard?' la-slam':'')+'" data-gid="'+esc(cardSp+':'+g.id)+'" data-open="'+esc(g.id)+'" data-card-sport="'+esc(cardSp)+'"'+(klSt.state?' data-kl-st="'+klSt.state+'"':'')+(evt?' data-evt="'+esc(evt)+'"':'')+wxProgAttrs+leadAttr+' data-la="'+(laTheme(g)||'')+'"'+(laD.fxk?' data-fxk="'+esc(laD.fxk)+'"':'')+(/la-run/.test(laD.cls)?' data-run-side="'+(laD.rteam?'r':'l')+'"':'')+(laD.fxk&&(g._laSport||sport)==='nhl'?' data-burst="'+(laD.hat?'hat':'goal')+'"':'')+(laD.fxk&&laD.p6?' data-burst="pick6"':'')+(laD.fxk&&(g._laSport||sport)==='mlb'?' data-burst="'+(laSlamCard?'slam':'hr')+'"':'')+' style="'+laD.style+(fl?'animation-delay:-'+fl.el+'ms;':'')+'--glow:'+accentColor+';--rtbg:'+bg+';--a:'+ca+';--b:'+ch+';cursor:pointer">'
    +wxProgHTML+evtHTML+laD.layers+jumboHTML+'<div class="rt-top"><span class="rt-lg">'+esc(SPORTS[cardSp]?.label||SPORTS[sport].label)+(hasFav?' · <span class="pinned">★ PINNED</span>':'')+wxTop+'</span><span class="rt-tr">'+topRight+'</span></div>'+swPill
    +momentBanner+impBanner+rows+turfHTML+courtHTML+(turfHTML?'':wpHTML)
    +(sitLine&&!momentBanner?'<div class="live-line'+hudDupCls(g)+((cardSp==='nfl'||cardSp==='cfb')?' f1-play':'')+'" title="'+esc(sitLine)+'">'+(laPing(laD.cls)?'<i class="la-ping" aria-hidden="true"></i>':hot==='RED ZONE'?'<span class="ll-ico">🏈</span>':'')+'<span class="ll-txt">'+esc(sitLine)+'</span></div>':'')
    +(turfHTML?'':sparkHTML) /* v2.2: middle quarter-progress clock bar removed (top-right LIVE pill is the only clock) */
    +enrichmentTagsHTML(g,cardSp)+mpHTML+finalSummaryStyleAHTML(g,cardSp)+storyLineHTML(g)+hudTrayHTML(g,wp)+hlFootHTML(g,g._laSport||sport)+(fl?'<i class="flash-glow" aria-hidden="true" style="animation-delay:-'+fl.el+'ms"></i>':'')+'</article>';
}
function donutNthDow(y, m, dow, n) {
  const first = new Date(y, m - 1, 1).getDay();
  return 1 + ((dow - first + 7) % 7) + (n - 1) * 7;
}
function classifyEventTheme(g, sp) {
  try {
    if (typeof window.__donutPreviewEvent === 'string' && window.__donutPreviewEvent) {
      return window.__donutPreviewEvent === 'none' ? '' : window.__donutPreviewEvent;
    }
    if (typeof getSettings === 'function' && getSettings().holidayDecor === false) return '';
    if (!g) return '';
    const notes = (Array.isArray(g.notes) ? g.notes : []).map(n => (n && (n.headline || n.text)) || (typeof n === 'string' ? n : '')).join(' ') + ' ' + (g.event || '');
    if (/super bowl|world series|stanley cup final|nba finals|national championship|\bchampionship game\b/i.test(notes)) return 'championship';
    if (/opening day/i.test(notes)) return 'openingday';
    const d = g.date instanceof Date && !isNaN(g.date) ? g.date : null;
    if (!d) return '';
    const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
    if (m === 12 && (day === 24 || day === 25)) return 'christmas';
    if (m === 11) {
      const thx = donutNthDow(y, 11, 4, 4);
      if (day === thx) return 'thanksgiving';
      if (day === thx + 1) return 'blackfriday';
    }
    if ((m === 12 && day === 31) || (m === 1 && (day === 1 || day === 2))) return 'newyear';
    if (sp === 'cfb' && /\bbowl\b/i.test(notes)) return 'bowl';
    if (m === 1 && sp === 'nba' && day === donutNthDow(y, 1, 1, 3)) return 'mlk';
    if (m === 10 && day === 31) return 'halloween';
    if (m === 7 && day === 4) return 'july4';
    if (sp === 'mlb' && m === 3 && day >= 26 && day <= 29) return 'openingday';
    return '';
  } catch { return ''; }
}
const EVT_LABELS = {
  christmas: 'Christmas',
  thanksgiving: 'Thanksgiving',
  blackfriday: 'Black Friday',
  newyear: 'New Year',
  bowl: 'Bowl Game',
  championship: 'Championship',
  halloween: 'Halloween',
  july4: 'July 4th',
  openingday: 'Opening Day',
  mlk: 'MLK Day',
};
const EVT_ICONS = {
  christmas: '🎄',
  thanksgiving: '🍁',
  blackfriday: '🏷️',
  newyear: '✦',
  bowl: '🏈',
  championship: '🏆',
  halloween: '🎃',
  july4: '★',
  openingday: '⚾',
  mlk: '✦',
};
const EVT_WRAP = {
  christmas:    { kind: 'pine',     c: ['#166534', '#22c55e', '#15803d'], acc: ['#ef4444', '#facc15', '#38bdf8', '#f8fafc'] },
  thanksgiving: { kind: 'vine',     c: ['#92400e', '#ea580c', '#d97706'], acc: ['#dc2626', '#f59e0b', '#b45309'] },
  halloween:    { kind: 'web',      c: ['#a855f7', '#f97316', '#7e22ce'], acc: ['#f97316', '#c084fc'] },
  newyear:      { kind: 'confetti', c: ['#eab308', '#fde68a', '#94a3b8'], acc: ['#facc15', '#f8fafc', '#f59e0b', '#cbd5e1'] },
  bowl:         { kind: 'laurel',   c: ['#ca8a04', '#fbbf24', '#3b82f6'], acc: ['#fbbf24', '#60a5fa'] },
  championship: { kind: 'laurel',   c: ['#b45309', '#fbbf24', '#fde047'], acc: ['#fde047', '#f59e0b'] },
  july4:        { kind: 'bunting',  c: ['#1e40af', '#dc2626', '#f8fafc'], acc: ['#dc2626', '#f8fafc', '#3b82f6'] },
  openingday:   { kind: 'stitch',   c: ['#dc2626', '#f8fafc', '#2563eb'], acc: ['#dc2626', '#f8fafc'] },
  mlk:          { kind: 'laurel',   c: ['#a16207', '#fde68a', '#d97706'], acc: ['#fde68a', '#f59e0b'] },
  blackfriday:  { kind: 'ribbon',   c: ['#eab308', '#18181b', '#fde047'], acc: ['#fde047', '#27272a'] },
};
const EVT_VB = { W: 358, H: 236 };
const ewN = v => String(Math.round(v * 10) / 10);
function ewStar(cx, cy, r, fill) {
  let p = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    p += (i ? 'L' : 'M') + ewN(cx + rr * Math.cos(a)) + ' ' + ewN(cy + rr * Math.sin(a));
  }
  return '<path d="' + p + 'Z" fill="' + fill + '"/>';
}
function ewLeaf(x, y, ang, len, fill) {
  const w = len * 0.46;
  return '<g transform="translate(' + ewN(x) + ' ' + ewN(y) + ') rotate(' + ewN(ang) + ')">'
    + '<path d="M0 0Q' + ewN(len * .5) + ' ' + ewN(-w) + ' ' + ewN(len) + ' 0Q' + ewN(len * .5) + ' ' + ewN(w) + ' 0 0Z" fill="' + fill + '"/>'
    + '<path d="M.5 0H' + ewN(len * .85) + '" stroke="rgba(69,26,3,.5)" stroke-width=".6" vector-effect="non-scaling-stroke"/></g>';
}
function ewTuft(x, y, ang, len, col) {
  let d = '';
  for (const da of [-34, 0, 34]) {
    const a = (ang + da) * Math.PI / 180;
    d += 'M' + ewN(x) + ' ' + ewN(y) + 'L' + ewN(x + len * Math.cos(a)) + ' ' + ewN(y + len * Math.sin(a));
  }
  return '<path d="' + d + '" stroke="' + col + '" stroke-width="1.4" stroke-linecap="round" fill="none" vector-effect="non-scaling-stroke"/>';
}
function ewFramePath(W, H) {
  const x0 = 4.5, x1 = W - 4.5, yt = 10.5, yb = H - 9.5, r = 21, k = 56;
  // top edge intentionally left clear (smart tabs live there); the wrap starts at the outer top corners
  return 'M' + ewN(x0 + k) + ' ' + ewN(yb) + 'H' + ewN(x0 + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + ewN(x0) + ' ' + ewN(yb - r)
    + 'V' + ewN(yt + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + ewN(x0 + r * 0.3) + ' ' + ewN(yt + r * 0.05)
    + 'M' + ewN(x1 - r * 0.3) + ' ' + ewN(yt + r * 0.05) + 'A' + r + ' ' + r + ' 0 0 1 ' + ewN(x1) + ' ' + ewN(yt + r)
    + 'V' + ewN(yb - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + ewN(x1 - r) + ' ' + ewN(yb) + 'H' + ewN(x1 - k);
}
function ewSamples(W, H) {
  const x0 = 4.5, x1 = W - 4.5, yt = 10.5, yb = H - 9.5, r = 21, k = 56;
  const o = [];
  const ln = (ax, ay, bx, by, nx, ny) => o.push({ ax, ay, bx, by, nx, ny, len: Math.hypot(bx - ax, by - ay) });
  const ar = (cx, cy, a0, a1) => o.push({ cx, cy, a0, a1, len: Math.abs(a1 - a0) * Math.PI / 180 * r });
  ln(x0 + k, yb, x0 + r, yb, 0, 1);
  ar(x0 + r, yb - r, 90, 180);
  ln(x0, yb - r, x0, yt + r, -1, 0);
  ar(x0 + r, yt + r, 180, 250);
  ar(x1 - r, yt + r, 290, 360);
  ln(x1, yt + r, x1, yb - r, 1, 0);
  ar(x1 - r, yb - r, 0, 90);
  ln(x1 - r, yb, x1 - k, yb, 0, 1);
  return o;
}
function ewAt(segs, t) {
  for (const s of segs) {
    if (t <= s.len || s === segs[segs.length - 1]) {
      const f = s.len ? Math.min(1, Math.max(0, t / s.len)) : 0;
      if (s.cx != null) {
        const a = (s.a0 + (s.a1 - s.a0) * f) * Math.PI / 180;
        return { x: s.cx + 21 * Math.cos(a), y: s.cy + 21 * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a), tx: -Math.sin(a), ty: Math.cos(a) };
      }
      const L = s.len || 1;
      return { x: s.ax + (s.bx - s.ax) * f, y: s.ay + (s.by - s.ay) * f, nx: s.nx, ny: s.ny, tx: (s.bx - s.ax) / L, ty: (s.by - s.ay) / L };
    }
    t -= s.len;
  }
  return { x: 0, y: 0, nx: 0, ny: -1, tx: 1, ty: 0 };
}
function evtWrapInner(evt, W, H) {
  const T = EVT_WRAP[evt];
  if (!T || W < 120 || H < 80) return '';
  const [c0, c1, c2] = T.c;
  const d = ewFramePath(W, H);
  const segs = ewSamples(W, H);
  const total = segs.reduce((n, s) => n + s.len, 0);
  const stroke = (col, w, extra) => '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"' + (extra || '') + '/>';
  const step = (sp, fn) => { let i = 0; for (let t = sp / 2; t < total - sp / 4; t += sp, i++) fn(ewAt(segs, t), i); };
  const blx = 4.5 + 6, bly = H - 9.5 - 6, brx = W - 4.5 - 6, bry = H - 9.5 - 6;
  let h = '';
  if (T.kind === 'pine') {
    h += stroke(c0, 3.6);
    step(10, (p, i) => {
      const base = Math.atan2(p.ty, p.tx) * 180 / Math.PI, side = i % 2 ? 1 : -1;
      h += ewTuft(p.x, p.y, base + side * 64, 4.4, i % 3 ? c1 : c2);
    });
    step(27, (p, i) => { h += '<circle cx="' + ewN(p.x) + '" cy="' + ewN(p.y) + '" r="2.6" fill="' + T.acc[i % 4] + '"/>'; });
    // flat holly wreath with red bow, bottom-left corner; gold star, bottom-right corner
    h += '<circle cx="' + ewN(blx) + '" cy="' + ewN(bly - 1) + '" r="5.6" fill="none" stroke="#14532d" stroke-width="3.2" vector-effect="non-scaling-stroke"/>'
      + '<circle cx="' + ewN(blx) + '" cy="' + ewN(bly - 1) + '" r="5.6" fill="none" stroke="#22c55e" stroke-width="1.4" stroke-dasharray="2 2.4" vector-effect="non-scaling-stroke"/>'
      + '<path d="M' + ewN(blx) + ' ' + ewN(bly + 4.4) + 'l-4.4 3.2l1 -3.8Z M' + ewN(blx) + ' ' + ewN(bly + 4.4) + 'l4.4 3.2l-1 -3.8Z" fill="#dc2626"/>'
      + '<circle cx="' + ewN(blx) + '" cy="' + ewN(bly + 4.4) + '" r="1.4" fill="#ef4444"/>';
    h += ewStar(brx, bry, 6.2, '#facc15');
  } else if (T.kind === 'vine') {
    h += stroke(c0, 2);
    step(14, (p, i) => {
      const base = Math.atan2(p.ny, p.nx) * 180 / Math.PI;
      h += ewLeaf(p.x, p.y, base + (i % 2 ? 36 : -36), 7, T.acc[i % 3]);
      if (i % 3 === 0) h += '<circle cx="' + ewN(p.x - p.nx) + '" cy="' + ewN(p.y - p.ny) + '" r="1.3" fill="#fde68a"/>';
    });
  } else if (T.kind === 'web') {
    h += stroke(c0, 1.3, ' stroke-dasharray="5 4"');
    const corners = [[4.5, 10.5, 1, 1], [W - 4.5, 10.5, -1, 1], [4.5, H - 9.5, 1, -1], [W - 4.5, H - 9.5, -1, -1]];
    for (const [cx, cy, sx, sy] of corners) {
      let wd = '';
      for (let i = 0; i <= 4; i++) { const a = (i / 4) * Math.PI / 2; wd += 'M' + ewN(cx) + ' ' + ewN(cy) + 'L' + ewN(cx + sx * 24 * Math.cos(a)) + ' ' + ewN(cy + sy * 24 * Math.sin(a)); }
      for (const rr of [9, 16, 23]) wd += 'M' + ewN(cx + sx * rr) + ' ' + ewN(cy) + 'A' + rr + ' ' + rr + ' 0 0 ' + (sx * sy > 0 ? 1 : 0) + ' ' + ewN(cx) + ' ' + ewN(cy + sy * rr);
      h += '<path class="evt-web-stroke" d="' + wd + '" fill="none" stroke="#e2e8f0" stroke-width=".9" vector-effect="non-scaling-stroke" opacity=".85"/>';
    }
    step(34, (p, i) => { h += '<circle cx="' + ewN(p.x) + '" cy="' + ewN(p.y) + '" r="2.1" fill="' + T.acc[i % 2] + '"/>'; });
    h += '<ellipse cx="' + ewN(blx) + '" cy="' + ewN(bly) + '" rx="5.8" ry="4.6" fill="#f97316"/><rect x="' + ewN(blx - .9) + '" y="' + ewN(bly - 7) + '" width="1.8" height="3" rx=".6" fill="#15803d"/>'
      + '<path d="M' + ewN(blx - 2.6) + ' ' + ewN(bly - .8) + 'l1.6 1.4h-3.2Z M' + ewN(blx + 2.6) + ' ' + ewN(bly - .8) + 'l1.6 1.4h-3.2Z" fill="#2e1065"/>';
    h += '<path d="M' + ewN(brx - 8) + ' ' + ewN(bry) + 'q3 -4 5.5 -1q1.5 -3 2.5 -3q1 0 2.5 3q2.5 -3 5.5 1q-3 -1 -4.5 2q-1.5 -1.5 -3.5 -1.5t-3.5 1.5q-1.5 -3 -4.5 -2Z" fill="#1e1b4b" stroke="#c084fc" stroke-width=".7" vector-effect="non-scaling-stroke"/>';
  } else if (T.kind === 'confetti') {
    h += stroke(c0, 1.5);
    step(15, (p, i) => {
      const base = Math.atan2(p.ty, p.tx) * 180 / Math.PI + (i % 2 ? 25 : -25);
      const x = p.x + p.nx * (i % 2 ? 1.2 : 0), y = p.y + p.ny * (i % 2 ? 1.2 : 0);
      if (i % 3 === 2) h += ewStar(x, y, 3.2, T.acc[1]);
      else h += '<polygon points="0,-3.4 3.2,2.6 -3.2,2.6" fill="' + T.acc[i % 4] + '" transform="translate(' + ewN(x) + ' ' + ewN(y) + ') rotate(' + ewN(base) + ')"/>';
    });
  } else if (T.kind === 'laurel' || T.kind === 'stitch') {
    h += stroke(c0, 1.7);
    step(12, (p, i) => {
      const base = Math.atan2(p.ty, p.tx) * 180 / Math.PI;
      h += ewLeaf(p.x, p.y, base + (i % 2 ? 52 : 128), 6.2, i % 2 ? c1 : c2);
    });
    if (T.kind === 'stitch') step(24, p => { h += '<circle cx="' + ewN(p.x) + '" cy="' + ewN(p.y) + '" r="1.4" fill="#f8fafc"/>'; });
    h += ewStar(blx, bly, 5.4, T.acc[0]) + ewStar(brx, bry, 5.4, T.acc[1] || T.acc[0]);
  } else if (T.kind === 'bunting' || T.kind === 'ribbon') {
    h += stroke(c0, 1.5);
    step(14, (p, i) => {
      const base = Math.atan2(p.ty, p.tx) * 180 / Math.PI;
      const x = p.x - p.nx * 0.8, y = p.y - p.ny * 0.8;
      h += '<polygon points="-4.2,0 4.2,0 0,7.2" fill="' + T.acc[i % T.acc.length] + '" stroke="rgba(15,23,42,.35)" stroke-width=".5" vector-effect="non-scaling-stroke" transform="translate(' + ewN(x) + ' ' + ewN(y) + ') rotate(' + ewN(base) + ')"/>';
    });
    if (T.kind === 'bunting') h += ewStar(blx, bly, 5.4, '#f8fafc') + ewStar(brx, bry, 5.4, '#ef4444');
  }
  return h;
}
function evtWrapSVG(evt, w, h) {
  const W = Math.round(w) + 8, H = Math.round(h) + 20;
  return '<svg class="evt-frame" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true" focusable="false">' + evtWrapInner(evt, W, H) + '</svg>';
}
let _evtWrapRO = null;
function evtWrapFit(card) {
  const deco = card.querySelector(':scope > .evt-deco');
  if (!deco) return;
  const w = card.offsetWidth, h = card.offsetHeight;
  if (!w || !h) return;
  const key = card.getAttribute('data-evt') + '|' + w + 'x' + h;
  if (deco.dataset.fit === key) return;
  deco.dataset.fit = key;
  const old = deco.querySelector('.evt-frame');
  const svg = evtWrapSVG(card.getAttribute('data-evt'), w, h);
  if (old) old.outerHTML = svg; else deco.insertAdjacentHTML('afterbegin', svg);
}
function evtWrapSync() {
  const cards = document.querySelectorAll('#list .game.rt[data-evt]');
  if (!cards.length) return;
  if (!_evtWrapRO && typeof ResizeObserver === 'function') _evtWrapRO = new ResizeObserver(es => { for (const en of es) evtWrapFit(en.target); });
  for (const c of cards) {
    if (_evtWrapRO && !c.__evtRO) { c.__evtRO = true; _evtWrapRO.observe(c); }
    evtWrapFit(c);
  }
}
if (typeof registerPostRenderHook === 'function') registerPostRenderHook(() => { try { evtWrapSync(); } catch {} });
function eventDecoHTML(evt) {
  if (!evt || !EVT_LABELS[evt]) return '';
  const parts = '<svg class="evt-frame" viewBox="0 0 ' + EVT_VB.W + ' ' + EVT_VB.H + '" preserveAspectRatio="none" aria-hidden="true" focusable="false">' + evtWrapInner(evt, EVT_VB.W, EVT_VB.H) + '</svg>';
  return '<div class="evt-deco" aria-hidden="true">' + parts + '<span class="evt-pill">' + EVT_ICONS[evt] + ' ' + EVT_LABELS[evt] + '</span></div>';
}
