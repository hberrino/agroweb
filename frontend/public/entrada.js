try {
  if(location.pathname==='/' && (!location.hash || location.hash==='#inicio') &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches && !sessionStorage.getItem('al-intro')){
    sessionStorage.setItem('al-intro','1')
    document.documentElement.classList.add('welcome')
    const end=()=>document.documentElement.classList.remove('welcome')
    setTimeout(end,2300)
    window.addEventListener('al-ready',()=>setTimeout(end,Math.max(0,1250-performance.now())),{once:true})
    window.addEventListener('keydown',end,{once:true})
    window.addEventListener('pointerdown',end,{once:true})
  }
} catch { /* Sin almacenamiento, acceso directo. */ }
