(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const showModal = (id) => { const el=$(id); if(el){el.classList.remove("hidden"); const first=el.querySelector("button"); if(first) first.focus(); } };
  const closeModal = (el) => { const modal=el.closest(".modal-backdrop"); if(modal) modal.classList.add("hidden"); };
  document.querySelectorAll("[data-open-modal]").forEach(button=>button.addEventListener("click",()=>showModal(button.dataset.openModal)));
  document.querySelectorAll("[data-close-modal]").forEach(button=>button.addEventListener("click",()=>closeModal(button)));
  document.querySelectorAll(".modal-backdrop").forEach(backdrop=>backdrop.addEventListener("click",event=>{if(event.target===backdrop)backdrop.classList.add("hidden");}));
  document.addEventListener("keydown",event=>{if(event.key==="Escape")document.querySelectorAll(".modal-backdrop:not(.hidden)").forEach(el=>el.classList.add("hidden"));});
  document.querySelectorAll("[data-setting-tab]").forEach(button=>button.addEventListener("click",()=>{
    document.querySelectorAll("[data-setting-tab]").forEach(x=>x.classList.toggle("active",x===button));
    document.querySelectorAll(".setting-page").forEach(x=>x.classList.toggle("active",x.id==="setting-"+button.dataset.settingTab));
  }));
  $("fullscreen-button").addEventListener("click",async()=>{
    try{if(!document.fullscreenElement){await document.documentElement.requestFullscreen();$("fullscreen-button").textContent="WYŁĄCZ";}else{await document.exitFullscreen();$("fullscreen-button").textContent="WŁĄCZ";}}
    catch{toast("Pełny ekran nie jest dostępny w tej przeglądarce.");}
  });
  document.addEventListener("fullscreenchange",()=>{$("fullscreen-button").textContent=document.fullscreenElement?"WYŁĄCZ":"WŁĄCZ";});
  function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");window.setTimeout(()=>el.classList.remove("show"),2600);}
  function openGame(){
    $("main-menu").classList.add("hidden");$("game-shell").classList.remove("hidden");window.scrollTo(0,0);
    setScreen("world");
  }
  function openMenu(){
    $("game-shell").classList.add("hidden");$("main-menu").classList.remove("hidden");window.scrollTo(0,0);
  }
  $("new-game").addEventListener("click",openGame);
  $("back-to-menu").addEventListener("click",()=>showModal("exit-modal"));
  $("leave-game").addEventListener("click",()=>{document.querySelectorAll(".modal-backdrop").forEach(x=>x.classList.add("hidden"));openMenu();});
  function setScreen(name){
    document.querySelectorAll(".content-screen").forEach(el=>el.classList.toggle("active",el.id==="screen-"+name));
    document.querySelectorAll(".nav-item[data-screen]").forEach(el=>el.classList.toggle("active",el.dataset.screen===name));
    const data={
      world:["ROZDZIAŁ 01 · POLSKA","Twoja okolica","Pierwszy dzień wyprawy. Wszystko dopiero się zaczyna."],
      journey:["PLANOWANIE WYPRAWY","Zaplanuj podróż","Wybierz cel i porównaj możliwe sposoby dotarcia."],
      character:["KARTA PODRÓŻNIKA","Twoja postać","Zdrowie, potrzeby, doświadczenie i umiejętności."],
      inventory:["WYPOSAŻENIE","Plecak podróżnika","Przedmioty, które pomogą Ci przetrwać i ruszać dalej."],
      phone:["URZĄDZENIE OSOBISTE","Telefon","Informacje, mapy i rozkłady zawsze pod ręką — dopóki starczy baterii."],
      journal:["KRONIKA WYPRAWY","Dziennik podróży","Miejsca, ludzie i historie zapisane po drodze."],
      statistics:["PODSUMOWANIE","Statystyki","Twoja bieżąca wyprawa i cała historia podróżnika."]
    };
    const [kicker,title,subtitle]=data[name]||data.world;
    $("screen-kicker").textContent=kicker;$("screen-title").textContent=title;$("screen-subtitle").textContent=subtitle;
  }
  document.querySelectorAll("[data-screen]").forEach(button=>button.addEventListener("click",()=>setScreen(button.dataset.screen)));
  $("continue-game").addEventListener("click",()=>toast("System zapisu zostanie podłączony w kolejnym etapie."));
  $("new-game").addEventListener("click",()=>{});
  $("continue-game").disabled=true;
})();