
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
  function initAuthLayout() {
    const isLoggedIn = localStorage.getItem('ss_logged_in') === 'true';
    if (!isLoggedIn) return;

    let user = {};
    try {
      user = JSON.parse(localStorage.getItem('ss_user') || '{}');
    } catch (e) {
      console.error(e);
    }

    const username = user.username || 'Account';
    const avatarChar = username.charAt(0).toUpperCase();

    // 1. Update navigation links in header
    const navLinksContainer = document.querySelector('.nav-links');
    if (navLinksContainer) {
      // Find and remove existing Login and Get Started links
      const loginLink = navLinksContainer.querySelector('a[href="/auth/login"]');
      const signupLink = navLinksContainer.querySelector('a[href="/auth/signup"]');
      if (loginLink) loginLink.remove();
      if (signupLink) signupLink.remove();

      // Add Dashboard link
      const dashboardLink = document.createElement('a');
      dashboardLink.href = '/dashboard';
      dashboardLink.innerHTML = '<i class="fa-solid fa-chart-line"></i> Dashboard';
      navLinksContainer.appendChild(dashboardLink);

      // Add Dropdown Menu for user profile
      const dropdownContainer = document.createElement('div');
      dropdownContainer.className = 'user-menu-dropdown';
      dropdownContainer.style.cssText = 'position: relative; display: inline-block; margin-left: 12px;';

      dropdownContainer.innerHTML = `
        <button class="btn btn-primary dropdown-toggle" id="userMenuBtn" type="button" style="display: flex; align-items: center; gap: 8px; cursor: pointer; border: none; padding: 8px 16px; border-radius: 6px; font-weight: 600; font-family: inherit;">
          <span class="user-avatar" style="width: 22px; height: 22px; border-radius: 50%; background: rgba(255,255,255,0.25); display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; color: #fff; text-shadow: 0 1px 2px rgba(0,0,0,0.2);">
            ${avatarChar}
          </span>
          <span class="user-name-text">${username}</span>
          <i class="fa-solid fa-chevron-down" style="font-size: 10px;"></i>
        </button>
        <div class="dropdown-menu" id="userDropdownMenu" style="display: none; position: absolute; right: 0; top: 100%; margin-top: 8px; background: #0b111e; border: 1px solid rgba(255,255,255,0.08); border-radius: 8px; padding: 6px 0; min-width: 170px; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5); z-index: 1000;">
          <a href="/dashboard" style="display: flex; align-items: center; gap: 10px; padding: 10px 16px; color: #f1f5fc; text-decoration: none; font-size: 13px; font-weight: 500; transition: background 0.2s;">
            <i class="fa-solid fa-gauge" style="width: 16px; color: #1C9770;"></i> Open Dashboard
          </a>
          <a href="/profile" style="display: flex; align-items: center; gap: 10px; padding: 10px 16px; color: #f1f5fc; text-decoration: none; font-size: 13px; font-weight: 500; transition: background 0.2s;">
            <i class="fa-solid fa-user-gear" style="width: 16px; color: #1C9770;"></i> Profile Settings
          </a>
          <a href="/settings" style="display: flex; align-items: center; gap: 10px; padding: 10px 16px; color: #f1f5fc; text-decoration: none; font-size: 13px; font-weight: 500; transition: background 0.2s;">
            <i class="fa-solid fa-sliders" style="width: 16px; color: #1C9770;"></i> Bot Configs
          </a>
          <div style="height: 1px; background: rgba(255,255,255,0.08); margin: 6px 0;"></div>
          <button class="logout-btn" id="landingLogoutBtn" style="display: flex; width: 100%; background: none; border: none; align-items: center; gap: 10px; padding: 10px 16px; color: #f87171; cursor: pointer; text-align: left; font-size: 13px; font-weight: 600; transition: background 0.2s; font-family: inherit;">
            <i class="fa-solid fa-right-from-bracket" style="width: 16px;"></i> Sign Out
          </button>
        </div>
      `;

      navLinksContainer.appendChild(dropdownContainer);

      // Add dropdown toggle event logic
      const userMenuBtn = dropdownContainer.querySelector('#userMenuBtn');
      const userDropdownMenu = dropdownContainer.querySelector('#userDropdownMenu');

      if (userMenuBtn && userDropdownMenu) {
        userMenuBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          const isOpen = userDropdownMenu.style.display === 'block';
          userDropdownMenu.style.display = isOpen ? 'none' : 'block';
        });

        document.addEventListener('click', () => {
          userDropdownMenu.style.display = 'none';
        });
      }

      // Add Logout logic
      const logoutBtn = dropdownContainer.querySelector('#landingLogoutBtn');
      if (logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
          e.preventDefault();
          try {
            await fetch('/api/v1/auth/logout', {
              method: 'POST',
              credentials: 'include'
            });
          } catch (e) {
            console.error(e);
          }
          localStorage.clear();
          sessionStorage.clear();
          window.location.reload();
        });
      }
    }

    // 2. Replace Login buttons inside page content
    const pageLogins = document.querySelectorAll('a[href="/auth/login"]');
    pageLogins.forEach(el => {
      // Don't replace if it's already deleted/removed from nav links
      if (navLinksContainer && navLinksContainer.contains(el)) return;
      el.href = '/dashboard';
      // keep icon if exists, replace text node
      let hasIcon = el.querySelector('i');
      if (hasIcon) {
        el.innerHTML = '';
        el.appendChild(hasIcon);
        el.appendChild(document.createTextNode(' Dashboard'));
      } else {
        el.textContent = 'Dashboard';
      }
    });

    // 3. Replace Get Started and Start Trading buttons inside page content
    const pageSignups = document.querySelectorAll('a[href="/auth/signup"]');
    pageSignups.forEach(el => {
      if (navLinksContainer && navLinksContainer.contains(el)) return;
      el.href = '/dashboard';
      let hasIcon = el.querySelector('i');
      if (hasIcon) {
        el.innerHTML = '';
        el.appendChild(hasIcon);
        el.appendChild(document.createTextNode(' Open Dashboard'));
      } else {
        el.textContent = 'Open Dashboard';
      }
    });
  }

  document.addEventListener('DOMContentLoaded',()=>{
    document.body.classList.remove('is-leaving');
    paint();
    initContentReveal();
    initScrolledHeader();
    initAuthLayout();
    if(window.location.hash){
      window.setTimeout(()=>scrollToAnchorTarget(window.location.hash,'auto'),80);
    }
  });
  window.addEventListener('pageshow',()=>{
    document.body.classList.remove('is-leaving');
    document.body.classList.remove('is-scrolling');
  });
})();
