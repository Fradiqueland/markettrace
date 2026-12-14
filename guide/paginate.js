(async()=>{
 await document.fonts.ready;
 const host=document.querySelector('#guide-pages');
 const all=[];const checks=[];
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function createPage(d,part,continued=false){
  const page=document.createElement('article');page.className='sheet manual-page';page.lang=d.locale;page.dir=d.dir;page.dataset.code=d.code;page.dataset.part=part;
  if(!document.getElementById('guide-'+d.code))page.id='guide-'+d.code;
  page.innerHTML=`<header class="page-head"><div class="brand">${window.manualLogo}<span>Market<span class="accent">Trace</span></span></div><p class="meta">3.0.0 · WEB · ${esc(d.label)}</p><h1>${esc(d.title)}</h1><p class="part">${esc(part==='a'?d.partA:part==='b'?d.partB:d.partC)}${continued?' · '+esc(d.next):''}</p>${part==='a'&&!continued?'<p class="intro">'+esc(d.intro)+'</p>':''}</header><main class="content"></main><footer class="page-footer"><a href="#contents">${esc(d.label)} · Index</a><span class="page-number"></span></footer>`;
  host.append(page);all.push(page);return page;
 }
 for(const d of manualData){
  for(const part of ['a','b','c']){
   let page=createPage(d,part);const tpl=document.querySelector(`template[data-code="${d.code}"][data-part="${part}"]`);
   for(const source of tpl.content.children){
    const block=source.cloneNode(true);let main=page.querySelector('main');main.append(block);
    const safeBottom=()=>page.querySelector('footer').getBoundingClientRect().top-12;
    if(block.getBoundingClientRect().bottom>safeBottom()){
     block.remove();page=createPage(d,part,true);main=page.querySelector('main');main.append(block);
     if(block.getBoundingClientRect().bottom>safeBottom())throw Error('SINGLE_BLOCK_OVERFLOW '+d.code+' '+block.querySelector('h2').textContent);
    }
   }
  }
 }
 // Balance continuation pages so a chapter does not end with one isolated section.
 for(const d of manualData){for(const part of ['a','b','c']){
  const pages=[...host.querySelectorAll(`article[data-code="${d.code}"][data-part="${part}"]`)];
  for(let i=1;i<pages.length;i++){
   const prior=pages[i-1].querySelector('main'),current=pages[i].querySelector('main');
   while(current.children.length<3&&prior.children.length>3){
    const block=prior.lastElementChild;current.prepend(block);
    const limit=pages[i].querySelector('footer').getBoundingClientRect().top-12;
    if(current.lastElementChild.getBoundingClientRect().bottom>limit){prior.append(block);break;}
   }
  }
 }}
 const sheets=[...document.querySelectorAll('.sheet')];
 for(let i=0;i<sheets.length;i++){
  const page=sheets[i],number=page.querySelector('.page-number');if(number)number.textContent=String(i+1);
  if(page.classList.contains('manual-page')){
   const main=page.querySelector('main'),bottom=main.getBoundingClientRect().bottom,footer=page.querySelector('footer').getBoundingClientRect().top;
   checks.push({code:page.dataset.code,part:page.dataset.part,page:i+1,sections:main.children.length,gap:Math.round(footer-bottom),overflow:bottom>footer-8});
  }
 }
 const ranges={};for(const d of manualData){const pages=sheets.map((p,i)=>p.dataset.code===d.code?i+1:null).filter(Boolean);ranges[d.code]=pages;document.querySelector(`[data-index="${d.code}"]`).textContent=pages[0]+'–'+pages.at(-1);}
 if(checks.some(c=>c.overflow))throw Error('PAGE_OVERFLOW');
 if(document.querySelectorAll('.guide-block').length!==180)throw Error('MISSING_SECTIONS');
 if([...document.querySelectorAll('.guide-block')].some(block=>block.scrollWidth>block.clientWidth+2))throw Error('PAGE_WIDTH_OVERFLOW');
 window.manualProof={pages:sheets.length,languages:manualData.length,sections:180,ranges,checks};
 window.manualReady=true;
})().catch(error=>{window.manualError=String(error.stack??error);});
