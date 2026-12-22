// Манэ - мобильное меню
(function(){
  const burger=document.getElementById('burger');
  const nav=document.getElementById('nav');
  if(!burger||!nav)return;
  burger.addEventListener('click',()=>{
    burger.classList.toggle('open');
    nav.classList.toggle('open');
  });
  nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{
    burger.classList.remove('open');
    nav.classList.remove('open');
  }));
})();
