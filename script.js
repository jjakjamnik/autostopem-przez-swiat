(() => {
"use strict";
const $=id=>document.getElementById(id);
function finishLoadingScreen(error){const screen=$("loading-screen");if(!screen)return;const fill=$("loading-progress-fill"),percent=$("loading-percent"),status=$("loading-status");if(error){if(status)status.textContent="NIE UDAŁO SIĘ WCZYTAĆ ŚWIATA";if(percent)percent.textContent="!";return;}if(fill)fill.style.width="100%";if(percent)percent.textContent="100%";if(status)status.textContent="ŚWIAT GOTOWY · MIŁEJ DROGI";screen.classList.add("loading-done");setTimeout(()=>screen.remove(),650)}
let loadingProgress=0;const loadingPulse=setInterval(()=>{loadingProgress=Math.min(92,loadingProgress+Math.random()*7+2);const fill=$("loading-progress-fill"),percent=$("loading-percent");if(fill)fill.style.width=loadingProgress+"%";if(percent)percent.textContent=Math.floor(loadingProgress)+"%";},180);

Promise.all([
 fetch("data/world-index.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("Indeks świata: HTTP "+r.status);return r.json()}),
 fetch("data/items.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("Katalog produktów: HTTP "+r.status);return r.json()}),
 fetch("data/countries/pl/timetables/bus.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("Rozkład autobusów: HTTP "+r.status);return r.json()}),
 fetch("data/countries/pl/timetables/rail.json",{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("Rozkład pociągów: HTTP "+r.status);return r.json()})
]).then(async([worldIndex,itemCatalog,busTimetable,railTimetable])=>{
 const timetableRoutes={bus:busTimetable.routes||[],train:railTimetable.routes||[]};
 const defaultCountry=worldIndex.defaultCountry||"pl";
 const defaultRegion=worldIndex.countries.find(c=>c.id===defaultCountry)?.regions.find(r=>r.id===worldIndex.defaultRegion);
 if(!defaultRegion?.dataPath)throw new Error("Brak domyślnej bazy regionu");
 const activeRegions=worldIndex.countries.flatMap(country=>country.regions||[]).filter(region=>region.dataPath);
 const regionPayloads=await Promise.all(activeRegions.map(async region=>{
  const [cityData,villageData,facilityData]=await Promise.all([
   fetch(region.dataPath,{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("Baza miast: HTTP "+r.status+" ("+region.dataPath+")");return r.json()}),
   region.villagesPath?fetch(region.villagesPath,{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("Baza wsi: HTTP "+r.status+" ("+region.villagesPath+")");return r.json()}):Promise.resolve([]),
   region.facilitiesPath?fetch(region.facilitiesPath,{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("Baza infrastruktury: HTTP "+r.status+" ("+region.facilitiesPath+")");return r.json()}):Promise.resolve([])
  ]);
  return {region,cityData,villageData,facilityData};
 }));
 const cities=Object.fromEntries(regionPayloads.flatMap(({region,cityData,villageData,facilityData})=>{
  const featureMap=Object.fromEntries(facilityData.map(item=>[item.settlementId||item.cityId||item.villageId,item.features||[]]));
  return [...cityData,...villageData].map(city=>[city.id,{...city,regionId:region.id,regionName:region.name.replace(/^Woj\. /,""),features:featureMap[city.id]||city.features||[]}]);
 }));
 const longDistanceRailHubs=new Set(["goleniow","szczecin","poznan","warszawa","gdansk","wroclaw","krakow","katowice","lublin","bialystok","olsztyn","lodz","torun","bydgoszcz","rzeszow","zielona-gora","gorzow-wielkopolski","opole","kielce"]);
 Object.values(cities).forEach(city=>{if(longDistanceRailHubs.has(city.id)&&!city.features.includes("rail_station"))city.features.push("rail_station")});
 let loadedRegions=new Set(activeRegions.map(region=>region.id));
const RACE_MODE=new URLSearchParams(location.search).get("race")==="1";
if(RACE_MODE)document.body.classList.add("race-mode");
const RACE_STORAGE_SUFFIX=RACE_MODE?"_race_runtime":"";
const LEGACY_SAVE_KEY="autostopemPrzezSwiat_save_v1"+RACE_STORAGE_SUFFIX;
const APP_PLATFORM=location.pathname.split("/").includes("mobile")?"mobile":"pc";
const SLOTS_KEY="autostopemPrzezSwiat_slots_v1_"+APP_PLATFORM+RACE_STORAGE_SUFFIX;
const BAG_STORAGE_KEY="autostopem_bag_v1_"+APP_PLATFORM+RACE_STORAGE_SUFFIX;
let activeSaveSlot=0,slotModalAction="continue";
function readSaveSlots(){let slots=null;try{const parsed=JSON.parse(localStorage.getItem(SLOTS_KEY)||"null");if(Array.isArray(parsed))slots=parsed}catch{}if(!slots){slots=[null,null,null];try{const legacy=JSON.parse(localStorage.getItem(LEGACY_SAVE_KEY)||"null");if(legacy&&legacy.city)slots[0]={data:legacy,mode:"normal",updatedAt:legacy.savedAt||new Date().toISOString()}}catch{}try{localStorage.setItem(SLOTS_KEY,JSON.stringify(slots))}catch(error){console.warn("Nie udało się przygotować slotów",error)}}return Array.from({length:3},(_,i)=>slots[i]||null)}
let saveSlots=readSaveSlots();
const ITEM_CATALOG=itemCatalog;let shopCategory="all",activeShopType="starter";
const state={city:null,goalCity:null,hasPhone:false,date:new Date("2026-07-01T08:00:00"),cash:100,bag:{version:1,slots:Array(10).fill(null),worn:{}},journal:[],needs:{health:100,energy:100,hunger:100,thirst:100,hygiene:100,morale:100},xp:0,level:1,xpNext:80,trip:null,pendingBusTicket:null,travelSteps:[],travelHistory:[],discovered:new Set(),visited:new Set(),hitchhikeWaitingHours:0,hitchhike:{active:false,searching:false,waitedHours:0,nextAt:0,offer:null},activity:null,sleep:null,gameOver:false};
const WORK_ACTIVITIES=[
 {id:"bottles",icon:"♻️",name:"Zbieranie i oddawanie butelek",description:"Obejdź okolicę i zanieś zebrane butelki do punktu skupu.",hours:.5,min:2,max:8,energy:1.2},
 {id:"flyers",icon:"📄",name:"Rozdawanie ulotek",description:"Pomóż lokalnemu punktowi dotrzeć do mieszkańców.",hours:2,min:18,max:30,energy:2.1},
 {id:"carrying",icon:"📦",name:"Pomoc przy rozładunku",description:"Przenieś dostawę i uporządkuj towar.",hours:1.5,min:20,max:34,energy:3},
 {id:"cleaning",icon:"🧹",name:"Drobne prace porządkowe",description:"Pomóż posprzątać podwórko lub teren wokół budynku.",hours:2,min:22,max:38,energy:2.6},
 {id:"bubbles",icon:"🫧",name:"Puszczanie baniek na rynku",description:"Zabawiaj przechodniów. Zarobek zależy od hojności ludzi.",hours:1,min:5,max:22,energy:1}
];
const facilitySymbols={grocery_store:["🛒","Sklep spożywczy"],supermarket:["🏬","Market"],electronics_store:["📱","Sklep elektroniczny"],pharmacy:["💊","Apteka"],bar:["🍺","Bar"],restaurant:["🍽️","Restauracja"],hotel:["🏨","Hotel"],motel:["🛏️","Motel"],hostel:["🛌","Hostel"],airport:["✈","Lotnisko"],ferry_terminal:["⛴","Terminal promowy pasażerski"],rail_station:["🚆","Dworzec kolejowy"],bus_station:["🚌","Dworzec autobusowy"],bus_stop:["🚏","Przystanek autobusowy"],hospital:["✚","Szpital"],clinic:["⚕","Przychodnia"],university:["🎓","Uniwersytet"],national_park:["🌲","Park narodowy"]};
const SHOP_ITEM_ACCESS=Object.fromEntries(["grocery_store","supermarket","electronics_store","restaurant","bar","pharmacy"].map(type=>[type,ITEM_CATALOG.filter(item=>(item.shopTypes||[]).includes(type)).map(item=>item.id)]));
const SHOP_NAMES={starter:"Sklep startowy",grocery_store:"Sklep spożywczy",supermarket:"Market",electronics_store:"Sklep elektroniczny",restaurant:"Restauracja",bar:"Bar",pharmacy:"Apteka"};
const PROFILE_KEY="autostopem_profile_v1"+RACE_STORAGE_SUFFIX;
const avatarPalettes={
 skin:[["Jasna","#f3d2b1"],["Brzoskwiniowa","#e8b18a"],["Złocista","#d99a62"],["Oliwkowa","#b98255"],["Karmelowa","#a96f48"],["Brązowa","#865638"],["Ciemnobrązowa","#613d2d"],["Porcelanowa","#f5dfcf"],["Różowa","#e9b5a8"],["Piaskowa","#c9946b"],["Miodowa","#c98745"],["Głęboka","#75452f"]],
 hair:[["Czarny","#211b18"],["Grafitowy","#454343"],["Ciemny brąz","#46352b"],["Kasztanowy","#70452e"],["Rudy","#b65e32"],["Miedziany","#d17b43"],["Blond","#d9b45f"],["Jasny blond","#ead18b"],["Popielaty","#aaa69a"],["Biały","#e8e4d7"],["Granatowy","#344b70"],["Różowy","#bd718e"]],
 shirt:[["Niebieski","#3f9fdb"],["Granatowy","#294c86"],["Czerwony","#c94d45"],["Bordowy","#873c4c"],["Zielony","#548b58"],["Oliwkowy","#85864b"],["Żółty","#d6b34e"],["Pomarańczowy","#d47c3d"],["Fioletowy","#8464a6"],["Turkusowy","#4caaa0"],["Biały","#e7e2d5"],["Czarny","#343a38"]],
 pants:[["Granatowy","#283d70"],["Niebieski","#416a9b"],["Czarny","#292d2b"],["Grafitowy","#555b59"],["Szary","#888b83"],["Brązowy","#76533d"],["Beżowy","#b7a17b"],["Zielony","#4e6847"],["Oliwkowy","#777b43"],["Bordowy","#743f4b"],["Fioletowy","#62517e"],["Jasny jeans","#7297b5"]]
};
let profile={name:"Podróżnik",skin:"#e8b18a",hair:"#46352b",shirt:"#3f9fdb",pants:"#283d70"};
try{const stored=JSON.parse(localStorage.getItem(PROFILE_KEY)||"null");if(stored)profile={...profile,...stored}}catch{}
function saveProfile(){try{localStorage.setItem(PROFILE_KEY,JSON.stringify(profile))}catch(error){console.warn("Nie udało się zapisać profilu",error)}}
function avatarStyle(){return "--skin:"+profile.skin+";--hair:"+profile.hair+";--shirt:"+profile.shirt+";--pants:"+profile.pants}
function avatarTooltipHtml(){const name=escapeHtml(profile.name||"Podróżnik");const trip=state.trip?escapeHtml(cities[state.trip.from]?.name||"")+' → '+escapeHtml(cities[state.trip.id]?.name||""):"W "+escapeHtml(cities[state.city]?.name||"nieznanej lokalizacji");return '<div class="player-avatar-tooltip"><b>'+name+'</b><span>'+trip+'</span></div>'}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]))}
function refreshAvatarMarkers(){Object.values(playerLayers).forEach(marker=>{marker.setIcon(makePlayerIcon());marker.setTooltipContent(avatarTooltipHtml())})}
function applyAvatarPreview(){const preview=$("avatar-preview"),name=$("profile-name");if(preview){preview.querySelector(".player-avatar").setAttribute("style",avatarStyle())}const label=$("avatar-preview-name");if(label)label.textContent=profile.name||"Podróżnik";if(name&&name.value!==profile.name)name.value=profile.name;refreshAvatarMarkers()}
function initProfileEditor(){
 const name=$("profile-name");
 name.value=profile.name;
 const ids={skin:"avatar-skin",hair:"avatar-hair",shirt:"avatar-shirt",pants:"avatar-pants"};
 Object.entries(ids).forEach(([key,id])=>{const select=$(id);select.innerHTML="";avatarPalettes[key].forEach(([label,color])=>{const option=document.createElement("option");option.value=color;option.textContent=label;select.appendChild(option)});select.value=profile[key];select.addEventListener("change",()=>{profile[key]=select.value;saveProfile();applyAvatarPreview()})});
 name.addEventListener("input",()=>{profile.name=name.value.trim().slice(0,24)||"Podróżnik";saveProfile();applyAvatarPreview()});
 applyAvatarPreview();
}

function saveGame(silent=false){try{persistBag();const payload={city:state.city,date:state.date.toISOString(),cash:state.cash,needs:state.needs,xp:state.xp,level:state.level,xpNext:state.xpNext,discovered:[...state.discovered],visited:[...state.visited],trip:state.trip?{...state.trip,elapsed:Date.now()-state.trip.start,start:undefined}:null,hasPhone:state.hasPhone,pendingBusTicket:state.pendingBusTicket,activity:state.activity,travelSteps:state.travelSteps,travelHistory:state.travelHistory,bag:state.bag,journal:state.journal,hitchhikeWaitingHours:state.hitchhikeWaitingHours,hitchhike:state.hitchhike,sleep:state.sleep?{...state.sleep}:null,gameOver:state.gameOver,goalCity:state.goalCity||null,savedAt:new Date().toISOString()};saveSlots[activeSaveSlot]={data:payload,mode:saveSlots[activeSaveSlot]?.mode||"normal",updatedAt:payload.savedAt};localStorage.setItem(SLOTS_KEY,JSON.stringify(saveSlots));updateSaveMenu();if(!silent)toast("Gra została zapisana w slocie "+(activeSaveSlot+1)+".");return true}catch(e){console.warn("Nie udało się zapisać gry",e);if(!silent)toast("Nie udało się zapisać gry w tej przeglądarce.");return false}}
function loadGame(slotIndex=activeSaveSlot){try{const slot=saveSlots[slotIndex],p=slot&&slot.data;if(!p||!cities[p.city])return false;activeSaveSlot=slotIndex;state.city=p.city;state.goalCity=p.goalCity&&cities[p.goalCity]?p.goalCity:null;state.date=new Date(p.date);state.cash=Number(p.cash)||0;state.needs={...state.needs,...p.needs};Object.keys(state.needs).forEach(key=>{state.needs[key]=Math.max(0,Math.min(100,Number(state.needs[key])||0))});recalculateHealth();state.hitchhikeWaitingHours=Number(p.hitchhikeWaitingHours)||0;state.hitchhike=p.hitchhike?{active:!!p.hitchhike.active,searching:false,waitedHours:Number(p.hitchhike.waitedHours)||0,nextAt:Number(p.hitchhike.nextAt)||0,offer:p.hitchhike.offer||null,totalWaitedHours:Number(p.hitchhike.totalWaitedHours)||Number(p.hitchhike.waitedHours)||0,offerTimeLeftHours:Number.isFinite(Number(p.hitchhike.offerTimeLeftHours))?Number(p.hitchhike.offerTimeLeftHours):(p.hitchhike.offer?1/6:0)}:{active:false,searching:false,waitedHours:0,nextAt:0,offer:null};state.gameOver=!!p.gameOver;state.xp=Math.round((Number(p.xp)||0)*10)/10;state.level=Number(p.level)||1;state.xpNext=xpRequiredForNextLevel(state.level);while(state.xp>=state.xpNext){state.xp=Math.round((state.xp-state.xpNext)*10)/10;state.level++;state.xpNext=xpRequiredForNextLevel(state.level)}state.discovered=new Set(p.discovered||[p.city]);state.visited=new Set(p.visited||[p.city]);state.trip=p.trip?{...p.trip,start:Date.now()-(Number(p.trip.elapsed)||0)}:null;state.pendingBusTicket=p.pendingBusTicket||null;state.activity=p.activity&&Number(p.activity.remainingHours)>0?p.activity:null;state.sleep=p.sleep&&Number(p.sleep.durationHours)>0?{durationHours:Number(p.sleep.durationHours),elapsedHours:Math.max(0,Number(p.sleep.elapsedHours)||0),targetEnergyGain:Number(p.sleep.targetEnergyGain)||0}:null;if(state.trip||state.activity||state.hitchhike?.active||state.hitchhike?.offer)state.sleep=null;state.hasPhone=!!p.hasPhone||!!(state.pendingBusTicket&&!state.pendingBusTicket.mode);state.travelSteps=Array.isArray(p.travelSteps)?p.travelSteps:[];state.travelHistory=Array.isArray(p.travelHistory)?p.travelHistory:[];state.bag=normalizeBag(p.bag||legacyBagImport(p.inventory,p.equipment));persistBag();state.journal=Array.isArray(p.journal)?p.journal.filter(x=>/^Kupiono bilet/i.test(String(x.title))):[];renderBag();renderJournal();renderWorkActivities();refreshMapMarkers();return true}catch(e){console.warn("Zapis jest uszkodzony",e);return false}}
function updateSaveMenu(){const occupied=saveSlots.filter(slot=>slot&&slot.data).length;$("continue-game").disabled=occupied===0;$("continue-caption").textContent=occupied?occupied+" / 3 zapisane wyprawy":"Brak zapisanego postępu";}
loadGame(0);
function populateDestinationSelector(){
 const destination=$("travel-destination"),selected=destination.value;
 destination.innerHTML='<option value="">Wybierz miejscowość…</option>';
 Object.values(cities).filter(city=>state.discovered.has(city.id)).sort((a,b)=>a.name.localeCompare(b.name,"pl")).forEach(city=>{
  const option=document.createElement("option");option.value=city.id;option.textContent=city.name+((city.type==="village_center"||city.type==="small_village")?" · wieś":" · miasto")+featureLabels(city);destination.appendChild(option);
 });
 if(cities[selected])destination.value=selected;
}
function fillStartCities(regionId){
 const start=$("start-city-select");
 const options=Object.values(cities).filter(city=>city.regionId===regionId).sort((a,b)=>a.name.localeCompare(b.name,"pl"));
 start.innerHTML="";
 if(!options.length){start.disabled=true;start.innerHTML='<option value="">Baza miast tego regionu jest w przygotowaniu</option>';syncStartGoalChoices();return}
 start.disabled=false;start.innerHTML='<option value="" selected disabled>— wybierz miejscowość —</option>';
 options.forEach(city=>{const option=document.createElement("option");option.value=city.id;option.textContent=city.name+((city.type==="village_center"||city.type==="small_village")?" · wieś":" · miasto");start.appendChild(option)});
 syncStartGoalChoices();
}
function populateGoalCities(){
 const goal=$("goal-city-select");if(!goal)return;
 const options=Object.values(cities).sort((a,b)=>a.name.localeCompare(b.name,"pl")||(a.regionName||"").localeCompare(b.regionName||"","pl"));
 goal.innerHTML='<option value="" selected disabled>— wybierz miejscowość docelową —</option>';
 options.forEach(city=>{const option=document.createElement("option");option.value=city.id;const kind=(city.type==="village_center"||city.type==="small_village")?"wieś":"miasto";option.textContent=city.name+" · "+(city.regionName||city.regionId||"Polska")+" · "+kind;goal.appendChild(option)});
 syncStartGoalChoices();
}
function syncStartGoalChoices(){
 const start=$("start-city-select"),goal=$("goal-city-select");if(!start||!goal)return;
 const startId=start.value,goalId=goal.value;
 [...goal.options].forEach(option=>{if(option.value)option.disabled=option.value===startId});
 if(goalId&&goalId===startId)goal.value="";
 [...start.options].forEach(option=>{if(option.value)option.disabled=option.value===goal.value});
}
async function loadStartRegion(){
 const country=worldIndex.countries.find(item=>item.id===$("start-country-select").value);
 const region=country?.regions.find(item=>item.id===$("start-region-select").value);
 const start=$("start-city-select");
 if(!region){start.disabled=true;start.innerHTML='<option value="">Wybierz region</option>';return}
 if(!region.dataPath){start.disabled=true;start.innerHTML='<option value="">Baza miast tego regionu jest w przygotowaniu</option>';return}
 if(!loadedRegions.has(region.id)){
  start.disabled=true;start.innerHTML='<option value="">Wczytywanie miast…</option>';
  try{
   const [list,villages,facilities]=await Promise.all([
    fetch(region.dataPath).then(r=>{if(!r.ok)throw new Error("cities");return r.json()}),
    region.villagesPath?fetch(region.villagesPath).then(r=>{if(!r.ok)throw new Error("villages");return r.json()}):Promise.resolve([]),
    region.facilitiesPath?fetch(region.facilitiesPath).then(r=>r.ok?r.json():[]):Promise.resolve([])
   ]);
   const featureLookup=Object.fromEntries(facilities.map(item=>[item.settlementId||item.cityId||item.villageId,item.features||[]]));
   [...list,...villages].forEach(city=>{cities[city.id]={...city,regionId:region.id,features:featureLookup[city.id]||city.features||[]}});
   loadedRegions.add(region.id);registerCityMarkers();populateDestinationSelector();
  }catch(error){console.error(error);start.innerHTML='<option value="">Nie udało się wczytać miast</option>';return}
 }
 fillStartCities(region.id);
}
function populateCountryAndRegionSelectors(){
 const countrySelect=$("start-country-select"),regionSelect=$("start-region-select");
 countrySelect.innerHTML="";
 worldIndex.countries.forEach(country=>{const option=document.createElement("option");option.value=country.id;option.textContent=country.name;countrySelect.appendChild(option)});
 countrySelect.value=worldIndex.defaultCountry||"pl";
 function updateRegions(){
  const country=worldIndex.countries.find(item=>item.id===countrySelect.value);
  const regionLabel=regionSelect.closest("label");
  if(regionLabel&&regionLabel.firstChild)regionLabel.firstChild.textContent=(country?.administrativeLabel||"Region").toUpperCase();
  regionSelect.innerHTML="";
  (country?.regions||[]).forEach(region=>{const option=document.createElement("option");option.value=region.id;option.textContent=region.name;regionSelect.appendChild(option)});
  const preferred=country?.regions.find(region=>region.id===worldIndex.defaultRegion&&region.dataPath);
  if(preferred)regionSelect.value=preferred.id;
  loadStartRegion();
 }
 countrySelect.addEventListener("change",updateRegions);
 regionSelect.addEventListener("change",loadStartRegion);
 updateRegions();
}
populateGoalCities();
populateCountryAndRegionSelectors();
$("start-city-select").addEventListener("change",syncStartGoalChoices);
$("goal-city-select")?.addEventListener("change",syncStartGoalChoices);
populateDestinationSelector();
const speeds={walk:4.5,hitchhike:48,bus:58,train:105,plane:650,ferry:32,ship:24};
const fares={walk:0,hitchhike:0,bus:.42,train:.72,plane:1.15,ferry:.7,ship:.5};
const modeNames={walk:"pieszo",hitchhike:"autostopem",bus:"autobusem",train:"pociągiem",plane:"samolotem",ferry:"promem",ship:"statkiem"};
// Jawna sieć połączeń: środek transportu istnieje tylko na wskazanym odcinku.
// W przyszłości zastąpi ją pełna baza rozkładów i przesiadek.
const transportLinks={
 "goleniow|szczecin":["bus","train"],
 "gorzow-wielkopolski|kostrzyn-nad-odra":["bus","train"],
 "gorzow-wielkopolski|miedzyrzecz":["bus","train"],
 "gorzow-wielkopolski|strzelce-krajenskie":["bus","train"],
 "gorzow-wielkopolski|skwierzyna":["bus","train"],
 "gorzow-wielkopolski|witnica":["bus","train"],
 "miedzyrzecz|swiebodzin":["bus","train"],
 "miedzyrzecz|skwierzyna":["bus"],
 "miedzyrzecz|sulechow":["bus"],
 "sulechow|swiebodzin":["bus","train"],
 "swiebodzin|zielona-gora":["bus","train"],
 "sulechow|zielona-gora":["bus","train"],
 "nowa-sol|zielona-gora":["bus","train"],
 "zary|zielona-gora":["bus","train"],
 "krosno-odrzanskie|zielona-gora":["bus"],
 "nowogrod-bobrzanski|zielona-gora":["bus"],
 "nowa-sol|zagan":["bus","train"],
 "zagan|zary":["bus","train"],
 "szprotawa|zagan":["bus"],
 "lubsko|zary":["bus"],
 "jasien|zary":["bus"],
 "rzepin|slubice":["bus","train"],
 "rzepin|swiebodzin":["bus","train"],
 "krosno-odrzanskie|slubice":["bus"],
 "gubin|krosno-odrzanskie":["bus"],
 "nowa-sol|wschowa":["bus"],
 "slawa|wschowa":["bus"],
 "dobiegniew|drezdenko":["bus","train"],
 "dobiegniew|strzelce-krajenskie":["bus","train"],
 "gorzow-wielkopolski|szczecin":["bus","train"],
 "kostrzyn-nad-odra|szczecin":["bus","train"],
 "goleniow|nowogard":["bus","train"],
 "goleniow|stargard":["train"],
 "goleniow|koszalin":["train","bus"],
 "goleniow|swinoujscie":["bus","train"],
 // Docelowe przykłady połączeń międzynarodowych (aktywne po dodaniu tych miast do bazy):
 "berlin|warszawa":["plane","train","bus"],
 "poznan|warszawa":["train","bus"],
 "swinoujscie|ystad":["ferry"], 
 "szczecin|poznan":["bus","train"],"szczecin|gdansk":["train"],"szczecin|wroclaw":["train"],
 "poznan|gdansk":["train"],"poznan|wroclaw":["train"],"poznan|krakow":["train"],
 "warszawa|gdansk":["train"],"warszawa|krakow":["train"],"warszawa|lublin":["train"],"warszawa|bialystok":["train"],"warszawa|olsztyn":["train"],"warszawa|lodz":["train"],"warszawa|katowice":["train"],"warszawa|rzeszow":["train"],
 "wroclaw|krakow":["train"],"wroclaw|katowice":["train"],"gdansk|olsztyn":["train"],"gdansk|bydgoszcz":["train"],"katowice|krakow":["train"],"katowice|rzeszow":["train"],"krakow|rzeszow":["train"],"torun|poznan":["train"],"bydgoszcz|poznan":["train"],
};
let maps={},tileLayers={},cityLayers={},discoveryLayers={},routeLayers={},completedRouteLayers={},routeCache={},playerLayers={},activeRoute=null,routePending=false;
const hitchhikeOfferLayers={};let activeHitchhikeOfferKey=null;
let showFullRoute=localStorage.getItem("autostopem_show_full_route")==="true";
initProfileEditor();
const km=(a,b)=>{const R=6371,p=Math.PI/180,d1=(b.lat-a.lat)*p,d2=(b.lon-a.lon)*p,x=Math.sin(d1/2)**2+Math.cos(a.lat*p)*Math.cos(b.lat*p)*Math.sin(d2/2)**2;return R*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x))*1.22};
const fmtDate=d=>d.toLocaleDateString("pl-PL",{weekday:"long",day:"2-digit",month:"2-digit",year:"numeric"})+" · "+d.toLocaleTimeString("pl-PL",{hour:"2-digit",minute:"2-digit"});
function toast(m){const t=$("toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2400)}
function recalculateHealth(){const parts=["energy","hunger","thirst","hygiene","morale"];state.needs.health=parts.reduce((sum,key)=>sum+Math.max(0,Math.min(100,Number(state.needs[key])||0)),0)/parts.length;return state.needs.health}
function renderCityFacilities(items){
 if(!items.length)return '<span class="facility-empty">Brak zarejestrowanych obiektów w tej miejscowości.</span>';
 const groups=[
  {id:"supplies",title:"ZAOPATRZENIE",description:"Jedzenie, napoje i codzienne zakupy",types:["grocery_store","supermarket"]},
  {id:"food",title:"JEDZENIE I NAPOJE",description:"Gotowe posiłki i coś do picia na miejscu",types:["restaurant","bar"]},
  {id:"health",title:"ZDROWIE I PIERWSZA POMOC",description:"Apteczka, leki i pomoc medyczna",types:["pharmacy","clinic","hospital"]},
  {id:"rest",title:"NOCLEG I ODPOCZYNEK",description:"Miejsca, w których można przenocować",types:["hotel","motel","hostel"]},
  {id:"transport",title:"TRANSPORT",description:"Połączenia autobusowe, kolejowe, lotnicze i promowe",types:["bus_station","bus_stop","rail_station","airport","ferry_terminal"]},
  {id:"gear",title:"SPRZĘT I INNE MIEJSCA",description:"Wyposażenie podróżne, nauka i przyroda",types:["electronics_store","university","national_park"]}
 ];
 const shopTypes=["grocery_store","supermarket","electronics_store","bar","restaurant","pharmacy"];
 const transportTypes=["bus_station","bus_stop","rail_station"];
 const chip=key=>transportTypes.includes(key)?'<button type="button" class="city-facility-chip facility-shop-button facility-transport-button" data-transport-facility="'+key+'"><b>'+facilitySymbols[key][0]+'</b>'+facilitySymbols[key][1]+'<span>↗</span></button>':shopTypes.includes(key)?'<button type="button" class="city-facility-chip facility-shop-button" data-facility-shop="'+key+'"><b>'+facilitySymbols[key][0]+'</b>'+facilitySymbols[key][1]+'<span>↗</span></button>':'<span class="city-facility-chip"><b>'+facilitySymbols[key][0]+'</b>'+facilitySymbols[key][1]+'</span>';
 return groups.map(group=>{const found=group.types.filter(type=>items.includes(type));return found.length?'<section class="facility-group facility-group-'+group.id+'"><div class="facility-group-heading"><b>'+group.title+'</b><small>'+group.description+'</small></div><div class="city-facility-list">'+found.map(chip).join("")+'</div></section>':""}).join("");
}
function shopBenefitGroup(item){
 const byCategory={
  food:["hunger","GŁÓD · JEDZENIE","Posiłki i przekąski uzupełniające głód"],
  drinks:["thirst","NAWODNIENIE","Woda, napoje i elektrolity"],
  hygiene:["hygiene","HIGIENA","Środki do utrzymania czystości"],
  sleep:["sleep","SEN I NOCLEG","Namioty, śpiwory i akcesoria do spania"],
  pharmacy:["firstaid","APTECZKA I PROFILAKTYKA","Pierwsza pomoc i środki ochronne"],
  electronics:["electronics","ELEKTRONIKA","Telefon i akcesoria elektroniczne"],
  clothing:["protection","ODZIEŻ I OCHRONA","Ubrania i ochrona przed warunkami"],
  other:["gear","POZOSTAŁE WYPOSAŻENIE","Przydatne rzeczy na trasę"]
 };
 const selected=byCategory[item.group];
 if(selected)return {id:selected[0],title:selected[1],description:selected[2]};
 const effects=item.effects||{},best=Object.entries(effects).filter(([,v])=>Number(v)>0).sort((a,b)=>Number(b[1])-Number(a[1]))[0];
 const labels={hunger:["hunger","GŁÓD · JEDZENIE","Produkty uzupełniające głód"],thirst:["thirst","NAWODNIENIE","Produkty uzupełniające płyny"],energy:["energy","ENERGIA","Produkty wspierające energię"],hygiene:["hygiene","HIGIENA","Produkty poprawiające higienę"],morale:["morale","MORALE","Produkty poprawiające samopoczucie"],health:["health","ZDROWIE","Produkty wspierające zdrowie"]};
 const x=best&&labels[best[0]];
 return x?{id:x[0],title:x[1],description:x[2]}:{id:"gear",title:"POZOSTAŁE WYPOSAŻENIE",description:"Przydatne rzeczy na trasę"};
}
function hud(){
 recalculateHealth();
 updateWeatherDisplay();
 const c=cities[state.city],travel=state.trip;$("hud-date").textContent=fmtDate(state.date);$("hud-location").textContent=travel?"W PODRÓŻY":(c?.name||"Nie wybrano");const clockLocation=$("hud-clock-location");if(clockLocation)clockLocation.textContent=travel?"ODCINEK: "+(cities[travel.from]?.name||"—")+" → "+(cities[travel.id]?.name||"—"):"MIEJSCOWOŚĆ: "+(c?.name||"Nie wybrano");const facilityList=$("hud-facilities");if(facilityList){if(travel){facilityList.innerHTML="<span class=\"facility-empty\">W drodze: "+escapeHtml(cities[travel.from]?.name||"—")+" → "+escapeHtml(cities[travel.id]?.name||"—")+". Sklepy i lokalne obiekty będą dostępne po dotarciu.</span>"}else{const items=(c?.features||[]).filter(key=>facilitySymbols[key]);facilityList.innerHTML=renderCityFacilities(items);}}
 $("hud-level").textContent=state.level;$("hud-xp").textContent=Number(state.xp||0).toFixed(1);$("hud-xp-next").textContent=state.xpNext;$("hud-xp-bar").style.width=Math.min(100,state.xp/state.xpNext*100)+"%";
 $("hud-money").textContent=state.cash.toFixed(2).replace(".",",")+" zł";
 for(const k of Object.keys(state.needs)){const value=$("hud-"+k);if(value){value.textContent=Math.round(state.needs[k])+"%";value.nextElementSibling.querySelector("em").style.width=state.needs[k]+"%"}}
 for(const k of ["health","energy","hunger","thirst"]){const value=$("summary-"+k),bar=$("summary-"+k+"-bar");if(value)value.textContent=Math.round(state.needs[k])+"%";if(bar)bar.style.width=state.needs[k]+"%"}
  renderTravelSteps();
 renderSleepPanel();
 const heading=document.querySelector(".location-card h2");if(heading)heading.textContent=travel?"W PODRÓŻY":(c?.name||"Brak lokalizacji");
 const loc=document.querySelector(".location-card p");if(loc)loc.textContent=travel?"Trasa: "+(cities[travel.from]?.name||"—")+" → "+(cities[travel.id]?.name||"—")+". W trakcie podróży nie możesz korzystać ze sklepów ani usług w mijanych miejscowościach.":!c?"Rozpocznij nową wyprawę i wybierz miasto startowe.":state.visited.has(state.city)?"To miejsce jest już częścią Twojej historii. Możesz ruszyć dalej i odkrywać kolejne okolice.":"Dotarłeś do nowego miasta. Rozejrzyj się — okolica została właśnie odkryta.";
 const meta=document.querySelector(".location-card .location-meta");if(meta)meta.innerHTML=travel?"<span>🚶 W drodze do: "+escapeHtml(cities[travel.id]?.name||"—")+"</span>":"<span>⌖ "+escapeHtml(c?.regionName||"Zachodniopomorskie")+"</span>";
 const mapRegionLabel=$("map-region-label");if(mapRegionLabel)mapRegionLabel.textContent="POLSKA · "+(c?.regionName||"");
 const tripPanel=$("location-trip-status");if(tripPanel){tripPanel.classList.toggle("hidden",!travel);if(travel){const progress=tripProgress(travel),departure=travel.departureDate?new Date(travel.departureDate):new Date(state.date.getTime()-progress.elapsed*20),arrival=new Date(departure.getTime()+Number(travel.hours||0)*3600000);$("location-trip-start").textContent="START: "+departure.toLocaleString("pl-PL",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});$("location-trip-arrival").textContent="DOTARCIE: "+arrival.toLocaleString("pl-PL",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});$("location-trip-remaining").textContent="Pozostało: "+formatGameDuration(progress.left/180000)+" w grze · ok. "+Math.ceil(progress.left/60000)+" min rzeczywistych";$("location-trip-progress-fill").style.width=(progress.ratio*100)+"%";}}
}
function canStartSleep(){return !state.gameOver&&!state.trip&&!state.activity&&!state.pendingBusTicket&&!state.hitchhike?.active&&!state.hitchhike?.searching&&!state.hitchhike?.offer}
function renderSleepPanel(){
 const panel=$("sleep-panel");if(!panel)return;
 const active=!!state.sleep,available=canStartSleep();panel.classList.remove("hidden");
 $("sleep-ready").classList.toggle("hidden",active);$("sleep-active").classList.toggle("hidden",!active);
 const startButton=$("sleep-start"),unavailable=$("sleep-unavailable");if(startButton)startButton.disabled=!available&&!active;if(unavailable){unavailable.classList.toggle("hidden",available||active);unavailable.textContent=state.trip?"Podczas podróży nie możesz spać.":state.activity?"Najpierw zakończ pracę dorywczą.":state.pendingBusTicket?"Poczekaj na odjazd lub anuluj bilet.":state.hitchhike?.active||state.hitchhike?.searching||state.hitchhike?.offer?"Zakończ oczekiwanie na autostop, zanim położysz się spać.":"W tej chwili odpoczynek jest niedostępny.";}
 $("game-shell").classList.toggle("sleeping-mode",active);
 if(active){
  const remaining=Math.max(0,state.sleep.durationHours-state.sleep.elapsedHours),progress=Math.min(100,state.sleep.elapsedHours/state.sleep.durationHours*100);
  $("sleep-time-left").textContent=formatGameDuration(remaining);
  $("sleep-progress-fill").style.width=progress+"%";
  $("sleep-progress-label").textContent=Math.floor(progress)+"% · "+formatGameDuration(state.sleep.elapsedHours)+" / "+formatGameDuration(state.sleep.durationHours);
 }
}
function startSleep(){
 if(!canStartSleep()){toast("Możesz spać tylko podczas spokojnego postoju.");return;}
 const duration=Number($("sleep-duration").value),gains={2:25,4:50,8:75,12:100};
 if(!gains[duration])return;
 state.sleep={durationHours:duration,elapsedHours:0,targetEnergyGain:gains[duration]};
 $("game-shell").classList.add("sleeping-mode");renderSleepPanel();saveGame(true);toast("Zasypiasz. Możesz obudzić się w dowolnym momencie.");
}
function wakeUpSleep(completed=false){
 if(!state.sleep)return;
 state.sleep=null;$("game-shell").classList.remove("sleeping-mode");renderSleepPanel();hud();saveGame(true);
 toast(completed?"Sen zakończony. Odpoczynek dobiegł końca.":"Obudziłeś się wcześniej. Zachowujesz odzyskaną energię.");
}
$("sleep-start").addEventListener("click",startSleep);
$("sleep-wake").addEventListener("click",()=>wakeUpSleep(false));
function showModal(id){const e=$(id);if(e)e.classList.remove("hidden")}
function closeModal(el){el.closest(".modal-backdrop")?.classList.add("hidden")}
document.querySelectorAll("[data-open-modal]").forEach(b=>b.addEventListener("click",()=>showModal(b.dataset.openModal)));
document.querySelectorAll("[data-close-modal]").forEach(b=>b.addEventListener("click",()=>closeModal(b)));
document.querySelectorAll(".modal-backdrop").forEach(b=>b.addEventListener("click",e=>{if(e.target===b)b.classList.add("hidden")}));
document.addEventListener("keydown",e=>{if(e.key==="Escape")document.querySelectorAll(".modal-backdrop:not(.hidden)").forEach(x=>x.classList.add("hidden"))});
document.querySelectorAll("[data-setting-tab]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("[data-setting-tab]").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".setting-page").forEach(x=>x.classList.toggle("active",x.id==="setting-"+b.dataset.settingTab))}));
$("fullscreen-button").addEventListener("click",async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch{toast("Pełny ekran niedostępny.")}});
document.addEventListener("fullscreenchange",()=>{$("fullscreen-button").textContent=document.fullscreenElement?"WYŁĄCZ":"WŁĄCZ"});
function updatePhoneAccess(){document.querySelectorAll('[data-screen="phone"]').forEach(button=>button.classList.toggle("hidden",!state.hasPhone));}
function setScreen(n,allowStation=false){
 if(n==="phone"&&!state.hasPhone&&!allowStation){toast("Nie masz jeszcze telefonu. Skorzystaj z dworca lub przystanku, aby kupić bilet.");return;}
 document.querySelectorAll(".content-screen").forEach(x=>x.classList.toggle("active",x.id==="screen-"+n));
 document.querySelectorAll(".nav-item[data-screen]").forEach(x=>x.classList.toggle("active",x.dataset.screen===n));
 const d={world:["ŚWIAT I PODRÓŻ","Twoja okolica","Mapa, aktualna sytuacja i planowanie dalszej trasy."],inventory:["WYPOSAŻENIE PODRÓŻNIKA","Plecak","Wszystkie przedmioty, które zabierasz ze sobą w podróż."],sleep:["ODPOCZYNEK PODRÓŻNIKA","Sen i regeneracja","Zadbaj o odpoczynek przed kolejnym etapem wyprawy."],phone:["URZĄDZENIE OSOBISTE","Telefon","Informacje, mapy i rozkłady — dopóki starczy baterii."],journal:["KRONIKA WYPRAWY","Dziennik podróży","Miejsca, ludzie i historie zapisane po drodze."],statistics:["PODSUMOWANIE","Statystyki","Twoja bieżąca wyprawa i cała historia podróżnika."]}[n];
 $("screen-kicker").textContent=d[0];$("screen-title").textContent=d[1];$("screen-subtitle").textContent=d[2];
 if(n==="journal")renderJournal();if(n==="statistics")renderTravelSteps();if(n==="inventory")renderBag();if(n==="phone")renderBusTimetable();if(n==="world")setTimeout(()=>Object.values(maps).forEach(m=>m.invalidateSize()),100);
}
document.querySelectorAll("[data-screen]").forEach(b=>b.addEventListener("click",()=>setScreen(b.dataset.screen)));
function openGame(){$("main-menu").classList.add("hidden");$("game-shell").classList.remove("hidden");setScreen("world");setTimeout(()=>Object.values(maps).forEach(m=>m.invalidateSize()),100);hud();if(state.trip)updateTrip();fetchWeather()}
function openMenu(){$("game-shell").classList.add("hidden");$("main-menu").classList.remove("hidden")}
function startNewGame(cityId,startDate,goalCityId){
 if(!cities[cityId]){toast("Najpierw wybierz miasto startowe.");return;}
 if(!cities[goalCityId]||goalCityId===cityId){toast("Wybierz metę inną niż miejscowość startowa.");return;}
 if(saveSlots[activeSaveSlot]?.data){toast("Ten slot jest już zajęty. Wybierz wolny slot albo usuń zapis.");return;}
 state.city=cityId;state.goalCity=goalCityId;state.hasPhone=false;updatePhoneAccess();activeShopType="starter";state.date=startDate instanceof Date&&!Number.isNaN(startDate.getTime())?new Date(startDate):new Date(2026,6,1,8,0,0);state.cash=100;
 state.needs={health:100,energy:100,hunger:100,thirst:100,hygiene:100,morale:100};
 state.hitchhikeWaitingHours=0;state.hitchhike={active:false,searching:false,waitedHours:0,totalWaitedHours:0,nextAt:0,offer:null};state.gameOver=false;state.xp=0;state.level=1;state.xpNext=80;
 state.trip=null;state.pendingBusTicket=null;state.activity=null;state.sleep=null;state.travelSteps=[];state.travelHistory=[];state.bag=createEmptyBag();persistBag();renderBag();renderHitchhikePanel();renderWorkActivities();
 state.journal=[];state.discovered=new Set([cityId]);state.visited=new Set([cityId]);
 // Pokaż ekran gry przed aktualizacją mapy. Błąd mapy nie może zostawić gracza w menu.
 openGame();
 const safe=(label,fn)=>{try{fn()}catch(error){console.error("[Start gry] "+label,error)}};
 safe("czyszczenie map",()=>{
  activeRoute=null;routePending=false;activeHitchhikeOfferKey=null;
  clearActiveTrail();clearActiveTripRoute();
  Object.keys(hitchhikeOfferLayers).forEach(key=>{const layer=hitchhikeOfferLayers[key];Object.values(maps).forEach(map=>{if(map?.hasLayer(layer))map.removeLayer(layer)});delete hitchhikeOfferLayers[key]});
  Object.keys(maps).forEach(id=>{
   const map=maps[id];if(!map)return;
   if(routeLayers[id]){map.removeLayer(routeLayers[id]);routeLayers[id]=null}
   for(const layer of (completedRouteLayers[id]||[]))if(map.hasLayer(layer))map.removeLayer(layer);
   completedRouteLayers[id]=[];
   Object.values(discoveryLayers[id]||{}).forEach(layer=>{if(map.hasLayer(layer))map.removeLayer(layer)});
   discoveryLayers[id]={};
   map.setView([cities[cityId].lat,cities[cityId].lon],9);
   placePlayerMarker(id,[cities[cityId].lat,cities[cityId].lon]);
  });
 });
 safe("dziennik",()=>{$("journey-log").innerHTML="";$("journal-entries").innerHTML="";addLog("Początek wyprawy","Rozpoczynasz podróż w "+cities[cityId].name+". Twoim celem jest "+cities[goalCityId].name+". Przed Tobą nieznana droga.")});
 safe("planowanie podróży",()=>{$("trip-progress").classList.add("hidden");$("travel-destination").value="";populateTransportOptions();revealAround(cityId);refreshMapMarkers();hud();preview()});
 saveGame(true);
 if(!RACE_MODE){showModal("start-shop-modal");renderShop();safe("pogoda",()=>fetchWeather());}
 toast("Nowa wyprawa: "+cities[cityId].name+" → "+cities[goalCityId].name+".");
}
function updateStartDateSummary(){const dateValue=$("start-date-input")?.value,timeValue=$("start-time-input")?.value,summary=$("start-date-summary");if(!summary)return;if(!dateValue||!timeValue){summary.textContent="DATA STARTU: wybierz dzień i godzinę";return;}const [year,month,day]=dateValue.split("-").map(Number);summary.textContent="DATA STARTU: "+new Date(year,month-1,day).toLocaleDateString("pl-PL",{day:"2-digit",month:"2-digit",year:"numeric"})+" · "+timeValue;}
$("start-date-input").addEventListener("change",updateStartDateSummary);$("start-time-input").addEventListener("change",updateStartDateSummary);updateStartDateSummary();
$("new-game").addEventListener("click",()=>openSlotModal("new"));$("confirm-new-game").addEventListener("click",async()=>{const button=$("confirm-new-game");const cityId=$("start-city-select").value,goalCityId=$("goal-city-select").value;const dateValue=$("start-date-input").value,timeValue=$("start-time-input").value;if(!cityId){toast("Wybierz miejscowość startową.");return;}if(!goalCityId){toast("Wybierz miejscowość docelową.");return;}if(goalCityId===cityId){toast("Start i meta muszą być różnymi miejscowościami.");return;}if(!dateValue||!timeValue){toast("Wybierz dzień i godzinę rozpoczęcia wyprawy.");return;}const [year,month,day]=dateValue.split("-").map(Number),[hour,minute]=timeValue.split(":").map(Number);const startDate=new Date(year,month-1,day,hour,minute);if(Number.isNaN(startDate.getTime())){toast("Podana data lub godzina jest nieprawidłowa.");return;}button.disabled=true;try{await loadStartRegion();populateGoalCities();$("start-city-select").value=cityId;$("goal-city-select").value=goalCityId;syncStartGoalChoices();if(!cities[cityId]||!cities[goalCityId])throw new Error("Nie udało się odnaleźć wybranej miejscowości. Wybierz ją ponownie.");$("start-city-modal").classList.add("hidden");startNewGame(cityId,startDate,goalCityId)}catch(error){console.error("[Start gry] Nie udało się uruchomić nowej gry:",error);$("start-city-modal").classList.remove("hidden");toast(error.message||"Nie udało się rozpocząć nowej gry. Spróbuj ponownie.")}finally{button.disabled=false}});$("back-to-menu").addEventListener("click",()=>showModal("exit-modal"));$("leave-game").addEventListener("click",()=>{document.querySelectorAll(".modal-backdrop").forEach(x=>x.classList.add("hidden"));openMenu()});
$("continue-game").addEventListener("click",()=>openSlotModal("continue"));
function escapeSlotText(value){return String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]))}
function slotDate(value){const date=new Date(value||0);return Number.isNaN(date.getTime())?"Brak daty":date.toLocaleString("pl-PL",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})}
function renderSaveSlots(){const host=$("save-slot-list");if(!host)return;host.innerHTML=saveSlots.map((slot,index)=>{const data=slot&&slot.data,occupied=!!(data&&data.city),city=occupied?(cities[data.city]?.name||"Nieznana miejscowość"):"Wolny slot",mode=slot?.mode==="hardcore"?"HARDCORE":"NORMALNY";const details=occupied?'<div class="save-slot-details"><span>📍 '+escapeSlotText(city)+'</span><span>⭐ Poziom '+Math.max(1,Number(data.level)||1)+'</span><span>💰 '+(Number(data.cash)||0).toLocaleString("pl-PL",{maximumFractionDigits:0})+' zł</span><span>🕒 '+escapeSlotText(slotDate(data.savedAt||slot.updatedAt))+'</span></div>':'<p class="save-slot-empty-copy">Ten slot czeka na nową wyprawę.</p>';const action=occupied?(slotModalAction==="continue"?'<button class="primary-small" data-slot-load="'+index+'">WCZYTAJ GRĘ</button>':'<button class="secondary-small" disabled>SLOT ZAJĘTY</button>'):'<button class="primary-small" data-slot-new="'+index+'">NOWA GRA ↗</button>';return '<article class="save-slot-card '+(occupied?"occupied":"empty")+'"><div class="save-slot-card-head"><span>SLOT 0'+(index+1)+'</span><b>'+(occupied?"ZAPIS AKTYWNY":"WOLNE MIEJSCE")+'</b></div><h3>'+escapeSlotText(city)+'</h3><span class="save-slot-mode">'+mode+'</span>'+details+'<div class="save-slot-actions">'+action+(occupied?'<button class="slot-delete-button" data-slot-delete="'+index+'">USUŃ</button>':'')+'</div></article>'}).join("")}
function openSlotModal(action){slotModalAction=action;const title=$("save-slots-title"),description=$("save-slots-description");if(title)title.textContent=action==="new"?"Wybierz miejsce na nową grę":"Wybierz zapis do kontynuowania";if(description)description.textContent=action==="new"?"Wybierz jeden z trzech wolnych slotów. Zajęte zapisy pozostaną bez zmian.":"Każdy slot przechowuje osobną wyprawę. Możesz wczytać zapis albo usunąć go na stałe.";renderSaveSlots();showModal("save-slots-modal")}
async function prepareNewGameSlot(index){if(saveSlots[index]?.data){toast("Ten slot jest już zajęty. Usuń zapis, jeśli chcesz zacząć od nowa.");return}activeSaveSlot=index;$("save-slots-modal").classList.add("hidden");const button=$("new-game");button.disabled=true;try{await loadStartRegion();if(!$("start-city-select").options.length||$("start-city-select").disabled)throw new Error("Lista miast nie jest gotowa. Sprawdź wybrany region.");showModal("start-city-modal")}catch(error){console.error("Problem z listą miast:",error);openSlotModal("new");toast(error.message||"Nie udało się przygotować listy miast.")}finally{button.disabled=false}}
$("save-slot-list").addEventListener("click",async event=>{const loadButton=event.target.closest("[data-slot-load]");if(loadButton){const index=Number(loadButton.dataset.slotLoad);if(!loadGame(index)){toast("Nie udało się wczytać tego zapisu.");return}$("save-slots-modal").classList.add("hidden");hud();openGame();toast("Wczytano slot "+(index+1)+".");return}const newButton=event.target.closest("[data-slot-new]");if(newButton){await prepareNewGameSlot(Number(newButton.dataset.slotNew));return}const deleteButton=event.target.closest("[data-slot-delete]");if(deleteButton){const index=Number(deleteButton.dataset.slotDelete);if(!saveSlots[index]?.data)return;if(!confirm("Usunąć zapis ze slotu "+(index+1)+"? Tej operacji nie można cofnąć."))return;saveSlots[index]=null;try{localStorage.setItem(SLOTS_KEY,JSON.stringify(saveSlots))}catch(error){toast("Nie udało się usunąć zapisu.");return}if(activeSaveSlot===index)activeSaveSlot=0;updateSaveMenu();renderSaveSlots();toast("Usunięto zapis ze slotu "+(index+1)+".")}});$("save-game").addEventListener("click",()=>saveGame(false));
function addLog(title,desc){if(!/^Kupiono bilet/i.test(String(title)))return;const stamp=state.date.toISOString();state.journal.unshift({date:stamp,title:String(title),description:String(desc)});renderJournal();saveGame(true)}
function renderJournal(){
 const el=$("journal-entries");if(!el)return;
 const tickets=(state.journal||[]).filter(x=>/^Kupiono bilet/i.test(String(x.title))).map(x=>({date:x.date,title:x.title,description:x.description}));
 const journeys=(state.travelHistory||[]).map(t=>{
  const start=new Date(t.startedAt),end=new Date(t.finishedAt);
  const stamp=d=>d.toLocaleDateString("pl-PL",{day:"2-digit",month:"2-digit"})+" · "+d.toLocaleTimeString("pl-PL",{hour:"2-digit",minute:"2-digit"});
  const mins=Math.round((Number(t.hours)||0)*60),duration=(Math.floor(mins/60)?Math.floor(mins/60)+" h ":"")+String(mins%60).padStart(2,"0")+" min";
  return {date:t.finishedAt,title:(cities[t.from]?.name||t.from)+" → "+(cities[t.to]?.name||t.to),description:(modeNames[t.mode]||"podróż")+" · start: "+stamp(start)+" · koniec: "+stamp(end)+" · "+(Number(t.distance)||0).toFixed(1).replace(".",",")+" km · czas: "+duration};
 });
 const entries=[...tickets,...journeys].map(x=>({...x,parsedDate:new Date(x.date)})).filter(x=>!Number.isNaN(x.parsedDate.getTime())).sort((a,b)=>b.parsedDate-a.parsedDate);
 $("journal-count").textContent=entries.length+" wpisów";$("journal-current-date").textContent=state.date.toLocaleDateString("pl-PL");$("journal-current-location").textContent=state.trip?"W drodze":(cities[state.city]?.name||"—");
 const dayGroups=new Map();
 entries.forEach(entry=>{const d=entry.parsedDate,key=d.getFullYear()+"-"+d.getMonth()+"-"+d.getDate();if(!dayGroups.has(key))dayGroups.set(key,{date:d,entries:[]});dayGroups.get(key).entries.push(entry)});
 const monthNames=["STYCZNIA","LUTEGO","MARCA","KWIETNIA","MAJA","CZERWCA","LIPCA","SIERPNIA","WRZEŚNIA","PAŹDZIERNIKA","LISTOPADA","GRUDNIA"];
 el.innerHTML=[...dayGroups.values()].map(group=>'<h3 class="journal-day-heading">'+group.date.getDate()+" "+monthNames[group.date.getMonth()]+" "+group.date.getFullYear()+'</h3>'+group.entries.map(x=>'<article class="journal-entry"><time><b>'+x.parsedDate.toLocaleTimeString("pl-PL",{hour:"2-digit",minute:"2-digit"})+'</b></time><i></i><div><b>'+escapeHtml(x.title)+'</b><p>'+escapeHtml(x.description)+'</p></div></article>').join("")).join("")||'<div class="journal-empty">Twoja historia podróży pojawi się tutaj po pierwszym bilecie lub dotarciu do celu.</div>';
}
/* PLECAK v1: nowy model danych, bez starego renderera i starych helperów. */
function createEmptyBag(){return {version:1,slots:Array(10).fill(null),worn:{}}}
function normalizeBag(raw){const bag=createEmptyBag();if(!raw||typeof raw!=="object")return bag;(Array.isArray(raw.slots)?raw.slots:[]).slice(0,10).forEach((x,i)=>{if(x&&typeof x.itemId==="string"&&ITEM_CATALOG.some(d=>d.id===x.itemId))bag.slots[i]={itemId:x.itemId,quantity:Math.max(1,Math.floor(Number(x.quantity)||1))}});bag.worn=raw.worn&&typeof raw.worn==="object"?{...raw.worn}:{};Object.keys(bag.worn).forEach(s=>{if(!bag.slots.some(x=>x&&x.itemId===bag.worn[s]))delete bag.worn[s]});return bag}
function legacyBagImport(items,equipment){const bag=createEmptyBag(),m=new Map();if(Array.isArray(items))items.forEach(x=>{if(x&&typeof x.id==="string"&&ITEM_CATALOG.some(d=>d.id===x.id))m.set(x.id,(m.get(x.id)||0)+Math.max(1,Math.floor(Number(x.qty)||1)))});let i=0;for(const [itemId,quantity] of m){if(i>=10)break;bag.slots[i++]={itemId,quantity}}if(equipment&&typeof equipment==="object")Object.entries(equipment).forEach(([s,id])=>{if(typeof id==="string"&&bag.slots.some(x=>x&&x.itemId===id))bag.worn[s]=id;else if(s==="headphones"&&id===true){const x=bag.slots.find(x=>x&&ITEM_CATALOG.find(d=>d.id===x.itemId)?.equipment==="headphones");if(x)bag.worn.headphones=x.itemId}});return bag}
function persistBag(){try{localStorage.setItem(BAG_STORAGE_KEY,JSON.stringify(state.bag));return true}catch(e){console.warn("Błąd zapisu plecaka",e);return false}}
function bagUsedSlots(){return state.bag.slots.filter(Boolean).length}
function bagFind(id){return state.bag.slots.find(x=>x&&x.itemId===id)||null}
function bagAdd(id,qty=1){if(!ITEM_CATALOG.some(x=>x.id===id))return false;const n=Math.max(1,Math.floor(Number(qty)||1)),own=bagFind(id);if(own)own.quantity+=n;else{const i=state.bag.slots.findIndex(x=>!x);if(i<0)return false;state.bag.slots[i]={itemId:id,quantity:n}}persistBag();return true}
function bagRemove(id,qty=1){const x=bagFind(id);if(!x)return false;x.quantity-=Math.max(1,Math.floor(Number(qty)||1));if(x.quantity<=0){state.bag.slots[state.bag.slots.indexOf(x)]=null;Object.keys(state.bag.worn).forEach(s=>{if(state.bag.worn[s]===id)delete state.bag.worn[s]})}persistBag();return true}
function bagIsWorn(item){return !!item?.equipment&&state.bag.worn[item.equipment]===item.id}
function renderBag(){const root=$("bag-root"),grid=$("bag-slots"),count=$("bag-count");if(!root||!grid)return;if(count)count.textContent=bagUsedSlots()+" / 10";grid.innerHTML=state.bag.slots.map((x,i)=>{if(!x)return '<div class="bag-slot bag-empty"><span class="bag-index">'+(i+1)+'</span><span class="bag-plus">＋</span><small>PUSTY SLOT</small></div>';const item=ITEM_CATALOG.find(d=>d.id===x.itemId);if(!item)return '<div class="bag-slot">Nieznany przedmiot</div>';const worn=bagIsWorn(item),action=item.equipment?(worn?"ZDEJMIJ":"ZAŁÓŻ"):(item.effects?"UŻYJ":"INFO");return '<article class="bag-slot bag-filled"><span class="bag-icon">'+(item.icon||"📦")+'</span><div class="bag-item-copy"><b>'+escapeHtml(item.name)+(worn?'<i class="bag-worn">ZAŁOŻONO</i>':"")+'</b><small>'+x.quantity+' szt. · '+escapeHtml(item.effect||"Przedmiot podróżny")+'</small></div><button class="bag-action" data-bag-action="'+(item.equipment?"wear":item.effects?"use":"info")+'" data-item-id="'+escapeHtml(item.id)+'">'+action+'</button></article>'}).join("")}
function useBagItem(id){const x=bagFind(id),item=ITEM_CATALOG.find(d=>d.id===id);if(!x||!item)return;if(item.equipment){const worn=bagIsWorn(item);if(worn)delete state.bag.worn[item.equipment];else state.bag.worn[item.equipment]=id;persistBag();addLog(worn?"Zdjęto wyposażenie":"Założono wyposażenie",item.name);renderBag();saveGame(true);return}if(!item.effects){toast(item.name+": "+(item.effect||"Nie można użyć tego przedmiotu."));return}Object.entries(item.effects).forEach(([k,v])=>{if(state.needs[k]!==undefined)state.needs[k]=Math.max(0,Math.min(100,state.needs[k]+Number(v||0)))});bagRemove(id,1);recalculateHealth();addLog("Użyto: "+item.name,item.effect||"");hud();renderBag();saveGame(true)}
function shopOpeningHours(type){if(type==="supermarket")return {open:6,close:22,label:"06:00–22:00"};if(["grocery_store","electronics_store","pharmacy"].includes(type))return {open:8,close:20,label:"08:00–20:00"};return null}
function shopClosedMessage(type){const hours=shopOpeningHours(type);if(!hours)return "";const now=state.date.getHours()+state.date.getMinutes()/60;return now>=hours.open&&now<hours.close?"":"Punkt jest zamknięty. Godziny otwarcia: "+hours.label+"."}
function openFacilityShop(type){if(state.trip){toast("Zakupy będą dostępne dopiero po dotarciu do miasta.");return}const closed=shopClosedMessage(type);if(closed){toast(closed);return}const allowed=SHOP_ITEM_ACCESS[type];if(!allowed)return toast("W tej miejscowości nie ma takiego punktu sprzedaży.");activeShopType=type;shopCategory="all";document.querySelectorAll("[data-shop-category]").forEach(button=>button.classList.toggle("active",button.dataset.shopCategory==="all"));$("shop-kind-label").textContent=SHOP_NAMES[type]||"Sklep";$("shop-title").textContent=type==="restaurant"?"Zamów coś do jedzenia":type==="bar"?"Oferta baru":"Wybierz produkty";$("shop-description").textContent=type==="restaurant"||type==="bar"?"Kupujesz gotowe jedzenie i napoje dostępne na miejscu.":"Asortyment zależy od rodzaju sklepu i miejscowości.";showModal("start-shop-modal");renderShop()}
function openAvailableShop(){if(state.trip){toast("Podczas podróży nie możesz robić zakupów.");return}const features=cities[state.city]?.features||[];const type=["supermarket","grocery_store","electronics_store","pharmacy","restaurant","bar"].find(key=>features.includes(key));if(!type){toast("W tej miejscowości nie ma dostępnego sklepu ani lokalu gastronomicznego.");return}openFacilityShop(type)}
function renderShop(){
 const el=$("shop-items");if(!el)return;
 $("shop-cash").textContent=state.cash.toFixed(2).replace(".",",")+" zł";
 $("shop-slots").textContent="Plecak: "+bagUsedSlots()+" / 10";
 const allowed=activeShopType==="starter"?ITEM_CATALOG.filter(item=>item.id!=="smartphone").map(item=>item.id):(SHOP_ITEM_ACCESS[activeShopType]||[]);
 const products=ITEM_CATALOG.filter(item=>allowed.includes(item.id)&&!(item.id==="smartphone"&&state.hasPhone)&&(shopCategory==="all"||item.group===shopCategory));
 if(!products.length){el.innerHTML='<div class="shop-empty">Ten punkt nie prowadzi sprzedaży produktów z tej kategorii.</div>';return;}
 const groups=new Map();
 products.forEach(item=>{const benefit=shopBenefitGroup(item);if(!groups.has(benefit.id))groups.set(benefit.id,{...benefit,items:[]});groups.get(benefit.id).items.push(item);});
 el.innerHTML=[...groups.values()].map(group=>'<section class="shop-benefit-group"><header><b>'+group.title+'</b><small>'+group.description+'</small></header><div class="shop-benefit-items">'+group.items.map(x=>'<article class="shop-item"><span>'+x.icon+'</span><div><b>'+escapeHtml(x.name)+'</b><small>'+escapeHtml(x.effect||"Przedmiot podróżny")+'</small></div><strong>'+x.price+' zł</strong><button data-buy="'+escapeHtml(x.id)+'" '+(state.cash<x.price?'disabled':'')+'>KUP</button></article>').join("")+'</div></section>').join("");
}
function buyItem(id){
 if(state.trip){toast("Podczas podróży zakupy są zablokowane.");return}
 const closed=shopClosedMessage(activeShopType);if(closed){toast(closed);return}
 const item=ITEM_CATALOG.find(entry=>entry.id===id);
 const allowed=activeShopType==="starter"?ITEM_CATALOG.filter(entry=>entry.id!=="smartphone").map(entry=>entry.id):(SHOP_ITEM_ACCESS[activeShopType]||[]);
 if(!item||!allowed.includes(id))return toast("Tego produktu nie ma w tym punkcie.");
 if(id==="smartphone"&&state.hasPhone)return toast("Masz już telefon.");
 if(state.cash<item.price)return toast("Nie masz wystarczającej ilości pieniędzy.");
 if(id!=="smartphone"&&!bagFind(id)&&bagUsedSlots()>=10)return toast("Plecak jest pełny. Wykorzystano 10 z 10 slotów.");
 if(id!=="smartphone"&&!bagAdd(id,1))return toast("Nie udało się dodać przedmiotu do plecaka.");
 state.cash-=item.price;
 if(id==="smartphone"){state.hasPhone=true;updatePhoneAccess();addLog("Zakup telefonu","Kupiono telefon. Od teraz możesz korzystać z rozkładów i aplikacji mobilnych.");toast("Telefon kupiony! Dostęp do rozkładów jest już aktywny.");}
 else addLog("Zakup: "+item.name,"Kupiono "+item.name+" za "+item.price+" zł.");
 hud();renderShop();renderBag();saveGame(true);
}
document.addEventListener("click",e=>{const work=e.target.closest("[data-work]");if(work){startWorkActivity(work.dataset.work);return}const b=e.target.closest("[data-buy]");if(b){buyItem(b.dataset.buy);return}const u=e.target.closest("[data-bag-action]");if(u){if(u.dataset.bagAction==="info"){const item=ITEM_CATALOG.find(x=>x.id===u.dataset.itemId);if(item)toast(item.name+": "+(item.effect||"Przedmiot podróżny"));}else useBagItem(u.dataset.itemId);return}const c=e.target.closest("[data-shop-category]");if(c){shopCategory=c.dataset.shopCategory;document.querySelectorAll("[data-shop-category]").forEach(z=>z.classList.toggle("active",z===c));renderShop();return}const a=e.target.closest("[data-phone-app]");if(a){const app=a.dataset.phoneApp;$("phone-app-title").textContent=({map:"Mapa",timetable:"Rozkład jazdy",weather:"Pogoda",contacts:"Kontakty",shop:"Sklep",music:"Muzyka"})[app]||"Aplikacja";$("phone-app-description").textContent=app==="shop"?"Sklep podróżnika. Przeglądaj dostępne przedmioty i kupuj wyposażenie, jedzenie oraz napoje.":app==="music"?"Odtwarzacz muzyki. Ta funkcja jako pierwsza zostanie wyłączona przy uszkodzeniu telefonu.":"Ta aplikacja zostanie połączona z mechanikami gry w kolejnym etapie.";document.querySelectorAll("[data-phone-app]").forEach(z=>z.classList.toggle("selected",z===a));if(app==="shop"){openAvailableShop();}if(app==="timetable"){setScreen("phone");renderBusTimetable();}}});
$("finish-start-shopping")?.addEventListener("click",()=>{$("start-shop-modal")?.classList.add("hidden");activeShopType="starter";renderBag();saveGame(true)});
document.addEventListener("click",event=>{const facility=event.target.closest("[data-facility-shop]");if(facility)openFacilityShop(facility.dataset.facilityShop);const transport=event.target.closest("[data-transport-facility]");if(transport){const type=transport.dataset.transportFacility,mode=type==="rail_station"?"train":"bus";timetableAccessMode="station";$("timetable-mode").value=mode;$("timetable-search").value="";setScreen("phone",true);renderBusTimetable();$("phone-app-title").textContent=type==="rail_station"?"Tablica odjazdów · dworzec kolejowy":"Tablica odjazdów · dworzec autobusowy";$("phone-app-description").textContent="Kup bilet na miejscu. Nie potrzebujesz telefonu.";}});

