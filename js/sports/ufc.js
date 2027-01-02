'use strict';
// LK-SPLIT v2.12.0: js/sports/ufc.js (ufc)

// === ufc ===
function smartStatePills(g,sp,sw,hot,upset,laD,momentBanner){
  if(!g||g.state!=='in'||sp==='ufc') return [];
  if(typeof isGameBreak==='function'&&isGameBreak(g)) return [];
  const a=parseFloat(g.teams?.[0]?.score), h=parseFloat(g.teams?.[1]?.score);
  if(!Number.isFinite(a)||!Number.isFinite(h)) return [];
  const m=Math.abs(a-h), tot=a+h, p=+g.period||0;
  const elRaw=typeof rtElapsed==='function'?rtElapsed(g,sp):null;
  const el=elRaw==null?0:elRaw;
  const low=sp==='nhl'||sp==='mlb', fb=sp==='nfl'||sp==='cfb';
  const th=typeof laTheme==='function'?laTheme(g):null;
  const out=[];
  // Period
  if((typeof laIsOT==='function'&&laIsOT(g,sp))||th==='ot') out.push({label:'⏱️ OVERTIME',tone:'ot',cat:'period'});
  // Drama / storyline
  if(th==='upset'||(upset&&/UPSET/i.test(upset))) out.push({label:'🚨 UPSET',tone:'upset',cat:'drama'});
  // Situation (verified ESPN situation fields only)
  if(fb&&typeof isRedZoneGame==='function'&&isRedZoneGame(g)) out.push({label:'🏈 RED ZONE',tone:'rz',cat:'sit'});
  else if(sp==='mlb'&&g.sit&&g.sit.on1&&g.sit.on2&&g.sit.on3) out.push({label:'⚾ BASES LOADED',tone:'rz',cat:'sit'});
  else if(sp==='nhl'&&g.sit&&g.sit.pp) out.push({label:'⚡ POWER PLAY',tone:'close',cat:'sit'});
  // Closeness (mutually exclusive)
  const late=el>=75||(sp==='nba'&&p>=4)||(fb&&p>=4)||(sp==='nhl'&&p>=3)||(sp==='mlb'&&p>=8)||out.some(x=>x.cat==='period');
  const closeM=low?2:fb?8:6, wireM=low?1:fb?3:3;
  const blowM=sp==='nba'?20:fb?17:low?4:15;
  if(th==='blow'||(marginBlow(p,sp)&&m>=blowM)) out.push({label:'💨 BLOWOUT',tone:'blow',cat:'close'});
  else if(late&&m<=closeM) out.push({label:m<=wireM?'🔥 NAIL-BITER':(fb?'⚡ ONE-SCORE':'🔥 DOWN TO THE WIRE'),tone:'wire',cat:'close'});
  else if(tot>0&&el>=15&&m<=(low?1:fb?7:5)) out.push({label:'⚡ CLOSE GAME',tone:'close',cat:'close'});
  else if(sw>=68) out.push({label:'🔥 HOT GAME',tone:'hot',cat:'close'});
  // Blowout never pairs with UPSET/close storylines; drop nothing else.
  // No duplicate state labels: skip a pill if another badge on the card already says it.
  let shown='';
  if(!momentBanner) shown=(hot||'')+' '+(upset||'')+' '+String(laD&&laD.pills||'').replace(/<[^>]+>/g,' ');
  else { const mm=/v3-ms-badge[^>]*>([^<]*)</.exec(momentBanner); shown=mm?mm[1]:''; }
  shown=shown.toUpperCase();
  const dup={ot:/OVERTIME|\bOT\b|SHOOTOUT/,upset:/UPSET/,rz:/RED ZONE|BASES LOADED|POWER PLAY/,blow:/BLOWOUT/,wire:/NAIL|WIRE|ONE-SCORE|CRUNCH|CLUTCH|2-MIN/,close:/CLOSE|NAIL|WIRE|ONE-SCORE|CLUTCH/,hot:/HOT GAME|CLUTCH|RUN/};
  const keep=out.filter(x=>!(shown.trim()&&dup[x.tone]&&dup[x.tone].test(shown)));
  return keep.slice(0,4);
}
function smartTabRowHTML(pills){
  if(!pills||!pills.length) return '';
  return '<div class="smart-tab-row" data-count="'+pills.length+'" aria-hidden="false">'+pills.map(x=>'<span class="smart-pill sp-'+x.tone+'" title="'+esc(x.label.replace(/^[^\p{L}\p{N}]+/u,''))+'">'+x.label+'</span>').join('')+'</div>';
}
function marginBlow(p,sp){ return sp==='nhl'?p>=2:p>=3; }
function ufHead(t){return t.tid?'https://a.espncdn.com/i/headshots/mma/players/full/'+encodeURIComponent(t.tid)+'.png':''}
function ufPhoto(t,cls,lost,tall){
  const raw=ufHead(t), src=tall?espnPhoto(raw,tall):raw, ini=rtIni(t.full||t.name);
  return '<div class="'+cls+(lost?' lost':'')+'">'+(src?'<img src="'+esc(src)+'" alt="'+esc(t.full||t.name)+'" loading="lazy" data-ini="'+esc(ini)+'" onerror="rtImgFail(this,\'uf-ini\')">':'<span class="uf-ini">'+esc(ini)+'</span>')+'</div>';
}
function ufMlBar(g){
  const a=mlNum(g.teams[0].ml),b=mlNum(g.teams[1].ml);
  if(a==null||b==null||g.state==='post') return '';
  const imp=m=>m<0?-m/(-m+100):100/(m+100);
  const pa=imp(a),pb=imp(b),s=pa+pb, x=pa/s*100;
  const kh=kalshiHref(g);
  return '<div class="rt-wp"><div class="rt-wpb"><i style="width:'+x.toFixed(1)+'%;background:#dc2626"></i><i style="width:'+(100-x).toFixed(1)+'%;background:#2563eb"></i></div><div class="rt-wpl"><a href="'+esc(kh)+'" target="_blank" rel="noopener" style="color:inherit;text-decoration:none"><span class="'+oddsPriceCls(g.teams[0].ml)+'">'+esc(mlFmt(g.teams[0].ml))+'</span> · '+'<b class="rt-wpp">'+Math.round(x)+'%</b></a><span>Odds</span><a href="'+esc(kh)+'" target="_blank" rel="noopener" style="color:inherit;text-decoration:none"><b class="rt-wpp">'+Math.round(100-x)+'%</b> · <span class="'+oddsPriceCls(g.teams[1].ml)+'">'+esc(mlFmt(g.teams[1].ml))+'</span></a></div></div>';
}
function ufResultLine(g){
  const w=g.teams.find(t=>t.winner), l=g.teams.find(t=>!t.winner);
  const m=ufcMethodFromDetails(g);
  const rt=(g.period?'R'+g.period:'')+(g.period&&g.clock?' '+g.clock:'');
  if(!w) return [m||'No winner',rt].filter(Boolean).join(' · ');
  const last=t=>String(t.full||t.name).split(' ').slice(-1)[0];
  return [last(w)+' def. '+last(l),m,rt].filter(Boolean).join(' · ');
}
const ufEvKey=g=>String(g.eventId||g.event||'');
function ufEventBouts(g){
  const k=ufEvKey(g);
  return games.filter(x=>ufEvKey(x)===k).sort((a,b)=>((a.ufIdx??0)-(b.ufIdx??0))||(a.date-b.date));
}
function ufSegMap(bouts){
  const m=new Map(), n=bouts.length;
  const tag=b=>{const t=String(b.cardSeg||'').toLowerCase(); if(/early/.test(t)) return 'early'; if(/prelim/.test(t)) return 'prelim'; if(/main/.test(t)) return 'main'; return '';};
  if(n && bouts.every(b=>tag(b))){ bouts.forEach(b=>m.set(String(b.id),tag(b))); return m; }
  const times=[...new Set(bouts.map(b=>b.date.getTime()))].sort((a,b)=>a-b);
  if(times.length>=2){
    const last=times[times.length-1];
    const before=bouts.filter(b=>b.date.getTime()!==last);
    before.forEach((b,i)=>{
      let seg;
      if(times.length>=3) seg=b.date.getTime()===times[0]?'early':'prelim';
      else seg=(before.length>4 && i<before.length-4)?'early':'prelim';
      m.set(String(b.id),seg);
    });
    bouts.forEach(b=>{ if(b.date.getTime()===last) m.set(String(b.id),'main'); });
    return m;
  }
  bouts.forEach((b,i)=>{ const fromEnd=n-1-i; m.set(String(b.id), fromEnd<5?'main':fromEnd<9?'prelim':'early'); });
  return m;
}
function ufMainEvent(bouts){ return bouts.length?bouts[bouts.length-1]:null; }
function ufIsTitle(g,bouts){
  const txt=((g.event||'')+' '+(Array.isArray(g.notes)?g.notes.map(n=>n?.headline||'').join(' '):String(g.notes||''))).toLowerCase();
  if(/champ|title|belt/.test(txt)) return true;
  const main=ufMainEvent(bouts);
  return !!main && String(main.id)===String(g.id) && (+g.rounds||0)>=5;
}
function ufBoutLabel(g,bouts){
  const i=bouts.findIndex(b=>String(b.id)===String(g.id));
  if(i===bouts.length-1) return ufIsTitle(g,bouts)?'Title Fight':'Main Event';
  if(i===bouts.length-2 && bouts.length>2) return 'Co-Main';
  const seg=ufSegMap(bouts).get(String(g.id));
  return seg==='main'?'Main Card':seg==='prelim'?'Prelims':'Early Prelims';
}
function ufFinishKind(g){
  const m=ufcMethodFromDetails(g);
  if(/no contest/i.test(m)) return 'nc';
  if(/KO|TKO/i.test(m)) return 'ko';
  if(/Submission/i.test(m)) return 'sub';
  if(/Decision/i.test(m)) return 'dec';
  if(!g.teams.some(t=>t.winner)) return 'nc';
  return '';
}
const UF_SEG_NAME={main:'Main Card',prelim:'Prelims',early:'Early Prelims'};
function ufUpNextId(bouts){
  const active=bouts.some(b=>b.state==='in'||b.state==='post');
  if(!active || !bouts.some(b=>b.state==='pre')) return '';
  let anchor=-1;
  bouts.forEach((b,i)=>{ if(b.state==='in') anchor=i; });
  if(anchor<0) bouts.forEach((b,i)=>{ if(b.state==='post') anchor=i; });
  let nx=bouts.find((b,i)=>i>anchor && b.state==='pre');
  if(!nx) nx=bouts.find(b=>b.state==='pre');
  return nx?String(nx.id):'';
}
function ufFinishBadgeHTML(g){
  const k=ufFinishKind(g);
  const per=+g.period||0, clk=String(g.clock||'');
  const sched=+g.rounds||0;
  let rt='';
  if(k==='dec' && sched && per>=sched) rt=sched+' Rds';
  else rt=(per?'R'+per:'')+(per&&clk?' · '+clk:'');
  const lab={ko:'💥 KO/TKO',sub:'🔒 SUB',dec:'📋 DEC',nc:'NC / Draw'}[k]||'FINAL';
  return '<div class="uf-finrow"><span class="uf-fin '+(k||'fin')+'">'+lab+'</span>'+(rt?'<span class="uf-finrt">'+esc(rt)+'</span>':'')+'</div>';
}
function ufProgressHTML(bouts){
  const n=bouts.length; if(n<2) return '';
  const done=bouts.filter(b=>b.state==='post').length;
  const live=bouts.find(b=>b.state==='in');
  const nxId=ufUpNextId(bouts);
  const nx=nxId?bouts.find(b=>String(b.id)===nxId):null;
  let tail='';
  if(live) tail='Live Now: '+ufBoutLabel(live,bouts);
  else if(nx) tail='Up Next: '+ufBoutLabel(nx,bouts);
  else if(done===n) tail='Card complete';
  const segs=bouts.map(b=>{
    let cls='up', t='';
    if(b.state==='in'){cls='live';t='LIVE';}
    else if(b.state==='post'){const k=ufFinishKind(b);cls=k||'fin';}
    const nm=b.teams.map(x=>String(x.full||x.name).split(' ').slice(-1)[0]).join(' vs ');
    return '<i class="uf-seg '+cls+'" title="'+esc(nm)+'"></i>';
  }).join('');
  const key=ufEvKey(bouts[0]);
  const started=done>0||!!live;
  const cnt=started?'<span class="uf-prog-n"><b>'+done+'</b> of '+n+' fights done</span>':'<span class="uf-prog-n"><b>'+n+'</b> fights on the card</span>';
  const tl=started?tail:(tail||'Starts '+clockText(bouts[0].date));
  return '<button type="button" class="uf-prog'+(live?' is-live':'')+(started?'':' is-pre')+'" data-uf-sum="'+esc(key)+'" aria-label="Open event card summary"><span class="uf-prog-top">'+cnt+'<span class="uf-prog-right">'+(tl?'<span class="uf-prog-tail'+(live?' live':'')+'">'+(live?'🔴 ':'')+esc(tl)+'</span>':'')+'<span class="uf-prog-cue">Summary ▸</span></span></span><span class="uf-segs" aria-hidden="true">'+segs+'</span></button>';
}
const ufEvCollapsed=new Map();
let ufcExpanded=load('ufcExpanded',false)===true;
function isUfcCompact(){ return !ufcExpanded; }
function applyUfcView(){ document.body.classList.toggle('ufc-compact', isUfcCompact()); }
applyUfcView();
const UFC_RANK_URL='https://site.api.espn.com/apis/site/v2/sports/mma/ufc/rankings';
const UFC_RANK_TTL=12*60*60*1000;
let ufcRankOpen=false;
let ufcRankState='idle';
let ufcRankData=null;
const ufcDivOpen=new Set(['pound-for-pound','heavyweight']);
function parseUfcRankings(raw){
  const list=Array.isArray(raw?.rankings)?raw.rankings:[];
  if(!list.length) return [];
  const divMap=new Map();
  const order=['pound-for-pound','womens-pound-for-pound','heavyweight','light-heavyweight','middleweight','welterweight','lightweight','featherweight','bantamweight','flyweight','womens-bantamweight','womens-flyweight','womens-strawweight'];
  const cleanLabel=name=>String(name||'').replace(/\s*Division\s*(Champions|Rankings)/i,'').replace(/\s*Rankings$/i,'').trim();
  for(const r of list){
    const rawType=String(r.type||'').toLowerCase();
    const isChampList=rawType.endsWith('-champions');
    const key=isChampList?rawType.replace(/-champions$/,''):rawType||cleanLabel(r.name).toLowerCase();
    if(!divMap.has(key)) divMap.set(key,{key,label:cleanLabel(r.name)||key,champ:null,ranks:[]});
    const entry=divMap.get(key);
    const items=Array.isArray(r.ranks)?r.ranks:[];
    if(isChampList&&items[0]?.athlete){
      const a=items[0].athlete;
      entry.champ={id:String(a.id||''),name:a.displayName||a.shortName||'',rec:items[0].recordSummary||'',img:a.headshot?.href||''};
    } else if(!isChampList){
      for(const it of items){
        const a=it?.athlete; if(!a) continue;
        entry.ranks.push({rank:Number(it.current)||0,id:String(a.id||''),name:a.displayName||a.shortName||'',rec:it.recordSummary||'',img:a.headshot?.href||''});
      }
    }
  }
  const out=[...divMap.values()].map(d=>{
    const seen=new Set();
    if(d.champ) seen.add(d.champ.id||d.champ.name.toLowerCase());
    const contenders=[];
    for(const r of d.ranks){
      const idKey=r.id||r.name.toLowerCase();
      if(seen.has(idKey)) continue;
      seen.add(idKey);
      contenders.push(r);
    }
    contenders.sort((a,b)=>(a.rank||99)-(b.rank||99));
    return {...d,ranks:contenders.slice(0,15)};
  }).filter(d=>d.champ||d.ranks.length);
  out.sort((a,b)=>{
    const ia=order.indexOf(a.key), ib=order.indexOf(b.key);
    return (ia<0?99:ia)-(ib<0?99:ib);
  });
  return out;
}
async function loadUfcRankings(force){
  if(!force){
    const cached=ttlGet('ufcRankingsCache');
    if(Array.isArray(cached)&&cached.length){ ufcRankData=cached; ufcRankState='ok'; return; }
  }
  ufcRankState='loading';
  if(sport==='ufc') render(true);
  try{
    const json=await apiFetch(UFC_RANK_URL,{timeoutMs:9000,ttlMs:UFC_RANK_TTL});
    const parsed=parseUfcRankings(json);
    if(!parsed.length) throw new Error('Empty rankings');
    ufcRankData=parsed;
    ufcRankState='ok';
    ttlSet('ufcRankingsCache',parsed,UFC_RANK_TTL);
  }catch{
    ufcRankState='err';
  }
  if(sport==='ufc') render(true);
}
function ufRankingsPanelHTML(){
  if(!ufcRankOpen) return '';
  let body='';
  if(ufcRankState==='loading'){
    body='<div class="uf-rk-msg">Loading official UFC division rankings…</div>';
  } else if(ufcRankState==='err'||!Array.isArray(ufcRankData)||!ufcRankData.length){
    body='<div class="uf-rk-msg">UFC rankings feed is currently unavailable.<br><button type="button" class="uf-rk-retry" data-ufc-rk-retry>Retry</button></div>';
  } else {
    body='<div class="uf-rk-scroll">'+ufcRankData.map(d=>{
      const open=ufcDivOpen.has(d.key);
      const rowHTML=(f,isChamp,idx)=>{
        const fav=isFav(f.name);
        const ini=rtIni(f.name);
        const badge=isChamp?'<span class="uf-rk-badge champ">C</span>':'<span class="uf-rk-badge">#'+(f.rank||idx+1)+'</span>';
        const av=f.img?'<span class="uf-rk-av"><img src="'+esc(espnPhoto(f.img,64))+'" alt="" loading="lazy" data-ini="'+esc(ini)+'" onerror="rtImgFail(this,\'ufc-ini\')"></span>':'<span class="uf-rk-av">'+esc(ini)+'</span>';
        const star='<button type="button" class="star'+(fav?' on':'')+'" data-fav="'+esc(f.name)+'" aria-pressed="'+fav+'" aria-label="Favorite '+esc(f.name)+'">'+(fav?ICONS.star:ICONS.starOff)+'</button>';
        return '<div class="uf-rk-row'+(isChamp?' is-champ':'')+(fav?' is-fav':'')+'">'+badge+av+'<span class="uf-rk-nm">'+esc(f.name)+'</span>'+(f.rec?'<span class="uf-rk-rec">'+esc(f.rec)+'</span>':'')+star+'</div>';
      };
      const rows=(d.champ?rowHTML(d.champ,true,0):'')+d.ranks.map((f,i)=>rowHTML(f,false,i)).join('');
      const champLabel=d.champ?'👑 '+d.champ.name:(d.ranks.length+' ranked');
      return '<details class="uf-rk-div" data-uf-div="'+esc(d.key)+'"'+(open?' open':'')+'><summary><span>'+esc(d.label)+'</span><span class="uf-rk-sum-r"><span>'+esc(champLabel)+'</span><span class="uf-rk-chev">▾</span></span></summary><div class="uf-rk-rows">'+rows+'</div></details>';
    }).join('')+'</div>';
  }
  return '<section id="ufc-rankings-panel" class="uf-rk-panel" aria-label="UFC Division Rankings">'
    +'<div class="uf-rk-head"><h3>🏆 UFC Division Rankings</h3><small>Cached 12h · Tap ★ to favorite</small></div>'
    +body+'</section>';
}
function ufViewBarHTML(){
  return '<div class="uf-viewbar"><label class="uf-exp-toggle'+(ufcExpanded?' on':'')+'"><input type="checkbox" id="ufc-expanded-toggle"'+(ufcExpanded?' checked':'')+'><span>Expanded view</span></label>'
    +'<button type="button" id="ufc-rankings-toggle" class="uf-rk-btn'+(ufcRankOpen?' on':'')+'" aria-expanded="'+ufcRankOpen+'">🏆 Rankings</button></div>'
    +ufRankingsPanelHTML();
}
document.addEventListener('change',e=>{
  const t=e.target;
  if(!t || t.id!=='ufc-expanded-toggle') return;
  ufcExpanded=!!t.checked;
  save('ufcExpanded',ufcExpanded);
  applyUfcView();
  if(sport==='ufc') render(true);
});
function ufEvStatus(bouts){ return bouts.some(b=>b.state==='in')?'live':bouts.every(b=>b.state==='post')?'final':'pre'; }
function ufEvDate(bouts){ const t=Math.min(...bouts.map(b=>+b.date)); return dayText(new Date(t)); }
function ufClockSecs(c){ const m=String(c||'').match(/^(\d+):(\d\d)$/); return m?(+m[1]*60+ +m[2]):null; }
function ufWtShort(w){
  const s=String(w||'').trim(); if(!s) return '';
  if(/^[A-Z]{1,4}$/.test(s)) return s;
  const m={'flyweight':'FLW','bantamweight':'BW','featherweight':'FW','lightweight':'LW','welterweight':'WW','middleweight':'MW','light heavyweight':'LHW','heavyweight':'HW','catch weight':'CW',"women's strawweight":'WSW',"women's flyweight":'WFLW',"women's bantamweight":'WBW',"women's featherweight":'WFW'};
  const k=s.toLowerCase().replace(/^w\s+/,'women\'s ');
  return m[k]||s;
}
function ufMiniFace(t,i,lost){
  const raw=ufHead(t), src=raw?espnPhoto(raw,80):'', ini=rtIni(t.full||t.name);
  return '<span class="ufc-av '+(i?'b':'r')+(lost?' lost':'')+'">'+(src?'<img src="'+esc(src)+'" alt="" loading="lazy" data-ini="'+esc(ini)+'" onerror="rtImgFail(this,\'ufc-ini\')">':'<span class="ufc-ini">'+esc(ini)+'</span>')+'</span>';
}
function ufCompactRow(g,opt){
  opt=opt||{};
  const bouts=opt.bouts||[], main=ufMainEvent(bouts);
  const isMain=!!main && String(main.id)===String(g.id);
  const [R,B]=g.teams, done=g.state==='post', live=g.state==='in';
  const rl=done&&B.winner, bl=done&&R.winner;
  const up=!!opt.upId && String(opt.upId)===String(g.id) && g.state==='pre';
  const title=isMain && ufIsTitle(g,bouts);
  const tag=up?'<span class="ufc-tag up">🚶 UP NEXT</span>':title?'<span class="ufc-tag title">🏆 TITLE · 5 RDS</span>':isMain?'<span class="ufc-tag main">🔥 MAIN EVENT</span>':'<span class="ufc-tag">'+esc([ufWtShort(g.weight),g.rounds?g.rounds+' rds':''].filter(Boolean).join(' · '))+'</span>';
  let right='';
  if(live){
    const secs=ufClockSecs(g.clock);
    right='<span class="ufc-st live"><span class="rt-dot"></span>LIVE'+(g.period?' · R'+g.period:'')+(g.clock?' '+esc(g.clock):'')+'</span>'+(secs!=null&&secs<=10&&secs>=0?'<span class="ufc-10s">🔔 10s</span>':'');
  } else if(done){
    const k=ufFinishKind(g), per=+g.period||0, sched=+g.rounds||0;
    const lab={ko:'💥 KO',sub:'🔒 SUB',dec:'📋 DEC',nc:'NC'}[k]||'FINAL';
    const rt=(k==='dec'&&sched&&per>=sched)?'':(per?' R'+per:'');
    right='<span class="uf-fin ufc-fin '+(k||'fin')+'">'+lab+rt+'</span>';
  } else right='<span class="ufc-st pre">'+esc(clockText(g.date))+'</span>';
  const nm=(t,i,lost)=>'<span class="ufc-nm'+(i?' b':'')+(lost?' lost':'')+(done&&t.winner?' won':'')+'">'+esc(t.full||t.name)+'</span>';
  return '<article class="game uf ufc-row'+(live?' live':done?' final':' pre')+(up?' uf-upnext':'')+(title?' uf-title':'')+'" data-open="'+esc(g.id)+'" style="cursor:pointer">'
    +'<span class="ufc-faces">'+ufMiniFace(R,0,rl)+ufMiniFace(B,1,bl)+'</span>'
    +'<span class="ufc-mid"><span class="ufc-names">'+nm(R,0,rl)+nm(B,1,bl)+'</span>'+tag+'</span>'
    +'<span class="ufc-right">'+right+(done?hlPillHTML(highlightsLink(g,'ufc'),'uf-hl'):'')+'</span></article>';
}
function ufCompactHeadHTML(bouts,collapsed){
  const ev=bouts[0]?.event||'UFC', st=ufEvStatus(bouts), key=ufEvKey(bouts[0]);
  const stLab=st==='live'?'🔴 LIVE':st==='final'?'FINAL':'UPCOMING';
  return '<div class="uf-cevhd">'
    +'<button type="button" class="uf-cevtog" data-uf-collapse="'+esc(key)+'" aria-expanded="'+(!collapsed)+'" aria-label="'+(collapsed?'Expand ':'Collapse ')+esc(ev)+'">'
    +'<span class="uf-cev-chev" aria-hidden="true">'+(collapsed?'▸':'▾')+'</span>'
    +'<span class="uf-cev-txt"><span class="uf-cev-name">🥊 '+esc(ev)+'</span><span class="uf-cev-sub">'+esc(ufEvDate(bouts))+' · '+bouts.length+' fight'+(bouts.length===1?'':'s')+'</span></span>'
    +'<span class="uf-cev-st '+st+'">'+stLab+'</span></button>'
    +(ufProgressHTML(bouts)||'<button type="button" class="uf-prog is-pre" data-uf-sum="'+esc(key)+'"><span class="uf-prog-top"><span class="uf-prog-n">Card Summary</span><span class="uf-prog-cue">Summary ▸</span></span></button>')
    +(st==='final'?hlPillHTML(hlEventHighlights(bouts),'uf-evhl'):'')
    +'</div>';
}
function ufSumBoutHTML(g,bouts,upId){
  const [R,B]=g.teams, done=g.state==='post', live=g.state==='in';
  let res='';
  if(live) res='<span class="ufc-st live"><span class="rt-dot"></span>LIVE'+(g.period?' · R'+g.period:'')+(g.clock?' '+esc(g.clock):'')+'</span>';
  else if(done){
    const k=ufFinishKind(g), per=+g.period||0, clk=String(g.clock||''), sched=+g.rounds||0;
    const lab={ko:'💥 KO/TKO',sub:'🔒 SUB',dec:'📋 DEC',nc:'NC / Draw'}[k]||'FINAL';
    const rt=(k==='dec'&&sched&&per>=sched)?sched+' Rds':(per?'R'+per:'')+(per&&clk?' '+clk:'');
    res='<span class="uf-fin ufs-fin '+(k||'fin')+'">'+lab+'</span>'+(rt?'<small class="ufs-rt">'+esc(rt)+'</small>':'');
  } else res='<span class="ufc-st pre'+(upId&&String(upId)===String(g.id)?' up':'')+'">'+(upId&&String(upId)===String(g.id)?'UP NEXT · ':'')+esc(clockText(g.date))+'</span>';
  const f=(t,i)=>'<span class="ufs-f '+(i?'b':'r')+(done&&!t.winner&&g.teams.some(x=>x.winner)?' lost':'')+(done&&t.winner?' won':'')+'"><i class="cdot '+(i?'blue':'red')+'"></i><span>'+esc(t.full||t.name)+'</span>'+(done&&t.winner?'<em>✓</em>':'')+'</span>';
  const wl=[g.weight,g.rounds?g.rounds+' rds':''].filter(Boolean).join(' · ');
  return '<div class="ufs-bout'+(live?' live':'')+'" role="button" tabindex="0" data-open="'+esc(g.id)+'" data-ufs-bout="'+esc(g.id)+'">'
    +'<span class="ufs-fs">'+f(R,0)+'<span class="ufs-vs">vs</span>'+f(B,1)+(wl?'<small class="ufs-wl">'+esc(wl)+'</small>':'')+'</span>'
    +'<span class="ufs-res">'+res+'</span><span class="ufs-go" aria-hidden="true">›</span></div>';
}
function ufSummaryHTML(bouts){
  const g0=bouts[0], n=bouts.length, st=ufEvStatus(bouts);
  const done=bouts.filter(b=>b.state==='post');
  const cnt={ko:0,sub:0,dec:0,nc:0};
  done.forEach(b=>{ const k=ufFinishKind(b)||'nc'; cnt[k]=(cnt[k]||0)+1; });
  const liveN=bouts.filter(b=>b.state==='in').length;
  const segs=bouts.map(b=>{ let cls='up'; if(b.state==='in') cls='live'; else if(b.state==='post') cls=ufFinishKind(b)||'fin'; return '<i class="uf-seg '+cls+'"></i>'; }).join('');
  const tally=(done.length?'<span class="ufs-t done"><b>'+done.length+'</b> / '+n+' Done</span>':'<span class="ufs-t done"><b>'+n+'</b> fights</span>')
    +(cnt.ko?'<span class="ufs-t ko">💥 '+cnt.ko+' KO/TKO</span>':'')
    +(cnt.sub?'<span class="ufs-t sub">🔒 '+cnt.sub+' SUB</span>':'')
    +(cnt.dec?'<span class="ufs-t dec">📋 '+cnt.dec+' DEC</span>':'')
    +(cnt.nc?'<span class="ufs-t nc">'+cnt.nc+' NC/Draw</span>':'')
    +(liveN?'<span class="ufs-t live">🔴 '+liveN+' LIVE</span>':'')
    +(!done.length&&!liveN?'<span class="ufs-t pre">Starts '+esc(clockText(g0.date))+'</span>':'');
  const segsMap=ufSegMap(bouts), main=ufMainEvent(bouts), upId=ufUpNextId(bouts);
  const title=main&&ufIsTitle(main,bouts);
  let list='';
  if(main) list+='<div class="uf-sechd s-me"><span>'+(title?'🏆 Title Fight · Main Event':'🔥 Main Event')+'</span></div>'+ufSumBoutHTML(main,bouts,upId);
  for(const seg of ['main','prelim','early']){
    const l=bouts.filter(b=>segsMap.get(String(b.id))===seg && !(main&&String(b.id)===String(main.id))).reverse();
    if(!l.length) continue;
    list+=ufSecHeadHTML(seg,l.length)+l.map(b=>ufSumBoutHTML(b,bouts,upId)).join('');
  }
  const loc=[g0.venue,[g0.city,g0.st].filter(Boolean).join(', ')].filter(Boolean).join(' · ');
  const tv=(g0.tv||'').split(', ').slice(0,2).join(', ');
  const stLab=st==='live'?'🔴 LIVE':st==='final'?'FINAL':'UPCOMING';
  const xbtn='<button type="button" class="dp-x" data-dp-close aria-label="Close"><svg class="dx-ic" viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M2.5 2.5l9 9M11.5 2.5l-9 9"/></svg></button>';
  const head='<div class="dp-head ufs-head"><div class="dp-top"><span class="dp-lg">🥊 EVENT CARD SUMMARY</span><span class="dp-tr"><span class="uf-cev-st '+st+'">'+stLab+'</span>'+xbtn+'</span></div>'
    +'<div class="ufs-title">'+esc(g0.event||'UFC')+'</div>'
    +'<div class="ufs-meta"><span>📅 '+esc(ufEvDate(bouts))+'</span>'+(loc?'<span>📍 '+esc(loc)+'</span>':'')+(tv?'<span>📺 '+esc(tv)+'</span>':'')+'</div></div>';
  return '<div class="dp-stick" style="position:relative">'+head+'</div><div class="dp-panels"><div class="dp-panel ufs-panel" data-panel="ufc-summary"><div class="ufs-strip"><div class="uf-segs" aria-hidden="true">'+segs+'</div><div class="ufs-tally">'+tally+'</div>'+(st==='final'?hlStripHTML(bouts,'ufc','event'):'')+'</div>'+list+'<div class="ufs-hint">Tap any fight for Tale of the Tape, rounds &amp; odds</div></div></div>';
}
let ufSummaryKey=null, ufSummaryCard=null;
function ufOpenSummary(key,fromEl){
  const bouts=games.filter(x=>ufEvKey(x)===String(key)).sort((a,b)=>((a.ufIdx??0)-(b.ufIdx??0))||(a.date-b.date));
  if(!bouts.length) return;
  const d=$('detail');
  d.style.boxShadow='0 0 50px rgba(239,68,68,.45), 0 0 90px rgba(59,130,246,.25), 0 25px 70px #000c';
  d.style.border='2px solid rgba(248,113,113,.45)';
  ufSummaryKey=String(key); ufSummaryCard=fromEl||null;
  openFromCard(fromEl, ufSummaryHTML(bouts));
}
function ufEventHeadHTML(bouts){
  const ev=bouts[0]?.event||'UFC';
  const st=bouts.some(b=>b.state==='in')?'live':bouts.every(b=>b.state==='post')?'final':'pre';
  return '<div class="uf-evhd '+st+'"><span class="uf-evhd-t">🥊 '+esc(ev)+'</span><span class="uf-evhd-n">'+bouts.length+' fight'+(bouts.length===1?'':'s')+'</span>'+(st==='final'?hlPillHTML(hlEventHighlights(bouts),'uf-evhl'):'')+'</div>';
}
function ufSecHeadHTML(seg,count){
  return '<div class="uf-sechd s-'+seg+'"><span>'+UF_SEG_NAME[seg]+'</span><small>'+count+' fight'+(count===1?'':'s')+'</small></div>';
}
function ufGroupedHTML(rest,filter,recentHeaderStart){
  let html='', recentHeader=recentHeaderStart, lastDay='';
  const groups=[], byKey=new Map();
  for(const g of rest){
    const k=ufEvKey(g);
    if(!byKey.has(k)){ const grp={k,shown:[]}; byKey.set(k,grp); groups.push(grp); }
    byKey.get(k).shown.push(g);
  }
  const compact=isUfcCompact();
  // Compact default: live/current event expanded (else the first event), the rest collapsed for fast week-to-week scrolling
  let defOpenIdx=groups.findIndex(grp=>{ const b=ufEventBouts(grp.shown[0]); return (b.length?b:grp.shown).some(x=>x.state==='in'); });
  if(defOpenIdx<0) defOpenIdx=0;
  groups.forEach((grp,gi)=>{
    const bouts=ufEventBouts(grp.shown[0]);
    const all=bouts.length?bouts:grp.shown;
    const anyLive=grp.shown.some(g=>laIsLive(g));
    const rep=grp.shown.find(g=>laIsLive(g))||grp.shown[0];
    const isRecent=filter==='all' && !anyLive && grp.shown.every(g=>g.state==='post' && !isJustFinal(g));
    if(isRecent && !recentHeader){ recentHeader=true; html+='<h2 class="sec-h sec-rec">Recent results</h2>'; lastDay=''; }
    const day=anyLive?'Live now':dayName(rep.date);
    if(day!==lastDay){ html+='<h2 class="sec-h'+(day==='Live now'?' sec-live':(isRecent?' sec-day':''))+'">'+(day==='Live now'?'<i class="sec-dot" aria-hidden="true"></i>':'')+esc(day)+'</h2>'; lastDay=day; }
    const segs=ufSegMap(all), main=ufMainEvent(all);
    const shownIds=new Set(grp.shown.map(g=>String(g.id)));
    const upId=ufUpNextId(all);
    const evActive=all.some(b=>b.state==='in'||b.state==='post');
    const key=ufEvKey(all[0]);
    const collapsed=compact && (ufEvCollapsed.has(key)?ufEvCollapsed.get(key):gi!==defOpenIdx);
    html+='<div class="uf-evcard'+(evActive?' active':'')+(compact?' uf-compact':'')+(collapsed?' collapsed':'')+'" data-uf-ev="'+esc(key)+'">';
    if(compact){
      html+=ufCompactHeadHTML(all,collapsed);
    } else {
      html+=ufEventHeadHTML(all);
      html+=ufProgressHTML(all); // active → progress; upcoming → "N fights on the card · Summary ▸"
    }
    if(!collapsed){
      html+='<div class="uf-evbody">';
      // v2.2 UFC Main Event countdown (existing fight-card data only)
      if(evActive && main && main.state==='pre'){
        const remBefore=all.filter(b=>String(b.id)!==String(main.id) && b.state!=='post').length;
        const meLabel=remBefore<=1?'🚶 MAIN EVENT NEXT — Walkouts coming up':'🔥 MAIN EVENT IN '+remBefore+' FIGHTS';
        html+='<div class="v4-uf-me-cd"><span>'+esc(meLabel)+'</span><b>'+esc((main.teams?.[0]?.name||'')+' vs '+(main.teams?.[1]?.name||''))+'</b></div>';
      }
      const heroShown=main && shownIds.has(String(main.id));
      if(compact){
        if(heroShown) html+='<div class="uf-sechd s-me"><span>'+(ufIsTitle(main,all)?'🏆 Title Fight · Main Event':'🔥 Main Event')+'</span><small>1 fight</small></div>'+ufCompactRow(main,{bouts:all,upId});
      } else if(heroShown) html+=ufcCard(main,{hero:true,bouts:all,upId});
      let lastSeg='';
      for(const seg of ['main','prelim','early']){
        const list=all.filter(b=>segs.get(String(b.id))===seg && shownIds.has(String(b.id)) && !(heroShown && String(b.id)===String(main.id))).reverse();
        if(!list.length) continue;
        if(seg!==lastSeg){ html+=ufSecHeadHTML(seg,list.length); lastSeg=seg; }
        for(const b of list) html+=compact?ufCompactRow(b,{bouts:all,upId}):ufcCard(b,{bouts:all,upId});
      }
      html+='</div>';
    }
    html+='</div>';
  });
  return {html,recentHeader};
}
function ufcCard(g,opt){
  opt=opt||{};
  const hasFav=g.teams.some(t=>isFav(t.name));
  const fl=flashInfo(g);
  const [R,B]=g.teams, done=g.state==='post';
  const rl=done&&B.winner, bl=done&&R.winner;
  const champ=ufcChampLabel(g);
  const fname=(t,i,lost)=>'<div class="uf-f'+(i?' r':'')+(lost?' lost':'')+'"><button class="star '+(isFav(t.name)?'on':'')+'" data-fav="'+esc(t.name)+'" aria-label="Favorite '+esc(t.name)+'" style="padding:0 2px;font-size:1rem">'+(isFav(t.name)?'★':'☆')+'</button><div style="min-width:0"><b>'+(i?'':'<span class="cdot red"></span>')+esc(t.full||t.name)+(i?'<span class="cdot blue"></span>':'')+'</b><small>'+esc(t.record)+'</small>'+(done&&t.winner?'<span class="win">WINNER</span>':'')+'</div></div>';
  const bottom=done?ufFinishBadgeHTML(g)+'<div class="uf-res">'+esc(ufResultLine(g))+'</div>':ufMlBar(g);
  const meta=g.event?'<div class="meta" style="flex-wrap:nowrap;overflow:hidden;gap:6px"><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(g.event)+'</span></div>':'';
  const laType=ufcCardType(g), laChamp=(laType==='champ'||laType==='main');
  const laMeth=done?ufcMethodFromDetails(g):'';
  const laSub=!!(g._laSub || (done && laFinalFx(g.id) && /Submission/i.test(laMeth)));
  const laKo=!laSub && !!(g._laKo || (done && laFinalFx(g.id) && /KO/i.test(laMeth)));
  const fwAtU=done?laFinalAt(g.id):0, fwTakeU=!!fwAtU && Date.now()-fwAtU<=LA_FW_TAKE && !LA_RM();
  const fwWU=fwAtU?laFwWinner(g):-1;
  const ufMainB=sport==='ufc'?ufMainEvent(ufEventBouts(g)):null;
  const ufIsMainB=!ufMainB || String(ufMainB.id)===String(g.id);
  const laTitle=laChamp&&ufIsMainB&&(g.state==='in'||g._laDemo);
  const laCR=laType==='champ'&&g.state==='in'&&(+g.period||0)>=4;
  const laUC=(laTitle?' la-champ':'')+(laCR?' la-cr':'')+(laKo?' la-ko la-ufc-ko':'')+(laSub?' la-ufc-sub':'')+(fwAtU?' la-fwkeep':'')+(fwTakeU?' la-finalfx':'');
  const laUL=((laTitle||laCR)&&!laKo&&!laSub?'<i class="la-laser" aria-hidden="true"><i></i></i>':'')+(laSub?ufSubFxHTML(g):'')+(fwTakeU?laFwOverlay(g,fwAtU):'');
  const laUP=laChamp&&ufIsMainB?'<span class="la-pill la-p-champ">'+(laType==='champ'?'🏆 TITLE FIGHT':'MAIN EVENT')+'</span>':'';
  const ufBouts=opt.bouts||(sport==='ufc'?ufEventBouts(g):[]);
  const ufHero=!!opt.hero;
  const ufTitle=ufHero && ufIsTitle(g,ufBouts);
  const ufUpId=opt.upId!=null?opt.upId:(sport==='ufc'?ufUpNextId(ufBouts):'');
  const ufUp=!!ufUpId && String(ufUpId)===String(g.id) && g.state==='pre';
  const ufHeroTag=(ufTitle?'<i class="uf-belt" aria-hidden="true"></i>':'')+(ufHero?'<div class="uf-hero-tag'+(ufTitle?' title':'')+'"><span>'+(ufTitle?'🏆 TITLE FIGHT · MAIN EVENT':'🔥 MAIN EVENT')+'</span></div>':'');
  const ufUpTag=ufUp?'<i class="uf-spot" aria-hidden="true"></i><div class="uf-upnext-tag"><span>🚶 UP NEXT · WALKOUTS</span></div>':'';
  return '<article class="game uf'+(g.state==='in'?' live':done?' final':' pre')+(hasFav?' fav':'')+(fl?' flash':'')+laUC+(ufHero?' uf-hero':'')+(ufTitle?' uf-title':'')+(ufUp?' uf-upnext':'')+'" data-open="'+esc(g.id)+'" style="'+(fwAtU?'--fwc:'+(fwWU>=0?rtHex(g.teams[fwWU].color):'#fde68a')+';':'')+(fl?'animation-delay:-'+fl.el+'ms;':'')+'--glow:'+ufcGlow(g)+';cursor:pointer">'+laUL+ufHeroTag+ufUpTag
    +'<div class="uf-top"><span class="rt-lg">UFC · <span style="color:#fca5a5">Red</span> vs <span style="color:#93c5fd">Blue</span>'+(hasFav?' · <span class="pinned">★</span>':'')+'</span>'+laUP+rtBadge(g)+'</div>'
    +'<div class="uf-face">'+ufPhoto(R,'uf-ph l',rl,300)+ufPhoto(B,'uf-ph r',bl,300)+'<div class="uf-vs">VS</div></div>'
    +'<div class="uf-names">'+fname(R,0,rl)+fname(B,1,bl)+'</div>'
    +'<div class="uf-mid">'+(laCR?'<i class="la-ping" aria-hidden="true"></i>':'')+esc([g.weight,g.rounds?g.rounds+' rds':''].filter(Boolean).join(' · '))+(champ?'<span class="uf-gold">'+esc(champ)+'</span>':'')+'</div>'
    +(liveSitLine(g)?'<div class="live-line ufl"><span class="ll-txt">'+esc(liveSitLine(g))+'</span></div>':'')
    +'<div class="uf-bot">'+bottom+'</div>'+ufcHudHTML(g)+meta+(done?hlFootHTML(g,'ufc'):'')+(fl?'<i class="flash-glow" aria-hidden="true" style="animation-delay:-'+fl.el+'ms"></i>':'')+'</article>';
}
