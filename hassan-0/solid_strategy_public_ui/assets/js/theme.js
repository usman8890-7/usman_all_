(function(){
  const saved=localStorage.getItem('solid-theme')||'light';
  document.documentElement.setAttribute('data-theme',saved);
  document.querySelectorAll('[data-set-theme]').forEach(btn=>{
    btn.classList.toggle('active',btn.dataset.setTheme===saved);
    btn.addEventListener('click',()=>{
      const theme=btn.dataset.setTheme;
      localStorage.setItem('solid-theme',theme);
      document.documentElement.setAttribute('data-theme',theme);
      document.querySelectorAll('[data-set-theme]').forEach(b=>b.classList.toggle('active',b.dataset.setTheme===theme));
    });
  });
})();
