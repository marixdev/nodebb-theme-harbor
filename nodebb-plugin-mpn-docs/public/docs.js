'use strict';
(function () {
 let observer;
 const mobile=window.matchMedia('(max-width:767.98px)');
 mobile.addEventListener('change',()=>{const menu=document.querySelector('.mpn-doc-mobile-menu');if(menu)menu.open=!mobile.matches;});
 function setup() {
  if (observer) observer.disconnect();
  const shell=document.querySelector('[data-mpn-docs]');
  if (!shell) return;
  const search=document.querySelector('.mp-docs-search input');
  if (search) search.value=shell.dataset.docQuery||'';
  const menu=shell.querySelector('.mpn-doc-mobile-menu');
  if (menu) menu.open=!mobile.matches;
  shell.querySelectorAll('.mpn-doc-article pre').forEach(pre=>{
   if(pre.parentElement.classList.contains('mpn-doc-code')) return;
   const code=pre.querySelector('code')||pre;
   const lang=[...code.classList].find(s=>s.startsWith('language-'))?.slice(9)||'';
   const wrap=document.createElement('div'); wrap.className='mpn-doc-code';
   const bar=document.createElement('div'); bar.className='mpn-doc-code-bar';
   const label=document.createElement('span'); label.textContent=lang;
   const btn=document.createElement('button'); btn.type='button'; btn.className='mpn-doc-copy';
   btn.setAttribute('aria-label',shell.dataset.copy); btn.title=shell.dataset.copy;
   const icon=document.createElement('i'); icon.className='fa-regular fa-copy'; icon.setAttribute('aria-hidden','true'); btn.append(icon);
   btn.addEventListener('click',async()=>{
    try { await navigator.clipboard.writeText(code.textContent); btn.setAttribute('aria-label',shell.dataset.copied); btn.title=shell.dataset.copied; icon.className='fa fa-check'; setTimeout(()=>{icon.className='fa-regular fa-copy';btn.title=shell.dataset.copy;btn.setAttribute('aria-label',shell.dataset.copy);},1600); }
    catch { const range=document.createRange();range.selectNodeContents(code);const selection=getSelection();selection.removeAllRanges();selection.addRange(range); }
   });
   bar.append(label,btn);pre.before(wrap);wrap.append(bar,pre);
  });
  const links=[...shell.querySelectorAll('.mpn-doc-toc a,.mpn-doc-mobile-toc a')];
  const headings=[shell.querySelector('#mpn-doc-top'),...shell.querySelectorAll('.mpn-doc-article h2[id],.mpn-doc-article h3[id]')].filter(Boolean);
  function update(){
   const header=document.querySelector('.mp-topbar');
   const offset=(header?.getBoundingClientRect().bottom||0)+24;
   let active=headings[0];
   headings.forEach(h=>{if(h.getBoundingClientRect().top<=offset) active=h;});
   links.forEach(a=>{if(a.getAttribute('href')==='#'+active?.id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});
  }
  if('IntersectionObserver' in window){
   observer=new IntersectionObserver(update,{rootMargin:'-80px 0px -70% 0px'});
   headings.forEach(h=>observer.observe(h));
  }
  update();
 }
 $(setup);
 $(window).on('action:ajaxify.end',setup);
 document.addEventListener('keydown',event=>{
  if ((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&document.querySelector('[data-mpn-docs]')) {
   const search=document.querySelector('.mp-docs-search input');
   if(search){event.preventDefault();search.focus();}
  }
 },true);
})();