$("timetable-mode")?.addEventListener("change",()=>{timetableAccessMode=state.hasPhone?"phone":"station";renderBusTimetable();});
$("timetable-search")?.addEventListener("input",renderBusTimetable);
document.addEventListener("click",event=>{const scheduled=event.target.closest("[data-schedule-ticket]");if(scheduled){bookScheduledDeparture(scheduled.dataset.scheduleTicket);return}const legacy=event.target.closest("[data-book-bus]");if(legacy){legacyBookBusDeparture(legacy.dataset.bookBus,legacy.dataset.departure,legacy.dataset.mode||"bus");return}if(event.target.closest("[data-cancel-bus-ticket]"))cancelBusTicket();});

function availableModes(from,to){
 const key=[from,to].sort().join("|");
 const linked=transportLinks[key]||[];
 // Pieszo i autostopem są opcjami bazowymi na dostępnych drogach lądowych.
 return ["walk",...linked.filter(mode=>mode!=="train"||(km(cities[from],cities[to])>=120&&cities[from].features?.includes("rail_station")&&cities[to].features?.includes("rail_station")))];
}
function populateTransportOptions(){
 const destination=$("travel-destination").value,select=$("travel-mode");
 const previous=select.value;
 select.innerHTML="";
 if(!destination){select.disabled=true;const o=document.createElement("option");o.value="";o.textContent="Najpierw wybierz cel podróży";select.appendChild(o);return}
 const modes=availableModes(state.city,destination);
 for(const mode of modes){const o=document.createElement("option");o.value=mode;o.textContent=({walk:"Pieszo",hitchhike:"Autostopem",bus:"Autobusem",train:"Pociągiem",plane:"Samolotem",ferry:"Promem",ship:"Statkiem"})[mode];select.appendChild(o)}
 select.disabled=false;select.value=modes.includes(previous)?previous:modes[0];
}

