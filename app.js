'use strict';
const D=window.DATA,Q=Object.fromEntries(D.q.map(q=>[q.id,q])),A=document.getElementById('app');
const W={格付け:'学説の格付け違い',入替え:'説明の入れ替え',結論逆:'結論が逆',言い過ぎ:'言い過ぎ',根拠:'理由のすり替え',主体:'主体のすり替え',数字:'数字・要件違い'};
const G=['','立法とは何か','国会の地位と権能','立法の機能・効果','立法実務の留意点','行政権との関係・行政立法','自治立法'];
/* claude.ai上の埋め込み表示では印刷とPDFを別タブで開く操作が使えないため隠す */
const FRAMED=(()=>{try{return window.self!==window.top}catch(e){return true}})();
const KEY='rgr_v1',DAY=864e5;
let S={st:{},ox:{},hist:[],run:null,exam:''};
try{S=Object.assign(S,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const $=s=>A.querySelector(s),$$=s=>[...A.querySelectorAll(s)];
const on=(s,f)=>$$(s).forEach(e=>e.addEventListener('click',()=>f(e)));
const mmss=ms=>{const t=Math.max(0,ms/1000|0);return (t/60|0)+':'+String(t%60).padStart(2,'0')};
const stem=q=>q.t+'について述べた以下の１～５の記述のうち、最も妥当なものを一つ選びなさい。';
const lecName=l=>'第'+l+'回 '+D.lec[l];
const pct=(a,b)=>b?Math.round(a/b*100):0;

function ask(t,yes){return new Promise(r=>{const d=document.createElement('dialog');d.innerHTML=`<p>${esc(t)}</p><p class="row" style="margin:0"><button class="btn" value="0">やめる</button><button class="btn p" value="1">${yes}</button></p>`;document.body.append(d);let v=false;d.querySelectorAll('button').forEach(b=>b.onclick=()=>{v=b.value==='1';d.close()});d.onclose=()=>{d.remove();r(v)};d.showModal()})}
/* ---- 間隔反復：正解で次の復習を1→3→7→14日後へ、誤答・自信なしは最初から ---- */
const GAP=[0,1,3,7,14];
function daysToExam(){if(!S.exam)return null;const t=new Date(S.exam+'T00:00');return Math.ceil((t-Date.now())/DAY)}
function record(store,id,ok,unsure){
  const r=store[id]||{n:0,c:0,b:0};r.n++;if(ok)r.c++;r.ok=ok&&!unsure?1:0;r.t=Date.now();
  r.b=r.ok?Math.min(r.b+1,4):0;let g=GAP[r.b];
  const d=daysToExam();if(d!==null&&d>0&&g>d/2)g=Math.max(.5,d/2);
  r.due=Date.now()+g*DAY;store[id]=r;save();
}
const due=()=>D.q.filter(q=>S.st[q.id]&&S.st[q.id].due<=Date.now());
const wrong=()=>D.q.filter(q=>S.st[q.id]&&!S.st[q.id].ok);
const fresh=()=>D.q.filter(q=>!S.st[q.id]);
function stat(f){const a=D.q.filter(f),s=a.filter(q=>S.st[q.id]);return{all:a.length,seen:s.length,ok:s.filter(q=>S.st[q.id].ok).length}}

/* ---- 講義PDF（端末内だけに保存。どこにも送信しない） ---- */
const PDF={};
function db(){return new Promise((r,j)=>{const o=indexedDB.open('rgr_pdf',1);o.onupgradeneeded=()=>o.result.createObjectStore('f');o.onsuccess=()=>r(o.result);o.onerror=()=>j(o.error)})}
async function loadPdf(){try{const d=await db(),s=d.transaction('f').objectStore('f');for(let l=1;l<=14;l++)await new Promise(r=>{const g=s.get(l);g.onsuccess=()=>{if(g.result)PDF[l]=URL.createObjectURL(g.result);r()};g.onerror=()=>r()})}catch(e){}}
async function addPdf(files){let n=0;const d=await db();for(const f of files){const m=f.name.normalize('NFKC').match(/第\s*(\d+)\s*回/);const l=m&&+m[1];if(!l||l>14)continue;const b=new Blob([await f.arrayBuffer()],{type:'application/pdf'});
  await new Promise((r,j)=>{const t=d.transaction('f','readwrite');t.objectStore('f').put(b,l);t.oncomplete=r;t.onerror=()=>j(t.error)});PDF[l]=URL.createObjectURL(b);n++}return n}
const src=(l,p)=>PDF[l]?`<a class="src" target="_blank" rel="noopener" href="${PDF[l]}#page=${p}">第${l}回資料 p.${p} を開く</a>`:`第${l}回資料 p.${p} 付近`;

/* ---- 部品 ---- */
function optHtml(o,i,{sel,show,dis}={}){
  const cl=show?(o.c?' c':sel===i?' x':''):(sel===i?' sel':'');
  return `<button class="opt${cl}" data-i="${i}" ${dis?'disabled':''} ${!show?`aria-pressed="${sel===i}"`:''}><b class="n">${i+1}</b><span class="grow">${esc(o.s)}${show?`<span class="ex">${o.c?'<span class="tag ok">正答</span>':`<span class="tag w">${W[o.w]}</span>`}${sel===i?' <span class="tag">あなたの解答</span>':''} ${esc(o.e)}</span>`:''}</span></button>`}
const keyHtml=q=>`<div class="key"><b>ここだけ覚える</b><br>${esc(q.k)}</div><p class="sm mut">${src(q.lec,q.pg)}</p>`;
function nav(h){document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+h))}
let timer=null;
function view(h,html){clearInterval(timer);nav(h);A.innerHTML=html;window.scrollTo(0,0)}

