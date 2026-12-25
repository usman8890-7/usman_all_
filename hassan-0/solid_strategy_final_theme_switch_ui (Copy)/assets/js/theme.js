
(function(){
  const root=document.documentElement;
  const savedAccent=localStorage.getItem('ss_accent') || 'green';
  const savedMode=localStorage.getItem('ss_mode') || 'light';
  root.dataset.accent=savedAccent; root.dataset.mode=savedMode;
  const prefersReducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;



  function paint(){
    document.querySelectorAll('[data-set-mode]').forEach(b=>b.classList.toggle('active', b.dataset.setMode===root.dataset.mode));
    document.querySelectorAll('[data-set-accent]').forEach(b=>b.style.outline = b.dataset.setAccent===root.dataset.accent ? '3px solid var(--text)' : '0');
  }

  function initContentReveal(){
    const revealItems=Array.from(document.querySelectorAll('[data-reveal]'));
    if(!revealItems.length) return;

    revealItems.forEach(item=>{
      if(item.dataset.revealDelay) item.style.setProperty('--reveal-delay', item.dataset.revealDelay + 'ms');
      if(item.dataset.revealDuration) item.style.setProperty('--reveal-duration', item.dataset.revealDuration + 'ms');
    });

    if(prefersReducedMotion || !('IntersectionObserver' in window)){
      revealItems.forEach(item=>item.classList.add('is-revealed'));
      return;
    }

    const observer=new IntersectionObserver(entries=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting){
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      });
    },{threshold:.16,rootMargin:'0px 0px -8% 0px'});

    revealItems.forEach(item=>observer.observe(item));
  }
  document.addEventListener('click',e=>{
    const a=e.target.closest('[data-set-accent]');
    const m=e.target.closest('[data-set-mode]');
    if(a){root.dataset.accent=a.dataset.setAccent;localStorage.setItem('ss_accent',a.dataset.setAccent);paint();}
    if(m){root.dataset.mode=m.dataset.setMode;localStorage.setItem('ss_mode',m.dataset.setMode);paint();}

    const link=e.target.closest('a[href]');
    if(!link || link.target || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

    const url=new URL(link.getAttribute('href'),window.location.href);
    const isSamePage=url.origin===window.location.origin && url.pathname===window.location.pathname;
    if(isSamePage && url.hash){
      const target=document.querySelector(url.hash);
      if(target){
        e.preventDefault();
        history.pushState(null,'',url.hash);
        document.body.classList.add('is-scrolling');
        target.scrollIntoView({ behavior: 'smooth' });
        window.setTimeout(()=>document.body.classList.remove('is-scrolling'),900);
      }
      return;
    }

    if(url.origin===window.location.origin && !url.hash && !prefersReducedMotion){
      document.body.classList.add('is-leaving');
    }
  });
  document.addEventListener('DOMContentLoaded',()=>{
    paint();
    initContentReveal();
  });
})();