function hitchhikeMaxDistance(){return RACE_MODE?120:Math.max(100,Number(state.level||1)*100)}
function hitchhikeConditionScore(){
 const n=state.needs;
 return Math.max(0,Math.min(100,
  (Number(n.health)||0)*.12+(Number(n.energy)||0)*.16+
  (Number(n.hunger)||0)*.18+(Number(n.thirst)||0)*.22+
  (Number(n.hygiene)||0)*.22+(Number(n.morale)||0)*.10
 ));
}
function hitchhikeWaitPenaltyMultiplier(){
 const n=state.needs,below=(key,threshold,weight)=>Math.max(0,threshold-(Number(n[key])||0))/threshold*weight;
 return 1+below("hunger",70,.35)+below("thirst",70,.45)+
  below("hygiene",70,.65)+below("energy",60,.25)+
  below("morale",50,.20)+below("health",50,.25);
}
function hitchhikeWaitTime(){
 const city=cities[state.city],type=city?.type||"small_town";
 const traffic={metropolis:.55,regional_city:.72,medium_town:1,small_town:1.3,village_center:1.55,small_village:1.8}[type]||1;
 const conditionPenalty=RACE_MODE?1:hitchhikeWaitPenaltyMultiplier();
 return (.12+Math.random()*.55)*traffic*conditionPenalty;
}
function renderHitchhikePanel(){
 const button=$("hitchhike-wait-button"),status=$("hitchhike-status"),offerEl=$("hitchhike-offer");
 if(!button||!status||!offerEl)return;
 const h=state.hitchhike||{active:false,searching:false,waitedHours:0,nextAt:0,offer:null};
 button.disabled=!!state.trip||!!state.pendingBusTicket;
 button.textContent=(h.active||h.searching||h.offer)?"PRZESTAŃ ŁAPAĆ STOPA":"ŁAP AUTOSTOP";
 if(h.offer){
  drawHitchhikeOfferRoute(h.offer);
  const offer=h.offer,stops=(offer.routeStops||[]).filter(stop=>stop.id!==offer.from);
  const routeNames=[offer.from,...stops.map(stop=>stop.id)].map(id=>cities[id]?.name||id).join(" → ");
  status.textContent="Zatrzymał się kierowca! Masz jeszcze "+formatGameDuration(h.offerTimeLeftHours??(1/6))+" na decyzję. Potem odjedzie.";
  offerEl.innerHTML='<div class="hitchhike-offer-card"><div class="hitchhike-driver-title"><span>🚗</span><div><b>Kierowca jedzie do '+escapeHtml(cities[offer.destinationId]?.name||offer.destinationId)+'</b><small>Trasa: '+escapeHtml(routeNames)+'</small></div></div><div class="hitchhike-offer-meta"><span>Cała trasa kierowcy: <b>'+Number(offer.distance).toFixed(1).replace(".",",")+' km</b></span><span>Twój maksymalny zasięg: <b>'+hitchhikeMaxDistance()+' km</b></span></div><p>Gdzie chcesz wysiąść?</p><div class="hitchhike-stop-options">'+stops.map(stop=>{const km=offer.distance*stop.progress;return '<button type="button" class="hitchhike-stop-button" data-hitchhike-stop="'+escapeHtml(stop.id)+'"><b>'+escapeHtml(cities[stop.id]?.name||stop.id)+'</b><small>'+km.toFixed(1).replace(".",",")+' km · '+formatGameDuration(km/speeds.hitchhike)+'</small><span>WYBIERAM ↗</span></button>'}).join("")+'</div><button type="button" class="hitchhike-reject" data-hitchhike-reject>ODRZUĆ OFERTĘ I CZEKAJ DALEJ</button></div>';
  return;
 }
 offerEl.innerHTML="";
 clearHitchhikeOfferRoute();
 if(h.searching){status.textContent="Kierowca się zatrzymał. Sprawdzamy jego trasę…";return}
 if(h.active){const left=Math.max(0,h.nextAt-h.waitedHours);status.textContent="Łapiesz stopa… Łączny czas postoju: "+formatGameDuration(h.totalWaitedHours??h.waitedHours)+" · do kolejnej okazji orientacyjnie: "+formatGameDuration(left)+".";}
 else{status.textContent="Nie czekasz teraz na kierowcę. Zasięg ofert zależy od doświadczenia: do "+hitchhikeMaxDistance()+" km na obecnym poziomie."}
}
function startHitchhikeWaiting(){
 if(state.trip||state.pendingBusTicket)return;
 const h=state.hitchhike||{};
 if(h.active||h.searching||h.offer){
  state.hitchhike={active:false,searching:false,waitedHours:0,totalWaitedHours:0,nextAt:0,offer:null,offerTimeLeftHours:0};
  state.hitchhikeWaitingHours=0;
  addLog("Zakończenie łapania stopa","Kończysz łapanie autostopu. Kierowcy nie będą już szukani, a bieżąca oferta zostaje anulowana.");
  toast("Przestajesz łapać stopa. Możesz teraz podjąć pracę.");
 }else{
  state.hitchhike={active:true,searching:false,waitedHours:0,totalWaitedHours:0,nextAt:hitchhikeWaitTime(),offer:null};state.hitchhikeWaitingHours=0;
  addLog("Łapanie autostopu","Zatrzymujesz się w bezpiecznym miejscu i zaczynasz szukać kierowcy.");toast("Zaczynasz łapać autostop. Czas płynie normalnie.");
 }
 renderHitchhikePanel();renderWorkActivities();saveGame(true);
}
async function generateDriverOffer(){
 const requestState=state.hitchhike;
 const from=state.city,origin=cities[from],maxDistance=hitchhikeMaxDistance();
 if(!origin)return;
 const candidates=Object.values(cities).filter(city=>city.id!==from&&discoveryDistance(origin,city)<=maxDistance*1.3).sort(()=>Math.random()-.5).slice(0,7);
 const results=await Promise.all(candidates.map(async city=>{const route=await fetchRoadRoute(from,city.id);return route&&route.distance>=5&&route.distance<=maxDistance?{city,route}:null}));
 const options=results.filter(Boolean);
 if(state.hitchhike!==requestState||!state.hitchhike?.searching)return;
 if(!options.length){
  state.hitchhike={active:true,searching:false,waitedHours:0,totalWaitedHours:state.hitchhike.totalWaitedHours||0,nextAt:hitchhikeWaitTime(),offer:null};state.hitchhikeWaitingHours=state.hitchhike.totalWaitedHours;
  addLog("Brak okazji","Tym razem nikt nie zatrzymał się na Twojej trasie. Czekasz dalej.");toast("Nikt się nie zatrzymał. Próbujesz dalej.");
  renderHitchhikePanel();saveGame(true);return;
 }
 let chosen;
 if(RACE_MODE||options.length===1)chosen=options[Math.floor(Math.random()*options.length)];
 else{
  // Dobra kondycja zwiększa szansę na dłuższy przejazd; zaniedbane potrzeby częściej kończą się krótszą podwózką.
  const quality=hitchhikeConditionScore()/100,exponent=2.2-quality*1.5;
  const weights=options.map(option=>Math.pow(Math.max(.05,option.route.distance/maxDistance),exponent));
  let roll=Math.random()*weights.reduce((sum,value)=>sum+value,0),index=0;
  while(index<weights.length-1&&roll>weights[index]){roll-=weights[index];index++}
  chosen=options[index];
 }
 const routeStops=buildRouteStops(from,chosen.city.id,chosen.route.geometry,chosen.route.distance);
 state.hitchhike={active:false,searching:false,waitedHours:0,totalWaitedHours:state.hitchhike.totalWaitedHours||0,nextAt:0,offer:{from,destinationId:chosen.city.id,distance:chosen.route.distance,geometry:chosen.route.geometry,routeStops,routeSource:"OSM"},offerTimeLeftHours:1/6};
 addLog("Zatrzymał się kierowca","Kierowca jedzie do "+chosen.city.name+". Możesz wysiąść w dowolnej miejscowości na trasie.");
 renderHitchhikePanel();saveGame(true);
}
let racePendingOfferPromise=null;
function advanceHitchhikeWait(gameHours){
 const h=state.hitchhike;if(!h||state.trip||gameHours<=0)return;
 // Po zatrzymaniu łapania stopa zegar nie może samoczynnie szukać kolejnych kierowców.
 if(!h.active&&!h.searching&&!h.offer)return;
 if(h.offer){h.offerTimeLeftHours=Math.max(0,(Number(h.offerTimeLeftHours)||0)-gameHours);if(h.offerTimeLeftHours<=0){const departed=h.offer.destinationId;state.hitchhike={active:true,searching:false,waitedHours:0,totalWaitedHours:h.totalWaitedHours||0,nextAt:hitchhikeWaitTime(),offer:null,offerTimeLeftHours:0};state.hitchhikeWaitingHours=state.hitchhike.totalWaitedHours;addLog("Kierowca odjechał","Nie zdążyłeś podjąć decyzji. Kierowca ruszył dalej bez Ciebie. Zaczynasz szukać kolejnej okazji.");toast("Kierowca odjechał — nie zdążyłeś zdecydować.");renderHitchhikePanel();saveGame(true);return;}renderHitchhikePanel();return;}
 h.waitedHours+=gameHours;h.totalWaitedHours=(Number(h.totalWaitedHours)||0)+gameHours;state.hitchhikeWaitingHours=h.totalWaitedHours;
 if(h.waitedHours>=h.nextAt&&!h.searching){h.active=false;h.searching=true;renderHitchhikePanel();const offerTask=generateDriverOffer();if(RACE_MODE)racePendingOfferPromise=offerTask;offerTask.catch(error=>{console.warn("Nie udało się wygenerować kierowcy:",error);if(state.hitchhike!==h||!state.hitchhike?.searching)return;state.hitchhike={...state.hitchhike,searching:false,active:true,waitedHours:0,nextAt:hitchhikeWaitTime()};renderHitchhikePanel();saveGame(true)});}
 else renderHitchhikePanel();
}
function rejectDriverOffer(){
 if(!state.hitchhike?.offer)return;
 state.hitchhike={active:true,searching:false,waitedHours:0,totalWaitedHours:state.hitchhike.totalWaitedHours||0,nextAt:hitchhikeWaitTime(),offer:null,offerTimeLeftHours:0};state.hitchhikeWaitingHours=state.hitchhike.totalWaitedHours;
 addLog("Odrzucona oferta","Nie jedziesz z tym kierowcą. Czekasz na kolejną okazję.");renderHitchhikePanel();saveGame(true);
}
function acceptDriverOffer(stopId){
 const offer=state.hitchhike?.offer;if(!offer||state.trip)return;
 const stopIndex=offer.routeStops.findIndex(stop=>stop.id===stopId);
 if(stopIndex<=0)return;
 const selectedStops=offer.routeStops.slice(0,stopIndex+1),stop=selectedStops[selectedStops.length-1];
 const distance=offer.distance*stop.progress,hours=distance/speeds.hitchhike;
 const routeStops=selectedStops.map((item,index,arr)=>({...item,distance:Math.max(0,((arr[index+1]?.progress??item.progress)-item.progress)*offer.distance)}));
 const trip={id:stop.id,mode:"hitchhike",distance,hours,cost:0,geometry:routePrefix(offer.geometry,stop.progress),routeStops,routeSource:"OSM",driverDestination:offer.destinationId};
 state.hitchhike={active:false,searching:false,waitedHours:0,nextAt:0,offer:null,offerTimeLeftHours:0};state.hitchhikeWaitingHours=0;
 state.trip={...trip,start:Date.now(),duration:hours*180000,from:state.city,departureDate:state.date.toISOString(),startedAt:state.date.toISOString()};
 $("start-shop-modal")?.classList.add("hidden");activeShopType=null;refreshAvatarMarkers();
 $("trip-progress").classList.remove("hidden");$("trip-title").textContent="Autostop do: "+cities[stop.id].name;$("start-travel").disabled=true;
 addLog("Podróż autostopem","Kierowca jedzie do "+cities[offer.destinationId].name+". Wysiądziesz w "+cities[stop.id].name+" po przejechaniu "+distance.toFixed(1)+" km.");
 renderHitchhikePanel();hud();preview();saveGame(true);updateTrip();
}
$("hitchhike-wait-button")?.addEventListener("click",()=>{startHitchhikeWaiting();if(RACE_MODE){const city=cities[state.city],map=maps["world-map"]||Object.values(maps)[0];if(city&&map)map.setView([city.lat,city.lon],Math.max(9,map.getZoom()),{animate:true});if(window.parent!==window)window.parent.postMessage({type:"autostop-race-state"},location.origin)}});
document.addEventListener("pointerover",event=>{const stop=event.target.closest("[data-hitchhike-stop]");if(stop)setRouteCityHighlight(stop.dataset.hitchhikeStop,true)});
document.addEventListener("pointerout",event=>{const stop=event.target.closest("[data-hitchhike-stop]");if(stop&&!stop.contains(event.relatedTarget))setRouteCityHighlight(stop.dataset.hitchhikeStop,false)});
document.addEventListener("focusin",event=>{const stop=event.target.closest("[data-hitchhike-stop]");if(stop)setRouteCityHighlight(stop.dataset.hitchhikeStop,true)});
document.addEventListener("focusout",event=>{const stop=event.target.closest("[data-hitchhike-stop]");if(stop)setRouteCityHighlight(stop.dataset.hitchhikeStop,false)});
let raceSelectedHitchhikeStop=null;
document.addEventListener("click",event=>{const stop=event.target.closest("[data-hitchhike-stop]");if(stop){if(RACE_MODE){raceSelectedHitchhikeStop=stop.dataset.hitchhikeStop;renderHitchhikePanel();if(window.parent!==window)window.parent.postMessage({type:"autostop-race-selection",stopId:raceSelectedHitchhikeStop},location.origin);return}acceptDriverOffer(stop.dataset.hitchhikeStop);return}if(event.target.closest("[data-hitchhike-reject]")){raceSelectedHitchhikeStop=null;rejectDriverOffer();if(RACE_MODE&&window.parent!==window)window.parent.postMessage({type:"autostop-race-state"},location.origin)}});
renderHitchhikePanel();