/* ---- ホーム ---- */
function home(){
  const d=due(),f=fresh(),dl=daysToExam(),done=S.hist.filter(h=>h.k==='exam');
  let rec;
  if(S.run)rec=['途中の問題を再開する','前回の続きから始められます。','run'];
  else if(d.length>=5)rec=[`復習 ${Math.min(d.length,20)}問`,'忘れかけた頃の問題です。新しい問題より先に片付けると定着します。','due'];
  else if(!done.length)rec=['まず模試1を解く','最初に実力を測ると、読むべき講義回が絞れます。','ex0'];
  else if(f.length)rec=[`まだ解いていない問題 ${Math.min(f.length,10)}問`,`未出題が${f.length}問あります。`,'new'];
  else rec=['○×ドリル 20問','選択肢を1つずつ判定して、ひっかけに慣れます。','ox'];
  const best=i=>{const h=done.filter(x=>x.set===i);return h.length?Math.max(...h.map(x=>x.s)):null};
  view('home',`
  <h1>期末試験対策 5択20問</h1>
  <p class="mut sm">講義資料 第1〜14回をもとにした自作問題 100問。${dl!==null?(dl>0?`試験まであと${dl}日。`:dl===0?'今日が試験日です。':''):''}</p>
  <div class="card"><p class="sm mut" style="margin:0">次にやること</p><h3 style="font-size:19px">${rec[0]}</h3><p class="sm">${rec[1]}</p><button class="btn p" data-go="${rec[2]}">始める</button></div>
  <h2>模試（本番形式）</h2>
  <div class="card">${D.sets.map((s,i)=>`<div class="li"><div class="grow"><b>模試${i+1}</b><div class="sm mut">${best(i)===null?'未受験':`最高 ${best(i)} / 20`}</div></div>${FRAMED?'':`<a class="btn" href="#print-${i}" aria-label="模試${i+1}を印刷">印刷</a>`}<button class="btn p" data-go="ex${i}">解く</button></div>`).join('')}
  <p class="sm mut" style="margin:10px 0 0">解説は採点後にまとめて出ます。5回分で100問すべてを1回ずつ解けます。</p></div>
  <h2>練習（1問ごとに解説）</h2>
  <div class="card">
   <div class="li"><div class="grow"><b>復習する時期の問題</b><div class="sm mut">${d.length}問</div></div><button class="btn" data-go="due" ${d.length?'':'disabled'}>解く</button></div>
   <div class="li"><div class="grow"><b>間違えた・自信がなかった問題</b><div class="sm mut">${wrong().length}問</div></div><button class="btn" data-go="wrong" ${wrong().length?'':'disabled'}>解く</button></div>
   <div class="li"><div class="grow"><b>まだ解いていない問題</b><div class="sm mut">${f.length}問</div></div><button class="btn" data-go="new" ${f.length?'':'disabled'}>解く</button></div>
   <div class="li"><div class="grow"><b>○×ドリル</b><div class="sm mut">選択肢500個から20個。5分でできます</div></div><button class="btn" data-go="ox">解く</button></div>
  </div>
  <h2>到達度</h2>
  <div class="card"><p class="sm mut">第0回の「目的」に沿った6区分。直近の解答で正解している割合です。</p>
  ${[1,2,3,4,5,6].map(g=>{const s=stat(q=>q.g===g);return `<div style="margin:12px 0"><div class="row sm"><span class="grow">${G[g]}</span><span class="mut">${s.ok} / ${s.all}問</span></div><div class="bar"><i style="width:${pct(s.ok,s.all)}%"></i></div></div>`}).join('')}</div>
  <h2>講義回ごとに練習</h2>
  <div class="card">${Object.keys(D.lec).map(l=>{const s=stat(q=>q.lec==l);return `<div class="li"><div class="grow"><b>${lecName(l)}</b><div class="sm mut">${s.seen?`${s.ok} / ${s.all}問 正解`:'未着手'}</div></div><a class="btn" href="#sum-${l}">要点</a><button class="btn" data-go="lec${l}">解く</button></div>`}).join('')}</div>`);
  on('[data-go]',e=>go(e.dataset.go));
}
async function go(k){
  if(k==='run'){location.hash='run';route();return}
  if(S.run&&S.run.k==='exam'&&Object.keys(S.run.a).length&&!await ask('途中の模試があります。破棄して新しく始めますか？','新しく始める'))return;
  let ids;
  if(k.startsWith('ex')){const i=+k.slice(2);S.run={k:'exam',set:i,ids:D.sets[i],a:{},f:{},i:0,t0:Date.now(),el:0,ord:order(D.sets[i],S.hist.some(h=>h.set===i))}}
  else if(k==='ox')S.run={k:'ox',ids:oxPick(),a:{},i:0};
  else{const p=k==='due'?due().sort((a,b)=>S.st[a.id].due-S.st[b.id].due).slice(0,20):k==='wrong'?shuf(wrong()).slice(0,20):k==='new'?shuf(fresh()).slice(0,10):shuf(D.q.filter(q=>'lec'+q.lec===k));
    ids=p.map(q=>q.id);if(!ids.length)return;S.run={k:'prac',ids:shuf(ids),a:{},i:0,ord:order(ids,true)}}
  save();location.hash='run';route();
}
/* 2回目以降は選択肢の順を変え、番号の暗記を防ぐ */
function order(ids,rand){const o={};ids.forEach(id=>o[id]=rand?shuf([0,1,2,3,4]):[0,1,2,3,4]);return o}
const opts=(id)=>S.run.ord[id].map(i=>Q[id].o[i]);

