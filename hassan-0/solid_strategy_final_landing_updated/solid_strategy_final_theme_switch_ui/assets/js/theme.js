
(function(){
  const root=document.documentElement;
  const savedAccent=localStorage.getItem('ss_accent') || 'green';
  const savedMode=localStorage.getItem('ss_mode') || 'light';
  root.dataset.accent=savedAccent; root.dataset.mode=savedMode;
  function paint(){
    document.querySelectorAll('[data-set-mode]').forEach(b=>b.classList.toggle('active', b.dataset.setMode===root.dataset.mode));
    document.querySelectorAll('[data-set-accent]').forEach(b=>b.style.outline = b.dataset.setAccent===root.dataset.accent ? '3px solid var(--text)' : '0');
  }
  document.addEventListener('click',e=>{
    const a=e.target.closest('[data-set-accent]');
    const m=e.target.closest('[data-set-mode]');
    if(a){root.dataset.accent=a.dataset.setAccent;localStorage.setItem('ss_accent',a.dataset.setAccent);paint();}
    if(m){root.dataset.mode=m.dataset.setMode;localStorage.setItem('ss_mode',m.dataset.setMode);paint();}
  });
  document.addEventListener('DOMContentLoaded',paint);
})();