function discoveryRadius(){const radii=[10,15,21,28,36,45,55,66,78,91,105,120,136,153,171,190,210,231,253,276];return radii[Math.max(0,Math.min(radii.length-1,(Number(state.level)||1)-1))]||10}
function featureIcons(city){return (city.features||[]).filter(key=>facilitySymbols[key]).map(key=>'<span class="city-feature-icon" title="'+facilitySymbols[key][1]+'">'+facilitySymbols[key][0]+'</span>').join("")}
function featureLabels(city){const labels=(city.features||[]).filter(key=>facilitySymbols[key]).map(key=>facilitySymbols[key][0]);return labels.length?" · "+labels.join(" "):""}
function featureTooltip(city){const labels=(city.features||[]).filter(key=>facilitySymbols[key]).map(key=>facilitySymbols[key][1]);return labels.length?" · "+labels.join(", "):""}
function markerStatus(key){if(state.visited.has(key))return "visited";if(state.discovered.has(key))return "discovered";return "unknown";}
function cityPopupHtml(key){
 const city=cities[key];if(!city)return "";
 const visited=state.visited.has(key),features=(city.features||[]).filter(feature=>facilitySymbols[feature]);
 const featureHtml=features.length?features.map(feature=>'<span class="city-popup-feature"><b>'+facilitySymbols[feature][0]+'</b>'+escapeHtml(facilitySymbols[feature][1])+'</span>').join(""):'<span class="city-popup-empty">Brak zarejestrowanych obiektów.</span>';
 const action=key===state.city?'<span class="city-popup-current">JESTEŚ TUTAJ</span>':(state.goalCity===key?'<span class="city-popup-current">★ TWÓJ CEL PODRÓŻY</span><button type="button" data-city-popup-clear-goal>USUŃ CEL PODRÓŻY</button>':'<button type="button" data-city-popup-goal="'+escapeHtml(key)+'">🔴 USTAW JAKO CEL</button>')+(state.discovered.has(key)?'<button type="button" data-city-popup-select="'+escapeHtml(key)+'">WYBIERZ DO PLANOWANIA PODRÓŻY</button>':'<p>To miejsce nie zostało jeszcze odkryte. Możesz jednak oznaczyć je jako swój cel.</p>');
 return '<div class="city-map-popup"><small>'+(visited?"ODWIEDZONE":state.discovered.has(key)?"ODKRYTE · JESZCZE NIEODWIEDZONE":"NIEODKRYTE MIEJSCE")+'</small><h3>'+escapeHtml(city.name)+'</h3><div class="city-popup-features">'+(state.discovered.has(key)?featureHtml:'<span class="city-popup-empty">Miejscowość poza odkrytym obszarem.</span>')+'</div>' +(state.discovered.has(key)?'<p>Sklepy i usługi będą dostępne dopiero po dotarciu do miejscowości.</p>':'<p>Możesz oznaczyć to miejsce jako cel, nawet jeśli jeszcze nie zostało odkryte.</p>')+action+'</div>';
}
function bindCityMarker(marker,key,city){
 const status=markerStatus(key);
 marker.bindTooltip(city.name+" · "+(status==="unknown"?"nieodkryte":status==="visited"?"odwiedzone":"odkryte"),{direction:"top",offset:[0,-7]});
 marker.bindPopup(cityPopupHtml(key),{maxWidth:290});
 marker.on("popupopen",event=>{
  const popupElement=event.popup.getElement();
  if(popupElement)popupElement.addEventListener("click",handleCityPopupAction);
 });
 marker.on("popupclose",event=>{
  const popupElement=event.popup.getElement();
  if(popupElement)popupElement.removeEventListener("click",handleCityPopupAction);
 });
 marker.on("click",()=>marker.openPopup());
}
 const mapPinGroups=[{id:"metropolis",label:"Metropolie"},{id:"regional_city",label:"Miasta regionalne"},{id:"medium_town",label:"Średnie miasta"},{id:"small_town",label:"Małe miejscowości"}];
 const mapPinVisibility=(()=>{const defaults={metropolis:true,regional_city:true,medium_town:false,small_town:false};try{return {...defaults,...JSON.parse(localStorage.getItem("autostopem_map_pin_visibility")||"{}")}}catch(_){return defaults}})();
 function cityPinGroup(city){const type=city.type||"";if(type==="metropolis")return "metropolis";if(type==="regional_city")return "regional_city";if(type==="medium_town")return "medium_town";return "small_town"}
 function cityPinVisible(city){return mapPinVisibility[cityPinGroup(city)]!==false}
 function applyMapPinVisibility(){Object.entries(maps).forEach(([mapId,map])=>{Object.entries(cities).forEach(([key,city])=>{const marker=cityLayers[mapId]?.[key];if(!marker)return;const visible=cityPinVisible(city);if(visible&&!map.hasLayer(marker))marker.addTo(map);else if(!visible&&map.hasLayer(marker))map.removeLayer(marker)})})}
 function updateMapPinFilterCounts(){const counts=Object.fromEntries(mapPinGroups.map(group=>[group.id,0]));Object.values(cities).forEach(city=>{counts[cityPinGroup(city)]++});mapPinGroups.forEach(group=>{const count=$("map-pin-count-"+group.id);if(count)count.textContent=counts[group.id].toLocaleString("pl-PL")})}
 function setupMapPinFilters(){const panel=$("map-pin-filters");if(!panel)return;panel.querySelectorAll("[data-map-pin-filter]").forEach(input=>{const group=input.dataset.mapPinFilter;input.checked=mapPinVisibility[group]!==false;input.addEventListener("change",()=>{mapPinVisibility[group]=input.checked;try{localStorage.setItem("autostopem_map_pin_visibility",JSON.stringify(mapPinVisibility))}catch(_){}applyMapPinVisibility()})});updateMapPinFilterCounts();applyMapPinVisibility()}
 function cityPinTier(city){const type=city.type||"";if(type==="metropolis"||type==="regional_city")return "pin-xl";if(type==="medium_town")return "pin-large";if(type==="small_town"||type==="village_center")return "pin-medium";return "pin-small"}
 function cityPinSize(city){const tier=cityPinTier(city);return tier==="pin-xl"?20:tier==="pin-large"?17:tier==="pin-medium"?14:10}
