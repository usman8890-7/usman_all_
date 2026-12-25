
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

  function initScrolledHeader(){
    const nav=document.querySelector('.nav');
    if(!nav) return;

    function updateHeader(){
      nav.classList.toggle('nav-scrolled', window.scrollY > 24);
    }

    updateHeader();
    window.addEventListener('scroll',updateHeader,{passive:true});
  }

  function getAnchorTarget(hash){
    if(!hash) return null;

    const target=document.querySelector(hash);
    if(!target) return null;
    if(hash==='#features') return document.querySelector('#features') || target;
    return target;
  }

  function scrollToAnchorTarget(hash,behavior='smooth'){
    const target=getAnchorTarget(hash);
    if(!target) return false;

    const nav=document.querySelector('.nav');
    const navHeight=nav ? nav.getBoundingClientRect().height : 0;
    const rect=target.getBoundingClientRect();
    const targetTop=rect.top + window.scrollY;
    const targetHeight=rect.height;
    const availableHeight=window.innerHeight - navHeight;
    const centerCards=hash==='#features';
    const scrollTop=centerCards
      ? targetTop - navHeight + (targetHeight / 2) - (availableHeight / 2)
      : targetTop - navHeight - 12;

    document.body.classList.add('is-scrolling');
    window.scrollTo({
      top:Math.max(0,scrollTop),
      behavior:prefersReducedMotion ? 'auto' : behavior
    });
    window.setTimeout(()=>document.body.classList.remove('is-scrolling'),900);
    return true;
  }

  document.addEventListener('click',e=>{
    const a=e.target.closest('[data-set-accent]');
    const m=e.target.closest('[data-set-mode]');
    if(a){root.dataset.accent=a.dataset.setAccent;localStorage.setItem('ss_accent',a.dataset.setAccent);paint();}
    if(m){root.dataset.mode=m.dataset.setMode;localStorage.setItem('ss_mode',m.dataset.setMode);paint();}

    const link=e.target.closest('a[href]');
    if(!link || link.target || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

    const rawHref=link.getAttribute('href').trim();
    if(rawHref==='#' || rawHref===''){
      e.preventDefault();
      return;
    }

    const url=new URL(rawHref,window.location.href);
    const isSamePage=url.origin===window.location.origin && url.pathname===window.location.pathname;
    if(isSamePage && url.hash){
      if(getAnchorTarget(url.hash)){
        e.preventDefault();
        history.pushState(null,'',url.hash);
        scrollToAnchorTarget(url.hash);
      }else{
        e.preventDefault();
      }
      return;
    }

    if(isSamePage && !url.hash){
      e.preventDefault();
      history.pushState(null,'',url.pathname);
      document.body.classList.add('is-scrolling');
      window.scrollTo({top:0,behavior:prefersReducedMotion ? 'auto' : 'smooth'});
      window.setTimeout(()=>document.body.classList.remove('is-scrolling'),900);
      return;
    }

    if(url.origin===window.location.origin && !url.hash && !prefersReducedMotion){
      document.body.classList.add('is-leaving');
    }
  });
  document.addEventListener('DOMContentLoaded',()=>{
    paint();
    initContentReveal();
    initScrolledHeader();
    if(window.location.hash){
      window.setTimeout(()=>scrollToAnchorTarget(window.location.hash,'auto'),80);
    }
  });
})();
