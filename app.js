const $=i=>document.getElementById(i);
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const MAX=60000;
let ctrl=null,doc=null,editAt=null,reading=false,log=[];
try{log=JSON.parse(localStorage.getItem('cass'))||[]}catch(e){}
const status=t=>$('status').textContent=t||'';
const save=()=>{try{localStorage.setItem('cass',JSON.stringify(log.slice(-30)))}catch(e){}};
const ready=()=>$('send').disabled=!!ctrl||reading;
function md(node,text){
 if(window.marked&&window.DOMPurify)node.innerHTML=DOMPurify.sanitize(marked.parse(text),{FORBID_TAGS:['style','img','form','input','button','iframe'],FORBID_ATTR:['style','id','class']});
 else{node.style.whiteSpace='pre-wrap';node.textContent=text}
}
const btn=(label,fn)=>{const b=el('button','',label);b.onclick=fn;return b};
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
 c.scrollTop=c.scrollHeight;
}
function answer(text){
 const w=el('div','msg'),a=el('div','ans');md(a,text);const t=el('div','tools');
 t.append(btn('⬇ PDF',()=>exportAs('pdf',a)),btn('⬇ Excel',()=>exportAs('xlsx',a)),btn('⬇ Word',()=>exportAs('docx',a)),
  btn('Copy',()=>navigator.clipboard.writeText(text).then(()=>status('Copied.'),()=>status('Copy was blocked.'))));
 w.append(a,t);return w;
}
/* export */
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
 try{const data=await({pdf:toPdf,xlsx:toXlsx,docx:toDocx})[type](node);const a=el('a');a.href=URL.createObjectURL(data);a.download='Cassiopeia answer.'+type;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);status('')}
 catch(e){status('Could not create the file. Please try again.')}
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
 if(/\.(xlsx|xls|csv)$/.test(n)){const wb=XLSX.read(await f.arrayBuffer());return{text:wb.SheetNames.map(s=>'[Sheet '+s+']\n'+XLSX.utils.sheet_to_csv(wb.Sheets[s])).join('\n'),images:[]}}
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
 const r=await fetch('/api/chat',{method:'POST',signal:ctrl.signal,headers:{'content-type':'application/json','x-access-code':encodeURIComponent(code)},body:JSON.stringify({messages,images,lang:$('lang').value})});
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
$('new').onclick=()=>{if(ctrl)return;log=[];editAt=null;clearFile();$('q').value='';save();status('');render()};
document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{$('q').value=b.dataset.q;$('q').focus()});
render();