function setRouteCityHighlight(cityId,active){
 const marker=cityLayers["world-map"]?.[cityId],city=cities[cityId];if(!marker||!city||!window.L)return;
 const status=markerStatus(cityId),pinSize=cityPinSize(city);
 marker.setIcon(L.divIcon({className:"city-pin-wrap",html:'<span class="city-pin '+status+(state.goalCity===cityId?" goal":"")+" "+cityPinTier(city)+(active?' route-hover':'')+'"></span>',iconSize:[pinSize+4,pinSize+4],iconAnchor:[(pinSize+4)/2,(pinSize+4)/2]}));
 marker.setZIndexOffset(active?1800:0);
}
function refreshMapMarkers(){
 Object.values(maps).forEach(map=>{
  Object.entries(cities).forEach(([key,c])=>{
   const marker=cityLayers[map._mapId]?.[key];if(!marker)return;
   const status=markerStatus(key);
   const pinSize=cityPinSize(c);marker.setIcon(L.divIcon({className:"city-pin-wrap",html:'<span class="city-pin '+status+(state.goalCity===key?" goal":"")+" "+cityPinTier(c)+'"></span>',iconSize:[pinSize+4,pinSize+4],iconAnchor:[(pinSize+4)/2,(pinSize+4)/2]}));
   marker.setZIndexOffset(0);
   marker.setTooltipContent(c.name+" · "+(status==="unknown"?"nieodkryte":status==="visited"?"odwiedzone":"odkryte")+(status==="unknown"?"":featureTooltip(c)));if(marker.getPopup())marker.setPopupContent(cityPopupHtml(key));
  });
 });
 applyMapPinVisibility();
}
function xpRequiredForNextLevel(level){return 80+(Math.max(1,Number(level)||1)-1)*60}
function addExperience(amount,reason){
 state.xp=Math.round((state.xp+Math.max(0,Number(amount)||0))*10)/10;let leveled=false;
 while(state.xp>=state.xpNext){state.xp=Math.round((state.xp-state.xpNext)*10)/10;state.level++;state.xpNext=xpRequiredForNextLevel(state.level);leveled=true}
 hud();if(leveled){addLog("Nowy poziom doświadczenia","Awans na poziom "+state.level+". Promień odkrywania wzrósł do "+discoveryRadius()+" km.");revealAround(state.city);toast("Awans! Poziom "+state.level+" — odkrywasz dalszą okolicę.")}else if(reason)toast("+"+Math.round(amount)+" XP · "+reason);
}
function discoveryDistance(a,b){
 const R=6371,p=Math.PI/180,dLat=(b.lat-a.lat)*p,dLon=(b.lon-a.lon)*p;
 const h=Math.sin(dLat/2)**2+Math.cos(a.lat*p)*Math.cos(b.lat*p)*Math.sin(dLon/2)**2;
 return 2*R*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));
}
function revealAtPoint(point){
 const radius=discoveryRadius();let changed=false;
 Object.entries(cities).forEach(([id,city])=>{
  if(!state.discovered.has(id)&&discoveryDistance({lat:point[0],lon:point[1]},city)<=radius){state.discovered.add(id);changed=true}
 });
 Object.values(maps).forEach(map=>{
  const id=map._mapId,old=discoveryLayers[id].__avatar;
  if(old){old.setLatLng(point);old.setRadius(radius*1000)}else discoveryLayers[id].__avatar=L.circle(point,{radius:radius*1000,color:"#78916a",weight:1,dashArray:"4 6",fillColor:"#91a477",fillOpacity:.12,opacity:.65,interactive:false}).addTo(map);
 });
 if(changed){populateDestinationSelector();refreshMapMarkers()}
}
function revealAround(key){
 state.discovered.add(key);revealAtPoint([cities[key].lat,cities[key].lon]);
 populateDestinationSelector();refreshMapMarkers();
}
function handleCityPopupAction(event){
 const goal=event.target.closest("[data-city-popup-goal]");
 if(goal){event.preventDefault();event.stopPropagation();setTravelGoal(goal.dataset.cityPopupGoal);return}
 if(event.target.closest("[data-city-popup-clear-goal]")){event.preventDefault();event.stopPropagation();clearTravelGoal();return}
 const button=event.target.closest("[data-city-popup-select]");
 if(button){event.preventDefault();event.stopPropagation();chooseCity(button.dataset.cityPopupSelect)}
}
function setTravelGoal(key){if(!cities[key]||key===state.city)return;state.goalCity=key;refreshMapMarkers();saveGame(true);toast("Cel wyprawy: "+cities[key].name+". Czerwona pinezka wskazuje wybrany kierunek.");}
function clearTravelGoal(){state.goalCity=null;refreshMapMarkers();saveGame(true);toast("Usunięto cel podróży.");}
function chooseCity(key){
 if(!state.discovered.has(key)){toast("To miejsce jest jeszcze nieodkryte. Zbliż się, aby poznać okolicę.");return}
 if(key===state.city){toast("Jesteś już w "+cities[key].name+".");return}
 if(state.trip){toast("Najpierw zakończ obecną podróż.");return}
 $("travel-destination").value=key;populateTransportOptions();preview();setScreen("world");
 if(maps["journey-map"]){maps["journey-map"].setView([cities[key].lat,cities[key].lon],9);drawRoute(key)}
 toast("Wybrano cel: "+cities[key].name+". Wybierz środek transportu.");
}
function makePlayerIcon(){
 return L.divIcon({className:"player-avatar-wrap",html:'<span class="player-avatar" style="'+avatarStyle()+'"><i class="avatar-head"></i><i class="avatar-hair"></i><i class="avatar-body"></i><i class="avatar-legs"></i></span>',iconSize:[26,34],iconAnchor:[13,17]});
}
function placePlayerMarker(mapId,latlng){
 const map=maps[mapId];if(!map)return;
 if(!playerLayers[mapId]){
  const marker=L.marker(latlng,{icon:makePlayerIcon(),zIndexOffset:1000,interactive:true}).addTo(map);
  marker.bindTooltip(avatarTooltipHtml(),{direction:"top",offset:[0,-18],className:"player-tooltip"});
  playerLayers[mapId]=marker;
 }else{playerLayers[mapId].setLatLng(latlng)}
}
function registerCityMarkers(){
 Object.entries(cities).forEach(([key,c])=>{
  Object.entries(maps).forEach(([mapId,map])=>{
   if(cityLayers[mapId]?.[key])return;
   const pinSize=cityPinSize(c);const marker=L.marker([c.lat,c.lon],{icon:L.divIcon({className:"city-pin-wrap",html:'<span class="city-pin unknown '+cityPinTier(c)+'"></span>',iconSize:[pinSize+4,pinSize+4],iconAnchor:[(pinSize+4)/2,(pinSize+4)/2]})}).addTo(map);
   bindCityMarker(marker,key,c);cityLayers[mapId][key]=marker;
  });
 });
}
function initMap(id){
 const container=document.getElementById(id);if(!container)return null;
 const map=L.map(container,{zoomControl:true,scrollWheelZoom:true}).setView([53.7,15.7],7);
 const tiles=L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,opacity:.43,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
 tileLayers[id]=tiles;cityLayers[id]={};discoveryLayers[id]={};routeLayers[id]=null;map._mapId=id;
 Object.entries(cities).forEach(([key,c])=>{
  const pinSize=cityPinSize(c);const marker=L.marker([c.lat,c.lon],{icon:L.divIcon({className:"city-pin-wrap",html:'<span class="city-pin unknown '+cityPinTier(c)+'"></span>',iconSize:[pinSize+4,pinSize+4],iconAnchor:[(pinSize+4)/2,(pinSize+4)/2]})}).addTo(map);
  bindCityMarker(marker,key,c);cityLayers[id][key]=marker;
 });
 maps[id]=map;if(state.city)placePlayerMarker(id,[cities[state.city].lat,cities[state.city].lon]);return map;
}
if(window.L){
 initMap("world-map");
 setupMapPinFilters();
 if(state.city)revealAround(state.city);refreshMapMarkers();
 const routeToggle=$("full-route-toggle");if(routeToggle){routeToggle.checked=showFullRoute;routeToggle.addEventListener("change",()=>{showFullRoute=routeToggle.checked;localStorage.setItem("autostopem_show_full_route",String(showFullRoute));renderFullRouteOverlay()})}
 renderFullRouteOverlay();
 $("map-zoom-in").onclick=()=>maps["world-map"].zoomIn();$("map-zoom-out").onclick=()=>maps["world-map"].zoomOut();
 $("map-home").onclick=()=>{if(state.city&&cities[state.city])maps["world-map"].setView([cities[state.city].lat,cities[state.city].lon],9);else maps["world-map"].setView([53.7,15.7],7)};
}
function buildRouteStops(from,to,geometry,totalDistance){
 const coords=geometry?.length>1?geometry:[[cities[from].lat,cities[from].lon],[cities[to].lat,cities[to].lon]];
 const lengths=[0];for(let i=1;i<coords.length;i++)lengths[i]=lengths[i-1]+discoveryDistance({lat:coords[i-1][0],lon:coords[i-1][1]},{lat:coords[i][0],lon:coords[i][1]});
 const total=lengths[lengths.length-1]||1,stops=[{id:from,progress:0}];
 Object.entries(cities).forEach(([id,city])=>{
  if(id===from||id===to)return;let best=Infinity,bestProgress=0;
  for(let i=1;i<coords.length;i++){
   const a=coords[i-1],b=coords[i],lat0=(a[0]+b[0]+city.lat)/3,scale=Math.cos(lat0*Math.PI/180),ax=a[1]*scale,ay=a[0],bx=b[1]*scale,by=b[0],px=city.lon*scale,py=city.lat,dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy||1))),qx=ax+t*dx,qy=ay+t*dy,dist=discoveryDistance({lat:city.lat,lon:city.lon},{lat:qy,lon:qx/scale});
   if(dist<best){best=dist;bestProgress=(lengths[i-1]+(lengths[i]-lengths[i-1])*t)/total}
  }
  if(best<=5.5)stops.push({id,progress:bestProgress});
 });
 stops.push({id:to,progress:1});stops.sort((a,b)=>a.progress-b.progress);
 return stops.filter((stop,i,arr)=>i===0||stop.id!==arr[i-1].id).map((stop,i,arr)=>({...stop,distance:Math.max(0,(arr[i+1]?.progress??stop.progress)-stop.progress)*(Number(totalDistance)||0)}));
}
function recordTravelSteps(trip){state.travelSteps.push({from:trip.from,to:trip.id,mode:trip.mode,distance:Number(trip.distance)||0,date:state.date.toISOString()});}
function renderTravelSteps(){
 const list=$("statistics-route-list"),count=$("statistics-step-count"),total=$("statistics-route-distance"),visited=$("statistics-visited-count");if(!list)return;
 const history=state.travelHistory||[],legacy=state.travelSteps||[],source=history.length?history:legacy;
 const modes=["hitchhike","bus","walk","train","plane","ship"],modeDistance=Object.fromEntries(modes.map(mode=>[mode,0]));let totalDistance=0,totalHours=0;
 source.forEach(t=>{const distance=Number(t.distance)||0,mode=(t.mode==="ferry"||t.mode==="ship")?"ship":t.mode;totalDistance+=distance;if(modeDistance[mode]!==undefined)modeDistance[mode]+=distance;const duration=Number(t.hours)||((speeds[t.mode]&&distance>0)?distance/speeds[t.mode]:0);totalHours+=duration});
 if(visited)visited.textContent=state.visited.size;if(count)count.textContent=source.length;if(total)total.textContent=totalDistance.toFixed(1).replace(".",",")+" km";
 const timeEl=$("statistics-total-time");if(timeEl)timeEl.textContent=formatGameDuration(totalHours);modes.forEach(mode=>{const el=$("statistics-mode-"+mode);if(el)el.textContent=modeDistance[mode].toFixed(1).replace(".",",")+" km"});
 if(!source.length){list.innerHTML='<div class="route-history-empty">Twoje podróże pojawią się tutaj po dotarciu do pierwszego celu.</div>';return}
 list.innerHTML=source.map((step,i)=>'<div class="route-history-step"><span class="route-history-number">'+(i+1)+'</span><div><b>'+escapeHtml(cities[step.from]?.name||step.from)+' → '+escapeHtml(cities[step.to]?.name||step.to)+'</b><small>'+(modeNames[step.mode]||"podróż")+' · '+(Number(step.distance)||0).toFixed(1).replace(".",",")+' km</small></div></div>').join("");
}

