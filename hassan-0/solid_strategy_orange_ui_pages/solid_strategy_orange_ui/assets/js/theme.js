function setTheme(theme){document.documentElement.setAttribute('data-theme',theme);localStorage.setItem('ss_theme',theme)}
setTheme(localStorage.getItem('ss_theme')||'light');
