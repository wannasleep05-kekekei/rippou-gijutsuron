'use strict';
const D=window.DATA,Q=Object.fromEntries(D.q.map(q=>[q.id,q])),A=document.getElementById('app');
const W={格付け:'学説の格付け違い',入替え:'説明の入れ替え',結論逆:'結論が逆',言い過ぎ:'言い過ぎ',根拠:'理由のすり替え',主体:'主体のすり替え',数字:'数字・要件違い'};
const G=['','立法とは何か','国会の地位と権能','立法の機能・効果','立法実務の留意点','行政権との関係・行政立法','自治立法'];
const KEY='rgr_v1',NUM=20;
let S={st:{},hist:[],run:null};
try{S=Object.assign(S,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
if(S.run&&S.run.k!=='exam')S.run=null; /* 以前の版の練習モードの途中データ */
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const $=s=>A.querySelector(s),$$=s=>[...A.querySelectorAll(s)];
const on=(s,f)=>$$(s).forEach(e=>e.addEventListener('click',()=>f(e)));
const mmss=ms=>{const t=Math.max(0,ms/1000|0);return (t/60|0)+':'+String(t%60).padStart(2,'0')};
const pct=(a,b)=>b?Math.round(a/b*100):0;
const stem=q=>q.t+'について述べた以下の１～５の記述のうち、最も妥当なものを一つ選びなさい。';
const lecName=l=>'第'+l+'回 '+D.lec[l];
const pdf=(l,p)=>'pdf/lec'+String(l).padStart(2,'0')+'.pdf'+(p?'#page='+p:'');

function ask(t,yes){return new Promise(r=>{const d=document.createElement('dialog');d.innerHTML=`<p>${esc(t)}</p><p class="row" style="margin:0"><button class="btn" value="0">やめる</button><button class="btn p" value="1">${yes}</button></p>`;document.body.append(d);let v=false;d.querySelectorAll('button').forEach(b=>b.onclick=()=>{v=b.value==='1';d.close()});d.onclose=()=>{d.remove();r(v)};d.showModal()})}

/* ---- 講義資料の表示：ページ画像に根拠の位置を重ねる ---- */
function slide(l,p,y0,y1){
  const d=document.createElement('dialog');d.className='sl';document.body.append(d);
  const home=p,draw=()=>{const m=p===home&&y0!==undefined;
    d.innerHTML=`<div class="row"><b class="grow">第${l}回 p.${p}<span class="mut sm">　/ ${D.n[l]}</span></b><button class="btn" data-x>閉じる</button></div><p class="sm mut" style="margin:4px 0 8px">${esc(D.T[l+'-'+p]||'')}${m?'　印を付けた部分が根拠です':''}</p><div class="im"><img src="pages/${l}-${p}.webp" alt="第${l}回講義資料 ${p}ページ" width="1279" height="885">${m?`<i style="top:${y0}%;height:${y1-y0}%"></i>`:''}</div><div class="row" style="margin-top:10px"><button class="btn" data-m="-1" ${p<2?'disabled':''}>前のページ</button><button class="btn" data-m="1" ${p>=D.n[l]?'disabled':''}>次のページ</button><a class="btn" target="_blank" rel="noopener" href="${pdf(l,p)}">PDFで開く</a></div>`;
    d.querySelector('[data-x]').onclick=()=>d.close();d.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{p+=+b.dataset.m;draw()})};
  d.onclick=e=>{if(e.target===d)d.close()};d.onclose=()=>d.remove();draw();d.showModal();
}
const wireSlides=()=>on('[data-s]',e=>slide(...e.dataset.s.split(',').map(Number)));
const chip=(l,p)=>`<button class="src" data-s="${l},${p}">第${l}回 p.${p}</button>`;
const evi=(v,lab)=>`<button class="ev" data-s="${v.slice(0,4).join(',')}"><b>${lab}：第${v[0]}回 p.${v[1]}</b>${esc(D.T[v[0]+'-'+v[1]])}<span>「${esc(v[4])}」</span></button>`;

/* ---- 部品 ---- */
function optHtml(o,i,{sel,show}={}){
  const cl=show?(o.c?' c':sel===i?' x':''):(sel===i?' sel':'');
  if(!show)return `<button class="opt${cl}" data-i="${i}" aria-pressed="${sel===i}"><b class="n">${i+1}</b><span class="grow">${esc(o.s)}</span></button>`;
  return `<div class="opt${cl}"><b class="n">${i+1}</b><div class="grow">${esc(o.s)}<div class="ex">${o.c?'<span class="tag ok">正答</span>':`<span class="tag w">${W[o.w]}</span>`}${sel===i?' <span class="tag">あなたの解答</span>':''} ${esc(o.e)}</div>${evi(o.v,'根拠')}</div></div>`}
function nav(h){document.querySelectorAll('#nav a').forEach(a=>{const o=a.getAttribute('href')==='#'+h;a.classList.toggle('on',o);o?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')})}
let timer=null;
function view(h,html){clearInterval(timer);nav(h);A.innerHTML=html;window.scrollTo(0,0);wireSlides()}
function stat(f){const a=D.q.filter(f),s=a.filter(q=>S.st[q.id]);return{all:a.length,seen:s.length,ok:s.filter(q=>S.st[q.id].ok).length}}

/* ---- ホーム ---- */
function home(){
  const seen=stat(()=>1),H=S.hist.map((h,i)=>[h,i]).filter(x=>x[0].k==='exam').reverse();
  view('home',`<h1>期末試験対策 5択20問</h1><p class="mut sm">講義資料 第1〜14回をもとにした自作問題です。</p>
  <div class="card"><h2 style="margin:0 0 4px">模試1</h2><p>全${D.q.length}問から20問をランダムに出題します。第1〜14回のすべてから、最低1問ずつ出ます。</p><p class="row" style="margin:0">${S.run?'<button class="btn p" data-go="run">途中から再開する</button><button class="btn" data-go="new">新しく始める</button>':'<button class="btn p" data-go="new">模試を始める</button>'}</p><p class="sm mut" style="margin:10px 0 0">これまでに解いた問題 ${seen.seen} / ${seen.all}問</p></div>
  <div class="card row"><div class="grow"><h3>はじめて学ぶ人へ</h3><p class="sm" style="margin:0">${mov()}の解説動画と、各回のやさしい説明で全体をつかめます。</p></div><a class="btn" href="#intro">動画と概要を見る</a></div>
  ${H.length?`<h2>これまでの結果</h2><div class="card">${H.slice(0,5).map(([h,i])=>`<div class="li"><div class="grow"><b>${h.s} / ${h.n}</b><div class="sm mut">${new Date(h.t).toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'})}</div></div><a class="btn" href="#res-${i}">解説を見る</a></div>`).join('')}</div>`:''}
  <h2>到達度</h2><div class="card"><p class="sm mut">第0回の「目的」に沿った6区分。直近の解答で正解している問題の数です。</p>
  ${[1,2,3,4,5,6].map(g=>{const s=stat(q=>q.g===g);return `<div style="margin:12px 0"><div class="row sm"><span class="grow">${G[g]}</span><span class="mut">${s.ok} / ${s.all}問</span></div><div class="bar"><i style="width:${pct(s.ok,s.all)}%"></i></div></div>`}).join('')}</div>`);
  on('[data-go]',e=>go(e.dataset.go));
}
/* 200問から20問：各回から1問を確保し、残りは全体から無作為。直前の模試と同じ問題は避ける */
function draw20(){
  const last=S.hist.filter(h=>h.k==='exam').slice(-1)[0],ng=new Set(last?last.res.map(r=>r.id):[]);
  const pool=shuf(D.q.filter(q=>!ng.has(q.id))),pick=[];
  for(const l of Object.keys(D.lec)){const i=pool.findIndex(q=>q.lec==l);pick.push(pool.splice(i,1)[0])}
  return shuf([...pick,...pool.slice(0,NUM-pick.length)]).map(q=>q.id);
}
async function go(k){
  if(k==='new'){
    if(S.run&&Object.keys(S.run.a).length&&!await ask('途中の模試を破棄して、新しい20問で始めますか？','新しく始める'))return;
    const ids=draw20(),ord={};ids.forEach(id=>ord[id]=shuf([0,1,2,3,4]));
    S.run={k:'exam',ids,ord,a:{},f:{},i:0,el:0};save();
  }
  if(location.hash==='#run')route();else location.hash='run';
}
const opts=id=>S.run.ord[id].map(i=>Q[id].o[i]);

/* ---- 模試 ---- */
function exam(){
  const r=S.run,id=r.ids[r.i],q=Q[id],n=r.ids.length,last=r.i===n-1,ans=Object.keys(r.a).length;
  view('',`<div class="row sm mut"><b class="grow">模試1　第${r.i+1}問 / ${n}</b><span id="tm"></span></div>
  <div class="bar" style="margin-top:6px"><i style="width:${pct(ans,n)}%"></i></div>
  <p class="q">${esc(stem(q))}</p>${opts(id).map((o,i)=>optHtml(o,i,{sel:r.a[id]})).join('')}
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
  const r=S.run,res=r.ids.map(id=>{const s=r.a[id],ok=s!==undefined&&!!opts(id)[s].c,x=S.st[id]||{n:0,c:0};x.n++;if(ok)x.c++;x.ok=ok?1:0;x.t=Date.now();S.st[id]=x;return{id,s,ok,ord:r.ord[id]}});
  S.hist.push({k:'exam',s:res.filter(x=>x.ok).length,n:res.length,t:Date.now(),el:r.el||0,res});if(S.hist.length>30)S.hist.shift();
  S.run=null;save();location.hash='res-'+(S.hist.length-1);
}
/* ---- 結果 ---- */
const TIP={格付け:'「通説」「多数説」「有力」「判例」という語尾を先に確認する。',入替え:'用語と定義の組み合わせが逆になっていないか確認する。',結論逆:'判例・条文の結論を要点の一覧表で覚え直す。',言い過ぎ:'「すべて」「直ちに」「一切」を見たら例外がないか考える。',根拠:'結論が正しくても、理由の部分まで読んで判断する。',主体:'誰の権限か、誰が行うかを必ず確認する。',数字:'要点の「数字・要件」表で確認する。'};
function result(i){
  const h=S.hist[i];if(!h)return home();
  const by={},tr={};h.res.forEach(x=>{const q=Q[x.id];(by[q.lec]=by[q.lec]||[0,0])[1]++;if(x.ok)by[q.lec][0]++;else if(x.s!==undefined){const w=q.o[x.ord[x.s]].w;tr[w]=(tr[w]||0)+1}});
  const weak=Object.keys(by).filter(l=>by[l][0]<by[l][1]).sort((a,b)=>by[a][0]/by[a][1]-by[b][0]/by[b][1]),T=Object.entries(tr).sort((a,b)=>b[1]-a[1]);
  view('',`<h1>模試の結果</h1><div class="card"><div class="score">${h.s} / ${h.n}</div><p class="mut sm" style="margin:0">正答率 ${pct(h.s,h.n)}%${h.el?`　所要時間 ${mmss(h.el)}`:''}</p></div>
  <h2>全問の解説</h2><p class="sm mut">「根拠」を押すと、講義資料の該当箇所が開きます。</p><div class="grid" style="margin-bottom:12px">${h.res.map((x,j)=>`<button class="${x.ok?'c':'x'}" data-j="${j}" aria-label="第${j+1}問 ${x.ok?'正解':'不正解'}">${j+1}</button>`).join('')}</div>
  <div class="card">${h.res.map((x,j)=>{const q=Q[x.id];return `<details id="r${j}"><summary>${x.ok?'<span class="tag ok">○</span>':'<span class="tag ng">✕</span>'} 第${j+1}問　${esc(q.t)}${x.s===undefined?'（未解答）':''}</summary><div class="key"><b>ここだけ覚える</b><br>${esc(q.k)}</div>${evi(q.o.find(o=>o.c).v,'この問題の根拠')}<div style="height:12px"></div>${x.ord.map((k,m)=>optHtml(q.o[k],m,{sel:x.s,show:1})).join('')}</details>`}).join('')}</div>
  ${weak.length?`<h2>先に復習する回</h2><div class="card">${weak.slice(0,5).map(l=>`<div class="li"><div class="grow"><b>${lecName(l)}</b><div class="sm mut">${by[l][0]} / ${by[l][1]} 正解</div></div><a class="btn" href="#sum-${l}">要点を見る</a></div>`).join('')}</div>`:''}
  ${T.length?`<h2>引っかかり方</h2><div class="card">${T.map(([w,c])=>`<div class="li"><div class="grow"><b>${W[w]}</b><div class="sm">${TIP[w]}</div></div><span class="mut">${c}問</span></div>`).join('')}</div>`:''}
  <p class="row"><button class="btn p" data-go="new">新しい20問に挑戦する</button><a class="btn" href="#home">ホームへ</a></p>`);
  on('[data-go]',e=>go(e.dataset.go));on('[data-j]',e=>{const d=document.getElementById('r'+e.dataset.j);d.open=true;d.scrollIntoView({behavior:'smooth',block:'start'})});
}
/* ---- 解説動画 ---- */
const mov=()=>`約${Math.round(D.vid.len/60)}分`;
const movie=()=>`<h2 style="margin-top:18px">動画で全体をつかむ（${mov()}）</h2><div class="card"><p>架空の「夜間騒音防止法」を1つ作りながら、14回分の流れを説明します。字幕つきなので、音を出さなくても見られます。</p>
  <video id="mv" controls playsinline preload="metadata" poster="video/poster.jpg" src="video/intro.mp4" width="1920" height="1080"></video>
  <div class="chips" style="margin-top:12px" role="group" aria-label="見たい場面へ移動">${D.vid.ch.map(c=>`<button data-t="${c[0]}">${mmss(c[0]*1000)} ${c[1]}</button>`).join('')}</div>
  <details style="margin-top:14px"><summary>動画の内容を文字で読む</summary>${D.vid.ch.map(c=>`<h3 style="margin-top:14px">${c[1]}</h3>${c[2].map(l=>`<p style="margin:0 0 6px">${esc(l[1])}${l[2]?' '+chip(l[2],l[3]):''}</p>`).join('')}`).join('')}</details>
  <p class="sm mut" style="margin:0">音声は合成音声です。<a class="lk" target="_blank" rel="noopener" href="https://huggingface.co/litagin/style_bert_vits2_jvnv">Style-Bert-VITS2 JVNVコーパスモデル</a>（CC BY-SA 4.0）を使用しています。</p></div>`;
function wireMovie(){const v=$('#mv'),b=$$('[data-t]');b.forEach(e=>e.onclick=()=>{v.currentTime=+e.dataset.t;v.play().catch(()=>{});v.scrollIntoView({behavior:'smooth',block:'center'})});
  v.ontimeupdate=()=>{let k=-1;if(v.currentTime>0)b.forEach((e,i)=>{if(v.currentTime>=+e.dataset.t-.05)k=i});b.forEach((e,i)=>e.classList.toggle('on',i===k))}}
/* ---- 全体の概要（初学者向け） ---- */
function intro(){
  const box=(t,s,l,c='')=>`<div class="mp ${c}"><b>${t}</b><span>${s}</span><small>${l}</small></div>`;
  view('intro',`<h1>はじめての立法技術論</h1><p>法律を学んだことがない人が、最初に全体像をつかむためのページです。</p>
  ${movie()}
  <h2>一言でいうと</h2><div class="card lead"><p class="big">「法律は、だれが、どこまで、どうやって作れるのか」を学ぶ科目です。</p><div class="three"><div><b>だれが作る？</b><span>国会を中心に、内閣や自治体もルールを作る</span><small>第1〜3回、第9〜11回</small></div><div><b>どこまで作れる？</b><span>憲法が守る権利を侵してはいけない</span><small>第4〜8回</small></div><div><b>どうやって作る？</b><span>点検のしくみと、条文の書き方がある</span><small>第12〜14回</small></div></div></div>
  <h2>登場人物の地図</h2><p class="sm">一番上に憲法があり、その下でそれぞれが役割を分担しています。</p>
  <div class="map">${box('憲法','国の一番上のルール。だれも反することができない','全体の土台','top')}
  ${box('国会','法律を作る。内閣を監督する','第1〜3回')}${box('内閣と省庁','法律を実行する。政令や省令を作る','第9・10・12回')}${box('裁判所','法律や処分が憲法に反しないか審査する','第7・8回')}
  ${box('都道府県と市町村','法律の範囲内で条例を作る','第11回')}${box('国民','選挙で国会議員を選ぶ。基本権を持つ','第4〜6回','wide')}</div>
  <h2>ルールの上下関係</h2><div class="card"><ol class="rank"><li><b>憲法</b>　国の最高法規</li><li><b>法律</b>　国会が作る</li><li><b>政令</b>　内閣が作る</li><li><b>省令</b>　各省の大臣が出す</li></ol><p class="sm" style="margin:0">上のルールに反する下のルールは効力を持ちません。条例は自治体のルールで、法律に反しない範囲で作れます。${chip(10,6)} ${chip(11,10)}</p></div>
  <h2>法律ができるまで</h2><p class="sm">内閣が提出する法律案の場合です。</p><div class="card"><ol class="steps">${D.step.map(s=>`<li><b>${s[0]}</b><p>${s[1]}</p>${chip(s[2],s[3])}</li>`).join('')}</ol></div>
  <h2>14回の流れ</h2>${D.act.map((a,i)=>`<section class="act"><h3>${i+1}. ${a[0]}</h3><p class="sm">${a[1]}</p>${a[2].map(l=>`<details class="card"><summary>第${l[0]}回　${l[1]}</summary><p>${l[2]}</p><p class="eg">${l[3]}</p><p class="sm">出てくる言葉：${l[4].join('、')}</p><p class="row sm">資料 ${l[5].map(p=>chip(l[0],p)).join(' ')} <a class="btn" href="#sum-${l[0]}">この回の要点へ</a></p></details>`).join('')}</section>`).join('')}
  <h2>最初に覚える言葉</h2><div class="card"><dl>${D.word.map(w=>`<div><dt>${w[0]}</dt><dd>${w[1]} ${chip(w[2],w[3])}</dd></div>`).join('')}</dl></div>
  <h2>つまずきやすい3つの点</h2><div class="card">${D.trip.map(t=>`<div class="li" style="display:block"><b>${t[0]}</b><p style="margin:4px 0">${t[1]}</p>${chip(t[2],t[3])}</div>`).join('')}</div>
  <h2>次にすること</h2><div class="card"><p>気になる回の要点を読んでから、模試に進んでください。最初は点数を気にせず、解説の「根拠」から講義資料を読むのがおすすめです。</p><p class="row" style="margin:0"><button class="btn p" data-go="${S.run?'run':'new'}">${S.run?'模試の続きへ':'模試を始める'}</button><a class="btn" href="#sum">要点を見る</a></p></div>`);
  wireMovie();on('[data-go]',e=>go(e.dataset.go));
}
/* ---- 要点 ---- */
function sum(k){
  const tb=D.tb.find(t=>t.id===k),back='<p class="sm"><a class="lk" href="#sum">要点の一覧</a></p>';
  if(tb){view('sum',`${back}<h1>${tb.t}</h1><p class="sm mut">中央の列を隠してあります。思い出してからタップして確認してください。</p><p class="row"><button class="btn" id="all">すべて表示</button></p><div class="card tw"><table class="hide"><thead><tr>${tb.h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${tb.r.map(r=>`<tr><td>${esc(r[0])}</td><td class="m"><span role="button" tabindex="0">${esc(r[1])}</span></td><td class="r mut">${r[2]}</td></tr>`).join('')}</tbody></table></div>`);
    on('.m span',e=>e.classList.toggle('s'));$$('.m span').forEach(e=>e.addEventListener('keydown',v=>{if(v.key==='Enter'||v.key===' '){v.preventDefault();e.classList.toggle('s')}}));
    on('#all',e=>{const h=$('table').classList.toggle('hide');e.textContent=h?'すべて表示':'答えを隠す';if(h)$$('.s').forEach(x=>x.classList.remove('s'))});return}
  if(D.lec[k]){const l=+k,qs=D.q.filter(q=>q.lec===l).sort((a,b)=>a.pg-b.pg);view('sum',`${back}<h1>${lecName(k)}</h1><div class="card"><p style="margin:0">${esc(D.ov[k])}</p></div><p class="row"><a class="btn" href="#doc-${k}">講義資料を見る</a></p><h2>ここだけ覚える</h2><div class="card">${qs.map(q=>`<div class="li" style="display:block"><b>${esc(q.t)}</b><p style="margin:4px 0">${esc(q.k)}</p>${chip(q.lec,q.pg)}</div>`).join('')}</div><p class="row">${l>1?`<a class="btn" href="#sum-${l-1}">前の回</a>`:''}${l<14?`<a class="btn" href="#sum-${l+1}">次の回</a>`:''}</p>`);return}
  view('sum',`<h1>要点</h1><p class="sm mut">試験直前は、まず4つの対比表を。答えを隠して確認できます。</p><h2>横断の対比表</h2><div class="card">${D.tb.map(t=>`<div class="li"><div class="grow"><b>${t.t}</b><div class="sm mut">${t.r.length}項目</div></div><a class="btn" href="#sum-${t.id}">開く</a></div>`).join('')}</div>
  <h2>例題で問われた5論点</h2><div class="card tw"><p class="sm mut">「行政法綱領」の頁は、例題の解説で示されているものです。</p><table><thead><tr><th>論点</th><th>講義資料</th><th>行政法綱領</th></tr></thead><tbody>${D.rei.map(r=>`<tr><td>${r[0]}</td><td>${chip(r[1],parseInt(r[2].slice(2)))}</td><td>${r[3]}</td></tr>`).join('')}</tbody></table></div>
  <h2>講義回ごと</h2><div class="card">${Object.keys(D.lec).map(l=>`<div class="li"><div class="grow"><b>${lecName(l)}</b></div><a class="btn" href="#sum-${l}">開く</a></div>`).join('')}</div>`);
}
/* ---- 講義資料 ---- */
function doc(k){
  if(D.lec[k]){view('doc',`<p class="sm"><a class="lk" href="#doc">講義資料の一覧</a></p><h1>${lecName(k)}</h1><p class="row"><a class="btn p" target="_blank" rel="noopener" href="${pdf(k)}">PDFを開く</a><a class="btn" href="#sum-${k}">要点を見る</a></p><h2>ページから探す</h2><div class="card">${Array.from({length:D.n[k]},(_,i)=>`<button class="pgl" data-s="${k},${i+1}"><span>p.${i+1}</span>${esc(D.T[k+'-'+(i+1)]||'')}</button>`).join('')}</div>`);return}
  view('doc',`<h1>講義資料</h1><p class="sm mut">海野敦史「立法技術論」講義資料。許可を得て掲載しています。</p><div class="card">${Object.keys(D.lec).map(l=>`<div class="li"><div class="grow"><b>${lecName(l)}</b><div class="sm mut">${D.n[l]}ページ</div></div><a class="btn" href="#doc-${l}">ページ一覧</a><a class="btn" target="_blank" rel="noopener" href="${pdf(l)}">PDF</a></div>`).join('')}</div>`);
}
/* ---- 設定 ---- */
function setv(msg){
  view('set',`<h1>設定</h1>${msg?`<p role="status" class="tag ok">${msg}</p>`:''}
  <div class="card"><h3>学習記録の引っ越し</h3><p class="sm mut">記録は端末ごとに保存されます。PCとスマホで揃えるときは、書き出した文字列をもう一方に貼り付けてください。</p><textarea id="io" aria-label="学習記録のデータ"></textarea><p class="row" style="margin:8px 0 0"><button class="btn" id="ex">書き出す</button><button class="btn" id="im">読み込む</button></p></div>
  <div class="card"><h3>記録を消す</h3><button class="btn" id="rs">学習記録をすべて消す</button></div>
  <p class="sm mut">問題と解説は講義資料をもとにした自作で、実際の試験問題ではありません。解説と資料が食い違う場合は資料を優先してください。</p>`);
  on('#ex',()=>{const t=document.getElementById('io');t.value=JSON.stringify({st:S.st,hist:S.hist});t.select();if(navigator.clipboard)navigator.clipboard.writeText(t.value).catch(()=>{})});
  on('#im',async()=>{try{const o=JSON.parse(document.getElementById('io').value);if(!o.st||!Array.isArray(o.hist))throw 0;if(!await ask('この端末の記録を置き換えますか？','置き換える'))return;S={run:null,st:o.st,hist:o.hist};save();setv('読み込みました')}catch(e){setv('読み込めませんでした。書き出した文字列全体を貼り付けてください')}});
  on('#rs',async()=>{if(await ask('学習記録をすべて消しますか？元に戻せません。','すべて消す')){S={st:{},hist:[],run:null};save();setv('記録を消しました')}});
}
function route(){
  document.querySelectorAll('dialog').forEach(d=>d.close());
  const [h,a]=location.hash.slice(1).split('-');
  if(h==='run'&&S.run)return exam();
  if(h==='res')return result(+a);if(h==='intro')return intro();if(h==='sum')return sum(a);if(h==='doc')return doc(a);if(h==='set')return setv();
  home();
}
window.addEventListener('hashchange',route);
document.addEventListener('keydown',e=>{
  if(location.hash!=='#run'||!S.run||e.ctrlKey||e.metaKey||document.querySelector('dialog')||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  if(/^[1-5]$/.test(e.key)){const b=$$('.opt')[+e.key-1];if(b)b.click()}
  else if(e.key==='ArrowRight'){const b=$('#nx');if(b)b.click()}else if(e.key==='ArrowLeft'){const b=$('#pv');if(b&&!b.disabled)b.click()}
});
route();