let busBookingInProgress=false,timetableAccessMode="phone";
function timetableMode(){return $("timetable-mode")?.value==="train"?"train":"bus"}
let scheduledTicketCache=new Map();
function timetableMode(){return $("timetable-mode")?.value==="train"?"train":"bus"}
function serviceRoutes(mode="bus"){return timetableRoutes[mode]||[]}
function transportRouteDestinations(from,mode="bus"){
 const ids=new Set();
 serviceRoutes(mode).forEach(route=>{const index=route.stops.findIndex(stop=>stop.cityId===from);if(index<0)return;route.stops.slice(index+1).forEach(stop=>{if(cities[stop.cityId])ids.add(stop.cityId)})});
 return [...ids].sort((a,b)=>cities[a].name.localeCompare(cities[b].name,"pl"));
}
function scheduledTripsFrom(from,mode="bus",daysAhead=14){
 const routes=serviceRoutes(mode),trips=[],dayNames=["sun","mon","tue","wed","thu","fri","sat"];
 const firstDay=new Date(state.date);firstDay.setHours(0,0,0,0);
 for(let offset=0;offset<=daysAhead;offset++){
  const serviceDate=new Date(firstDay.getTime()+offset*86400000),dayName=dayNames[serviceDate.getDay()];
  routes.forEach(route=>{
   if(!route.days.includes(dayName))return;
   const boardIndex=route.stops.findIndex(stop=>stop.cityId===from);
   if(boardIndex<0||boardIndex>=route.stops.length-1)return;
   route.departures.forEach(clock=>{
    const [hour,minute]=clock.split(":").map(Number),originDeparture=new Date(serviceDate);
    originDeparture.setHours(hour,minute,0,0);
    const boardStop=route.stops[boardIndex],departureAt=new Date(originDeparture.getTime()+boardStop.departureMinute*60000);
    if(departureAt<=state.date)return;
    for(let destinationIndex=boardIndex+1;destinationIndex<route.stops.length;destinationIndex++){
     const destinationStop=route.stops[destinationIndex];
     if(!cities[destinationStop.cityId])continue;
     const arrivalAt=new Date(originDeparture.getTime()+destinationStop.arrivalMinute*60000);
     const durationMinutes=Math.max(1,Math.round((arrivalAt-departureAt)/60000));
     let distance=0;
     for(let i=boardIndex;i<destinationIndex;i++){
      const a=cities[route.stops[i].cityId],b=cities[route.stops[i+1].cityId];
      if(a&&b)distance+=km(a,b);
     }
     const segmentStops=route.stops.slice(boardIndex,destinationIndex+1).map(stop=>({cityId:stop.cityId,arrivalMinute:stop.arrivalMinute,departureMinute:stop.departureMinute}));
     const token=[route.id,serviceDate.toISOString().slice(0,10),clock,boardIndex,destinationIndex].join("|");
     trips.push({token,routeId:route.id,lineName:route.name,from,to:destinationStop.cityId,mode,departureAt,arrivalAt,durationMinutes,distance,stops:segmentStops});
    }
   });
  });
 }
 return trips.sort((a,b)=>a.departureAt-b.departureAt||a.arrivalAt-b.arrivalAt);
}
function transportFare(distance,mode="bus"){return Math.max(mode==="train"?18:8,Math.round(distance*(mode==="train"?.72:.42)*100)/100)}
function busFare(distance){return transportFare(distance,"bus")}
function legacyServiceFrequency(cityId,mode="bus"){const type=cities[cityId]?.type||"small_town";return mode==="train"?(type==="metropolis"?240:type==="regional_city"?360:480):(type==="metropolis"||type==="regional_city"?60:type==="medium_town"?120:180)}
function legacyBusServiceFrequency(id){return legacyServiceFrequency(id,"bus")}
function legacyTransportRouteDestinations(from,mode="bus"){return Object.entries(transportLinks).flatMap(([key,modes])=>{if(!modes.includes(mode))return [];const [a,b]=key.split("|"),to=a===from?b:b===from?a:null;if(!to||!cities[to])return [];if(mode==="train"&&(km(cities[from],cities[to])<120||!cities[from].features?.includes("rail_station")||!cities[to].features?.includes("rail_station")))return [];return [to]}).sort((a,b)=>cities[a].name.localeCompare(cities[b].name,"pl"))}
function busRouteDestinations(from){return legacyTransportRouteDestinations(from,"bus")}
function legacyNextTransportDepartures(from,to,count=2,mode="bus"){const frequency=legacyServiceFrequency(from,mode),hash=[...String(from+"|"+to+"|"+mode)].reduce((n,ch)=>n+ch.charCodeAt(0),0),offset=mode==="train"?(hash%4)*15:(hash%3)*10,first=mode==="train"?300:360,last=mode==="train"?1380:1320,out=[];for(let day=0;day<8&&out.length<count;day++){const base=new Date(state.date);base.setDate(base.getDate()+day);base.setHours(0,0,0,0);for(let minute=first+offset;minute<=last;minute+=frequency){const dep=new Date(base.getTime()+minute*60000);if(dep>state.date)out.push(dep);if(out.length>=count)break}}return out}
function legacyNextBusDepartures(from,to,count=2){return legacyNextTransportDepartures(from,to,count,"bus")}
function transportFare(distance,mode="bus"){return Math.max(mode==="train"?18:8,Math.round(distance*(mode==="train"?.72:.42)*100)/100)}
function busFare(distance){return transportFare(distance,"bus")}
function legacyRenderBusTimetable(){const board=$("bus-timetable-list");if(!board)return;const mode=timetableMode(),train=mode==="train",noun=train?"pociągów":"autobusów";if(!state.hasPhone&&timetableAccessMode!=="station"){board.innerHTML='<div class="timetable-empty"><b>📵 Nie masz telefonu</b><p>Skorzystaj z dworca lub przystanku w aktualnej miejscowości. Telefon pozwala sprawdzać rozkłady z dowolnego miejsca.</p></div>';return}const search=($("timetable-search")?.value||"").trim().toLocaleLowerCase("pl");if(state.pendingBusTicket){const t=state.pendingBusTicket,dep=new Date(t.departureAt),mins=Math.max(0,Math.ceil((dep-state.date)/60000)),name=t.mode==="train"?"pociąg":"autobus";board.innerHTML='<div class="bus-ticket-wait"><b>🎫 Masz kupiony bilet · '+name.toUpperCase()+'</b><strong>'+escapeHtml(cities[t.from]?.name||t.from)+' → '+escapeHtml(cities[t.id]?.name||t.id)+'</strong><span>Odjazd: '+dep.toLocaleDateString("pl-PL",{day:"2-digit",month:"2-digit"})+' · '+dep.toLocaleTimeString("pl-PL",{hour:"2-digit",minute:"2-digit"})+'</span><span>Do odjazdu: '+formatGameDuration(mins/60)+'</span><small>Możesz korzystać z usług i sklepów w '+escapeHtml(cities[t.from]?.name||"tej miejscowości")+' aż do odjazdu.</small><button class="secondary-small" data-cancel-bus-ticket>ANULUJ BILET</button></div>';return}if(state.trip){board.innerHTML='<div class="timetable-empty"><b>Jesteś w podróży</b><p>Rozkład '+noun+' będzie dostępny po dotarciu do '+escapeHtml(cities[state.trip.id]?.name||"celu")+'.</p></div>';return}const destinations=legacyTransportRouteDestinations(state.city,mode).filter(id=>!search||cities[id].name.toLocaleLowerCase("pl").includes(search));if(!destinations.length){board.innerHTML='<div class="timetable-empty"><b>Brak '+noun+' z tej miejscowości</b><p>'+(train?"Pociągi obsługują tu przede wszystkim dalekobieżne połączenia między większymi węzłami.":"W bazie nie ma jeszcze bezpośredniego połączenia autobusowego.")+'</p></div>';return}const cards=[];destinations.forEach(id=>{const distance=routeCache[state.city+"-"+id]?.distance||routeCache[id+"-"+state.city]?.distance||km(cities[state.city],cities[id]);legacyNextTransportDepartures(state.city,id,2,mode).forEach(dep=>{const hours=distance/speeds[mode],arr=new Date(dep.getTime()+hours*3600000),cost=transportFare(distance,mode);cards.push({id,dep,arr,distance,hours,cost})})});cards.sort((x,y)=>x.dep-y.dep);const icon=train?"🚆":"🚌",heading=train?"ODJAZDY POCIĄGÓW DALEKOBIEŻNYCH":"ODJAZDY AUTOBUSÓW";board.innerHTML='<div class="timetable-heading">'+icon+' '+heading+'</div>'+cards.map(x=>'<article class="bus-departure"><div class="bus-time"><b>'+x.dep.toLocaleTimeString("pl-PL",{hour:"2-digit",minute:"2-digit"})+'</b><small>'+x.dep.toLocaleDateString("pl-PL",{day:"2-digit",month:"2-digit"})+'</small></div><div class="bus-route"><strong>'+escapeHtml(cities[state.city].name)+' → '+escapeHtml(cities[x.id].name)+'</strong><small>Przyjazd '+x.arr.toLocaleTimeString("pl-PL",{hour:"2-digit",minute:"2-digit"})+' · '+formatGameDuration(x.hours)+' · '+x.distance.toFixed(1).replace(".",",")+' km</small></div><div class="bus-price"><b>'+x.cost.toFixed(2).replace(".",",")+' zł</b><button data-book-bus="'+x.id+'" data-mode="'+mode+'" data-departure="'+x.dep.toISOString()+'" '+(state.cash<x.cost?'disabled':'')+'>KUP BILET</button></div></article>').join("")}

function renderScheduledBusTimetable(){
 const board=$("bus-timetable-list");if(!board)return;
 const mode=timetableMode(),train=mode==="train",noun=train?"pociągów":"autobusów";
 if(!state.hasPhone&&timetableAccessMode!=="station"){
  board.innerHTML='<div class="timetable-empty"><b>📵 Nie masz telefonu</b><p>Skorzystaj z dworca lub przystanku w aktualnej miejscowości. Telefon pozwala sprawdzać rozkłady z dowolnego miejsca.</p></div>';return;
 }
 const search=($("timetable-search")?.value||"").trim().toLocaleLowerCase("pl");
 if(state.pendingBusTicket){
  const t=state.pendingBusTicket,dep=new Date(t.departureAt),mins=Math.max(0,Math.ceil((dep-state.date)/60000)),name=t.mode==="train"?"pociąg":"autobus";
  const arrival=t.arrivalAt?new Date(t.arrivalAt):new Date(dep.getTime()+(Number(t.hours)||0)*3600000);
  board.innerHTML='<div class="bus-ticket-wait"><b>🎫 Masz kupiony bilet · '+name.toUpperCase()+'</b><strong>'+escapeHtml(cities[t.from]?.name||t.from)+' → '+escapeHtml(cities[t.id]?.name||t.id)+'</strong>'+(t.lineName?'<span>'+escapeHtml(t.lineName)+'</span>':'')+'<span>Odjazd: '+dep.toLocaleDateString("pl-PL",{day:"2-digit",month:"2-digit"})+' · '+dep.toLocaleTimeString("pl-PL",{hour:"2-digit",minute:"2-digit"})+'</span><span>Przyjazd: '+arrival.toLocaleDateString("pl-PL",{day:"2-digit",month:"2-digit"})+' · '+arrival.toLocaleTimeString("pl-PL",{hour:"2-digit",minute:"2-digit"})+'</span><span>Do odjazdu: '+formatGameDuration(mins/60)+'</span><small>Możesz korzystać z usług i sklepów w '+escapeHtml(cities[t.from]?.name||"tej miejscowości")+' aż do odjazdu.</small><button class="secondary-small" data-cancel-bus-ticket>ANULUJ BILET</button></div>';return;
 }
 if(state.trip){board.innerHTML='<div class="timetable-empty"><b>Jesteś w podróży</b><p>Rozkład '+noun+' będzie dostępny po dotarciu do '+escapeHtml(cities[state.trip.id]?.name||"celu")+'.</p></div>';return}
 const destinations=transportRouteDestinations(state.city,mode);
 const trips=scheduledTripsFrom(state.city,mode).filter(trip=>!search||cities[trip.to]?.name.toLocaleLowerCase("pl").includes(search));
 if(!destinations.length||!trips.length){
  board.innerHTML='<div class="timetable-empty"><b>Brak '+noun+' z tej miejscowości</b><p>'+(train?"W bazie nie ma jeszcze zaplanowanych kursów kolejowych z tej stacji.":"W bazie nie ma jeszcze zaplanowanych kursów autobusowych z tego przystanku.")+'</p></div>';return;
 }
 scheduledTicketCache=new Map();
 const visible=trips.slice(0,32),cards=visible.map((trip,index)=>{
  const token="schedule-"+index;scheduledTicketCache.set(token,trip);
  const dep=trip.departureAt,arr=trip.arrivalAt,cost=transportFare(trip.distance,mode);
  const via=trip.stops.slice(1,-1).map(stop=>cities[stop.cityId]?.name||stop.cityId);
  const dateLabel=dep.toLocaleDateString("pl-PL",{day:"2-digit",month:"2-digit"});
  return '<article class="bus-departure"><div class="bus-time"><b>'+dep.toLocaleTimeString("pl-PL",{hour:"2-digit",minute:"2-digit"})+'</b><small>'+dateLabel+'</small></div><div class="bus-route"><strong>'+escapeHtml(cities[trip.to].name)+'</strong><small>Przyjazd '+arr.toLocaleTimeString("pl-PL",{hour:"2-digit",minute:"2-digit"})+' · '+formatGameDuration(trip.durationMinutes/60)+' · '+trip.distance.toFixed(1).replace(".",",")+' km</small><small>'+escapeHtml(trip.lineName)+(via.length?' · przez '+escapeHtml(via.join(", ")):"")+'</small></div><div class="bus-price"><b>'+cost.toFixed(2).replace(".",",")+' zł</b><button data-schedule-ticket="'+token+'" '+(state.cash<cost?'disabled':'')+'>KUP BILET</button></div></article>';
 }).join("");
 const icon=train?"🚆":"🚌",heading=train?"ODJAZDY POCIĄGÓW":"ODJAZDY AUTOBUSÓW";
 board.innerHTML='<div class="timetable-heading">'+icon+' '+heading+'</div>'+cards;
}

