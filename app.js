const $=i=>document.getElementById(i);
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const MAX=60000;
let ctrl=null,doc=null,editAt=null,reading=false,log=[];
/* Chats are kept only in this browser (localStorage). The server stores none of them. */
let chats=[],current=null;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function load(){
 try{chats=JSON.parse(localStorage.getItem('cass-chats'))||[]}catch(e){}
}
load();
try{const old=JSON.parse(localStorage.getItem('cass'));if(old&&old.length){chats.push({id:uid(),title:old[0].content.slice(0,40),updated:Date.now(),log:old});localStorage.setItem('cass-chats',JSON.stringify(chats));localStorage.removeItem('cass')}}catch(e){}
const status=t=>$('status').textContent=t||'';
const store=()=>{try{localStorage.setItem('cass-chats',JSON.stringify(chats))}catch(e){status('Browser storage is full or blocked. Delete old chats.')}};
function save(){
 let c=chats.find(x=>x.id===current);
 if(!c){if(!log.length)return;c={id:current||uid(),title:log[0].content.slice(0,40),pinned:false};current=c.id;chats.push(c)}
 c.log=log.slice(-30);c.updated=Date.now();store();list();
}
function open_(id){
 if(ctrl||reading){status('Please wait for the current task to finish.');return}
 const c=chats.find(x=>x.id===id);current=c?c.id:null;log=c?c.log.slice():[];editAt=null;clearFile();$('q').value='';status('');
 history.replaceState(null,'',c?'#chat='+c.id:location.pathname);render();list();side(false);
}
const side=on=>{$('side').classList.toggle('open',on);$('shade').hidden=!on};
/* share link: the chat text travels inside the link itself (after #, which is never sent to the server) */
async function pipe(bytes,stream){return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())}
async function copyLink(c){
 if(!confirm('Anyone who gets this link can read this chat. Create the link?'))return;
 const data=JSON.stringify({t:c.title,m:c.log.map(m=>[m.role==='user'?1:0,m.content])});
 const z=await pipe(new TextEncoder().encode(data),new CompressionStream('gzip'));
 let bin='';z.forEach(b=>bin+=String.fromCharCode(b));
 const url=location.origin+location.pathname+'#share='+btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 if(url.length>30000){status('This chat is too long for a link. Download it as PDF instead.');return}
 try{await navigator.clipboard.writeText(url);status('Link copied.')}catch(e){prompt('Copy this link:',url)}
}
async function fromLink(){
 const h=location.hash;
 if(h.startsWith('#chat=')){const id=h.slice(6);if(chats.some(c=>c.id===id))open_(id);else status('That chat is saved on a different device or browser.');return}
 if(!h.startsWith('#share='))return;
 if(ctrl||reading)return;
 try{
  const bin=atob(h.slice(7).replace(/-/g,'+').replace(/_/g,'/'));
  const raw=await pipe(Uint8Array.from(bin,x=>x.charCodeAt(0)),new DecompressionStream('gzip'));
  if(raw.length>500000)throw 0;
  const d=JSON.parse(new TextDecoder().decode(raw));
  const c={id:uid(),title:'Shared: '+String(d.t).slice(0,40),pinned:false,updated:Date.now(),log:d.m.slice(0,30).map(m=>({role:m[0]?'user':'assistant',content:String(m[1])}))};
  chats.push(c);store();open_(c.id);status('A shared chat was copied into your history.');
 }catch(e){history.replaceState(null,'',location.pathname);status('This share link is damaged or incomplete.')}
}
function act(name,c){
 if(ctrl||reading){status('Please wait for the current task to finish.');return}
 if(name==='Rename'){const t=prompt('New name',c.title);if(t&&t.trim()){c.title=t.trim().slice(0,60);store();list()}}
 else if(name==='Pin'||name==='Unpin'){c.pinned=!c.pinned;store();list()}
 else if(name==='Duplicate'){const d={...c,id:uid(),title:c.title+' (copy)',pinned:false,updated:Date.now(),log:JSON.parse(JSON.stringify(c.log))};chats.push(d);store();open_(d.id)}
 else if(name==='Copy link')copyLink(c).catch(()=>status('Could not create a link in this browser.'));
 else if(name==='Delete'&&confirm('Delete "'+c.title+'"? This cannot be undone.')){chats=chats.filter(x=>x.id!==c.id);store();if(c.id===current)open_(null);else list()}
}
let menuFor=null;
function list(){
 const box=$('list');box.textContent='';
 const find=$('find').value.trim().toLowerCase();
 const shown=chats.filter(c=>c.title.toLowerCase().includes(find)).sort((a,b)=>(!!b.pinned-!!a.pinned)||b.updated-a.updated);
 if(!shown.length){box.append(el('p','none',find?'No chat found.':'No chats yet.'));return}
 for(const c of shown){
  const row=el('div','item'+(c.id===current?' on':''));
  const name=btn((c.pinned?'📌 ':'')+c.title,()=>open_(c.id));name.className='name';
  const more=btn('⋯',()=>{menuFor=menuFor===c.id?null:c.id;list()});more.setAttribute('aria-label','Chat options');
  row.append(name,more);box.append(row);
  if(menuFor===c.id){const m=el('div','menu');for(const n of ['Rename',c.pinned?'Unpin':'Pin','Duplicate','Copy link','Delete'])m.append(btn(n,()=>{menuFor=null;list();act(n,c)}));box.append(m)}
 }
}
const ready=()=>$('send').disabled=!!ctrl||reading;
/* maths: take formulas out before Markdown can damage them, then typeset them */
const MATH=/(```[\s\S]*?```|`[^`\n]*`)|\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$(?=[^\s$])((?:\\.|[^$`\\\n])*?[^\s$`\\])\$(?!\d)/g;
function md(node,text){
 const found=[];
 const safe=window.katex?text.replace(MATH,(all,code,a,b,c,d)=>{if(code)return code;found.push({tex:(a??b??c??d).trim(),block:(a??b)!=null});return 'zzm'+(found.length-1)+'mzz'}):text;
 if(window.marked&&window.DOMPurify)node.innerHTML=DOMPurify.sanitize(marked.parse(safe),{FORBID_TAGS:['style','img','form','input','button','iframe'],FORBID_ATTR:['style','id','class']});
 else{node.style.whiteSpace='pre-wrap';node.textContent=text;return}
 if(found.length){
  const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT),nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
  for(const n of nodes){
   const parts=n.textContent.split(/zzm(\d+)mzz/);if(parts.length<2)continue;
   n.replaceWith(...parts.map((v,i)=>{
    if(!(i%2))return v;const m=found[v];if(!m)return '';
    const span=el('span',m.block?'math math-block':'math');span.dataset.tex=m.tex;
    try{katex.render(m.tex,span,{displayMode:m.block,throwOnError:false,output:'html'})}catch(e){span.textContent=plain(m.tex)}
    return span;
   }));
  }
 }
 node.querySelectorAll('pre').forEach(drawChart);
}
/* charts: the answer holds the numbers, the browser draws them */
function drawChart(pre){
 let d;try{d=JSON.parse(pre.textContent)}catch(e){return}
 if(!window.Chart||!['bar','line','pie'].includes(d?.chart)||!Array.isArray(d.labels)||!Array.isArray(d.series)||!d.series.length)return;
 const colors=['#7c6bff','#0891b2','#f59e0b','#ec4899','#10b981','#ef4444'],pie=d.chart==='pie';
 const labels=d.labels.slice(0,40).map(String),series=d.series.slice(0,6).map(s=>({name:String(s.name||'Value'),data:labels.map((_,i)=>Number(s.data?.[i])||0)}));
 const cv=el('canvas');cv.width=700;cv.height=360;
 const chart=new Chart(cv,{type:d.chart,data:{labels,datasets:series.map((s,i)=>({label:s.name,data:s.data,backgroundColor:pie?labels.map((_,j)=>colors[j%6]):colors[i],borderColor:pie?'#fff':colors[i]}))},
  options:{animation:false,responsive:false,devicePixelRatio:2,plugins:{title:{display:!!d.title,text:String(d.title||'')}}}});
 const img=el('img');img.src=cv.toDataURL('image/png');img.alt=String(d.title||'Chart');chart.destroy();
 const box=el('div','chart');box.append(img);
 const table=el('table'),row=(cells,tag)=>{const tr=el('tr');cells.forEach(c=>tr.append(el(tag,'',String(c))));table.append(tr)};
 row(['',...series.map(s=>s.name)],'th');labels.forEach((l,i)=>row([l,...series.map(s=>s.data[i])],'td'));
 pre.replaceWith(box,table);
}
/* exact statistics for spreadsheet columns, calculated here and not by the AI */
function stats(wb){
 const out=[];
 for(const s of wb.SheetNames){
  const data=XLSX.utils.sheet_to_json(wb.Sheets[s],{header:1,blankrows:false});if(data.length<2)continue;
  data[0].forEach((head,i)=>{
   const v=data.slice(1).map(r=>r[i]).filter(x=>typeof x==='number'&&isFinite(x));if(v.length<2)return;
   const sum=v.reduce((a,b)=>a+b,0),mean=sum/v.length,so=[...v].sort((a,b)=>a-b),m=so.length>>1,median=so.length%2?so[m]:(so[m-1]+so[m])/2;
   const sd=Math.sqrt(v.reduce((a,b)=>a+(b-mean)**2,0)/(v.length-1)),f=n=>+n.toFixed(4);
   out.push(`${s} | ${head??'Column '+(i+1)}: count ${v.length}, sum ${f(sum)}, mean ${f(mean)}, median ${f(median)}, min ${so[0]}, max ${so.at(-1)}, sample std dev ${f(sd)}`);
  });
 }
 return out.slice(0,60).join('\n');
}
let task='solve';
const STEPS=[
 ['1 Topic','Step 1: help me choose and narrow my research topic. My area of interest is: '],
 ['2 Title & questions','Step 2: suggest a title, objectives, research questions and hypotheses for: '],
 ['3 Introduction','Step 3: help me write the introduction. My topic and notes: '],
 ['4 Literature review','Step 4: help me organize my literature review. The papers I have read and their findings: '],
 ['5 Methodology','Step 5: help me write the methodology. My data, sample, period and variables: '],
 ['6 Analysis','Step 6: help me analyze and explain my results. My results: '],
 ['7 Conclusion','Step 7: help me write the discussion, conclusion and recommendations. My main findings: '],
 ['8 Abstract & references','Step 8: help me write the abstract and keywords, and format my references in APA 7. My details: '],
 ['🛠 Fix my draft','Check my draft, find the errors and show me the easy way to fix each one: ']];
function setTask(t){
 $('steps').hidden=t!=='write';
 task=t;document.querySelectorAll('.tasks button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.task===t));
 $('q').placeholder={solve:'Ask your problem…',analyze:'Attach Excel/CSV or paste your data…',research:'Type a research topic (English works best)…',write:'Choose a step above, or paste your draft to fix…'}[t];
}
const btn=(label,fn)=>{const b=el('button','',label);b.onclick=fn;return b};
STEPS.forEach(([name,prompt])=>$('steps').append(btn(name,()=>{$('q').value=prompt;$('q').focus()})));
function chip(){$('chip').textContent=doc?'📄 '+doc.name:'';$('chip').hidden=$('remove').hidden=!doc}
function clearFile(){doc=null;$('file').value='';chip()}
function render(){
 const c=$('chat');c.querySelectorAll('.msg').forEach(m=>m.remove());$('hero').hidden=!!log.length;
 log.forEach((m,i)=>{
  if(m.role!=='user'){c.append(answer(m.content));return}
  const w=el('div','msg you');w.append(el('div','u',m.content+(m.file?'\n📎 '+m.file:'')));
  const t=el('div','tools');t.append(btn('✎ Edit question',()=>{if(ctrl)return;editAt=i;$('q').value=m.content;$('q').focus();status('Editing. Sending replaces this question and later answers.'+(m.file?' Attach the file again if needed.':''))}));
  w.append(t);c.append(w);
 });
 c.scrollTop=log.length?c.scrollHeight:0;
}
function answer(text){
 const w=el('div','msg'),a=el('div','ans');md(a,text);const t=el('div','tools');
 t.append(btn('⬇ PDF',()=>exportAs('pdf',a)),btn('⬇ Excel',()=>exportAs('xlsx',a)),btn('⬇ Word',()=>exportAs('docx',a)),
  btn('✉ Gmail',()=>{const body=text.replace(/```\w*\s*\{\s*"chart"[\s\S]*?```\n?/g,'').replace(MATH,(all,code,a,b,c,d)=>code||plain(a??b??c??d));window.open('https://mail.google.com/mail/?view=cm&fs=1&su='+encodeURIComponent('Answer from Cassiopeia Agent')+'&body='+encodeURIComponent(body.length>1500?body.slice(0,1500)+'\n\n(Shortened. Use Copy for the full answer.)':body),'_blank','noopener')}),
  ...[...a.querySelectorAll('table')].slice(0,3).map((tb,i,all)=>btn('▶ Animated graph'+(all.length>1?' '+(i+1):''),()=>openGraph(rows(tb).map(r=>r.map(c=>c.replace(/[\t\n]/g,' ')).join('\t')).join('\n')))),
  btn('Copy',()=>navigator.clipboard.writeText(text.replace(MATH,(all,code,a,b,c,d)=>code||plain(a??b??c??d))).then(()=>status('Copied.'),()=>status('Copy was blocked.'))));
 w.append(a,t);return w;
}
/* export */
const UP={0:'⁰',1:'¹',2:'²',3:'³',4:'⁴',5:'⁵',6:'⁶',7:'⁷',8:'⁸',9:'⁹','+':'⁺','-':'⁻',n:'ⁿ',t:'ᵗ','(':'⁽',')':'⁾'};
const DOWN={0:'₀',1:'₁',2:'₂',3:'₃',4:'₄',5:'₅',6:'₆',7:'₇',8:'₈',9:'₉','+':'₊','-':'₋'};
const SYM={times:'×',cdot:'·',div:'÷',pm:'±',approx:'≈',neq:'≠',le:'≤',leq:'≤',ge:'≥',geq:'≥',sum:'∑',prod:'∏',int:'∫',infty:'∞',Delta:'Δ',alpha:'α',beta:'β',gamma:'γ',delta:'δ',theta:'θ',lambda:'λ',mu:'μ',pi:'π',sigma:'σ',Sigma:'Σ',rho:'ρ',epsilon:'ε',rightarrow:'→',Rightarrow:'⇒',to:'→',therefore:'∴',ln:'ln',log:'log'};
function plain(tex){
 let t=tex.replace(/\\(left|right|displaystyle|boxed)(?![a-zA-Z])/g,'').replace(/\\(text|mathrm|mathbf|textbf|operatorname)\s*\{([^{}]*)\}/g,'$2').replace(/\\%/g,'%').replace(/\\[,;:! ]|\\q?quad/g,' ').replace(/\{,\}/g,',');
 const wrap=x=>/^[\w.,]+$/.test(x.trim())?x.trim():'('+x.trim()+')';
 for(let old='';old!==t;){old=t;t=t
  .replace(/\^\{([^{}]*)\}|\^(\w)/g,(m,a,b)=>{const v=a??b;return [...v].every(c=>c in UP)?[...v].map(c=>UP[c]).join(''):'^'+wrap(v)})
  .replace(/_\{([^{}]*)\}|_(\w)/g,(m,a,b)=>{const v=a??b;return [...v].every(c=>c in DOWN)?[...v].map(c=>DOWN[c]).join(''):'_'+v})
  .replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g,(m,a,b)=>wrap(a)+' / '+wrap(b))
  .replace(/\\sqrt\s*\[([^\]]*)\]\s*\{([^{}]*)\}/g,(m,n,x)=>(n==='3'?'∛':n+'√')+wrap(x))
  .replace(/\\sqrt\s*\{([^{}]*)\}/g,(m,x)=>'√'+wrap(x));
 }
 return t.replace(/\\begin\{[^}]*\}|\\end\{[^}]*\}|&/g,'').replace(/\\\\/g,'\n').replace(/\\([a-zA-Z]+)/g,(m,w)=>SYM[w]??w).replace(/[{}]/g,'').replace(/[ \t]+/g,' ').trim();
}
function readable(node){
 const copy=node.cloneNode(true);
 copy.querySelectorAll('.math').forEach(m=>m.replaceWith(el('span','',plain(m.dataset.tex))));
 const holder=el('div');holder.style.cssText='position:fixed;left:-10000px;top:0;width:700px';holder.append(copy);document.body.append(holder);
 return{node:copy,done:()=>holder.remove()};
}
async function toPdf(node){
 const box=el('div');box.style.cssText='position:fixed;left:-10000px;top:0;width:700px;background:#fff;color:#111;font:14px/1.6 Sora,"Noto Sans Bengali",sans-serif';
 box.innerHTML='<style>.x>*{padding:4px 0;margin:0;background:#fff;color:#111;white-space:pre-wrap}.x table{border-collapse:collapse;width:100%;white-space:normal}.x td,.x th{border:1px solid #999;padding:4px 8px}.x ul,.x ol{padding-left:22px;white-space:normal}</style><div class="x"></div>';
 const x=box.querySelector('.x');x.append(el('h2','','Cassiopeia Agent'));[...node.cloneNode(true).children].forEach(n=>x.append(n));
 x.append(el('p','','Architecture Design By: Avisheak Saha Emon'));document.body.append(box);
 try{
  const pdf=new jspdf.jsPDF({unit:'pt',format:'a4'}),W=515,H=762;let y=40;
  for(const n of x.children){
   const cv=await html2canvas(n,{scale:1.6,backgroundColor:'#fff'});if(!cv.width||!cv.height)continue;
   const k=W/cv.width;if(cv.height*k<=H&&y+cv.height*k>802){pdf.addPage();y=40}
   let top=0;while(top<cv.height){
    if(802-y<20){pdf.addPage();y=40}
    const h=Math.min(cv.height-top,Math.floor((802-y)/k)),part=el('canvas');part.width=cv.width;part.height=h;part.getContext('2d').drawImage(cv,0,top,cv.width,h,0,0,cv.width,h);
    pdf.addImage(part.toDataURL('image/jpeg',.92),'JPEG',40,y,W,h*k);y+=h*k;top+=h;
   }
  }
  return pdf.output('blob');
 }finally{box.remove()}
}
const rows=t=>[...t.rows].map(r=>[...r.cells].map(c=>c.textContent.trim()));
function toXlsx(node){
 const wb=XLSX.utils.book_new(),num=v=>/^-?(\d{1,3}(,\d{2,3})+|\d+)(\.\d+)?$/.test(v)&&!/^0\d/.test(v)?Number(v.replace(/,/g,'')):v;
 node.querySelectorAll('table').forEach((t,i)=>XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows(t).map(r=>r.map(num))),'Table '+(i+1)));
 const ws=XLSX.utils.aoa_to_sheet(node.innerText.split('\n').filter(s=>s.trim()).map(s=>s.split('\t')));ws['!cols']=[{wch:80}];XLSX.utils.book_append_sheet(wb,ws,'Full answer');
 return new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})]);
}
function toDocx(node){
 const D=docx,p=(t,o)=>new D.Paragraph(Object.assign({text:t},o)),out=[p('Cassiopeia Agent',{heading:D.HeadingLevel.TITLE})];
 for(const n of node.children){const tag=n.tagName;
  if(tag==='TABLE'){const r=rows(n),cols=Math.max(...r.map(x=>x.length));out.push(new D.Table({width:{size:100,type:D.WidthType.PERCENTAGE},rows:r.map(x=>new D.TableRow({children:Array.from({length:cols},(_,i)=>new D.TableCell({children:[p(x[i]||'')]}))}))}),p(''))}
  else if(/^H[1-6]$/.test(tag))out.push(p(n.textContent,{heading:D.HeadingLevel.HEADING_2}));
  else if(tag==='UL'||tag==='OL')[...n.children].forEach((li,i)=>out.push(p((tag==='OL'?(i+1)+'. ':'• ')+li.textContent.trim())));
  else n.textContent.split('\n').forEach(s=>out.push(p(s)));
 }
 out.push(p('Architecture Design By: Avisheak Saha Emon'));
 return D.Packer.toBlob(new D.Document({sections:[{children:out}]}));
}
async function exportAs(type,node){
 status('Preparing file…');
 let r;
 try{r=readable(node);const data=await({pdf:toPdf,xlsx:toXlsx,docx:toDocx})[type](r.node);const a=el('a');a.href=URL.createObjectURL(data);a.download='Cassiopeia answer.'+type;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);status('')}
 catch(e){status('Could not create the file. Please try again.')}
 finally{r?.done()}
}
/* upload */
const jpeg=cv=>cv.toDataURL('image/jpeg',.75).split(',')[1];
async function photo(f){
 const b=await createImageBitmap(f),k=Math.min(1,1400/Math.max(b.width,b.height)),cv=el('canvas');cv.width=b.width*k;cv.height=b.height*k;
 const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);g.drawImage(b,0,0,cv.width,cv.height);return jpeg(cv);
}
async function read(f){
 const n=f.name.toLowerCase();
 if(f.type.startsWith('image/'))return{text:'',images:[await photo(f)]};
 if(n.endsWith('.pdf')){
  const pdf=await pdfjsLib.getDocument({data:await f.arrayBuffer()}).promise;let text='',i=1;
  for(;i<=pdf.numPages&&text.length<MAX;i++){const c=await(await pdf.getPage(i)).getTextContent();text+='\n[Page '+i+']\n'+c.items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('')}
  if(text.replace(/\[Page \d+\]|\s/g,'').length>30)return{text,images:[],cut:i<=pdf.numPages};
  const images=[];for(let p=1;p<=Math.min(4,pdf.numPages);p++){const page=await pdf.getPage(p),one=page.getViewport({scale:1}),v=page.getViewport({scale:Math.min(1.5,1400/Math.max(one.width,one.height))}),cv=el('canvas');cv.width=v.width;cv.height=v.height;await page.render({canvasContext:cv.getContext('2d'),viewport:v}).promise;images.push(jpeg(cv))}
  return{text:'',images,cut:pdf.numPages>4};
 }
 if(/\.(xlsx|xls|csv)$/.test(n)){const wb=XLSX.read(await f.arrayBuffer());const st=stats(wb);return{table:XLSX.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]],{FS:'\t',blankrows:false}),text:(st?'[Exact column statistics, calculated by the app]\n'+st+'\n\n':'')+wb.SheetNames.map(s=>'[Sheet '+s+']\n'+XLSX.utils.sheet_to_csv(wb.Sheets[s])).join('\n'),images:[]}}
 if(n.endsWith('.docx'))return{text:(await mammoth.extractRawText({arrayBuffer:await f.arrayBuffer()})).value,images:[]};
 if(n.endsWith('.txt'))return{text:await f.text(),images:[]};
 throw new Error('type');
}
$('attach').onclick=()=>$('file').click();
$('remove').onclick=clearFile;
$('file').onchange=async()=>{
 const f=$('file').files[0];if(!f)return;reading=true;ready();status('Reading '+f.name+'…');
 try{const d=await read(f),cut=d.cut||d.text.length>MAX;d.text=d.text.slice(0,MAX);if(!d.text.trim()&&!d.images.length)throw new Error('empty');doc={name:f.name,...d};chip();status(cut?'Large file: only the first part will be analyzed.':'File ready. Write what you want to know.')}
 catch(e){clearFile();status('Could not read this file. Use PDF, XLSX, XLS, CSV, DOCX, TXT or a photo.')}
 reading=false;ready();
};
/* chat */
let code='';try{code=localStorage.getItem('cass-code')||''}catch(e){}
async function ask(messages,images,onText){
 const r=await fetch('/api/chat',{method:'POST',signal:ctrl.signal,headers:{'content-type':'application/json','x-access-code':encodeURIComponent(code)},body:JSON.stringify({messages,images,lang:$('lang').value,mode:$('mode').value,task})});
 if(!r.ok){const j=await r.json().catch(()=>({}));throw{code:j.error||'http_'+r.status}}
 const reader=r.body.getReader(),dec=new TextDecoder();let buf='',text='',end='';
 for(;;){
  const{value,done}=await reader.read();buf+=done?'\n':dec.decode(value,{stream:true});
  const lines=buf.split('\n');buf=lines.pop();
  for(const l of lines){if(!l.startsWith('data:'))continue;const c=JSON.parse(l.slice(5)).candidates?.[0];for(const p of c?.content?.parts||[])if(p.text&&!p.thought){text+=p.text;onText(text)}if(c?.finishReason)end=c.finishReason}
  if(done)break;
 }
 if(!text)throw{code:'empty'};
 return end==='STOP'?text:text+'\n\n*(Answer may be incomplete. Ask me to continue.)*';
}
async function send(){
 const q=$('q').value.trim()||(doc?'Analyze this document and explain or solve what is in it.':'');
 if(!q||ctrl||reading)return;
 const file=doc,before=log.slice(),at=editAt??log.length;editAt=null;log=log.slice(0,at);
 const entry={role:'user',content:q};if(file){entry.file=file.name;entry.data=file.text.slice(0,20000)}
 log.push(entry);render();$('q').value='';status('');clearFile();
 const pending=el('div','msg'),a=el('div','ans','Thinking…');pending.append(a);$('chat').append(pending);$('chat').scrollTop=$('chat').scrollHeight;
 ctrl=new AbortController();$('stop').hidden=false;ready();
 const messages=log.slice(0,-1).slice(-8).map(m=>({role:m.role,content:m.content+(m.data?'\n\n<file name="'+m.file+'">\n'+m.data.slice(0,8000)+'\n</file>':'')}));
 messages.push({role:'user',content:q+(file&&file.text?'\n\n<file name="'+file.name+'">\n'+file.text+'\n</file>':'')});
 let part='';
 try{
  const text=await ask(messages,file?file.images:[],t=>{part=t;const c=$('chat'),near=c.scrollHeight-c.scrollTop-c.clientHeight<80;md(a,t);if(near)c.scrollTop=c.scrollHeight});
  log.push({role:'assistant',content:text});save();render();
 }catch(e){
  if(part){log.push({role:'assistant',content:part+'\n\n*(Stopped here.)*'});save();render()}
  else{log=before;render();$('q').value=q;if(at<before.length)editAt=at;if(file){doc=file;chip()}}
  if(e.code==='code'){code=prompt('Enter the access code')||'';try{localStorage.setItem('cass-code',code)}catch(x){}status('Press Send again.')}
  else status(e.code==='limit'?'The free limit is reached. Please try again later.':e.code==='no_key'?'Setup problem: GEMINI_API_KEY is not set in Vercel.':e.code==='too_big'?'The file is too large. Try a smaller one.':e.name==='AbortError'?'Stopped.':'Could not get an answer ('+(e.code||'network')+'). Please try again.');
 }
 ctrl=null;$('stop').hidden=true;ready();
}
$('send').onclick=send;
$('stop').onclick=()=>ctrl&&ctrl.abort();
$('q').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(pointer:fine)').matches){e.preventDefault();send()}};
$('new').onclick=()=>open_(null);
try{$('mode').value=localStorage.getItem('cass-mode')||'fast'}catch(e){}
$('mode').onchange=()=>{try{localStorage.setItem('cass-mode',$('mode').value)}catch(e){}};
$('menu').onclick=()=>side(!$('side').classList.contains('open'));
$('shade').onclick=()=>side(false);
$('find').oninput=list;
addEventListener('storage',e=>{if(e.key==='cass-chats'&&!ctrl){load();const c=chats.find(x=>x.id===current);if(current){log=c?c.log.slice():[];if(!c)current=null;editAt=null;render()}list()}});
addEventListener('hashchange',fromLink);
document.querySelectorAll('.tasks button,[data-q]').forEach(b=>b.addEventListener('click',()=>setTask(b.dataset.task)));
document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{$('q').value=b.dataset.q;$('q').focus()});
render();
list();fromLink();

/* graph maker: drawn from the user's own numbers in the browser, no AI involved */
function grid(text){
 const lines=text.replace(/\r/g,'').split('\n').filter(l=>l.trim());
 const tab=text.includes('\t');
 return lines.map(l=>{
  if(tab)return l.split('\t').map(c=>c.trim());
  const out=[''];let q=false;
  for(let i=0;i<l.length;i++){const c=l[i];if(c==='"'){if(q&&l[i+1]==='"'){out[out.length-1]+='"';i++}else q=!q}else if(c===','&&!q)out.push('');else out[out.length-1]+=c}
  return out.map(c=>c.trim());
 });
}
function number(v){
 let t=String(v??'').trim().replace(/^(tk\.?|bdt|usd|৳|\$)\s*/i,'').replace(/\s*%$/,'').replace(/[০-৯]/g,d=>'০১২৩৪৫৬৭৮৯'.indexOf(d));
 const neg=/^\(.*\)$/.test(t);if(neg)t=t.slice(1,-1);
 if(!/^[-+]?(\d{1,3}(,\d{2,3})+|\d*)(\.\d+)?$/.test(t)||!/\d/.test(t))return null;
 const n=Number(t.replace(/,/g,''));return neg?-n:n;
}
let graph=null,drawn='';
/* bars grow and points rise one after another; a pie turns into place */
function moving(n){
 if(matchMedia('(prefers-reduced-motion:reduce)').matches)return false;
 const step=Math.min(180,1400/n);
 return{duration:1100,easing:'easeOutQuart',delay:c=>c.type==='data'&&c.mode==='default'?c.dataIndex*step+c.datasetIndex*120:0};
}
function drawGraph(){
 if(graph){graph.destroy();graph=null}
 const note=$('gnote'),data=grid($('gdata').value),head=data[0]||[],body=data.slice(1,101);
 $('gpng').disabled=true;
 const sig=head.join('|');
 if(sig!==drawn){
  drawn=sig;
  $('glabel').textContent='';head.forEach((h,i)=>{const o=el('option','',h||'Column '+(i+1));o.value=i;$('glabel').append(o)});
  $('gcols').textContent='';
  head.forEach((h,i)=>{
   if(!i||!body.some(r=>number(r[i])!==null))return;
   const l=el('label'),c=el('input');c.type='checkbox';c.value=i;c.checked=$('gcols').childElementCount<3;c.onchange=drawGraph;l.append(c,' '+(h||'Column '+(i+1)));$('gcols').append(l);
  });
 }
 const li=Number($('glabel').value)||0;
 let cols=[...$('gcols').querySelectorAll('input:checked')].map(c=>Number(c.value)).filter(i=>i!==li);
 if(!body.length||!cols.length){note.textContent=body.length?'Tick at least one number column.':'Add a title row, then at least one row of data. Example: Year, Sales';return}
 if(!window.Chart){note.textContent='The graph tool did not load. Check your internet and reload.';return}
 const type=$('gtype').value,round=type==='pie'||type==='doughnut';
 if(round)cols=cols.slice(0,1);
 const colors=['#7c6bff','#0891b2','#f59e0b','#ec4899','#10b981','#ef4444','#8b5cf6','#64748b'];
 let skipped=0;
 const sets=cols.slice(0,8).map((c,i)=>{
  const values=body.map(r=>{const n=number(r[c]);if(n===null)skipped++;return n});
  return{label:head[c]||'Column '+(c+1),data:values,backgroundColor:round?values.map((_,j)=>colors[j%8]):colors[i],borderColor:round?'#fff':colors[i]};
 });
 if(round&&sets[0].data.some(v=>v<0)){note.textContent='A pie graph cannot show negative numbers. Choose Bar or Line.';return}
 graph=new Chart($('gcanvas'),{type,data:{labels:body.map(r=>r[li]??''),datasets:sets},options:{animation:moving(body.length),responsive:true,maintainAspectRatio:false,plugins:{title:{display:true,text:$('gtitle').value||sets.map(s=>s.label).join(', ')}}},
  plugins:[{id:'white',beforeDraw(c){const x=c.ctx;x.save();x.globalCompositeOperation='destination-over';x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.restore()}}]});
 $('gpng').disabled=false;
 note.textContent=[skipped?skipped+' empty or non-number cell(s) left out.':'',data.length>101?'Only the first 100 rows are shown.':'',round&&$('gcols').querySelectorAll('input:checked').length>1?'Pie shows one column: '+sets[0].label+'.':''].join(' ').trim();
}
function openGraph(table){
 if(typeof table==='string'){$('gdata').value=table;$('gtitle').value='';drawn=null}
 $('gbox').showModal();drawGraph();
}
$('graph').onclick=()=>openGraph(doc?.table);
$('gclose').onclick=()=>$('gbox').close();
$('gdata').oninput=$('glabel').onchange=$('gtype').onchange=$('gtitle').oninput=drawGraph;
$('greplay').onclick=drawGraph;
$('gpng').onclick=()=>{graph.stop();graph.update('none');const a=el('a');a.href=graph.toBase64Image('image/png',1);a.download='cassiopeia-graph.png';a.click()};
