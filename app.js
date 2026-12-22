/* Traduire : lexique français-anglais et quiz. Aucun compte, aucun serveur, aucune IA.
   - Lexique commun : mots.js (publié, jamais modifié ici), chaque mot a un identifiant stable.
   - Tout ce qui est à l'utilisateur reste sur son appareil, dans une seule entrée localStorage :
     {v, prog:{idMotCommun:{niveau et réponses au quiz}}, mine:{id:mot privé}, days:[jours joués]}.
     Une future rubrique (notes, à faire, acheter) = une clé de plus ici ; les clés inconnues sont conservées. */
{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const uid=()=>'p-'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{};

/* ---------- données ---------- */
const LS='traduire-v1',PK=['level','acqAt','touched','qOk','qMiss','qKo','qAt','qLast','qUpAt','qRep'];
const norm=x=>{x=obj(x);return{...x,v:1,prog:obj(x.prog),mine:obj(x.mine),days:Array.isArray(x.days)?x.days:[]}};
const readLS=()=>{try{return norm(JSON.parse(localStorage.getItem(LS)||'{}'))}catch(e){return norm({})}};
let S=readLS(),notes=new Map(),lastUndo=null,LEX=window.LEXIQUE||{maj:'',mots:[]};
function save(){try{localStorage.setItem(LS,JSON.stringify(S))}catch(e){flash('Pas enregistré : la mémoire de cet appareil est pleine ou bloquée')}}
/* lexique commun + progression, puis mots privés ; un mot privé identique à un mot commun garde la place */
function build(){notes=new Map();const own=new Set(Object.values(S.mine).map(n=>trKey(n.en)));
  LEX.mots.forEach(w=>{if(!own.has(trKey(w.en)))notes.set(w.id,{...w,text:w.en,type:'trad',common:true,level:0,created:w.at,...obj(S.prog[w.id])})});
  Object.values(S.mine).forEach(n=>notes.set(n.id,{...n,type:'trad'}))}
function put(n){
  if(n.common){const p={};PK.forEach(k=>{if(n[k]!==undefined)p[k]=n[k]});S.prog[n.id]=p;notes.set(n.id,n)}
  else{const{type,...m}=n;const old=S.mine[n.id];S.mine[n.id]=m;if(!old||old.en!==n.en)build();else notes.set(n.id,n)}
  save();if(QZ.hidden)drawTr()}
function remove(n){if(n.common)return;delete S.mine[n.id];save();build();drawTr();flash('Mot supprimé',()=>put(n))}

/* ---------- liste ---------- */
const TRD=$('#trd'),tTxt=$('#tTxt');
const TCAT=[{k:'verbe',l:'Verbes'},{k:'adjectif',l:'Adjectifs'},{k:'nom',l:'Noms'},{k:'expression',l:'Ways of saying'},{k:'autre',l:'Autres'}],TCATL=Object.fromEntries(TCAT.map(c=>[c.k,c.l]));
const TLV=[{k:0,l:'Nouveau'},{k:3,l:'Acquis'}];
const REGS=['familier','courant','poli','soutenu'];
const trs=()=>[...notes.values()];
const trAt=n=>n.touched||n.created||0;
const trLv=n=>Math.max(0,Math.min(3,+n.level||0));
const trStage=n=>trLv(n)>=3?'acq':'new';
const acqAt=n=>n.acqAt||trAt(n);
let tTab=null;const tOpen=new Set();
const regH=r=>REGS.includes(r)?`<span class="reg r-${r}">${r}</span>`:'';
const mineH=n=>n.common?'':'<span class="mine">à toi</span>';
const spkH=n=>`<button type="button" class="spk" data-sp="${esc(n.id)}" aria-label="Écouter ${esc(n.en)}">🔊</button>`;
function trCard(n){
  const ex=n.ex?`<div class="ex"><b>${esc(n.ex)}</b>${n.exFr?' · '+esc(n.exFr):''}</div>`:'';
  const ways=Array.isArray(n.ways)&&n.ways.length?`<div class="ways"><b style="color:var(--t)">Façons de dire :</b><ul>${n.ways.map(w=>`<li>${esc(w.en)}${regH(w.reg)}</li>`).join('')}</ul></div>`:'';
  return `<div class="tw" data-tid="${esc(n.id)}"><button type="button" class="tb"><div class="h"><div class="en">${esc(n.en)}${mineH(n)}</div>${regH(n.reg)}</div><div class="fr">${esc(n.fr)}</div>${ex}${ways}</button><div class="ft"><span class="kb"><button type="button" class="stg s3" data-st="3" data-sid="${esc(n.id)}">Acquis ✓</button></span>${spkH(n)}</div></div>`}
function drawTr(){const by={new:[],acq:[]};trs().sort((x,y)=>trAt(y)-trAt(x)).forEach(n=>by[trStage(n)].push(n));
  if(!tTab)tTab=by.new.length||!by.acq.length?'new':'acq';
  $('#tTabs').innerHTML=[['new','Nouveaux'],['acq','Acquis']].map(([k,l])=>`<button type="button" data-tab="${k}" aria-pressed="${k===tTab}"><b>${by[k].length}</b>${l}</button>`).join('');
  const L=by[tTab];
  if(!L.length){$('#tL').innerHTML=`<p class="muted">${tTab==='new'?'Plus aucun mot nouveau. Ajoute les tiens avec la case du haut.':'Les mots que tu connais arrivent ici : touche « Acquis ✓ » sur un mot, ou réussis-le 3 fois d\'affilée au quiz.'}</p>`;return}
  if(tTab==='new'){$('#tL').innerHTML=`<div class="tl">${L.map(trCard).join('')}</div>`;return}
  /* Acquis : blocs de 20 mots dans l'ordre où ils ont été acquis, le plus récent en haut */
  const o=[...L].sort((x,y)=>acqAt(x)-acqAt(y)),B=[];for(let i=0;i<o.length;i+=20)B.push(o.slice(i,i+20));
  const dd=ms=>new Date(ms).toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
  const wd=n=>`<button type="button" class="aw" data-mid="${esc(n.id)}"><b>${esc(n.en)}</b><i>→</i><span>${esc(n.fr)}</span></button>`;
  $('#tL').innerHTML=`<div class="arow">${B.map((b,i)=>({b,i})).reverse().map(({b,i})=>`<section class="ablk${tOpen.has(i)?' open':''}" data-bk="${i}"><div class="abh"><h2>Bloc ${i+1}</h2><span>${b.length}/20 · ${dd(acqAt(b[0]))}</span><em>${tOpen.has(i)?'Refermer':'Ouvrir'}</em></div>${[...b].reverse().map(n=>tOpen.has(i)?`<div class="awr"><div class="awx">${wd(n)}${n.ex?`<p class="axe">${esc(n.ex)}${n.exFr?`<br><span>${esc(n.exFr)}</span>`:''}</p>`:''}</div>${spkH(n)}</div>`:wd(n)).join('')}</section>`).join('')}</div>`}
$('#tL').addEventListener('click',e=>{const bk=e.target.closest('.ablk');
  if(bk){const i=+bk.dataset.bk;
    if(!tOpen.has(i)){tOpen.add(i);drawTr();const nb=$(`#tL .ablk[data-bk="${i}"]`);if(nb)TRD.scrollTo({top:nb.offsetTop-10,behavior:'smooth'});return}
    if(!e.target.closest('[data-mid],[data-sp]')){tOpen.delete(i);drawTr();return}}
  const s=e.target.closest('[data-sp]');if(s){const n=notes.get(s.dataset.sp);if(n)trSay(n.en);return}
  const st=e.target.closest('[data-st]');if(st){const n=notes.get(st.dataset.sid);if(!n)return;put({...n,level:3,touched:Date.now(),acqAt:Date.now()});flash('Acquis !',()=>put(n));return}
  const m=e.target.closest('[data-mid],[data-tid]');if(m){const n=notes.get(m.dataset.mid||m.dataset.tid);if(n)openTE(n)}});
$('#tTabs').addEventListener('click',e=>{const b=e.target.closest('[data-tab]');if(b){tTab=b.dataset.tab;drawTr()}});
function trSay(t){try{if(!t||!window.speechSynthesis)return;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='en-GB';
  const vs=speechSynthesis.getVoices(),v=vs.find(v=>/^en[-_]GB/i.test(v.lang))||vs.find(v=>/^en/i.test(v.lang));if(v)u.voice=v;u.rate=.9;speechSynthesis.speak(u)}catch(e){}}

/* ---------- chercher / ajouter ---------- */
const tFit=()=>{tTxt.style.height='auto';tTxt.style.height=Math.max(innerHeight*.07,tTxt.scrollHeight)+'px';$('#tBtn').disabled=!tTxt.value.trim()};
tTxt.addEventListener('input',tFit);
tTxt.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();tSubmit()}});
$('#tComp').addEventListener('submit',e=>{e.preventDefault();tSubmit()});
function trKey(s){return(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,"'").replace(/[^\w' ]+/g,' ').replace(/\s+/g,' ').trim()}
const trK2=s=>trKey(s).replace(/^(?:(?:to|a|an|the|le|la|les|un|une|se)\s+|[ls]')/,'').trim();
/* « tomber sur, dénicher (par hasard) » se trouve aussi en tapant « dénicher » */
const trVar=s=>[s,...String(s||'').replace(/\([^)]*\)/g,' ').split(/[,;/]/)].map(trK2).filter(Boolean);
/* mot déjà là : on ouvre le bon onglet (et le bon bloc) et on le fait clignoter */
function trShow(d){tTab=trStage(d);
  if(tTab==='acq'){const i=trs().filter(n=>trStage(n)==='acq').sort((x,y)=>acqAt(x)-acqAt(y)).findIndex(n=>n.id===d.id);if(i>=0)tOpen.add(Math.floor(i/20));drawTr()}
  else put({...d,touched:Date.now()});
  requestAnimationFrame(()=>{let el=$(`#tL [data-tid="${CSS.escape(d.id)}"]`)||$(`#tL [data-mid="${CSS.escape(d.id)}"]`);if(!el)return;el=el.closest('.awr')||el;
    const r=el.getBoundingClientRect();TRD.scrollTo({top:TRD.scrollTop+r.top-TRD.clientHeight/2+r.height/2,behavior:'smooth'});el.classList.add('tdup');setTimeout(()=>el.classList.remove('tdup'),2600)});
  flash(`Déjà dans ton lexique : ${d.en} = ${d.fr}`)}
const isFr=t=>/[àâçéèêëîïôûùœ]/i.test(t)||/^(le|la|les|un|une|des|du|se|je|tu|il|elle|on|nous|vous|ça|c'est|être|avoir)\b|^[lsjd]['’]/i.test(t);
function tSubmit(){const v=tTxt.value.trim().slice(0,200);if(!v)return;const k=trK2(v);
  const dup=k&&(trs().find(n=>trK2(n.en)===k||trK2(n.fr)===k)||trs().find(n=>[...trVar(n.en),...trVar(n.fr)].includes(k)));
  tTxt.value='';tFit();tTxt.blur();
  if(dup){trShow(dup);return}
  const fr=isFr(v);openTE({id:uid(),fresh:true,asked:v,en:fr?'':v,fr:fr?v:'',ex:'',exFr:'',reg:'',cat:'autre',ways:[],level:0,created:Date.now()})}

/* ---------- fiche d'un mot ---------- */
let tEd=null,teLv=0,teCat='autre';
const TEI=['#teEn','#teFr','#teEx','#teExF'];
const drawTE=()=>{$('#teLv').innerHTML=TLV.map(x=>`<button type="button" class="chip" data-lv="${x.k}" aria-pressed="${x.k===0?teLv<3:teLv>=3}">${x.l}</button>`).join('');
  $('#teCat').innerHTML=TCAT.map(c=>`<button type="button" class="chip" data-cat="${c.k}" aria-pressed="${c.k===teCat}">${c.l}</button>`).join('')};
function openTE(n){tEd=n;teLv=trLv(n);teCat=TCATL[n.cat]?n.cat:'autre';[n.en,n.fr,n.ex,n.exFr].forEach((v,i)=>{const el=$(TEI[i]);el.value=v||'';el.readOnly=!!n.common});
  $('#teH').textContent=n.fresh?'Nouveau mot':'Mot';$('#teNew').hidden=!n.fresh;$('#teCom').hidden=!n.common;$('#teCat').hidden=!!n.common;$('#teDel').hidden=!!n.common||!!n.fresh;$('#teErr').hidden=true;
  $('#teExW').hidden=!!n.common&&!n.ex;
  if(n.fresh)$('#teGt').href='https://translate.google.com/?sl=auto&tl='+(n.en?'fr':'en')+'&op=translate&text='+encodeURIComponent(n.asked);
  drawTE();$('#ovT').hidden=false;pushOv();$('#tSheet').scrollTop=0;if(n.fresh)$(n.en?'#teFr':'#teEn').focus()}
function closeTE(){$('#ovT').hidden=true;tEd=null}
$('#teSw').addEventListener('click',()=>{const a=$('#teEn').value;$('#teEn').value=$('#teFr').value;$('#teFr').value=a});
$('#teLv').addEventListener('click',e=>{const c=e.target.closest('[data-lv]');if(c){teLv=+c.dataset.lv;drawTE()}});
$('#teCat').addEventListener('click',e=>{const c=e.target.closest('[data-cat]');if(c){teCat=c.dataset.cat;drawTE()}});
$('#teX').addEventListener('click',closeTE);
$('#ovT').addEventListener('click',e=>{if(e.target.id==='ovT'&&!(tEd&&tEd.fresh))closeTE()});
$('#teSp').addEventListener('click',()=>trSay($('#teEn').value.trim()));
$('#teDel').addEventListener('click',()=>{const n=tEd;closeTE();if(n)remove(n)});
$('#tSheet').addEventListener('submit',e=>{e.preventDefault();const n=tEd;if(!n)return;
  const cur=notes.get(n.id)||n,moved=(trLv(cur)>=3)!==(teLv>=3),lv=moved?{level:teLv,touched:Date.now(),acqAt:teLv>=3?Date.now():0,qKo:0,qOk:0}:{};
  if(n.common){if(moved)put({...cur,...lv});closeTE();if(moved)flash('Enregistré');return}
  const en=$('#teEn').value.trim(),fr=$('#teFr').value.trim(),er=$('#teErr');
  const miss=!en?'Il manque l\'anglais.':!fr?'Il manque le français.':'';
  if(miss){er.textContent=miss;er.hidden=false;$(en?'#teFr':'#teEn').focus();return}
  const dup=trs().find(x=>x.id!==n.id&&trKey(x.en)===trKey(en));if(dup&&n.fresh){closeTE();trShow(dup);return}
  const{fresh,asked,...base}=cur;put({...base,en,fr,ex:$('#teEx').value.trim(),exFr:$('#teExF').value.trim(),cat:teCat,touched:Date.now(),...lv});
  if(n.fresh)tTab=trStage({level:teLv});closeTE();drawTr();if(n.fresh)TRD.scrollTo({top:0,behavior:'smooth'});flash(n.fresh?`Ajouté : ${en} = ${fr}`:'Enregistré')});

/* ---------- Quiz : tout est calculé sur l'appareil ---------- */
/* règle Nouveaux/Acquis : 'both' = 3 bonnes d'affilée → Acquis, Acquis raté 2 fois d'affilée → Nouveaux ; 'up' = seulement vers Acquis ; 'none' = le quiz ne déplace rien */
const QRULE='both',QUP=3,QDOWN=2,QLEN=10,QACQ=.15;
const QZ=$('#qz'),QW=$('#qzW');
let qScope='both',qRun=null;
const qOkW=n=>(n.en||'').trim()&&(n.fr||'').trim();
const qPool=s=>trs().filter(n=>qOkW(n)&&(s==='both'||(s==='acq')===(trLv(n)>=3)));
const qDay=ms=>{const d=new Date(ms);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function qDays(){const s=new Set(S.days);trs().forEach(n=>{if(n.qAt)s.add(qDay(n.qAt))});return s}
function qMark(){const t=qDay(Date.now());if(!S.days.includes(t)){S.days=[...S.days,t].slice(-400);save()}}
function qStreak(S){let d=new Date(),n=0;if(!S.has(qDay(d)))d.setDate(d.getDate()-1);while(S.has(qDay(d))){n++;d.setDate(d.getDate()-1)}return n}
const qShuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const qNorm=s=>(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'").replace(/[^a-z0-9' ]+/g,' ').replace(/\s+/g,' ').trim();
function qLev(a,b){if(Math.abs(a.length-b.length)>1)return 9;const d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[a.length][b.length]}
/* poids : les mots ratés, jamais vus ou pas revus depuis longtemps reviennent plus souvent ; en « Les deux », surtout des Nouveaux */
function qW(n){const age=n.qAt?Math.min(1+(Date.now()-n.qAt)/864e5,10)/2:3;
  return (qScope==='both'&&trLv(n)>=3?1:2.5)*(1+1.5*Math.min(n.qMiss||0,6))*(n.qLast===false?2:1)*(n.qRep?4:1)*age}
function qPick(pool,k){const a=[...pool],out=[];while(out.length<k&&a.length){const t=a.reduce((s,n)=>s+qW(n),0);let r=Math.random()*t,i=0;
  for(;i<a.length-1;i++){r-=qW(a[i]);if(r<=0)break}out.push(a.splice(i,1)[0])}return out}
/* phrase à trous : retrouve le mot (même conjugué) dans sa phrase d'exemple */
function qGap(n){if(!n.ex)return null;const alts=(n.en||'').replace(/\([^)]*\)/g,' ').split('/').map(s=>qNorm(s).replace(/^(to|a|an|the) /,'').trim()).filter(Boolean);
  const toks=[...n.ex.matchAll(/[A-Za-z’']+/g)].map(m=>({w:m[0].toLowerCase().replace(/’/g,"'"),i:m.index,e:m.index+m[0].length}));
  const hit=(bw,tw)=>bw.length<=3?tw===bw:tw.startsWith(bw.length<=4?bw:bw.slice(0,Math.max(4,bw.length-2)))||(bw.endsWith('y')&&tw.startsWith(bw.slice(0,-1)+'i'));
  for(const b of alts){const bw=b.split(' ');if(bw.length>4)continue;
    for(let i=0;i+bw.length<=toks.length;i++)if(bw.every((w,j)=>hit(w,toks[i+j].w))){const s=toks[i].i,e=toks[i+bw.length-1].e;
      return{pre:n.ex.slice(0,s),ans:n.ex.slice(s,e),post:n.ex.slice(e),base:b}}}
  return null}
/* note une réponse sur le mot ; renvoie 'up' (passé en Acquis), 'down' (redescendu en Nouveaux) ou '' */
function qGrade(id,ok){const n=notes.get(id);if(!n)return'';const lv=trLv(n),o={...n,qAt:Date.now(),qLast:!!ok};let mv='';
  if(ok){o.qOk=(n.qOk||0)+1;o.qKo=0;if(QRULE!=='none'&&lv<3&&o.qOk>=QUP){o.level=3;o.acqAt=Date.now();o.qUpAt=Date.now();o.qRep=false;mv='up'}}
  else{o.qOk=0;o.qMiss=(n.qMiss||0)+1;o.qKo=lv>=3?(n.qKo||0)+1:0;if(QRULE==='both'&&lv>=3&&o.qKo>=QDOWN){o.level=0;o.acqAt=0;o.qKo=0;mv='down'}}
  put(o);qMark();return mv}
const qSpk=n=>`<button type="button" class="spk" data-qsp="${esc(n.id)}" aria-label="Écouter ${esc(n.en)}">🔊</button>`;
const qTag=n=>trLv(n)>=3?'<span class="qtag a">Acquis</span>':'<span class="qtag">Nouveau</span>';
const qExH=n=>n.ex?`<div class="qex">${esc(n.ex)}${n.exFr?`<span>${esc(n.exFr)}</span>`:''}</div>`:'';
const qMvH=mv=>mv==='up'?'<div class="qmv">⬆ Passé en Acquis !</div>':mv==='down'?'<div class="qmv" style="color:var(--ko)">⬇ Redescend en Nouveaux, il reviendra plus souvent</div>':'';
/* ---- accueil du quiz : coach du jour ---- */
function qHome(){qRun=null;const all=qPool('both'),nw=qPool('new'),aq=qPool('acq'),P=qPool(qScope);
  const S=qDays(),st=qStreak(S),wk=Date.now()-7*864e5,up=aq.filter(n=>(n.qUpAt||0)>wk).length,rev=P.filter(n=>n.qLast===false).length;
  const mon=new Date();mon.setDate(mon.getDate()-((mon.getDay()+6)%7));const td=qDay(Date.now());
  const days=['L','M','M','J','V','S','D'].map((l,i)=>{const d=new Date(mon);d.setDate(mon.getDate()+i);const k=qDay(d);return`<i class="${S.has(k)?'on':''}${k===td?' td':''}">${l}</i>`}).join('');
  const reps=P.filter(n=>n.qRep);const traps=P.filter(n=>n.qMiss>0&&!n.qRep).sort((a,b)=>b.qMiss-a.qMiss||(b.qAt||0)-(a.qAt||0)).slice(0,5);
  const rule=QRULE==='both'?`${QUP} bonnes réponses d'affilée et le mot passe en Acquis. Un Acquis raté ${QDOWN} fois de suite redescend en Nouveaux.`:QRULE==='up'?`${QUP} bonnes réponses d'affilée et le mot passe en Acquis.`:'Le quiz ne déplace aucun mot : tu gardes le bouton « Acquis ✓ ».';
  QW.innerHTML=`<div class="qtop"><button type="button" class="back" data-q="close">← Traduire<span>.</span></button></div><h1 class="qh1">Quiz</h1>
  <div class="qsc">${[['new','Nouveaux',nw.length],['acq','Acquis',aq.length],['both','Les deux',all.length]].map(([k,l,c])=>`<button type="button" data-qsc="${k}" aria-pressed="${k===qScope}"><b>${c}</b>${l}</button>`).join('')}</div>
  <div class="qcard"><div class="qlbl">Défi du jour</div><div class="qbig" style="font-size:1.45rem;margin-top:6px">${QLEN} questions · sans chrono</div>
  <div class="qmodes"><span>Cartes</span><span>Choix</span><span>Phrase à trous</span><span>Paires</span></div>
  ${P.length?`<button type="button" class="qbtn" data-q="go">Lancer le défi →</button>`:`<p class="muted" style="margin-top:12px">Aucun mot ici pour l'instant. Choisis une autre liste.</p>`}</div>
  <div class="qst"><div><b>${rev}</b>à revoir</div><div><b>+${up}</b>passés en Acquis cette semaine</div><div><b>${st} j</b>de suite</div></div>
  <div class="qdays">${days}</div>
  ${reps.length?`<div class="qsec"><b style="color:var(--t)">À répéter</b><span>reviennent à chaque défi</span></div>${reps.map(n=>`<div class="qtrap"><div><b>${esc(n.en)}</b> <em>→ ${esc(n.fr)}</em></div>${qRepB(n.id)}${qSpk(n)}</div>`).join('')}`:''}
  ${traps.length?`<div class="qsec"><b>Tes pièges</b><span>ratés le plus souvent</span></div>${traps.map(n=>`<div class="qtrap"><div><b>${esc(n.en)}</b> <em>→ ${esc(n.fr)}</em></div><s>✗ ${n.qMiss}</s>${qSpk(n)}</div>`).join('')}`:''}
  <p class="qnote">Pas de chrono : prends ton temps. Le quiz prend surtout tes mots ratés et ceux que tu n'as pas revus depuis un moment.${qScope==='acq'?'':` Chaque défi glisse aussi environ ${Math.round(QACQ*100)} % de mots Acquis, à tour de rôle, pour qu'ils restent bien ancrés.`} ${rule}</p>`;QZ.scrollTop=0}
/* ---- lancement : 10 étapes qui mélangent les 4 formats ---- */
/* rappel : 15 % du défi en mots Acquis (dernier raté d'abord, puis jamais revus, puis revus il y a le plus longtemps) : ils défilent tous à tour de rôle */
const qRecall=k=>qShuf(qPool('acq')).sort((a,b)=>(b.qLast===false)-(a.qLast===false)||(a.qAt||0)-(b.qAt||0)).slice(0,k);
function qStart(){const base=qPool(qScope);if(!base.length)return;const AQ=qScope==='acq'?[]:qRecall(Math.round((QLEN+4)*QACQ)),P=[...new Set([...base,...AQ])];
  const pairs=P.length>=12,single=pairs?QLEN-1:QLEN;
  const RP=qShuf(P.filter(n=>n.qRep&&!AQ.includes(n))).slice(0,3),fix=[...AQ,...RP],picked=qShuf([...fix,...qPick(P.filter(n=>!fix.includes(n)),single+(pairs?5:0)-fix.length)]),one=picked.slice(0,single),pw=picked.slice(single);
  const kinds=qShuf(['card','card','card','mc','mc','mc','gap','gap','gap','mc']).slice(0,single);
  /* chaque mot reçoit le format qui lui va : phrase à trous seulement si on retrouve le mot dans son exemple */
  const steps=one.map((n,i)=>{let k=kinds[i];if(k==='gap'&&!qGap(n))k=P.length>=4?'mc':'card';if(k==='mc'&&P.length<4)k='card';return{k,id:n.id}});
  if(pairs){const at=Math.min(steps.length,4+Math.floor(Math.random()*3));steps.splice(at,0,{k:'pairs',ids:pw.map(n=>n.id)})}
  qRun={steps,i:0,res:[],P:P.map(n=>n.id)};qStep()}
const qN=id=>notes.get(id);
function qHead(){const r=qRun,ok=r.res.filter(x=>x.ok).length;
  return`<div class="qtop">${r.i>0?`<button type="button" class="qprev" data-q="prev">‹ Précédente</button>`:'<span></span>'}<button type="button" class="qx" data-q="end">Arrêter ✕</button></div>
  <div class="qprog"><span>Question <b>${r.i+1}</b> / ${r.steps.length}</span><span>Bonnes réponses <b>${ok}</b>${r.res.length?' / '+r.res.length:''}</span></div><div class="qbar"><i style="width:${r.i/r.steps.length*100}%"></i></div>`}
function qStep(){const r=qRun;if(!r)return;if(r.i>=r.steps.length){qEnd();return}const s=r.steps[r.i];if(s.answered){qDraw();QZ.scrollTop=0;return}s.done=false;s.mv='';
  if(s.k==='pairs'){const ws=s.ids.map(qN).filter(Boolean);if(ws.length<3){r.i++;qStep();return}s.ws=ws;s.miss=new Set();s.ok=new Set();s.sel=null;s.frO=qShuf(ws.map(n=>n.id));s.enO=qShuf(ws.map(n=>n.id))}
  else{s.n=qN(s.id);if(!s.n){r.i++;qStep();return}
    if(s.k==='mc'){s.dir=Math.random()<.5?'en':'fr';const P=r.P.map(qN).filter(x=>x&&x.id!==s.n.id),key=x=>qNorm(s.dir==='en'?x.fr:x.en),k0=key(s.n);
      const same=qShuf(P.filter(x=>(x.cat||'')===(s.n.cat||''))),rest=qShuf(P.filter(x=>(x.cat||'')!==(s.n.cat||''))),seen=new Set([k0]),d=[];
      for(const x of [...same,...rest]){const k=key(x);if(!seen.has(k)){seen.add(k);d.push(x)}if(d.length>=3)break}
      s.opts=qShuf([s.n,...d]);s.pick=null}
    if(s.k==='gap'){s.g=qGap(s.n);s.hint=0}
    if(s.k==='card')s.flip=false}
  qDraw();QZ.scrollTop=0}
function qDraw(){const r=qRun,s=r.steps[r.i];let h=qHead();
  if(s.k==='card'){const n=s.n;
    h+=`<div class="qcard"><div class="qflip" ${s.flip?'':'data-q="flip" role="button" tabindex="0"'} style="cursor:${s.flip?'default':'pointer'}">${qTag(n)}${qSpk(n)}<div class="qbig">${esc(n.en)}</div>${s.flip?`<div class="qsep"></div><div class="qfr">${esc(n.fr)}</div>${qExH(n)}`:'<div class="qtap">Touche la carte pour voir la traduction</div>'}</div></div>
    ${s.answered?`<div class="qfb ${s.cok?'ok':'no'}"><div class="h">${s.cok?'✓ Tu savais':'✗ Raté'}</div>${qMvH(s.mv)}</div><button type="button" class="qbtn v" data-q="next">Suivante →</button>`:s.flip?`<div class="q2"><button type="button" class="qbtn ko" data-q="cno">✗ Raté</button><button type="button" class="qbtn" data-q="cok">✓ Je savais</button></div>`:`<button type="button" class="qbtn o" data-q="flip">Retourner la carte</button>`}
    <p class="qnote">Dis-le honnêtement : c'est toi qui notes.</p>`}
  if(s.k==='mc'){const n=s.n,en=s.dir==='en';
    h+=`<div class="qcard"><div class="qlbl">${en?'Que veut dire…':'Comment dit-on en anglais…'}</div><div class="qrow"><div class="qbig">${esc(en?n.en:n.fr)}</div>${en?qSpk(n):''}</div><div style="margin-top:6px">${qTag(n)}</div></div>
    ${s.opts.map((o,i)=>{const good=s.pick&&o.id===n.id,bad=s.pick&&s.pick===o.id&&o.id!==n.id;
      return`<button type="button" class="qopt${good?' good':''}${bad?' bad':''}" data-qo="${esc(o.id)}" ${s.pick?'disabled':''}><span>${esc(en?o.fr:o.en)}</span>${good?'<small style="color:var(--ac)">✓</small>':bad?'<small>✗ ton choix</small>':''}</button>`}).join('')}
    ${s.pick?`${qExH(n)}${qMvH(s.mv)}<button type="button" class="qbtn v" data-q="next">Suivante →</button>`:''}`}
  if(s.k==='gap'){const n=s.n,g=s.g;
    const shown=s.done?`<span class="qgap">${esc(g.ans)}</span>`:`<span class="qgap">${s.hint?esc(g.ans.split(' ').map(w=>w[0]+'…').join(' ')):'&nbsp;'}</span>`;
    h+=`<div class="qcard"><div class="qlbl">Complète la phrase</div><div class="qsent">${esc(g.pre)}${shown}${esc(g.post)}</div><div class="muted" style="margin-top:10px">Indice : <span style="color:var(--s)">${esc(n.fr)}</span></div></div>
    ${s.done?`<div class="qfb ${s.ok?'ok':'no'}"><div style="float:right;margin:-2px -2px 4px 8px">${qSpk(n)}</div><div class="h">${s.ok?(s.close?'✓ Presque parfait':'✓ Bravo'):'✗ Raté'}</div>${s.ok&&!s.close?'':`La réponse : <b>${esc(g.ans)}</b>${s.typed?` (tu as écrit « ${esc(s.typed)} »)`:''}`}${n.exFr?`<div class="muted" style="margin-top:4px">${esc(n.exFr)}</div>`:''}${qMvH(s.mv)}</div><button type="button" class="qbtn v" data-q="next">Suivante →</button>`
    :`<form class="qin" data-q="gapf"><input id="qIn" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Écris le mot…" aria-label="Le mot qui manque"><button type="submit">Valider</button></form>
      <div class="qkeys"><button type="button" data-q="hint" ${s.hint?'disabled':''}>💡 1re lettre</button><button type="button" data-q="skip">Je ne sais pas</button></div>`}`}
  if(s.k==='pairs'){const all=s.ok.size===s.ws.length,W=id=>s.ws.find(n=>n.id===id);
    h+=`<div class="qcard" style="padding:12px 16px"><div class="qlbl">Relie les paires</div><div class="muted" style="margin-top:4px">Touche un mot anglais puis sa traduction. Pas de chrono.</div></div>
    <div class="qpairs"><div class="qpcol">${s.enO.map(id=>`<button type="button" class="qp en${s.ok.has(id)?' done':''}${s.sel&&s.sel.t==='en'&&s.sel.id===id?' sel':''}" data-qpe="${esc(id)}">${esc(W(id).en)}</button>`).join('')}</div>
    <div class="qpcol">${s.frO.map(id=>`<button type="button" class="qp fr${s.ok.has(id)?' done':''}${s.sel&&s.sel.t==='fr'&&s.sel.id===id?' sel':''}" data-qpf="${esc(id)}">${esc(W(id).fr)}</button>`).join('')}</div></div>
    ${all?`<div class="qfb ${s.miss.size?'no':'ok'}"><div class="h">${s.miss.size?`${s.ws.length-s.miss.size} sur ${s.ws.length} du premier coup`:'✓ Tout juste du premier coup'}</div>${s.ws.filter(n=>s.miss.has(n.id)).map(n=>`<div><b>${esc(n.en)}</b> → ${esc(n.fr)}</div>`).join('')}${s.mvs?s.mvs.map(([n,mv])=>`<div class="qmv"${mv==='down'?' style="color:var(--ko)"':''}>${mv==='up'?'⬆':'⬇'} ${esc(n.en)} : ${mv==='up'?'passé en Acquis':'redescend en Nouveaux'}</div>`).join(''):''}</div><button type="button" class="qbtn v" data-q="next">Suivante →</button>`:''}`}
  QW.innerHTML=h;
  if(s.k==='gap'&&!s.done){const i=$('#qIn');if(i&&matchMedia('(hover:hover) and (pointer:fine)').matches)i.focus({preventScroll:true})}}
function qRes(n,ok,mv){qRun.res.push({id:n.id,en:n.en,fr:n.fr,ok,mv})}
function qAnswerGap(typed){const r=qRun,s=r.steps[r.i];if(!s||s.k!=='gap'||s.done)return;const g=s.g,t=qNorm(typed),a=qNorm(g.ans),b=qNorm(g.base);
  if(!t&&typed!==null)return;
  let ok=false,close=false;if(typed!==null){if(t===a)ok=true;else if((a.length>=5&&qLev(t,a)<=1)||t===b){ok=true;close=true}}
  s.done=true;s.answered=true;s.ok=ok;s.close=close;s.typed=typed&&!ok||close?typed:'';s.mv=qGrade(s.n.id,ok);qRes(s.n,ok,s.mv);qDraw()}
const qRepB=id=>{const n=qN(id);return n?`<button type="button" class="qrep" data-qrep="${esc(id)}" aria-pressed="${!!n.qRep}">${n.qRep?'↻ À répéter':'À répéter'}</button>`:''};
function qEnd(){const r=qRun;if(!r){qHome();return}if(!r.res.length){qHome();return}const ok=r.res.filter(x=>x.ok).length,tot=r.res.length;
  const msg=ok===tot?'Sans faute, bravo !':ok/tot>=.7?'Très bien joué.':ok/tot>=.4?'Pas mal, les ratés reviendront bientôt.':'Ces mots-là vont revenir souvent, c\'est normal.';
  const ups=r.res.filter(x=>x.mv==='up').length,dn=r.res.filter(x=>x.mv==='down').length;
  QW.innerHTML=`<div class="qtop"><button type="button" class="back" data-q="close">← Traduire<span>.</span></button></div><h1 class="qh1">Quiz</h1>
  <div class="qcard qres"><div class="qlbl">Défi terminé</div><div class="qbig">${ok} / ${tot}</div><div class="muted">${msg}</div>
  </div>${ups?`<div class="qup"><div class="h">🎉 ${ups>1?`${ups} mots passent`:'Un mot passe'} en Acquis</div><div class="s">Trouvé${ups>1?'s':''} ${QUP} fois d'affilée</div>${r.res.filter(x=>x.mv==='up').map(x=>`<div class="w"><b>${esc(x.en)}</b> <em>→ ${esc(x.fr)}</em></div>`).join('')}</div>`:''}
  ${dn?`<div class="qup dn"><div class="h">⬇ ${dn>1?`${dn} mots redescendent`:'Un mot redescend'} en Nouveaux</div>${r.res.filter(x=>x.mv==='down').map(x=>`<div class="w"><b>${esc(x.en)}</b> <em>→ ${esc(x.fr)}</em></div>`).join('')}</div>`:''}
  <div class="qsec"><b style="color:var(--ac)">Tes réponses</b><span>${tot} mots</span></div>
  <div class="qlist">${[...r.res].sort((a,b)=>a.ok-b.ok).map(x=>`<div class="qli"><span class="k ${x.ok?'y':'n'}">${x.ok?'✓':'✗'}</span><div><b>${esc(x.en)}</b> <em>→ ${esc(x.fr)}</em></div>${x.mv?`<span class="m"${x.mv==='down'?' style="color:var(--ko)"':''}>${x.mv==='up'?'⬆ Acquis':'⬇ Nouveau'}</span>`:''}${qRepB(x.id)}</div>`).join('')}</div>
  <button type="button" class="qbtn" data-q="go">Encore un défi →</button><button type="button" class="qbtn o" data-q="home">Retour au quiz</button>`;qRun=null;QZ.scrollTop=0}
function openQuiz(){tTxt.blur();QZ.hidden=false;pushOv();qHome()}
function closeQuiz(){QZ.hidden=true;qRun=null;try{speechSynthesis.cancel()}catch(e){}drawTr()}
QW.addEventListener('submit',e=>{e.preventDefault();const i=$('#qIn');if(i)qAnswerGap(i.value)});
QW.addEventListener('click',e=>{const sp=e.target.closest('[data-qsp]');if(sp){e.stopPropagation();const n=qN(sp.dataset.qsp);if(n)trSay(n.en);return}
  const rp=e.target.closest('[data-qrep]');if(rp){const n=qN(rp.dataset.qrep);if(!n)return;const on=!n.qRep;put({...n,qRep:on});
    if(!qRun&&QW.querySelector('.qsc')){qHome();return}rp.setAttribute('aria-pressed',on);rp.textContent=on?'↻ À répéter':'À répéter';return}
  const sc=e.target.closest('[data-qsc]');if(sc){qScope=sc.dataset.qsc;qHome();return}
  const r=qRun,s=r&&r.steps[r.i];
  const o=e.target.closest('[data-qo]');if(o&&s&&s.k==='mc'&&!s.pick){s.pick=o.dataset.qo;s.answered=true;const ok=s.pick===s.n.id;s.mv=qGrade(s.n.id,ok);qRes(s.n,ok,s.mv);qDraw();if(ok&&s.dir==='fr')trSay(s.n.en);return}
  const pe=e.target.closest('[data-qpe],[data-qpf]');if(pe&&s&&s.k==='pairs'){const t=pe.dataset.qpe?'en':'fr',id=pe.dataset.qpe||pe.dataset.qpf;if(s.ok.has(id))return;
    if(!s.sel||s.sel.t===t){s.sel={t,id};qDraw();return}
    const enId=t==='en'?id:s.sel.id,frId=t==='fr'?id:s.sel.id;s.sel=null;
    if(enId===frId){s.ok.add(enId);if(s.ok.size===s.ws.length){s.answered=true;s.mvs=[];s.ws.forEach(n=>{const ok=!s.miss.has(n.id),mv=qGrade(n.id,ok);qRes(n,ok,mv);if(mv)s.mvs.push([n,mv])})}qDraw();return}
    s.miss.add(enId);qDraw();const b=QW.querySelector(`[data-qpe="${CSS.escape(enId)}"]`),c=QW.querySelector(`[data-qpf="${CSS.escape(frId)}"]`);[b,c].forEach(x=>x&&x.classList.add('bad'));setTimeout(()=>[b,c].forEach(x=>x&&x.classList.remove('bad')),600);return}
  const a=e.target.closest('[data-q]');if(!a)return;const q=a.dataset.q;
  if(q==='close')closeQuiz();else if(q==='home')qHome();else if(q==='go')qStart();else if(q==='end')qEnd();
  else if(q==='next'&&r){r.i++;qStep()}
  else if(q==='prev'&&r&&r.i>0){r.i--;qDraw();QZ.scrollTop=0}
  else if(q==='flip'&&s&&s.k==='card'){s.flip=true;qDraw()}
  else if((q==='cok'||q==='cno')&&s&&s.k==='card'&&!s.answered){const ok=q==='cok',mv=qGrade(s.n.id,ok);s.answered=true;s.cok=ok;s.mv=mv;qRes(s.n,ok,mv);if(mv)flash(mv==='up'?`${s.n.en} : passé en Acquis !`:`${s.n.en} : redescend en Nouveaux`);r.i++;qStep()}
  else if(q==='hint'&&s&&s.k==='gap'){s.hint=1;const v=($('#qIn')||{}).value||'';qDraw();const i=$('#qIn');if(i){i.value=v}}
  else if(q==='skip'&&s&&s.k==='gap')qAnswerGap(null)});
/* clavier (PC) : Entrée = suivante, 1-4 = réponses, Espace = retourner la carte, ← / → = Raté / Je savais, Échap = fermer */
document.addEventListener('keydown',e=>{if(QZ.hidden)return;const inF=e.target.closest&&e.target.closest('input');e.stopImmediatePropagation();
  if(e.key==='Escape'){e.preventDefault();if(qRun)qHome();else closeQuiz();return}
  const r=qRun,s=r&&r.steps[r.i];if(!s||inF)return;
  const nx=QW.querySelector('[data-q="next"]');if(e.key==='Enter'&&nx){e.preventDefault();nx.click();return}
  if(s.k==='mc'&&!s.pick&&/^[1-4]$/.test(e.key)){const b=QW.querySelectorAll('[data-qo]')[+e.key-1];if(b)b.click();return}
  if(s.k==='card'){if(!s.flip&&(e.key===' '||e.key==='Enter')){e.preventDefault();s.flip=true;qDraw()}else if(s.flip&&e.key==='ArrowRight')QW.querySelector('[data-q="cok"]').click();else if(s.flip&&e.key==='ArrowLeft')QW.querySelector('[data-q="cno"]').click()}},true);
$('#qzGo').addEventListener('click',openQuiz);
if(window.speechSynthesis)speechSynthesis.getVoices();

/* ---------- sauvegarde / restauration ---------- */
const closeS=()=>{$('#ovS').hidden=true};
$('#sGo').addEventListener('click',()=>{const a=trs(),m=Object.keys(S.mine).length,q=a.filter(n=>trLv(n)>=3).length;
  $('#sSt').textContent=`${LEX.mots.length} mots dans le lexique commun, ${m} mot${m>1?'s':''} à toi, ${q} acquis.`;
  $('#sMaj').textContent=LEX.maj?'Lexique commun mis à jour le '+new Date(LEX.maj+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'})+'.':'';
  $('#ovS').hidden=false;pushOv()});
$('#sX').addEventListener('click',closeS);$('#ovS').addEventListener('click',e=>{if(e.target.id==='ovS')closeS()});
$('#sOut').addEventListener('click',async()=>{if(window.ESSAI){flash('Version d\'essai : la sauvegarde marchera une fois l\'appli en ligne');return}
  const d=new Date(),name=`vrak-sauvegarde-${qDay(d)}.json`,f=new File([JSON.stringify({app:'traduire',date:d.toISOString(),data:S})],name,{type:'application/json'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]});flash('Sauvegarde prête');return}catch(e){if(e.name==='AbortError')return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);flash('Sauvegarde téléchargée')});
$('#sIn').addEventListener('click',()=>$('#sF').click());
/* on fusionne : pour un même mot, la version la plus récente gagne ; rien n'est effacé */
const str=(x,m)=>typeof x==='string'?x.slice(0,m):'',when=n=>Math.max(+n.touched||0,+n.qAt||0,+n.acqAt||0,+n.created||0);
const cleanP=p=>{const o={};PK.forEach(k=>{const v=p[k];if(k==='qLast'||k==='qRep'){if(typeof v==='boolean')o[k]=v}else if(Number.isFinite(v)&&v>=0)o[k]=v});return o};
$('#sF').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let D;
  try{const j=JSON.parse(await f.text());if(j.app!=='traduire')throw 0;D=norm(j.data)}catch(x){flash('Ce fichier n\'est pas une sauvegarde de VRAK.');return}
  const before=JSON.stringify(S),okId=k=>/^[\w-]{1,60}$/.test(k)&&k!=='__proto__';let k=0;
  for(const[id,p]of Object.entries(D.prog)){if(!okId(id))continue;const c=cleanP(obj(p));if(!S.prog[id]||when(c)>when(S.prog[id]))S.prog[id]=c}
  for(const[id,n0]of Object.entries(D.mine)){const n=obj(n0),en=str(n.en,200).trim(),fr=str(n.fr,200).trim();if(!okId(id)||!en||!fr)continue;
    const c={...cleanP(n),id,en,fr,ex:str(n.ex,240),exFr:str(n.exFr,240),reg:REGS.includes(n.reg)?n.reg:'',cat:TCATL[n.cat]?n.cat:'autre',ways:[],created:+n.created||Date.now(),level:trLv(n)};
    if(!S.mine[id]){S.mine[id]=c;k++}else if(when(c)>when(S.mine[id]))S.mine[id]=c}
  for(const key of Object.keys(D))if(!(key in S)&&okId(key))S[key]=D[key];
  S.days=[...new Set([...S.days,...D.days.filter(x=>/^\d{4}-\d\d-\d\d$/.test(x))])].sort().slice(-400);
  save();build();tTab=null;drawTr();closeS();flash(`Restauré${k?` : ${k} mot${k>1?'s':''} à toi en plus`:''}`,()=>{S=norm(JSON.parse(before));save();build();drawTr()})});

/* ---------- toast, clavier, bouton retour d'Android ---------- */
let tt;
function flash(m,undo){$('#tMsg').textContent=m;$('#tUndo').hidden=!undo;lastUndo=undo||null;$('#toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>{$('#toast').hidden=true;lastUndo=null},undo?5000:2600)}
$('#tUndo').addEventListener('click',()=>{const f=lastUndo;$('#toast').hidden=true;lastUndo=null;f&&f()});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!$('#ovT').hidden)closeTE();else if(!$('#ovS').hidden)closeS()});
function pushOv(){try{if(!(history.state&&history.state.ov))history.pushState({ov:1},'')}catch(e){}}
addEventListener('popstate',()=>{if(!$('#ovT').hidden)closeTE();else if(!$('#ovS').hidden)closeS();else if(!QZ.hidden){if(qRun){qHome();pushOv()}else closeQuiz()}});
const bigT=()=>document.documentElement.classList.toggle('big',parseFloat(getComputedStyle(document.documentElement).fontSize)>=22);bigT();addEventListener('resize',bigT);

/* ---------- installation sur l'écran d'accueil ---------- */
const alone=matchMedia('(display-mode:standalone)').matches||navigator.standalone===true,ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
let bip=null;const inNo=()=>{try{return localStorage.getItem('traduire-inst')==='non'}catch(e){return false}};
function inst(html,go){if(alone||window.ESSAI||inNo())return;$('#inT').innerHTML=html;$('#inGo').hidden=!go;$('#inst').hidden=false}
if(ios)inst('<b>À faire en premier :</b> touche Partager, puis « Sur l\'écran d\'accueil », et ouvre VRAK. depuis son icône. Sinon, Safari peut effacer tes mots.',false);
addEventListener('beforeinstallprompt',e=>{e.preventDefault();bip=e;inst('<b>Installe VRAK.</b> pour l\'avoir avec tes applis, même sans réseau.',true)});
addEventListener('appinstalled',()=>{$('#inst').hidden=true});
$('#inGo').addEventListener('click',async()=>{if(!bip)return;bip.prompt();await bip.userChoice;bip=null;$('#inst').hidden=true});
$('#inX').addEventListener('click',()=>{$('#inst').hidden=true;try{localStorage.setItem('traduire-inst','non')}catch(e){}});
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});

/* ---------- démarrage et mise à jour du lexique commun ---------- */
const busy=()=>!QZ.hidden||!$('#ovT').hidden;
addEventListener('storage',e=>{if(e.key===LS){S=readLS();build();if(!busy())drawTr()}});
let lexAt=Date.now();
async function lexNew(){if(window.ESSAI||document.hidden||busy()||Date.now()-lexAt<36e5||!/^https?:$/.test(location.protocol))return;lexAt=Date.now();
  try{const t=await(await fetch('mots.js',{cache:'no-cache'})).text(),L=JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1));if(Array.isArray(L.mots)&&L.mots.length&&!busy()){LEX=L;build();drawTr()}}catch(e){}}
document.addEventListener('visibilitychange',lexNew);
build();drawTr();tFit();
if(!window.ESSAI&&'serviceWorker'in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('sw.js').catch(()=>{});
}