function renderBusTimetable(){if(APP_PLATFORM==="mobile")return legacyRenderBusTimetable();return renderScheduledBusTimetable();}
async function bookScheduledDeparture(token){
 const trip=scheduledTicketCache.get(token);
 if(!trip)return toast("Odśwież tablicę odjazdów i wybierz kurs ponownie.");
 if(state.trip||state.pendingBusTicket)return;
 if(state.city!==trip.from)return toast("Nie jesteś już na tej stacji.");
 if(!(trip.departureAt>state.date))return toast("Ten kurs już odjechał.");
 busBookingInProgress=true;
 const from=state.city,route=await fetchRoadRoute(from,trip.to);
 busBookingInProgress=false;
 if(state.city!==from||trip.departureAt<=state.date)return toast("Kurs odjechał, zanim udało się kupić bilet.");
 const distance=trip.distance,hours=trip.durationMinutes/60,cost=transportFare(distance,trip.mode);
 if(state.cash<cost)return toast("Nie masz wystarczającej ilości pieniędzy na bilet.");
 state.cash-=cost;
 state.pendingBusTicket={from,id:trip.to,mode:trip.mode,departureAt:trip.departureAt.toISOString(),arrivalAt:trip.arrivalAt.toISOString(),distance,hours,cost,geometry:route?.geometry||null,routeStops:buildRouteStops(from,trip.to,route?.geometry||null,distance),routeSource:route?"OSM":"estimate",lineId:trip.routeId,lineName:trip.lineName,scheduledStops:trip.stops};
 addLog("Kupiono bilet "+(trip.mode==="train"?"kolejowy":"autobusowy"),"Linia: "+trip.lineName+". Trasa: "+cities[from].name+" → "+cities[trip.to].name+". Odjazd: "+trip.departureAt.toLocaleString("pl-PL",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})+". Przyjazd: "+trip.arrivalAt.toLocaleString("pl-PL",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})+". Cena: "+cost.toFixed(2)+" zł.");
 renderBusTimetable();hud();saveGame(true);toast("Bilet kupiony. Kurs odjedzie zgodnie z rozkładem!");
}
async function legacyBookBusDeparture(to,departureAt,mode="bus"){if(state.trip||state.pendingBusTicket)return;if(!legacyTransportRouteDestinations(state.city,mode).includes(to))return toast("Brak takiego połączenia.");const departure=new Date(departureAt);if(!(departure>state.date))return toast("Ten kurs już odjechał.");busBookingInProgress=true;const from=state.city,route=await fetchRoadRoute(from,to);busBookingInProgress=false;if(departure<=state.date)return toast("Kurs odjechał, zanim udało się kupić bilet.");const distance=route?.distance||km(cities[from],cities[to]),hours=distance/speeds[mode],cost=transportFare(distance,mode);if(state.cash<cost)return toast("Nie masz wystarczającej ilości pieniędzy na bilet.");state.cash-=cost;state.pendingBusTicket={from,id:to,mode,departureAt:departure.toISOString(),distance,hours,cost,geometry:route?.geometry||null,routeStops:buildRouteStops(from,to,route?.geometry||null,distance),routeSource:route?"OSM":"estimate"};const plannedArrival=new Date(departure.getTime()+hours*3600000);addLog("Kupiono bilet "+(mode==="train"?"kolejowy":"autobusowy"),"Trasa: "+cities[from].name+" → "+cities[to].name+". Odjazd: "+departure.toLocaleString("pl-PL",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})+". Planowany przyjazd: "+plannedArrival.toLocaleString("pl-PL",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})+". Cena: "+cost.toFixed(2)+" zł.");renderBusTimetable();hud();saveGame(true);toast("Bilet kupiony. Pamiętaj o godzinie odjazdu!")}
function cancelBusTicket(){if(!state.pendingBusTicket)return;const ticket=state.pendingBusTicket;state.cash+=ticket.cost;state.pendingBusTicket=null;addLog("Anulowano bilet "+(ticket.mode==="train"?"kolejowy":"autobusowy"),"Anulowano bilet do "+cities[ticket.id].name+". Zwrócono pełną kwotę.");renderBusTimetable();hud();saveGame(true);toast("Bilet anulowany, pieniądze zwrócone.")}
function departOnBus(){const ticket=state.pendingBusTicket;if(!ticket||state.trip)return;state.pendingBusTicket=null;const mode=ticket.mode||"bus",name=mode==="train"?"Pociąg":"Autobus";state.trip={...ticket,mode,start:Date.now(),duration:ticket.hours*180000,from:ticket.from,departureDate:ticket.departureAt,startedAt:ticket.departureAt};$("start-shop-modal")?.classList.add("hidden");activeShopType=null;refreshAvatarMarkers();$("trip-progress").classList.remove("hidden");$("trip-title").textContent=name+" do: "+cities[ticket.id].name;$("start-travel").disabled=true;addLog("Odjazd "+(mode==="train"?"pociągu":"autobusu"),name+" rusza z "+cities[ticket.from].name+" do "+cities[ticket.id].name+".");renderBusTimetable();hud();preview();saveGame(true);updateTrip()}
function advanceBusDeparture(){if(state.pendingBusTicket&&state.date>=new Date(state.pendingBusTicket.departureAt))departOnBus()}
function selectedTrip(){
 const id=$("travel-destination").value,mode=$("travel-mode").value;if(!id||!cities[id]||!state.discovered.has(id)||id===state.city||!availableModes(state.city,id).includes(mode))return null;
 const a=cities[state.city],b=cities[id],route=routeCache[state.city+"-"+id]||routeCache[id+"-"+state.city];
 const distance=route?route.distance:km(a,b);const hours=distance/speeds[mode],cost=(mode==="bus"||mode==="train")?Math.max(8,distance*fares[mode]):0;
 return{id,mode,distance,hours,cost,geometry:route?.geometry||null,routeStops:buildRouteStops(state.city,id,route?.geometry||null,route?.distance||distance),routeSource:route?"OSM":"estimate"};
}
async function fetchRoadRoute(from,to){
 const key=from+"-"+to;if(routeCache[key])return routeCache[key];
 const a=cities[from],b=cities[to],url="https://router.project-osrm.org/route/v1/driving/"+a.lon+","+a.lat+";"+b.lon+","+b.lat+"?overview=full&geometries=geojson&steps=false";
 try{
  const response=await fetch(url);if(!response.ok)throw new Error("Routing HTTP "+response.status);
  const data=await response.json();if(data.code!=="Ok"||!data.routes?.length)throw new Error("No route");
  const route={distance:data.routes[0].distance/1000,duration:data.routes[0].duration/3600,geometry:data.routes[0].geometry.coordinates.map(p=>[p[1],p[0]])};
  routeCache[key]=route;routeCache[to+"-"+from]={...route,geometry:[...route.geometry].reverse()};return route;
 }catch(error){console.warn("Nie udało się pobrać trasy drogowej:",error);return null}
}
function clearHitchhikeOfferRoute(){
 Object.entries(hitchhikeOfferLayers).forEach(([id,line])=>{if(maps[id]?.hasLayer(line))maps[id].removeLayer(line);delete hitchhikeOfferLayers[id]});
 activeHitchhikeOfferKey=null;
}
function drawHitchhikeOfferRoute(offer){
 if(!window.L||!offer?.geometry?.length)return;
 const coords=offer.geometry,key=offer.from+"-"+offer.destinationId+"-"+coords.length+"-"+coords[0].join(",")+"-"+coords[coords.length-1].join(",");
 Object.keys(maps).forEach(id=>{
  const map=maps[id];if(!map)return;
  if(!hitchhikeOfferLayers[id])hitchhikeOfferLayers[id]=L.polyline(coords,{color:"#e5a84f",weight:5,opacity:.96,lineCap:"round",lineJoin:"round",dashArray:"10 7",interactive:false}).addTo(map);
  else hitchhikeOfferLayers[id].setLatLngs(coords);
 });
 if(activeHitchhikeOfferKey!==key){
  const map=maps["world-map"]||Object.values(maps)[0];
  if(map){const bounds=L.latLngBounds(coords);map.fitBounds(bounds,{padding:[42,42],maxZoom:10});}
  activeHitchhikeOfferKey=key;
 }
}
function paintRoute(mapId,coords,style){
 const map=maps[mapId];if(!map)return;
 if(routeLayers[mapId])map.removeLayer(routeLayers[mapId]);
 routeLayers[mapId]=L.polyline(coords,style).addTo(map);
}
async function drawRoute(id){
 const from=state.city;activeRoute=id;routePending=true;$("start-travel").disabled=true;const route=await fetchRoadRoute(from,id);
 if(activeRoute!==id)return;routePending=false;
 const coords=route?.geometry||[[cities[from].lat,cities[from].lon],[cities[id].lat,cities[id].lon]];
 Object.keys(maps).forEach(mapId=>paintRoute(mapId,coords,{color:"#bd8a55",weight:3,dashArray:"7 7",opacity:.9}));
 preview();
}
function renderFullRouteOverlay(){
 Object.keys(maps).forEach(mapId=>{const map=maps[mapId];if(!map)return;(completedRouteLayers[mapId]||[]).forEach(line=>{if(map.hasLayer(line))map.removeLayer(line)});completedRouteLayers[mapId]=[];if(!showFullRoute)return;
  const routeRecords=state.travelHistory?.length?state.travelHistory:(state.travelSteps||[]);routeRecords.forEach(t=>{if(!cities[t.from]||!cities[t.to])return;const coords=t.geometry?.length>1?t.geometry:[[cities[t.from].lat,cities[t.from].lon],[cities[t.to].lat,cities[t.to].lon]];const line=L.polyline(coords,{color:"#20bd59",weight:4,opacity:.9,lineCap:"round",lineJoin:"round",interactive:false}).addTo(map);completedRouteLayers[mapId].push(line)});
 });
}
function drawCompletedRoute(){renderFullRouteOverlay()}
function formatGameDuration(hours){
 const total=Math.max(0,Math.round(hours*60)),days=Math.floor(total/1440),h=Math.floor((total%1440)/60),m=total%60;
 return (days?days+"d ":"")+h+"h "+String(m).padStart(2,"0")+"m";
}
function pointAlongRoute(coords,pct){
 if(!coords?.length)return null;if(coords.length===1)return coords[0];
 const lengths=[];let total=0;
 for(let i=1;i<coords.length;i++){const d=km({lat:coords[i-1][0],lon:coords[i-1][1]},{lat:coords[i][0],lon:coords[i][1]});lengths.push(d);total+=d}
 let target=total*Math.max(0,Math.min(1,pct)),walked=0;
 for(let i=0;i<lengths.length;i++){if(walked+lengths[i]>=target){const f=lengths[i]?(target-walked)/lengths[i]:0;return [coords[i][0]+(coords[i+1][0]-coords[i][0])*f,coords[i][1]+(coords[i+1][1]-coords[i][1])*f]}walked+=lengths[i]}
 return coords[coords.length-1];
}
function routePrefix(coords,pct){
 if(!coords?.length)return [];
 if(coords.length===1)return [coords[0]];
 const ratio=Math.max(0,Math.min(1,pct)),lengths=[];let total=0;
 for(let i=1;i<coords.length;i++){const d=km({lat:coords[i-1][0],lon:coords[i-1][1]},{lat:coords[i][0],lon:coords[i][1]});lengths.push(d);total+=d}
 const target=total*ratio,result=[coords[0]];let walked=0;
 for(let i=0;i<lengths.length;i++){
  if(walked+lengths[i]>=target){
   const f=lengths[i]?(target-walked)/lengths[i]:0;
   result.push([coords[i][0]+(coords[i+1][0]-coords[i][0])*f,coords[i][1]+(coords[i+1][1]-coords[i][1])*f]);
   break;
  }
  result.push(coords[i+1]);walked+=lengths[i];
 }
 return result;
}
const activeTrailLayers={},activeTripRouteLayers={};
function clearActiveTrail(){
 Object.entries(activeTrailLayers).forEach(([id,line])=>{if(maps[id]?.hasLayer(line))maps[id].removeLayer(line);delete activeTrailLayers[id]});
}
function clearActiveTripRoute(){
 Object.entries(activeTripRouteLayers).forEach(([id,line])=>{if(maps[id]?.hasLayer(line))maps[id].removeLayer(line);delete activeTripRouteLayers[id]});
}
function drawActiveTripRoute(trip){
 if(!window.L||!trip)return;
 const coords=trip.geometry?.length?trip.geometry:[[cities[trip.from].lat,cities[trip.from].lon],[cities[trip.id].lat,cities[trip.id].lon]];
 Object.keys(maps).forEach(id=>{
  const map=maps[id];if(!map)return;
  if(!activeTripRouteLayers[id])activeTripRouteLayers[id]=L.polyline(coords,{color:"#e5a84f",weight:5,opacity:.96,lineCap:"round",lineJoin:"round",dashArray:"10 7",interactive:false}).addTo(map);
  else activeTripRouteLayers[id].setLatLngs(coords);
 });
}
function updatePlayerMarker(trip,pct){
 const coords=trip.geometry||[[cities[trip.from].lat,cities[trip.from].lon],[cities[trip.id].lat,cities[trip.id].lon]];
 drawActiveTripRoute(trip);
 const point=pointAlongRoute(coords,pct),trail=routePrefix(coords,pct);if(point)revealAtPoint(point);
 Object.keys(maps).forEach(id=>{
  if(point)placePlayerMarker(id,point);
  if(!activeTrailLayers[id])activeTrailLayers[id]=L.polyline(trail,{color:"#20bd59",weight:4,opacity:.96,lineCap:"round",lineJoin:"round",interactive:false}).addTo(maps[id]);
  else activeTrailLayers[id].setLatLngs(trail);
 });
}
function tripProgress(trip,now=Date.now()){
 const duration=Math.max(1,Number(trip.duration)||1),elapsed=Math.max(0,now-trip.start);
 return {elapsed,left:Math.max(0,duration-elapsed),ratio:Math.max(0,Math.min(1,elapsed/duration))};
}
function preview(){
 const t=selectedTrip();$("start-travel").disabled=!t||!!state.trip||routePending;
 if(!t){$("route-preview").textContent=state.trip?"Podróż trwa. Możesz śledzić jej postęp poniżej.":"Wybierz miasto na mapie lub z listy, aby zobaczyć orientacyjny dystans, czas i koszt.";return}
 const source=t.routeSource==="OSM"?"Trasa drogowa OpenStreetMap":"Wstępny szacunek (linia między miastami)";
 $("route-preview").innerHTML="<b>"+cities[state.city].name+" → "+cities[t.id].name+"</b><br>Dystans: "+t.distance.toFixed(1)+" km<br>Czas podróży: "+formatGameDuration(t.hours)+" · około "+Math.ceil(t.hours*3)+" min przy komputerze<br>Środek transportu: "+modeNames[t.mode]+"<br>Szacowany koszt: "+t.cost.toFixed(2)+" zł<br><small>"+source+"</small>";
}
$("travel-destination").addEventListener("change",()=>{populateTransportOptions();preview();const t=selectedTrip();if(t)drawRoute(t.id);else{activeRoute=null;Object.keys(maps).forEach(id=>{if(routeLayers[id]){maps[id].removeLayer(routeLayers[id]);routeLayers[id]=null}})}});
$("travel-mode").addEventListener("change",()=>{preview();const t=selectedTrip();if(t)drawRoute(t.id)});
$("start-travel").addEventListener("click",()=>{
 const t=selectedTrip();if(!t||state.trip||routePending||state.pendingBusTicket)return;if(t.mode==="bus"||t.mode==="train"){if(!state.hasPhone){toast("Aby kupić bilet, odwiedź dworzec autobusowy lub kolejowy w tej miejscowości albo skorzystaj z telefonu.");return;}timetableAccessMode="phone";$("timetable-mode").value=t.mode;setScreen("phone");renderBusTimetable();toast("Wybierz konkretną godzinę odjazdu w rozkładzie jazdy.");return}if(t.cost>state.cash){toast("Nie masz wystarczającej ilości pieniędzy.");return}
 state.cash-=t.cost;state.trip={...t,start:Date.now(),duration:t.hours*180000,from:state.city,departureDate:state.date.toISOString(),startedAt:state.date.toISOString()};$("start-shop-modal")?.classList.add("hidden");activeShopType=null;refreshAvatarMarkers();
 $("trip-progress").classList.remove("hidden");$("trip-title").textContent="Podróż do: "+cities[t.id].name;$("start-travel").disabled=true;renderHitchhikePanel();
 addLog("Rozpoczęcie podróży","Wyruszasz z "+cities[state.city].name+" do "+cities[t.id].name+" "+modeNames[t.mode]+".");hud();preview();saveGame(true);updateTrip();
});
function finishTrip(){
 const t=state.trip;if(!t)return;
 if(RACE_MODE){state.city=t.id;state.visited.add(t.id);state.trip=null;state.hitchhike={active:false,searching:false,waitedHours:0,totalWaitedHours:0,nextAt:0,offer:null,offerTimeLeftHours:0};state.hitchhikeWaitingHours=0;stopTripAnimation();clearActiveTrail();clearActiveTripRoute();refreshAvatarMarkers();Object.keys(maps).forEach(mapId=>placePlayerMarker(mapId,[cities[state.city].lat,cities[state.city].lon]));refreshMapMarkers();hud();saveGame(true);return;}
 const startedAt=t.departureDate||t.startedAt||state.date.toISOString(),finishedAt=state.date.toISOString(),durationHours=Number(t.hours)||((Number(t.duration)||0)/180000);state.travelHistory.push({from:t.from,to:t.id,mode:t.mode,distance:Number(t.distance)||0,hours:durationHours,startedAt,finishedAt,geometry:Array.isArray(t.geometry)?t.geometry:null});state.city=t.id;state.visited.add(t.id);recordTravelSteps(t);const xpMultiplier={hitchhike:1,walk:.5,bus:.15,train:.1,ferry:.1,ship:.1,plane:.05}[t.mode]??.1;addExperience(t.distance*xpMultiplier,"pokonany dystans: "+t.distance.toFixed(1)+" km · "+Math.round(xpMultiplier*100)+"% XP");revealAround(t.id);
 clearActiveTrail();clearActiveTripRoute();drawCompletedRoute(t.from,t.id,t.geometry);addLog("Przyjazd do "+cities[t.id].name,"Dotarłeś na miejsce. Pokonany dystans: "+t.distance.toFixed(1)+" km. Odkryto okolicę w promieniu 25 km.");
 state.trip=null;state.hitchhike={active:false,searching:false,waitedHours:0,totalWaitedHours:0,nextAt:0,offer:null,offerTimeLeftHours:0};state.hitchhikeWaitingHours=0;stopTripAnimation();clearActiveTrail();clearActiveTripRoute();refreshAvatarMarkers();$("trip-progress").classList.add("hidden");$("travel-destination").value="";populateTransportOptions();$("trip-progress-fill").style.width="100%";Object.keys(maps).forEach(id=>placePlayerMarker(id,[cities[state.city].lat,cities[state.city].lon]));
 Object.values(maps).forEach(m=>m.setView([cities[state.city].lat,cities[state.city].lon],9));
 refreshMapMarkers();renderFullRouteOverlay();hud();preview();renderHitchhikePanel();renderWorkActivities();renderBusTimetable();fetchWeather();saveGame(true);toast("Dotarłeś do "+cities[state.city].name+"! Okolica została odkryta.");
}
let tripAnimationFrame=null;
function animateTripMarker(){
 if(!state.trip){tripAnimationFrame=null;return}
 const t=state.trip,progress=tripProgress(t),pct=progress.ratio*100;
 updatePlayerMarker(t,progress.ratio);
 tripAnimationFrame=requestAnimationFrame(animateTripMarker);
}
function startTripAnimation(){
 if(tripAnimationFrame===null&&state.trip)tripAnimationFrame=requestAnimationFrame(animateTripMarker);
}
function stopTripAnimation(){
 if(tripAnimationFrame!==null)cancelAnimationFrame(tripAnimationFrame);
 tripAnimationFrame=null;
}
function updateTrip(){
 if(!state.trip)return;const t=state.trip,progress=tripProgress(t),left=progress.left,pct=progress.ratio*100;
 $("trip-progress-fill").style.width=pct+"%";$("trip-remaining").textContent="Pozostało: "+formatGameDuration(left/180000)+" w grze · ok. "+Math.ceil(left/60000)+" min rzeczywistych";const panelFill=$("location-trip-progress-fill"),panelRemaining=$("location-trip-remaining");if(panelFill)panelFill.style.width=pct+"%";if(panelRemaining)panelRemaining.textContent="Pozostało: "+formatGameDuration(left/180000)+" w grze · ok. "+Math.ceil(left/60000)+" min rzeczywistych";
 updatePlayerMarker(t,progress.ratio);startTripAnimation();
 if(left<=0){stopTripAnimation();finishTrip()}
}
$("cancel-travel").addEventListener("click",()=>{
 if(!state.trip)return;const t=state.trip,elapsed=Date.now()-t.start;
 if(elapsed>0)addLog("Przerwanie podróży","Przerwano trasę do "+cities[t.id].name+". Czas podróży upłynął, ale nie dotarłeś do celu.");
 state.trip=null;stopTripAnimation();clearActiveTrail();clearActiveTripRoute();refreshAvatarMarkers();$("trip-progress").classList.add("hidden");$("start-travel").disabled=false;renderHitchhikePanel();preview();hud();saveGame(true);toast("Podróż została przerwana.");
});
// Pogoda symulowana według daty świata gry. Każdy dzień i miejscowość mają
// stały, deterministyczny zestaw warunków — odświeżenie strony go nie losuje ponownie.
const weatherCodes={0:"Bezchmurnie",1:"Słonecznie",2:"Częściowe zachmurzenie",3:"Pochmurno",45:"Mgła",48:"Mgła osadzająca szadź",51:"Lekka mżawka",53:"Mżawka",55:"Silna mżawka",61:"Lekki deszcz",63:"Deszcz",65:"Ulewa",66:"Marznący deszcz",71:"Lekki śnieg",73:"Śnieg",75:"Intensywny śnieg",80:"Przelotny deszcz",81:"Przelotne opady",82:"Ulewa",95:"Burza",96:"Burza z gradem",99:"Silna burza"};
const rainyWeatherCodes=[51,53,55,61,63,65,66,80,81,82,95,96,99];
let currentWeatherCode=null;
function weatherRandom(seed){
 let hash=2166136261;
 for(let i=0;i<seed.length;i++){hash^=seed.charCodeAt(i);hash=Math.imul(hash,16777619)}
 return ()=>{hash+=0x6D2B79F5;let t=hash;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296};
}
function getDailyWeather(){
 const date=state.date,city=cities[state.city];if(!city)return null;
 const month=date.getMonth()+1,dayKey=date.getFullYear()+"-"+String(month).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
 const random=weatherRandom(dayKey+"|"+state.city);
 let season,minTemp,maxTemp,weights;
 if(month>=3&&month<=5){season="spring";minTemp=6;maxTemp=21;weights=[[0,18],[1,24],[2,20],[3,15],[45,3],[51,5],[53,5],[61,5],[63,2],[71,2],[95,1]]}
 else if(month>=6&&month<=8){season="summer";if(random()<.85){minTemp=18;maxTemp=34}else{minTemp=10;maxTemp=17}weights=[[0,30],[1,25],[2,20],[3,9],[51,3],[53,3],[61,5],[63,4],[80,4],[81,3],[82,3],[95,6],[96,2]]}
 else if(month>=9&&month<=11){season="autumn";minTemp=5;maxTemp=20;weights=[[0,10],[1,15],[2,20],[3,22],[45,5],[51,7],[53,7],[61,8],[63,3],[71,1],[73,1],[80,1]]}
 else{season="winter";minTemp=-22;maxTemp=7;weights=[[0,14],[1,12],[2,18],[3,18],[45,5],[48,3],[51,2],[61,5],[63,3],[66,3],[71,8],[73,8],[75,4],[80,2],[81,1],[95,1]]}
 const high=Math.round(minTemp+random()*(maxTemp-minTemp));
 const low=Math.max(minTemp,Math.round(high-(3+random()*6)));
 const total=weights.reduce((sum,item)=>sum+item[1],0);let pick=random()*total,code=weights[0][0];
 for(const item of weights){pick-=item[1];if(pick<0){code=item[0];break}}
 // Śnieg poza zimą jest możliwy tylko podczas naprawdę chłodnego dnia.
 if([71,73,75].includes(code)&&season!=="winter"&&high>8)code=63;
 if([95,96].includes(code)&&season==="winter")code=low<=0?71:63;
 if([61,63,80,81].includes(code)&&season==="winter"&&high<=1)code=71;
 return {dayKey,season,low,high,code};
}
function getCurrentWeather(){
 const daily=getDailyWeather();if(!daily)return null;
 const hour=state.date.getHours()+state.date.getMinutes()/60;
 // Najchłodniej jest nad ranem, najcieplej około 15:00.
 const daylight=(Math.sin((hour-9)*Math.PI/12)+1)/2;
 return {...daily,temperature:Math.round(daily.low+(daily.high-daily.low)*daylight)};
}
function updateWeatherDisplay(){
 const weather=getCurrentWeather();if(!weather)return;
 currentWeatherCode=weather.code;
 const label=$("hud-weather"),temperature=$("hud-temperature");
 if(label)label.textContent=weatherCodes[weather.code]||"Warunki zmienne";
 if(temperature)temperature.textContent=weather.temperature+" °C";
}
function fetchWeather(){updateWeatherDisplay();}