/* ---- 模試 ---- */
function exam(){
  const r=S.run,id=r.ids[r.i],q=Q[id],n=r.ids.length,last=r.i===n-1,ans=Object.keys(r.a).length;
  view('',`<div class="row sm mut"><b class="grow">模試${r.set+1}　第${r.i+1}問 / ${n}</b><span id="tm"></span></div>
  <div class="bar" style="margin-top:6px"><i style="width:${pct(ans,n)}%"></i></div>
  <p class="q">${esc(stem(q))}</p><div id="os">${opts(id).map((o,i)=>optHtml(o,i,{sel:r.a[id]})).join('')}</div>
  <div class="foot"><div class="row"><button class="btn" id="pv" ${r.i?'':'disabled'}>前へ</button><button class="btn" id="fl" aria-pressed="${!!r.f[id]}">${r.f[id]?'見直しを外す':'あとで見直す'}</button><span class="grow"></span>${last?'<button class="btn p" id="fin">採点する</button>':'<button class="btn p" id="nx">次へ</button>'}</div></div>
  <details><summary>解答一覧（${ans} / ${n} 解答済み）</summary><div class="grid">${r.ids.map((x,i)=>`<button data-j="${i}" class="${x in r.a?'done':''} ${i===r.i?'cur':''} ${r.f[x]?'fl':''}" aria-label="第${i+1}問${x in r.a?' 解答済み':' 未解答'}${r.f[x]?' 見直し':''}">${i+1}</button>`).join('')}</div><p style="margin-top:14px" class="row"><button class="btn" id="fin2">ここまでで採点する</button><button class="btn" id="quit">中断してホームへ</button></p></details>`);
  const T=document.getElementById('tm'),b=Date.now(),e0=r.el||0,tick=()=>{r.el=e0+Date.now()-b;T.textContent='経過 '+mmss(r.el)};tick();timer=setInterval(()=>{tick();if((r.el/1000|0)%5===0)save()},1000);
  const mv=i=>{r.i=i;save();exam()};
  on('.opt',e=>{const i=+e.dataset.i;if(r.a[id]===i)delete r.a[id];else r.a[id]=i;save();$$('.opt').forEach((x,j)=>{x.classList.toggle('sel',r.a[id]===j);x.setAttribute('aria-pressed',r.a[id]===j)})});
  on('#pv',()=>mv(r.i-1));on('#nx',()=>mv(r.i+1));on('#fl',()=>{r.f[id]=!r.f[id];mv(r.i)});on('[data-j]',e=>mv(+e.dataset.j));
  const fin=async()=>{const m=n-Object.keys(r.a).length;if(m&&!await ask(`未解答が${m}問あります。採点しますか？`,'採点する'))return;finish()};
  on('#fin',fin);on('#fin2',fin);on('#quit',()=>{save();location.hash='home'});
}
function finish(){
  const r=S.run;const res=r.ids.map(id=>{const s=r.a[id],o=opts(id),ok=s!==undefined&&!!o[s].c;if(r.k==='exam')record(S.st,id,ok,!!r.f[id]);return{id,s,ok,un:r.k==='exam'?!!r.f[id]:!!(r.u&&r.u[id]),ord:r.ord[id]}});
  const h={k:r.k,set:r.set,s:res.filter(x=>x.ok).length,n:res.length,t:Date.now(),el:r.el||0,res};
  S.hist.push(h);if(S.hist.length>30)S.hist.shift();S.run=null;save();location.hash='res-'+(S.hist.length-1);route();
}
/* ---- 練習 ---- */
function prac(){
  const r=S.run,id=r.ids[r.i],q=Q[id],n=r.ids.length,sel=r.a[id],show=sel!==undefined,os=opts(id);
  view('',`<div class="row sm mut"><b class="grow">${r.i+1} / ${n}</b><span class="tag">${lecName(q.lec)}</span></div><div class="bar" style="margin-top:6px"><i style="width:${pct(r.i+(show?1:0),n)}%"></i></div>
  <p class="q">${esc(stem(q))}</p>${show?`<p style="font-weight:700;color:var(--${os[sel].c?'ok':'ng'})" role="status">${os[sel].c?'○ 正解':'✕ 不正解。正答は '+(os.findIndex(o=>o.c)+1)}</p>`:''}
  <div>${os.map((o,i)=>optHtml(o,i,{sel,show,dis:show})).join('')}</div>${show?keyHtml(q):''}
  <div class="foot"><div class="row"><a class="btn" href="#home">中断</a><span class="grow"></span>${show?`${os[sel].c&&!(r.u&&r.u[id])?'<button class="btn" id="un">自信なし</button>':''}<button class="btn p" id="nx">${r.i===n-1?'結果を見る':'次の問題'}</button>`:''}</div></div>`);
  if(!show)on('.opt',e=>{r.a[id]=+e.dataset.i;record(S.st,id,!!os[r.a[id]].c);prac()});
  on('#un',e=>{(r.u=r.u||{})[id]=1;const x=S.st[id];x.ok=0;x.b=0;x.due=Date.now();save();e.disabled=true;e.textContent='復習に追加しました'});
  on('#nx',()=>{if(r.i===n-1)finish();else{r.i++;save();prac()}});
}
/* ---- ○×ドリル ---- */
function oxPick(){const T=[],F=[];D.q.forEach(q=>q.o.forEach((o,i)=>{const k=q.id+'.'+o.s.length+'.'+(o.c||0)+'.'+i,s=S.ox[k];(o.c?T:F).push([k,(s?(s.ok?(s.due<=Date.now()?1:0):3):2)+Math.random()])}));
  const pick=(a,n)=>a.sort((x,y)=>y[1]-x[1]).slice(0,n).map(x=>x[0]);const m=8+(Math.random()*4|0);return shuf([...pick(T,m),...pick(F,20-m)])}
