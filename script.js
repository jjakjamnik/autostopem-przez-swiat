(() => {
  "use strict";
  const SAVE_KEY = "autostopem-save-v01";
  const $ = (id) => document.getElementById(id);
  const state = {
    started:false, currency:"PLN", date:"2026-07-01T08:00:00", startDate:"2026-07-01T08:00:00",
    city:"goleniow", visited:["goleniow"], cash:500, needs:{health:100,hunger:88,thirst:85,energy:92,hygiene:90,morale:90},
    km:0, spent:0, xp:0, level:1, citiesVisited:1, trips:0, transport:{walk:0,hitchhike:0,bus:0,train:0},
    journal:[], selectedCity:null, selectedServiceId:null, mode:"walk", travelHours:0, trip:null, inventory:[{id:"water",name:"Woda",icon:"💧",qty:2},{id:"food",name:"Kanapki",icon:"🥪",qty:2},{id:"bandage",name:"Apteczka",icon:"🩹",qty:1}]
  };
  let cities=[], events=[], timetableServices=[], toastTimer;
  const modes = {
    walk:{label:"pieszo",speed:4.5,cost:0,energy:1.35,hunger:.75},
    hitchhike:{label:"autostopem",speed:48,cost:0,energy:.24,hunger:.34},
    bus:{label:"autobusem",speed:58,cost:.42,energy:.12,hunger:.28},
    train:{label:"pociągiem",speed:82,cost:.58,energy:.1,hunger:.24}
  };
  const clamp=(n,min=0,max=100)=>Math.max(min,Math.min(max,n));
  const currentDate=()=>new Date(state.date);
  const dateLabel=(d)=>new Intl.DateTimeFormat("pl-PL",{day:"numeric",month:"long",year:"numeric"}).format(d);
  const timeLabel=(d)=>new Intl.DateTimeFormat("pl-PL",{hour:"2-digit",minute:"2-digit",hour12:false}).format(d);
  const money=(pln)=>{const code=state.currency||"PLN",amount=pln*(code==="PLN"?1:.25);return new Intl.NumberFormat("pl-PL",{style:"currency",currency:code,maximumFractionDigits:code==="PLN"?0:2}).format(amount)};
  const localDateTime=(d)=>{const p=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+"T"+p(d.getHours())+":"+p(d.getMinutes())+":"+p(d.getSeconds())};
  const kmBetween=(a,b)=>Math.max(1,Math.round(Math.hypot((a.lat-b.lat)*111,(a.lon-b.lon)*70)*1.22));
  const cityById=(id)=>cities.find(c=>c.id===id);
  function notify(message){const t=$("toast");t.textContent=message;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2600)}
  function addJournal(title,description,type="CODZIENNOŚĆ"){
    state.journal.unshift({date:state.date,title,description,type,city:cityById(state.city)?.name||"Polska"});
    renderJournal();
  }
  function advance(hours){
    const d=currentDate();d.setTime(d.getTime()+hours*3600000);state.date=localDateTime(d);
    state.needs.hunger=clamp(state.needs.hunger-hours*.75);
    state.needs.thirst=clamp((state.needs.thirst??85)-hours*.9);
    state.needs.energy=clamp(state.needs.energy-hours*.55);
    state.needs.hygiene=clamp(state.needs.hygiene-hours*.22);
    state.needs.morale=clamp(state.needs.morale-hours*.12);
    state.needs.health=clamp(state.needs.health-(state.needs.hunger<12?hours*.45:0)-(state.needs.thirst<10?hours*.65:0)-(state.needs.energy<8?hours*.3:0));
  }
  function needsMarkup(){
    const labels={health:"Zdrowie",hunger:"Głód",thirst:"Nawodnienie",energy:"Energia",hygiene:"Higiena",morale:"Morale"};
    $("needs-list").innerHTML=Object.entries(labels).map(([key,label])=>{const value=Math.round(state.needs[key]);return `<div class="need-row ${value<25?"low":""}"><label>${label}</label><div class="need-track"><span style="width:${value}%"></span></div><b>${value}%</b></div>`}).join("");
  }
  function renderCities(){
    const groups=new Map();
    cities.forEach(c=>{if(!groups.has(c.region))groups.set(c.region,[]);groups.get(c.region).push(c)});
    $("city-grid").innerHTML=[...groups.entries()].map(([region,list])=>`<div class="city-region-heading">${region}</div>${list.map(c=>`<button class="city-button ${c.id===state.city?"current":""} ${state.visited.includes(c.id)?"visited":""} ${state.selectedCity===c.id?"target":""} ${c.available===false||!isWithinRange(c)?"locked":""}" data-city="${c.id}" ${(c.available===false||!isWithinRange(c))?"disabled":""}><strong>${c.name}</strong><small>${c.available===false?"DLC · "+c.countryName:(c.country&&c.country!=="PL"?c.region:region)}</small></button>`).join("")}`).join("");
    document.querySelectorAll("[data-city]").forEach(btn=>btn.addEventListener("click",()=>selectCity(btn.dataset.city)));
  }
  function currentLevel(){return Math.floor((state.xp||0)/100)+1;}
  function travelRange(){return currentLevel()*100;}
  function isWithinRange(city){
    if(!city||city.available===false)return false;
    const here=cityById(state.city);return !!here&&(city.id===here.id||kmBetween(here,city)<=travelRange());
  }
  function addTravelXP(km,firstVisit){
    const gained=(firstVisit?25:5)+Math.max(1,Math.floor(km/10));
    state.xp=(state.xp||0)+gained;state.level=currentLevel();return gained;
  }
  function selectCity(id){
    if(!id){if($("destination-select"))$("destination-select").value="";state.selectedCity=null;state.selectedServiceId=null;$("route-name").textContent="Wybierz miasto";$("route-distance").textContent="— km";$("estimate-time").textContent="—";$("estimate-cost").textContent="—";$("travel-button").disabled=true;$("travel-button").innerHTML='Wyrusz w drogę <span>↗</span>';$("schedule-board").innerHTML="";$("schedule-board").classList.add("hidden");document.querySelectorAll(".city-button").forEach(b=>b.classList.remove("target"));return}
    if(state.trip){notify("Jesteś w trakcie podróży. Najpierw dotrzyj do celu.");return}
    const requested=cityById(id);if(requested&&requested.available===false){notify("Ten kraj będzie dostępny w przyszłym dodatku.");return}if(requested&&!isWithinRange(requested)){notify("To miasto jest poza Twoim obecnym zasięgiem. Rozwijaj doświadczenie — każdy poziom dodaje 100 km.");return}
    if(id===state.city){if($("destination-select"))$("destination-select").value="";state.selectedCity=null;state.selectedServiceId=null;$("schedule-board").innerHTML="";$("schedule-board").classList.add("hidden");$("route-name").textContent="Jesteś już na miejscu";$("route-distance").textContent="0 km";$("travel-button").disabled=true;$("travel-button").innerHTML="Wybierz miasto";$("estimate-time").textContent="—";$("estimate-cost").textContent="—";return}
    state.selectedCity=id;state.selectedServiceId=null;if($("destination-select"))$("destination-select").value=id;const dest=cityById(id),from=cityById(state.city),km=kmBetween(from,dest);
    $("route-name").textContent=from.name+" → "+dest.name;$("route-distance").textContent=km+" km";
    $("travel-button").disabled=false;renderEstimate();
    document.querySelectorAll(".city-button").forEach(b=>b.classList.toggle("target",b.dataset.city===id));
  }
  function nextDeparture(service,now=currentDate()){
    const dayCodes=["sun","mon","tue","wed","thu","fri","sat"];
    for(let offset=0;offset<=7;offset++){
      const candidate=new Date(now);candidate.setDate(candidate.getDate()+offset);
      if(!service.days.includes(dayCodes[candidate.getDay()]))continue;
      const [hh,mm]=service.departure.split(":").map(Number);
      candidate.setHours(hh,mm,0,0);
      if(candidate>now)return candidate;
    }
    return null;
  }
  const durationLabel=(minutes)=>{
    const h=Math.floor(minutes/60),m=minutes%60;
    return h?(m?h+" h "+m+" min":h+" h"):m+" min";
  };
  function renderScheduleBoard(){
    const board=$("schedule-board");if(!board)return;
    if(state.trip||!state.selectedCity||!["bus","train"].includes(state.mode)){board.innerHTML="";board.classList.add("hidden");return}
    board.classList.remove("hidden");
    const list=timetableServices.filter(x=>x.from===state.city&&x.to===state.selectedCity&&x.mode===state.mode)
      .map(x=>({...x,next:nextDeparture(x)})).filter(x=>x.next).sort((a,b)=>a.next-b.next).slice(0,5);
    if(!list.length){board.innerHTML='<div class="schedule-empty">Brak bezpośredniego kursu. Spróbuj innego środka transportu lub zaplanuj przesiadkę.</div>';return}
    board.innerHTML='<div class="schedule-title">NAJBLIŻSZE KURSY · '+(state.mode==="bus"?"AUTOBUS":"POCIĄG")+'</div>'+
      list.map(x=>'<button class="schedule-choice '+(state.selectedServiceId===x.id?"selected":"")+'" data-service-id="'+x.id+'"><span class="schedule-time">'+x.departure+'</span><span class="schedule-details"><b>'+durationLabel(x.durationMinutes)+'</b><small>'+money(x.pricePLN)+' · '+x.distanceKm+' km</small></span><span class="schedule-select">'+(state.selectedServiceId===x.id?"WYBRANO":"WYBIERZ")+'</span></button>').join("");
  }
  function renderEstimate(){
    if(!state.selectedCity)return;
    const km=kmBetween(cityById(state.city),cityById(state.selectedCity));
    if(["bus","train"].includes(state.mode)){
      const services=timetableServices.filter(x=>x.from===state.city&&x.to===state.selectedCity&&x.mode===state.mode)
        .map(x=>({...x,next:nextDeparture(x)})).filter(x=>x.next).sort((a,b)=>a.next-b.next);
      renderScheduleBoard();
      const chosen=services.find(x=>x.id===state.selectedServiceId);
      const preview=chosen||services[0];
      if(!preview){
        $("estimate-time").textContent="Brak kursu";
        $("estimate-cost").textContent="—";
        $("travel-button").disabled=true;
        $("travel-button").innerHTML='Brak bezpośredniego kursu';
        return;
      }
      const wait=Math.max(0,Math.ceil((preview.next-currentDate())/60000));
      $("route-distance").textContent=preview.distanceKm+" km";
      $("estimate-time").textContent=durationLabel(wait)+" oczekiwania + "+durationLabel(preview.durationMinutes)+" jazdy";
      $("estimate-cost").textContent=money(preview.pricePLN);
      $("travel-button").disabled=!chosen||state.cash<preview.pricePLN;
      $("travel-button").innerHTML=chosen?'Kup bilet i czekaj na odjazd <span>↗</span>':'Wybierz kurs z rozkładu';
      return;
    }
    renderScheduleBoard();
    const m=modes[state.mode],hours=km/m.speed,cost=Math.round(km*m.cost);
    $("estimate-time").textContent=hours<1?Math.max(1,Math.round(hours*60))+" min":Math.floor(hours)+" h "+Math.round(hours%1*60)+" min";
    $("estimate-cost").textContent=cost?money(cost):"bez opłat";
    $("travel-button").disabled=state.cash<cost;
    $("travel-button").innerHTML='Wyrusz w drogę <span>↗</span>';
  }
  function renderJournal(){
    const entries=state.journal.slice(0,3);
    $("journal-preview").innerHTML=entries.length?entries.map(e=>`<div class="journal-entry"><div class="entry-date">${dateLabel(new Date(e.date))}</div><div class="entry-body"><strong>${e.title}</strong><p>${e.description}</p><span class="entry-tag">${e.type}</span></div></div>`).join(""):'<p class="muted">Twoja kronika jest jeszcze pusta. Pierwsze wspomnienie czeka za rogiem.</p>';
  }
  function renderInventory(){const box=$("inventory-list");if(!box)return;box.innerHTML=state.inventory.map(item=>{const actions={water:"Wypij",food:"Zjedz",bandage:"Użyj"};return `<div class="inventory-item"><span class="item-name">${item.icon} ${item.name}<small>×${item.qty}</small></span><button class="item-use" data-use-item="${item.id}" ${item.qty<1?"disabled":""}>${actions[item.id]||"Użyj"}</button></div>`}).join("")||`<p class="muted">Plecak jest pusty.</p>`;}
  function renderTrip(){const panel=$("active-trip");if(!panel)return;panel.classList.toggle("hidden",!state.trip);if(!state.trip)return;const t=state.trip,remaining=Math.max(0,t.remainingSeconds),mm=String(Math.floor(remaining/60)).padStart(2,"0"),ss=String(remaining%60).padStart(2,"0");$("trip-route").textContent=t.fromName+" → "+t.toName;$("trip-countdown").textContent=mm+":"+ss;$("trip-progress").style.width=(100*(1-remaining/t.totalSeconds))+"%";$("trip-event").textContent=t.phase==="waiting"?"Czekasz na odjazd o "+t.departureLabel+". Czas do odjazdu płynie.":(t.lastEvent||"Jesteś w podróży. Droga mija spokojnie.");$("trip-mode").textContent=modes[t.mode].label;}
  function renderDestinationSelect(){
    const select=$("destination-select");
    if(!select)return;
    const here=cityById(state.city)||cityById("goleniow");
    if(!here){
      select.innerHTML='<option value="">Brak dostępnych miast</option>';
      return;
    }
    // Zawsze pokazuj miasta w menu. Zasięg jest informacją o postępie,
    // a nie filtrem ukrywającym całą listę na urządzeniach mobilnych.
    const destinations=cities
      .filter(city=>city.country==="PL"&&city.id!==here.id)
      .sort((a,b)=>kmBetween(here,a)-kmBetween(here,b));
    const options=destinations.map(city=>{
      const km=kmBetween(here,city);
      const mode=modes[state.mode]||modes.walk;
      let estimate="";
      if(["bus","train"].includes(state.mode)){
        const service=timetableServices
          .filter(x=>x.from===here.id&&x.to===city.id&&x.mode===state.mode)
          .map(x=>({...x,next:nextDeparture(x)}))
          .filter(x=>x.next)
          .sort((x,y)=>x.next-y.next)[0];
        estimate=service
          ?' · '+durationLabel(service.durationMinutes)+' · '+money(service.pricePLN)
          :' · brak bezpośredniego kursu';
      }else{
        const minutes=Math.max(1,Math.ceil(km/mode.speed*60));
        const cost=Math.round(km*mode.cost);
        estimate=' · '+durationLabel(minutes)+' · '+(cost?money(cost):'bez opłat');
      }
      const reachable=km<=travelRange();
      return '<option value="'+city.id+'">'+city.name+' · '+km+' km'+estimate+(reachable?'':' · dalsza trasa')+'</option>';
    }).join("");
    select.innerHTML='<option value="">Wybierz miasto docelowe… ('+destinations.length+' miast)</option>'+options;
    if(state.selectedCity&&!destinations.some(city=>city.id===state.selectedCity))state.selectedCity=null;
    select.value=state.selectedCity||"";
    const line=$("progression-line");
    if(line)line.textContent='POZIOM '+currentLevel()+' · '+(state.xp||0)+' XP · ZASIĘG AUTOSTOPU '+travelRange()+' KM · NASTĘPNY POZIOM: '+(100-((state.xp||0)%100))+' XP';
  }
  function render(){
    $("game-date").textContent=dateLabel(currentDate());$("game-clock").textContent=timeLabel(currentDate());$("day-count").textContent=Math.max(1,Math.floor((currentDate()-new Date(state.startDate))/86400000)+1);
    $("location-line").textContent="Obecnie: "+cityById(state.city).name+" · "+cityById(state.city).region;
    $("cash-value").textContent=money(state.cash);$("stat-km").textContent=Math.round(state.km).toLocaleString("pl-PL");
    $("stat-cities").textContent=state.visited.length;$("stat-spent").textContent=money(state.spent);
    const pct=Math.round(state.visited.length/cities.length*100);$("discovery-percent").textContent=pct+"%";$("discovery-bar").style.width=pct+"%";
    needsMarkup();renderDestinationSelect();renderCities();renderJournal();renderInventory();renderTrip();$("rest-button").disabled=!!state.trip;$("home-button").disabled=!!state.trip;document.querySelectorAll(".transport-option").forEach(b=>b.disabled=!!state.trip);
    if(state.selectedCity)renderEstimate();else renderScheduleBoard();$("travel-button").disabled=!!state.trip;
  }
  function startGame(load=false){
    if(load){const saved=localStorage.getItem(SAVE_KEY);if(!saved){notify("Nie znaleziono zapisu gry.");return}try{const parsed=JSON.parse(saved);Object.assign(state,parsed);if(!state.currency)state.currency="PLN";if(!state.needs)state.needs={};if(state.xp===undefined)state.xp=0;state.level=currentLevel();if(state.needs.thirst===undefined)state.needs.thirst=85;if(!Array.isArray(state.inventory))state.inventory=[{id:"water",name:"Woda",icon:"💧",qty:2},{id:"food",name:"Kanapki",icon:"🥪",qty:2},{id:"bandage",name:"Apteczka",icon:"🩹",qty:1}];if(state.trip)state.trip.lastTick=Date.now()}catch(e){notify("Zapis jest uszkodzony.");return}}
    else {Object.assign(state,{started:true,currency:state.currency||"PLN",date:"2026-07-01T08:00:00",startDate:"2026-07-01T08:00:00",city:"goleniow",visited:["goleniow"],cash:500,needs:{health:100,hunger:88,thirst:85,energy:92,hygiene:90,morale:90},km:0,spent:0,xp:0,level:1,citiesVisited:1,trips:0,transport:{walk:0,hitchhike:0,bus:0,train:0},journal:[],selectedCity:null,selectedServiceId:null,mode:"walk",trip:null,inventory:[{id:"water",name:"Woda",icon:"💧",qty:2},{id:"food",name:"Kanapki",icon:"🥪",qty:2},{id:"bandage",name:"Apteczka",icon:"🩹",qty:1}]});addJournal("Początek wielkiej drogi","Pierwszy dzień wakacji. Rozpoczynasz podróż w Goleniowie. Przed Tobą cała Polska.","START")}
    state.started=true;$("currency-select").value=state.currency||"PLN";$("welcome-screen").classList.add("hidden");$("subpage-screen").classList.add("hidden");$("game-screen").classList.remove("hidden");$("session-label").textContent="PODRÓŻ W TOKU";render();save(false);
  }
  function save(show=true){if(!state.started){if(show)notify("Najpierw rozpocznij podróż.");return}localStorage.setItem(SAVE_KEY,JSON.stringify(state));if(show)notify("Zapisano postęp podróży.");}
  function finishTravel(){
    const t=state.trip;if(!t)return;
    const to=cityById(t.to);state.city=to.id;state.selectedCity=null;state.selectedServiceId=null;state.km+=t.km;state.transport[t.mode]+=t.km;state.trips++;
    const first=!state.visited.includes(to.id);if(first)state.visited.push(to.id);const earned=addTravelXP(t.km,first);
    addJournal(first?"Pierwsza wizyta: "+to.name:"Kolejny etap podróży: "+to.name,"Docierasz do celu "+modes[t.mode].label+". "+(t.events.join(" ")||"Podróż minęła spokojnie.")+" Dystans: około "+t.km+" km. Koszt: "+t.cost+" zł. Zdobywasz "+earned+" XP.",first?"ODKRYCIE":"PODRÓŻ");
    state.trip=null;render();save(false);notify("Dotarłeś do "+to.name+"!");
  }
  function travel(){
    if(!state.selectedCity||state.trip)return;
    if(!isWithinRange(cityById(state.selectedCity))){notify("Cel jest poza Twoim aktualnym zasięgiem.");return}
    const from=cityById(state.city),to=cityById(state.selectedCity),m=modes[state.mode];let km=kmBetween(from,to);
    let cost=Math.round(km*m.cost),waitMinutes=0,rideMinutes=Math.max(1,Math.ceil(km/m.speed*60)),departureLabel="";
    if(["bus","train"].includes(state.mode)){
      const service=timetableServices.find(x=>x.id===state.selectedServiceId&&x.from===state.city&&x.to===to.id&&x.mode===state.mode);
      const departure=service&&nextDeparture(service);
      if(!service||!departure){notify("Wybierz dostępny kurs z rozkładu.");return}
      waitMinutes=Math.max(0,Math.ceil((departure-currentDate())/60000));
      rideMinutes=service.durationMinutes;cost=service.pricePLN;km=service.distanceKm;departureLabel=service.departure;
    }
    if(state.cash<cost){notify("Masz za mało gotówki na ten przejazd.");return}
    let totalSeconds=waitMinutes+rideMinutes;
    if(state.mode==="hitchhike"){const roll=Math.random();if(roll<.2)totalSeconds+=60+Math.floor(Math.random()*120);else if(roll<.35)totalSeconds+=Math.ceil(rideMinutes*.35);}
    totalSeconds=Math.max(1,totalSeconds);
    state.cash-=cost;state.spent+=cost;
    state.trip={from:state.city,to:to.id,fromName:from.name,toName:to.name,mode:state.mode,km,cost,totalSeconds,remainingSeconds:totalSeconds,elapsedSeconds:0,waitSeconds:waitMinutes,rideSeconds:rideMinutes,phase:waitMinutes>0?"waiting":"riding",departureLabel,lastEvent:"",events:[],eventCheck:20+Math.floor(Math.random()*16)};
    $("travel-button").disabled=true;render();save(false);
    notify(waitMinutes>0?"Kupiono bilet. Czekasz na odjazd.":"Wyruszasz w drogę. Bezpiecznej podróży!");
  }
  function tickTrip(){
    const t=state.trip;if(!t)return;
    t.remainingSeconds--;t.elapsedSeconds++;if(t.phase==="waiting"&&t.elapsedSeconds>=t.waitSeconds)t.phase="riding";advance(1/60);
    if(t.elapsedSeconds>=t.eventCheck&&t.remainingSeconds>0){
      t.eventCheck+=20+Math.floor(Math.random()*21);
      if(events.length&&Math.random()<.38){
        const ev=events[Math.floor(Math.random()*events.length)];
        state.needs[ev.stat]=clamp(state.needs[ev.stat]+ev.change);
        t.lastEvent=ev.text;t.events.push(ev.text);
        if(ev.item==="water"||ev.item==="food"){const item=state.inventory.find(x=>x.id===ev.item);if(item)item.qty+=1;}
        if(ev.cash)state.cash=Math.max(0,state.cash+ev.cash);
      }
    }
    if(t.remainingSeconds<=0){t.remainingSeconds=0;renderTrip();finishTravel();return}
    render();if(t.elapsedSeconds%5===0)save(false);
  }
  function useItem(id){
    const item=state.inventory.find(x=>x.id===id);if(!item||item.qty<1){notify("Nie masz tego przedmiotu.");return}
    const effects={water:{stats:{thirst:35},message:"Wypijasz wodę. Od razu czujesz się lepiej."},food:{stats:{hunger:32,energy:5},message:"Jesz kanapkę. Głód odpuszcza i wracają siły."},bandage:{stats:{health:30},message:"Opatrujesz rany i odzyskujesz część zdrowia."}};
    const effect=effects[id];if(!effect){notify("Tego przedmiotu nie można jeszcze użyć.");return}
    const useful=Object.entries(effect.stats).some(([stat,amount])=>state.needs[stat]<100&&amount>0);if(!useful){notify("Nie potrzebujesz teraz tego przedmiotu.");return}
    Object.entries(effect.stats).forEach(([stat,amount])=>state.needs[stat]=clamp(state.needs[stat]+amount));item.qty--;
    addJournal("Użyto przedmiotu: "+item.name,effect.message,"EKWIPUNEK");render();save(false);notify(effect.message);
  }
  function rest(){if(state.trip){notify("Nie możesz odpoczywać podczas przejazdu.");return}advance(8);state.needs.energy=clamp(state.needs.energy+55);state.needs.hunger=clamp(state.needs.hunger-8);state.needs.morale=clamp(state.needs.morale+8);addJournal("Chwila odpoczynku","Osiem godzin odpoczynku pozwoliło odzyskać część sił.","PRZETRWANIE");render();save(false);notify("Odpocząłeś. Pamiętaj o jedzeniu!")}
  function goHome(){if(state.trip){notify("Najpierw dokończ aktualną podróż.");return}if(state.city==="szczecin"){notify("Jesteś już w domu rodzinnym.");return}const from=cityById(state.city),home=cityById("szczecin"),km=kmBetween(from,home);state.km+=km;state.transport.walk+=km;advance(km/4.5);state.city="szczecin";if(!state.visited.includes("szczecin"))state.visited.push("szczecin");state.needs={health:100,hunger:100,energy:100,hygiene:100,morale:100};addJournal("Powrót do domu","Po "+km+" km wracasz pieszo do Szczecina. W domu rodzinnym odzyskujesz pełnię sił.","POWRÓT");render();save(false);notify("Dom rodzinny. Wszystkie potrzeby zostały odnowione.")}
  function openTab(tab){
    $("game-screen").classList.add("hidden");$("subpage-screen").classList.remove("hidden");
    const isJournal=tab==="journal";$("subpage-title").textContent=isJournal?"Dziennik podróży":"Statystyki wyprawy";$("subpage-desc").textContent=isJournal?"Każde spotkanie, każdy kilometr i każda mała historia.":"Liczby, które składają się na Twoją drogę.";
    if(isJournal){$("subpage-content").innerHTML=state.journal.length?state.journal.map(e=>`<div class="full-entry"><time>${dateLabel(new Date(e.date))}<br>${cityById(state.city)?.name||""}</time><div><h3>${e.title}</h3><p>${e.description}</p><span class="entry-tag">${e.type}</span></div></div>`).join(""):'<p class="muted">Dziennik czeka na pierwsze wspomnienia.</p>'}
    else {$("subpage-content").innerHTML=`<div class="stats-detail"><article><strong>${Math.round(state.km)} km</strong><span>ŁĄCZNY DYSTANS</span></article><article><strong>${state.visited.length}/${cities.length}</strong><span>ODWIEDZONE MIASTA</span></article><article><strong>${state.trips}</strong><span>LICZBA ODCINKÓW</span></article><article><strong>${Math.round(state.transport.walk)} km</strong><span>PIESZO</span></article><article><strong>${Math.round(state.transport.hitchhike)} km</strong><span>AUTOSTOPEM</span></article><article><strong>${Math.round(state.transport.bus)} km</strong><span>AUTOBUSEM</span></article><article><strong>${Math.round(state.transport.train)} km</strong><span>POCIĄGIEM</span></article><article><strong>${money(state.spent)}</strong><span>WYDATKI</span></article><article><strong>${money(state.cash)}</strong><span>POZOSTAŁA GOTÓWKA</span></article></div>`}
  }
  async function init(){
    try{
      const [manifestResponse,eventsResponse,timetableResponse]=await Promise.all([fetch("data/world/countries.json"),fetch("data/events.json"),fetch("data/countries/pl/timetables.json")]);
      if(!manifestResponse.ok||!eventsResponse.ok||!timetableResponse.ok)throw Error("Nie udało się pobrać indeksu krajów, zdarzeń lub rozkładu jazdy");
      const manifest=await manifestResponse.json();events=await eventsResponse.json();timetableServices=(await timetableResponse.json()).services;
      const countryResponses=await Promise.all(manifest.countries.map(country=>fetch("data/"+country.dataPath+"/cities.json").then(response=>{if(!response.ok)throw Error("Nie udało się pobrać bazy: "+country.name);return response.json().then(rows=>rows.map(city=>({...city,country:country.code,countryName:country.name,available:country.available!==false,package:country.package})));})));
      cities=countryResponses.flat();
    }
    catch(err){console.error(err);$("welcome-screen").innerHTML='<div class="welcome-copy"><h1>Nie udało się<br>załadować danych.</h1><p>Odśwież stronę, aby spróbować ponownie.</p></div>';return}

    $("new-game").addEventListener("click",()=>startGame(false));$("continue-game").addEventListener("click",()=>startGame(true));
    $("save-button").addEventListener("click",()=>save(true));$("currency-select").value=state.currency||"PLN";$("currency-select").addEventListener("change",e=>{state.currency=e.target.value;if(state.started){render();save(false)}});$("schedule-board").addEventListener("click",e=>{const btn=e.target.closest("[data-service-id]");if(btn){state.selectedServiceId=btn.dataset.serviceId;renderEstimate();}});$("inventory-list").addEventListener("click",e=>{const btn=e.target.closest("[data-use-item]");if(btn)useItem(btn.dataset.useItem)});$("rest-button").addEventListener("click",rest);$("home-button").addEventListener("click",goHome);$("travel-button").addEventListener("click",travel);$("destination-select").addEventListener("change",e=>selectCity(e.target.value));
    $("back-to-game").addEventListener("click",()=>{$("subpage-screen").classList.add("hidden");$("game-screen").classList.remove("hidden")});
    document.querySelectorAll(".transport-option").forEach(btn=>btn.addEventListener("click",()=>{state.mode=btn.dataset.mode;state.selectedServiceId=null;document.querySelectorAll(".transport-option").forEach(b=>b.classList.toggle("selected",b===btn));renderEstimate()}));
    document.querySelectorAll("[data-tab]").forEach(btn=>btn.addEventListener("click",()=>openTab(btn.dataset.tab)));
    let idleTicks=0;setInterval(()=>{if(state.started&&$("welcome-screen").classList.contains("hidden")){if(state.trip)tickTrip();else{advance(1/60);render();}idleTicks++;if(idleTicks%60===0)save(false)}},1000);
    if(localStorage.getItem(SAVE_KEY))$("continue-game").classList.remove("hidden");else $("continue-game").classList.add("hidden");
  }
  init();
})();