function workTimeReason(job=null){const now=state.date.getHours()+state.date.getMinutes()/60;if(now<10)return "Praca jest dostępna dopiero od 10:00.";if(now>=18)return "Praca jest dostępna tylko do 18:00.";if(job&&now+job.hours>18)return "Ta praca nie zakończy się przed 18:00.";return ""}
function workBusyReason(){
 if(state.trip)return "Podczas podróży nie możesz podejmować pracy.";
 if(state.pendingBusTicket)return "Najpierw poczekaj na autobus albo anuluj bilet.";
 if(state.hitchhike?.active||state.hitchhike?.offer)return "Zakończ najpierw łapanie autostopu.";
 if(state.gameOver)return "Wyprawa została zakończona.";
 return workTimeReason();
}
function renderWorkActivities(){
 const root=$("work-activities");if(!root)return;
 const busy=workBusyReason();
 if(state.activity){
  const a=state.activity,job=WORK_ACTIVITIES.find(x=>x.id===a.id);
  if(!job){state.activity=null;return renderWorkActivities()}
  const progress=Math.max(0,Math.min(100,(1-a.remainingHours/a.totalHours)*100));
  root.innerHTML='<div class="work-active"><div class="work-active-top"><span>'+job.icon+'</span><div><b>'+job.name+'</b><small>W TRAKCIE · '+Math.max(0,a.reward).toFixed(0)+' zł po zakończeniu</small></div></div><div class="work-progress"><i style="width:'+progress+'%"></i></div><small id="work-remaining">Pozostało około '+formatGameDuration(a.remainingHours)+' · nie przerywaj, aby odebrać wynagrodzenie</small></div>';
  return;
 }
 root.innerHTML=WORK_ACTIVITIES.map(job=>{const reason=busy||workTimeReason(job);return '<article class="work-option"><span class="activity-icon">'+job.icon+'</span><div class="work-option-copy"><b>'+job.name+'</b><small>'+job.description+'</small><small class="work-meta">'+formatGameDuration(job.hours)+' · '+job.min+'–'+job.max+' zł</small></div><button type="button" class="work-start" data-work="'+job.id+'" '+(reason?'disabled':'')+'>PRACUJ</button></article>'}).join("")+(busy?'<p class="work-notice">'+escapeHtml(busy)+'</p>':'<p class="work-notice">Wynagrodzenie otrzymasz po zakończeniu. Pracować można od 10:00 do 18:00. W czasie pracy upływa czas, spadają potrzeby i zużywa się energia.</p>');
}
function startWorkActivity(id){
 const job=WORK_ACTIVITIES.find(x=>x.id===id);if(!job)return;
 const busy=workBusyReason()||workTimeReason(job);if(busy){toast(busy);return}
 if(state.activity){toast("Najpierw zakończ rozpoczętą pracę.");return}
 const type=cities[state.city]?.type||"small_town";
 const cityBonus={metropolis:1.18,regional_city:1.12,medium_town:1.06,small_town:1,village_center:.92,small_village:.85}[type]||1;
 const reward=Math.round((job.min+Math.random()*(job.max-job.min))*cityBonus);
 state.activity={id:job.id,totalHours:job.hours,remainingHours:job.hours,reward,energyRate:job.energy,startedAt:state.date.toISOString()};
 addLog("Podjęto pracę: "+job.name,"Poświęcasz około "+formatGameDuration(job.hours)+". Przewidywane wynagrodzenie: "+reward+" zł.");
 renderWorkActivities();toast("Zaczynasz: "+job.name+".");saveGame(true);
}
function advanceWorkActivity(gameHours){
 const a=state.activity;if(!a||gameHours<=0)return;
 a.remainingHours=Math.max(0,a.remainingHours-gameHours);
 if(a.remainingHours<=0){
  const job=WORK_ACTIVITIES.find(x=>x.id===a.id),reward=Math.max(0,Number(a.reward)||0);
  state.activity=null;state.cash+=reward;
  addLog("Otrzymano wynagrodzenie", "Zakończono: "+(job?.name||"praca dorywcza")+". Zarabiasz "+reward.toFixed(2).replace(".",",")+" zł.");
  toast("Praca zakończona! Otrzymujesz "+reward+" zł.");
  renderWorkActivities();hud();saveGame(true);
 }else{const root=$("work-activities");const fill=root?.querySelector(".work-progress i"),remaining=root?.querySelector("#work-remaining");if(fill)fill.style.width=Math.max(0,Math.min(100,(1-a.remainingHours/a.totalHours)*100))+"%";if(remaining)remaining.textContent="Pozostało około "+formatGameDuration(a.remainingHours)+" · nie przerywaj, aby odebrać wynagrodzenie";}
}

// 1 sekunda rzeczywista = 20 sekund w świecie gry; 1 godzina gry trwa 3 minuty rzeczywiste.
function updateNeedsForGameTime(gameHours){
 if(RACE_MODE||gameHours<=0||state.gameOver)return;
 const mode=state.trip?.mode||"free";
 const energyRate={free:-4,walk:-5.5,hitchhike:-3.5,bus:-2,train:-1.5,plane:-1,ferry:-2,ship:-2}[mode]??-4;
 const hungerRate={free:-4,walk:-5,hitchhike:-4,bus:-4,train:-4,plane:-4,ferry:-4,ship:-4}[mode]??-4;
 const thirstRate={free:-5,walk:-6,hitchhike:-5,bus:-5,train:-5,plane:-6,ferry:-5,ship:-5}[mode]??-5;
 const hygieneRate={free:-2,walk:-2,hitchhike:-2,bus:-2,train:-2,plane:-2,ferry:-2,ship:-2}[mode]??-2;
 let energyChange=energyRate*gameHours-(state.activity?(Number(state.activity.energyRate)||2)*gameHours:0);
 if(state.sleep){
  const remaining=Math.max(0,state.sleep.durationHours-state.sleep.elapsedHours),sleepHours=Math.min(gameHours,remaining),awakeHours=Math.max(0,gameHours-sleepHours);
  energyChange=(state.sleep.targetEnergyGain/state.sleep.durationHours)*sleepHours-awakeHours;
  state.sleep.elapsedHours+=sleepHours;
  if(state.sleep.elapsedHours>=state.sleep.durationHours-0.000001){state.sleep=null;$("game-shell").classList.remove("sleeping-mode");}
 }
 state.needs.energy=Math.max(0,Math.min(100,state.needs.energy+energyChange));
 state.needs.hunger=Math.max(0,Math.min(100,state.needs.hunger+hungerRate*gameHours));
 state.needs.thirst=Math.max(0,Math.min(100,state.needs.thirst+thirstRate*gameHours));
 state.needs.hygiene=Math.max(0,Math.min(100,state.needs.hygiene+hygieneRate*gameHours));
 // Pogoda wpływa na samopoczucie wyłącznie podczas postoju, nie w podróży.
 if(!state.trip){
  const weather=getCurrentWeather(),code=weather?.code,temp=weather?.temperature??18;
  const moodByWeather={0:.16,1:.14,2:.08,3:-.05,45:-.12,48:-.2,51:-.12,53:-.16,55:-.24,61:-.18,63:-.23,65:-.32,66:-.28,71:.02,73:-.12,75:-.2,80:-.18,81:-.22,82:-.34,95:-.48,96:-.55,99:-.55};
  let moraleRate=moodByWeather[code]??0;
  if(temp<0)moraleRate-=.18;else if(temp<6)moraleRate-=.1;else if(temp<12)moraleRate-=.04;
  else if(temp>31)moraleRate-=.12;else if(temp>28)moraleRate-=.05;else if(temp>=18&&temp<=27)moraleRate+=.05;
  if(rainyWeatherCodes.includes(code)&&state.bag.worn.outerwear==="rain_jacket")moraleRate+=.5;
  state.needs.morale=Math.max(0,Math.min(100,state.needs.morale+moraleRate*gameHours));
 }
 // Długie oczekiwanie na poboczu stopniowo obniża morale.
 if(state.hitchhike?.active)state.needs.morale=Math.max(0,state.needs.morale-1.5*gameHours);
 recalculateHealth();
}
// Czas gry liczony jest na podstawie rzeczywistego czasu działania aktywnej sesji.
let autosaveTicks=0;
let lastTickAt=Date.now();
function advanceGameClock(now=Date.now()){
 if(RACE_MODE){lastTickAt=now;return;}
 if($("game-shell").classList.contains("hidden")){lastTickAt=now;return;}
 const elapsed=Math.max(0,now-lastTickAt);
 if(!elapsed)return;
 lastTickAt=now;
 // 1 sekunda rzeczywista = 20 sekund w świecie gry.
 state.date=new Date(state.date.getTime()+elapsed*20);
 updateNeedsForGameTime(elapsed*20/3600000);
 if(!state.sleep){
  advanceHitchhikeWait(elapsed*20/3600000);
  advanceWorkActivity(elapsed*20/3600000);
  advanceBusDeparture();
 }
 if(state.pendingBusTicket)renderBusTimetable();
 hud();
 updateTrip();
 autosaveTicks+=elapsed;
 if(autosaveTicks>=10000){saveGame(true);autosaveTicks=0;}
}
setInterval(()=>advanceGameClock(),1000);
// Po powrocie z tła rozlicz cały czas, w którym Android wstrzymał timery.
document.addEventListener("visibilitychange",()=>{
 if(!document.hidden){advanceGameClock();if(state.trip)updateTrip();}
 else saveGame(true);
});
window.addEventListener("pagehide",()=>saveGame(true));
window.addEventListener("beforeunload",()=>saveGame(true));
populateTransportOptions();updatePhoneAccess();hud();preview();renderBag();renderJournal();renderWorkActivities();renderBusTimetable();updateSaveMenu();clearInterval(loadingPulse);finishLoadingScreen();if(state.trip){$("trip-progress").classList.remove("hidden");$("trip-title").textContent="Podróż do: "+cities[state.trip.id].name;updateTrip();}

if(RACE_MODE){
 const raceClone=value=>JSON.parse(JSON.stringify(value));
 const raceSnapshot=()=>{saveGame(true);return raceClone(saveSlots[0]?.data||null)};
 const raceStatus=()=>({
  city:state.city,date:state.date.toISOString(),
  trip:state.trip?{id:state.trip.id,from:state.trip.from,mode:state.trip.mode,hours:Number(state.trip.hours)||0,distance:Number(state.trip.distance)||0}:null,selectedStopId:raceSelectedHitchhikeStop||null,
  hitchhike:state.hitchhike?{active:!!state.hitchhike.active,searching:!!state.hitchhike.searching,offer:!!state.hitchhike.offer,nextAt:Number(state.hitchhike.nextAt)||0,waitedHours:Number(state.hitchhike.waitedHours)||0,totalWaitedHours:Number(state.hitchhike.totalWaitedHours)||0,offerTimeLeftHours:Number(state.hitchhike.offerTimeLeftHours)||0}:null,
  sleep:state.sleep?{remainingHours:Math.max(0,state.sleep.durationHours-state.sleep.elapsedHours)}:null,
  pendingBusTicket:!!state.pendingBusTicket,gameOver:!!state.gameOver,
  travelCount:Array.isArray(state.travelHistory)?state.travelHistory.length:0,
  goalCity:state.goalCity||null
 });
 window.__raceBridge={
  version:1,
  getCities:()=>Object.values(cities).map(city=>({id:city.id,name:city.name,lat:city.lat,lon:city.lon,type:city.type||""})),
  getStatus:raceStatus,
  exportState:raceSnapshot,
  startHitchhike:()=>{if(!state.hitchhike?.active&&!state.hitchhike?.offer)startHitchhikeWaiting();return raceSnapshot()},
  selectHitchhikeStop:id=>{const offer=state.hitchhike?.offer;if(!offer||!offer.routeStops.some(stop=>stop.id===id&&stop.id!==offer.from))throw new Error("Wybierz przystanek z trasy kierowcy.");raceSelectedHitchhikeStop=id;renderHitchhikePanel();return raceSnapshot()},
  commitHitchhikeStop:()=>{if(!raceSelectedHitchhikeStop)throw new Error("Najpierw wybierz miejsce, w którym wysiądziesz.");const id=raceSelectedHitchhikeStop;acceptDriverOffer(id);raceSelectedHitchhikeStop=null;return {hours:Number(state.trip?.hours)||0,snapshot:raceSnapshot()}},
  finishRaceTurn:()=>{state.hitchhike={active:false,searching:false,waitedHours:0,totalWaitedHours:state.hitchhike?.totalWaitedHours||0,nextAt:0,offer:null,offerTimeLeftHours:0};state.hitchhikeWaitingHours=0;raceSelectedHitchhikeStop=null;renderHitchhikePanel();saveGame(true);return raceSnapshot()},
  start:(cityId,dateIso,finishCityId)=>{
   saveSlots=[null,null,null];activeSaveSlot=0;localStorage.removeItem(SLOTS_KEY);
   const date=dateIso?new Date(dateIso):new Date("2026-07-01T08:00:00");
   startNewGame(cityId,date);
   state.goalCity=finishCityId&&cities[finishCityId]?finishCityId:null;
   lastTickAt=Date.now();hud();refreshMapMarkers();
   return raceSnapshot();
  },
  setRacePlayers:players=>{
   window.__racePlayerLayers=window.__racePlayerLayers||{};
   Object.entries(maps).forEach(([mapId,map])=>{
    if(!map||!window.L)return;
    const campaignMarker=playerLayers[mapId];if(campaignMarker&&map.hasLayer(campaignMarker))map.removeLayer(campaignMarker);
    const old=window.__racePlayerLayers[mapId]||[];old.forEach(layer=>map.removeLayer(layer));
    window.__racePlayerLayers[mapId]=(players||[]).filter(p=>p.city&&cities[p.city]).map((p,i)=>{
     const city=cities[p.city],name=String(p.name||"Gracz "+(i+1)).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
     const color=/^#[0-9a-f]{6}$/i.test(p.shirt||"")?p.shirt:"#438ec5",pants=/^#[0-9a-f]{6}$/i.test(p.pants||"")?p.pants:"#30343a",cap=/^#[0-9a-f]{6}$/i.test(p.cap||"")?p.cap:"#d8443d",hair=["#3b2923","#6b4026","#242424","#8a5a32"][Number(p.avatarIndex??i)%4];
     const border=p.active?"#f4d27a":"#17271e";
     const person='<svg viewBox="0 0 36 48" width="26" height="35"><path d="M8 17a10 10 0 0 1 20 0v5H8z" fill="'+hair+'"/><circle cx="18" cy="13" r="8" fill="#e6b98f"/><path d="M9 12c0-11 18-13 19 1-4-3-7-5-11-5-3 0-5 2-8 4" fill="'+hair+'"/><path d="M7 8q11-9 22 0l-2 4H9z" fill="'+cap+'"/><path d="M6 11h25v3H6z" fill="'+cap+'"/><path d="M8 26q10-8 20 0l3 13H5z" fill="'+color+'"/><path d="M12 37h5v10h-6zM20 37h5l2 10h-6z" fill="'+pants+'"/><path d="M7 29 2 38l4 2 6-9M29 29l5 9-4 2-6-9" fill="#e6b98f"/></svg>';
     const html='<div style="display:flex;align-items:center;gap:3px;padding:2px 5px;border:2px solid '+border+';border-radius:20px;background:#17271ef2;color:white;box-shadow:0 2px 8px #0009;white-space:nowrap"><span style="display:flex;width:27px;height:37px">'+person+'</span><small style="font:700 9px system-ui;color:white">'+name+'</small></div>';
     return L.marker([city.lat,city.lon],{icon:L.divIcon({className:"race-map-avatar-wrap",html,iconSize:[90,38],iconAnchor:[i*30+25,19]}),interactive:false,zIndexOffset:6000+i}).addTo(map);
    });
   });
  },
  configureRaceRoute:async(startCityId,finishCityId)=>{
   if(!cities[startCityId]||!cities[finishCityId])throw new Error("Nieprawidłowy start lub meta.");
   Object.keys(maps).forEach(mapId=>{
    const map=maps[mapId];if(!map)return;
    if(window.__raceRouteLayers?.[mapId]){map.removeLayer(window.__raceRouteLayers[mapId]);delete window.__raceRouteLayers[mapId]}
    if(window.__raceEndpointLayers?.[mapId]){window.__raceEndpointLayers[mapId].forEach(layer=>map.removeLayer(layer));delete window.__raceEndpointLayers[mapId]}
   });
   const a=cities[startCityId],b=cities[finishCityId];
   const bounds=L.latLngBounds([[a.lat,a.lon],[b.lat,b.lon]]);
   const map=maps["world-map"]||Object.values(maps)[0];if(map)map.fitBounds(bounds,{padding:[65,65],maxZoom:9});
   return {distance:0,source:"city-points"};
  },
  importState:snapshot=>{
   if(!snapshot||!snapshot.city||!cities[snapshot.city])throw new Error("Nieprawidłowy zapis zawodnika.");
   saveSlots=[{data:raceClone(snapshot),mode:"race",updatedAt:snapshot.savedAt||new Date().toISOString()},null,null];
   activeSaveSlot=0;localStorage.setItem(SLOTS_KEY,JSON.stringify(saveSlots));raceSelectedHitchhikeStop=null;
   if(!loadGame(0))throw new Error("Nie udało się wczytać stanu zawodnika.");renderHitchhikePanel();
   openGame();lastTickAt=Date.now();return raceStatus();
  },
  advanceHours:async hours=>{
   const gameHours=Math.max(0,Math.min(24,Number(hours)||0));
   if(!gameHours)return raceSnapshot();
   state.date=new Date(state.date.getTime()+gameHours*3600000);
   if(!RACE_MODE)updateNeedsForGameTime(gameHours);
   if(RACE_MODE){
    advanceHitchhikeWait(gameHours);
    if(racePendingOfferPromise){try{await racePendingOfferPromise}catch(error){console.warn("Race hitchhike offer:",error)}racePendingOfferPromise=null}
   }else if(!state.sleep){
    advanceHitchhikeWait(gameHours);
    if(racePendingOfferPromise){try{await racePendingOfferPromise}catch(error){console.warn("Race hitchhike offer:",error)}racePendingOfferPromise=null}
    advanceWorkActivity(gameHours);
    advanceBusDeparture();
   }
   if(state.pendingBusTicket)renderBusTimetable();
   if(state.trip)state.trip.start-=gameHours*180000;
   hud();updateTrip();lastTickAt=Date.now();autosaveTicks=0;
   return raceSnapshot();
  }
 };
 if(window.parent!==window)window.parent.postMessage({type:"autostop-race-ready",version:1},location.origin);
}

}).catch(error=>{
 clearInterval(loadingPulse);finishLoadingScreen(error);
 console.error("Nie udało się uruchomić danych świata:",error);
 const content=document.querySelector(".loading-content");
 if(content){
  const progress=content.querySelector(".loading-progress");if(progress)progress.remove();
  const card=document.createElement("section");card.className="startup-error";card.setAttribute("role","alert");
  const heading=document.createElement("h2");heading.textContent="Nie udało się uruchomić gry";
  const message=document.createElement("p");message.textContent=error?.message||String(error)||"Nieznany błąd";
  const hint=document.createElement("small");hint.textContent="Zrób zrzut ekranu tego komunikatu, jeśli błąd będzie się powtarzał.";
  const retry=document.createElement("button");retry.type="button";retry.textContent="ODŚWIEŻ GRĘ";retry.addEventListener("click",()=>location.reload());
  card.append(heading,message,hint,retry);content.appendChild(card);
 }
});
})()