function ox(){
  const r=S.run,k=r.ids[r.i],[qid,,,i]=k.split('.'),q=Q[qid],o=q.o[+i],a=r.a[k],show=a!==undefined,ok=show&&(!!a===!!o.c),n=r.ids.length;
  view('',`<div class="row sm mut"><b class="grow">${r.i+1} / ${n}</b><span class="tag">${lecName(q.lec)}</span></div><div class="bar" style="margin-top:6px"><i style="width:${pct(r.i+(show?1:0),n)}%"></i></div>
  <p class="sm mut" style="margin:14px 0 0">${esc(q.t)}</p><p class="stmt">${esc(o.s)}</p>
  ${show?`<p style="font-weight:700;color:var(--${ok?'ok':'ng'})" role="status">${ok?'○ 正解':'✕ 不正解'}。この記述は${o.c?'妥当です':'誤りです'}</p><div class="card">${o.c?'':`<span class="tag w">${W[o.w]}</span> `}${esc(o.e)}</div>${keyHtml(q)}`:'<div class="ox"><button class="btn" data-a="1">○ 妥当</button><button class="btn" data-a="0">✕ 誤り</button></div>'}
  <div class="foot"><div class="row"><a class="btn" href="#home">中断</a><span class="grow"></span>${show?`<button class="btn p" id="nx">${r.i===n-1?'結果を見る':'次へ'}</button>`:''}</div></div>`);
  on('[data-a]',e=>{r.a[k]=+e.dataset.a;record(S.ox,k,!!r.a[k]===!!o.c);ox()});
  on('#nx',()=>{if(r.i<n-1){r.i++;save();return ox()}
    const bad=r.ids.filter(x=>{const[p,,,j]=x.split('.');return !!r.a[x]!==!!Q[p].o[+j].c});S.run=null;save();
    view('',`<h1>○×ドリルの結果</h1><div class="card"><div class="score">${n-bad.length} / ${n}</div></div>${bad.length?`<h2>間違えた記述</h2>${bad.map(x=>{const[p,,,j]=x.split('.'),t=Q[p].o[+j];return `<div class="card"><p>${esc(t.s)}</p><p class="sm" style="margin:0"><span class="tag ${t.c?'ok':'w'}">${t.c?'妥当な記述':W[t.w]}</span> ${esc(t.e)}</p></div>`}).join('')}`:'<p>全問正解です。</p>'}<p class="row"><button class="btn p" data-go="ox">もう20問</button><a class="btn" href="#home">ホームへ</a></p>`);on('[data-go]',e=>go(e.dataset.go))});
}
/* ---- 結果 ---- */
function result(i){
  const h=S.hist[i];if(!h)return home();
  const by={},tr={};h.res.forEach(x=>{const q=Q[x.id];(by[q.lec]=by[q.lec]||[0,0])[1]++;if(x.ok)by[q.lec][0]++;else if(x.s!==undefined){const w=q.o[x.ord[x.s]].w;tr[w]=(tr[w]||0)+1}});
  const weak=Object.keys(by).filter(l=>by[l][0]<by[l][1]).sort((a,b)=>by[a][0]/by[a][1]-by[b][0]/by[b][1]),T=Object.entries(tr).sort((a,b)=>b[1]-a[1]);
  const tip={格付け:'「通説」「多数説」「有力」「判例」という語尾を先に確認する。',入替え:'用語と定義の組み合わせが逆になっていないか確認する。',結論逆:'判例・条文の結論を一覧表で覚え直す。',言い過ぎ:'「すべて」「直ちに」「一切」を見たら例外がないか考える。',根拠:'結論が正しくても、理由の部分まで読んで判断する。',主体:'誰の権限か、誰が行うかを必ず確認する。',数字:'要点の「数字・要件」表で確認する。'};
  view('',`<h1>${h.k==='exam'?`模試${h.set+1}の結果`:'練習の結果'}</h1><div class="card"><div class="score">${h.s} / ${h.n}</div><p class="mut sm" style="margin:0">正答率 ${pct(h.s,h.n)}%${h.el?`　所要時間 ${mmss(h.el)}`:''}</p></div>
  ${weak.length?`<h2>先に復習する回</h2><div class="card">${weak.slice(0,5).map(l=>`<div class="li"><div class="grow"><b>${lecName(l)}</b><div class="sm mut">${by[l][0]} / ${by[l][1]} 正解</div></div><a class="btn" href="#sum-${l}">要点</a><button class="btn" data-go="lec${l}">練習</button></div>`).join('')}</div>`:''}
  ${T.length?`<h2>引っかかり方</h2><div class="card">${T.map(([w,c])=>`<div class="li"><div class="grow"><b>${W[w]}</b><div class="sm">${tip[w]}</div></div><span class="mut">${c}問</span></div>`).join('')}</div>`:''}
  <h2>全問の解説</h2><div class="grid" style="margin-bottom:12px">${h.res.map((x,j)=>`<button class="${x.ok?'c':'x'}" data-j="${j}" aria-label="第${j+1}問 ${x.ok?'正解':'不正解'}">${j+1}</button>`).join('')}</div>
  <div class="card">${h.res.map((x,j)=>{const q=Q[x.id];return `<details id="r${j}" ${''}><summary>${x.ok?'<span class="tag ok">○</span>':'<span class="tag ng">✕</span>'} 第${j+1}問　${esc(q.t)}${x.s===undefined?'（未解答）':''}</summary>${x.ord.map((k,i)=>optHtml(q.o[k],i,{sel:x.s,show:1,dis:1})).join('')}${keyHtml(q)}</details>`}).join('')}</div>
  <p class="row"><a class="btn p" href="#home">ホームへ</a></p>`);
  on('[data-go]',e=>go(e.dataset.go));on('[data-j]',e=>{const d=document.getElementById('r'+e.dataset.j);d.open=true;d.scrollIntoView({behavior:'smooth',block:'start'})});
}
/* ---- 要点 ---- */
function sum(k){
  const tb=D.tb.find(t=>t.id===k);
  if(tb){view('sum',`<p class="sm"><a class="src" href="#sum">要点の一覧</a></p><h1>${tb.t}</h1><p class="sm mut">中央の列を隠してあります。思い出してからタップして確認してください。</p><p class="row"><button class="btn" id="all">すべて表示</button></p><div class="card tw"><table class="hide"><thead><tr>${tb.h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${tb.r.map(r=>`<tr><td>${esc(r[0])}</td><td class="m"><span role="button" tabindex="0">${esc(r[1])}</span></td><td class="r mut">${r[2]}</td></tr>`).join('')}</tbody></table></div>`);
    on('.m span',e=>e.classList.toggle('s'));$$('.m span').forEach(e=>e.addEventListener('keydown',v=>{if(v.key==='Enter'||v.key===' '){v.preventDefault();e.classList.toggle('s')}}));
    on('#all',e=>{const h=$('table').classList.toggle('hide');e.textContent=h?'すべて表示':'答えを隠す';if(h)$$('.s').forEach(x=>x.classList.remove('s'))});return}
  if(D.lec[k]){const qs=D.q.filter(q=>q.lec==k),l=+k;view('sum',`<p class="sm"><a class="src" href="#sum">要点の一覧</a></p><h1>${lecName(k)}</h1><div class="card"><p style="margin:0">${esc(D.ov[k])}</p></div><h2>ここだけ覚える</h2><div class="card">${qs.map(q=>`<div class="li" style="display:block"><b>${esc(q.t)}</b><p style="margin:4px 0">${esc(q.k)}</p><details style="border:0"><summary class="sm" style="padding:6px 0">正しい記述を見る（模試の正答を含みます）</summary><p class="sm">${esc(q.o.find(o=>o.c).s)}</p></details><p class="sm mut" style="margin:0">${src(q.lec,q.pg)}</p></div>`).join('')}</div><p class="row"><button class="btn p" data-go="lec${k}">この回を練習する</button>${l>1?`<a class="btn" href="#sum-${l-1}">前の回</a>`:''}${l<14?`<a class="btn" href="#sum-${l+1}">次の回</a>`:''}</p>`);on('[data-go]',e=>go(e.dataset.go));return}
  view('sum',`<h1>要点</h1><p class="sm mut">試験直前は、まず4つの対比表を。答えを隠して確認できます。</p><h2>横断の対比表</h2><div class="card">${D.tb.map(t=>`<div class="li"><div class="grow"><b>${t.t}</b><div class="sm mut">${t.r.length}項目</div></div><a class="btn" href="#sum-${t.id}">開く</a></div>`).join('')}</div>
  <h2>例題で問われた5論点</h2><div class="card tw"><p class="sm mut">「行政法綱領」の頁は、例題の解説で示されているものです。持込みが認められる場合は、先に付箋を付けておくと速く引けます。</p><table><thead><tr><th>論点</th><th>講義資料</th><th>行政法綱領</th></tr></thead><tbody>${D.rei.map(r=>`<tr><td>${r[0]}</td><td>第${r[1]}回 ${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</tbody></table></div>
  <h2>講義回ごと</h2><div class="card">${Object.keys(D.lec).map(l=>`<div class="li"><div class="grow"><b>${lecName(l)}</b></div><a class="btn" href="#sum-${l}">開く</a></div>`).join('')}</div>`);
}
/* ---- 設定 ---- */
function setv(msg){
  view('set',`<h1>設定</h1>${msg?`<p role="status" class="tag ok">${msg}</p>`:''}
  <div class="card"><h3>試験日</h3><p class="sm mut">入れておくと、試験日までに復習が一巡するよう間隔を詰めます。</p><input type="date" id="ed" value="${esc(S.exam)}" aria-label="試験日"></div>
  ${FRAMED?'':`<div class="card"><h3>講義資料PDFとつなぐ</h3><p class="sm mut">手元の講義PDF（ファイル名に「第○回」を含むもの）を選ぶと、解説から該当ページを直接開けます。PDFはこの端末のブラウザ内にだけ保存され、公開も送信もされません。</p><input type="file" id="pf" accept="application/pdf" multiple aria-label="講義PDFを選ぶ"><p class="sm" style="margin:10px 0 0">登録済み：${Object.keys(PDF).length?Object.keys(PDF).map(l=>'第'+l+'回').join('、'):'なし'}</p></div>`}
  <div class="card"><h3>学習記録の引っ越し</h3><p class="sm mut">記録は端末ごとに保存されます。PCとスマホで揃えるときは、書き出した文字列をもう一方に貼り付けてください。</p><textarea id="io" aria-label="学習記録のデータ"></textarea><p class="row" style="margin:8px 0 0"><button class="btn" id="ex">書き出す</button><button class="btn" id="im">読み込む</button></p></div>
  <div class="card"><h3>記録を消す</h3><button class="btn" id="rs">学習記録をすべて消す</button></div>
  <p class="sm mut">問題と解説は講義資料をもとにした自作で、実際の試験問題ではありません。解説と資料が食い違う場合は資料を優先してください。</p>`);
  document.getElementById('ed').onchange=e=>{S.exam=e.target.value;save()};
  const pf=document.getElementById('pf');if(pf)pf.onchange=async e=>{try{const n=await addPdf(e.target.files);setv(n?`${n}件を登録しました`:'「第○回」を含むファイル名が見つかりませんでした')}catch(x){setv('この環境ではPDFを保存できませんでした')}};
  on('#ex',()=>{const t=document.getElementById('io');t.value=JSON.stringify({st:S.st,ox:S.ox,hist:S.hist,exam:S.exam});t.select();if(navigator.clipboard)navigator.clipboard.writeText(t.value).catch(()=>{})});
  on('#im',async()=>{try{const o=JSON.parse(document.getElementById('io').value);if(!o.st||!Array.isArray(o.hist))throw 0;if(!await ask('この端末の記録を置き換えますか？','置き換える'))return;S=Object.assign({run:null},{st:o.st,ox:o.ox||{},hist:o.hist,exam:o.exam||''});save();setv('読み込みました')}catch(e){setv('読み込めませんでした。書き出した文字列全体を貼り付けてください')}});
  on('#rs',async()=>{if(await ask('学習記録をすべて消しますか？元に戻せません。','すべて消す')){S={st:{},ox:{},hist:[],run:null,exam:S.exam};save();setv('記録を消しました')}});
}
function print(i){
  const s=D.sets[i];if(!s)return home();
  view('',`<p class="np row"><button class="btn p" id="pr">印刷する</button><a class="btn" href="#home">戻る</a><span class="sm mut">問題のあとに解答・解説が付きます</span></p><h1>立法技術論 模試${i+1}</h1><p class="sm">各問について、最も妥当なものを一つ選びなさい。（20問）　氏名　　　　　　　　　　得点　　　/20</p>
  ${s.map((id,n)=>`<div class="pq"><p style="margin:0 0 4px"><b>第${n+1}問</b>　${esc(stem(Q[id]))}</p>${Q[id].o.map((o,k)=>`<div>${k+1}　${esc(o.s)}</div>`).join('')}</div>`).join('')}
  <div class="ans"><h2>解答・解説</h2><p>${s.map((id,n)=>`第${n+1}問 <b>${Q[id].o.findIndex(o=>o.c)+1}</b>`).join('　')}</p>${s.map((id,n)=>`<div class="pq sm"><b>第${n+1}問　正答${Q[id].o.findIndex(o=>o.c)+1}</b>（第${Q[id].lec}回資料 p.${Q[id].pg}）${Q[id].o.map((o,k)=>`<div>${k+1}：${esc(o.e)}</div>`).join('')}</div>`).join('')}</div>`);
  on('#pr',()=>window.print());
}
function route(){
  const [h,a]=location.hash.slice(1).split('-');
  if(h==='run'&&S.run)return({exam,prac,ox})[S.run.k]();
  if(h==='res')return result(+a);if(h==='sum')return sum(a);if(h==='set')return setv();if(h==='print')return print(+a);
  home();
}
window.addEventListener('hashchange',route);
document.addEventListener('keydown',e=>{
  if(location.hash!=='#run'||!S.run||e.ctrlKey||e.metaKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  if(/^[1-5]$/.test(e.key)){const b=$$('.opt')[+e.key-1];if(b&&!b.disabled)b.click()}
  else if(e.key==='ArrowRight'){const b=$('#nx');if(b)b.click()}else if(e.key==='ArrowLeft'){const b=$('#pv');if(b&&!b.disabled)b.click()}
});
loadPdf().then(route);
