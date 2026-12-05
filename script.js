(() => {
"use strict";
const $=id=>document.getElementById(id);
const cities={
 goleniow:{name:"Goleniów",lat:53.5639,lon:14.8285},
 szczecin:{name:"Szczecin",lat:53.4285,lon:14.5528},
 nowogard:{name:"Nowogard",lat:53.6694,lon:15.1167},
 stargard:{name:"Stargard",lat:53.3367,lon:15.0499},
 koszalin:{name:"Koszalin",lat:54.1944,lon:16.1722},
 swinoujscie:{name:"Świnoujście",lat:53.9100,lon:14.2471}
};
const state={city:"goleniow",date:new Date("2026-07-01T08:00:00"),cash:500,needs:{health:100,hunger:88,thirst:85,energy:92,morale:90},trip:null,discovered:new Set(["goleniow"]),visited:new Set(["goleniow"])};
const speeds={walk:4.5,hitchhike:48,bus:58,train:82};
const fares={walk:0,hitchhike:0,bus:.42,train:.58};
const modeNames={walk:"pieszo",hitchhike:"autostopem",bus:"autobusem",train:"pociągiem"};
let maps={},tileLayers={},cityLayers={},discoveryLayers={},routeLayers={},completedRouteLayers={},routeCache={},activeRoute=null,routePending=false;
const km=(a,b)=>{const R=6371,p=Math.PI/180,d1=(b.lat-a.lat)*p,d2=(b.lon-a.lon)*p,x=Math.sin(d1/2)**2+Math.cos(a.lat*p)*Math.cos(b.lat*p)*Math.sin(d2/2)**2;return R*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x))*1.22};
const fmtDate=d=>d.toLocaleDateString("pl-PL",{day:"2-digit",month:"2-digit",year:"numeric"})+" · "+d.toLocaleTimeString("pl-PL",{hour:"2-digit",minute:"2-digit"});
function toast(m){const t=$("toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2400)}
function hud(){
 const c=cities[state.city];$("hud-date").textContent=fmtDate(state.date);$("hud-location").textContent=c.name;
 $("hud-money").textContent=state.cash.toFixed(2).replace(".",",")+" zł";
 for(const k of Object.keys(state.needs)){const value=$("hud-"+k);if(value){value.textContent=Math.round(state.needs[k])+"%";value.nextElementSibling.querySelector("em").style.width=state.needs[k]+"%"}}
 const heading=document.querySelector(".location-card h2");if(heading)heading.textContent=c.name;
 const loc=document.querySelector(".location-card p");if(loc)loc.textContent=state.visited.has(state.city)?"To miejsce jest już częścią Twojej historii. Możesz ruszyć dalej i odkrywać kolejne okolice.":"Dotarłeś do nowego miasta. Rozejrzyj się — okolica została właśnie odkryta.";
}
function showModal(id){const e=$(id);if(e)e.classList.remove("hidden")}
function closeModal(el){el.closest(".modal-backdrop")?.classList.add("hidden")}
document.querySelectorAll("[data-open-modal]").forEach(b=>b.addEventListener("click",()=>showModal(b.dataset.openModal)));
document.querySelectorAll("[data-close-modal]").forEach(b=>b.addEventListener("click",()=>closeModal(b)));
document.querySelectorAll(".modal-backdrop").forEach(b=>b.addEventListener("click",e=>{if(e.target===b)b.classList.add("hidden")}));
document.addEventListener("keydown",e=>{if(e.key==="Escape")document.querySelectorAll(".modal-backdrop:not(.hidden)").forEach(x=>x.classList.add("hidden"))});
document.querySelectorAll("[data-setting-tab]").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll("[data-setting-tab]").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".setting-page").forEach(x=>x.classList.toggle("active",x.id==="setting-"+b.dataset.settingTab))}));
$("fullscreen-button").addEventListener("click",async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch{toast("Pełny ekran niedostępny.")}});
document.addEventListener("fullscreenchange",()=>{$("fullscreen-button").textContent=document.fullscreenElement?"WYŁĄCZ":"WŁĄCZ"});
function setScreen(n){
 document.querySelectorAll(".content-screen").forEach(x=>x.classList.toggle("active",x.id==="screen-"+n));
 document.querySelectorAll(".nav-item[data-screen]").forEach(x=>x.classList.toggle("active",x.dataset.screen===n));
 const d={world:["ROZDZIAŁ 01 · POLSKA","Twoja okolica","Mapa regionu i aktualna sytuacja."],journey:["PLANOWANIE WYPRAWY","Zaplanuj podróż","Wybierz cel, środek transportu i ruszaj w drogę."],character:["KARTA PODRÓŻNIKA","Twoja postać","Zdrowie, potrzeby, doświadczenie i umiejętności."],inventory:["WYPOSAŻENIE","Plecak podróżnika","Przedmioty, które pomogą Ci przetrwać i ruszać dalej."],phone:["URZĄDZENIE OSOBISTE","Telefon","Informacje, mapy i rozkłady — dopóki starczy baterii."],journal:["KRONIKA WYPRAWY","Dziennik podróży","Miejsca, ludzie i historie zapisane po drodze."],statistics:["PODSUMOWANIE","Statystyki","Twoja bieżąca wyprawa i cała historia podróżnika."]}[n];
 $("screen-kicker").textContent=d[0];$("screen-title").textContent=d[1];$("screen-subtitle").textContent=d[2];
 if(n==="world"||n==="journey")setTimeout(()=>Object.values(maps).forEach(m=>m.invalidateSize()),100);
}
document.querySelectorAll("[data-screen]").forEach(b=>b.addEventListener("click",()=>setScreen(b.dataset.screen)));
function openGame(){$("main-menu").classList.add("hidden");$("game-shell").classList.remove("hidden");setScreen("world");setTimeout(()=>Object.values(maps).forEach(m=>m.invalidateSize()),100);hud()}
function openMenu(){$("game-shell").classList.add("hidden");$("main-menu").classList.remove("hidden")}
$("new-game").addEventListener("click",openGame);$("back-to-menu").addEventListener("click",()=>showModal("exit-modal"));$("leave-game").addEventListener("click",()=>{document.querySelectorAll(".modal-backdrop").forEach(x=>x.classList.add("hidden"));openMenu()});
$("continue-game").addEventListener("click",()=>toast("System zapisu dodamy w kolejnym etapie."));
function addLog(title,desc){
 const e=document.createElement("div");e.className="timeline-entry";e.innerHTML='<time></time><i></i><div><b></b><p></p></div>';
 e.querySelector("time").textContent=state.date.toLocaleTimeString("pl-PL",{hour:"2-digit",minute:"2-digit"});e.querySelector("b").textContent=title;e.querySelector("p").textContent=desc;$("journey-log").prepend(e);
}
function markerStatus(key){
 if(state.visited.has(key))return "visited";
 if(state.discovered.has(key))return "discovered";
 for(const found of state.discovered)if(km(cities[found],cities[key])<=10)return "discovered";
 return "unknown";
}
function refreshMapMarkers(){
 Object.values(maps).forEach(map=>{
  Object.entries(cities).forEach(([key,c])=>{
   const marker=cityLayers[map._mapId]?.[key];if(!marker)return;
   const status=markerStatus(key);marker.setIcon(L.divIcon({className:"city-pin-wrap",html:'<span class="city-pin '+status+'"></span>',iconSize:[16,16],iconAnchor:[8,8]}));
   marker.setTooltipContent(c.name+(status==="visited"?" · odwiedzone":status==="discovered"?" · odkryte":" · nieodkryte"));
  });
 });
}
function revealAround(key){
 state.discovered.add(key);
 Object.values(maps).forEach(map=>{
  const old=discoveryLayers[map._mapId]?.[key];if(old)map.removeLayer(old);
  discoveryLayers[map._mapId][key]=L.circle([cities[key].lat,cities[key].lon],{radius:10000,color:"#78916a",weight:1,dashArray:"4 6",fillColor:"#91a477",fillOpacity:.12,opacity:.65,interactive:false}).addTo(map);
 });
 refreshMapMarkers();
}
function chooseCity(key){
 if(key===state.city){toast("Jesteś już w "+cities[key].name+".");return}
 if(state.trip){toast("Najpierw zakończ obecną podróż.");return}
 $("travel-destination").value=key;preview();setScreen("journey");
 if(maps["journey-map"]){maps["journey-map"].setView([cities[key].lat,cities[key].lon],9);drawRoute(key)}
 toast("Wybrano cel: "+cities[key].name+". Wybierz środek transportu.");
}
function initMap(id){
 const map=L.map(id,{zoomControl:true,scrollWheelZoom:true}).setView([cities.goleniow.lat,cities.goleniow.lon],8);
 const tiles=L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,opacity:.43,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
 tileLayers[id]=tiles;cityLayers[id]={};discoveryLayers[id]={};routeLayers[id]=null;map._mapId=id;
 Object.entries(cities).forEach(([key,c])=>{
  const marker=L.marker([c.lat,c.lon],{icon:L.divIcon({className:"city-pin-wrap",html:'<span class="city-pin unknown"></span>',iconSize:[16,16],iconAnchor:[8,8]})}).addTo(map);
  marker.bindTooltip(c.name,{direction:"top",offset:[0,-7]});marker.on("click",()=>chooseCity(key));cityLayers[id][key]=marker;
 });
 maps[id]=map;return map;
}
if(window.L){
 initMap("world-map");initMap("journey-map");
 revealAround("goleniow");refreshMapMarkers();
 $("map-zoom-in").onclick=()=>maps["world-map"].zoomIn();$("map-zoom-out").onclick=()=>maps["world-map"].zoomOut();
 $("map-home").onclick=()=>maps["world-map"].setView([cities[state.city].lat,cities[state.city].lon],9);
}
function selectedTrip(){
 const id=$("travel-destination").value,mode=$("travel-mode").value;if(!id||!cities[id]||id===state.city)return null;
 const a=cities[state.city],b=cities[id],route=routeCache[state.city+"-"+id]||routeCache[id+"-"+state.city];
 const distance=route?route.distance:km(a,b),hours=distance/speeds[mode],cost=(mode==="bus"||mode==="train")?Math.max(8,distance*fares[mode]):0;
 return{id,mode,distance,hours,cost,geometry:route?.geometry||null,routeSource:route?"OSM":"estimate"};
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
function drawCompletedRoute(from,to,geometry){
 const coords=geometry||[[cities[from].lat,cities[from].lon],[cities[to].lat,cities[to].lon]];
 Object.keys(maps).forEach(mapId=>{
  if(routeLayers[mapId]){maps[mapId].removeLayer(routeLayers[mapId]);routeLayers[mapId]=null;}
  const line=L.polyline(coords,{color:"#789b68",weight:4,opacity:.9}).addTo(maps[mapId]);
  (completedRouteLayers[mapId]||(completedRouteLayers[mapId]=[])).push(line);
 });
}
function preview(){
 const t=selectedTrip();$("start-travel").disabled=!t||!!state.trip||routePending;
 if(!t){$("route-preview").textContent=state.trip?"Podróż trwa. Możesz śledzić jej postęp poniżej.":"Wybierz miasto na mapie lub z listy, aby zobaczyć orientacyjny dystans, czas i koszt.";return}
 const source=t.routeSource==="OSM"?"Trasa drogowa OpenStreetMap":"Wstępny szacunek (linia między miastami)";
 $("route-preview").innerHTML="<b>"+cities[state.city].name+" → "+cities[t.id].name+"</b><br>Dystans: "+t.distance.toFixed(1)+" km<br>Czas podróży: "+t.hours.toFixed(1)+" godz. gry · około "+Math.ceil(t.hours*2)+" min przy komputerze<br>Środek transportu: "+modeNames[t.mode]+"<br>Szacowany koszt: "+t.cost.toFixed(2)+" zł<br><small>"+source+"</small>";
}
$("travel-destination").addEventListener("change",()=>{preview();const t=selectedTrip();if(t)drawRoute(t.id)});
$("travel-mode").addEventListener("change",preview);
$("start-travel").addEventListener("click",()=>{
 const t=selectedTrip();if(!t||state.trip||routePending)return;if(t.cost>state.cash){toast("Nie masz wystarczającej ilości pieniędzy.");return}
 state.cash-=t.cost;state.trip={...t,start:Date.now(),duration:t.hours*120000,from:state.city};
 $("trip-progress").classList.remove("hidden");$("trip-title").textContent="Podróż do: "+cities[t.id].name;$("start-travel").disabled=true;
 addLog("Rozpoczęcie podróży","Wyruszasz z "+cities[state.city].name+" do "+cities[t.id].name+" "+modeNames[t.mode]+".");hud();preview();updateTrip();
});
function finishTrip(){
 const t=state.trip;if(!t)return;state.city=t.id;state.visited.add(t.id);revealAround(t.id);
 drawCompletedRoute(t.from,t.id,t.geometry);addLog("Przyjazd do "+cities[t.id].name,"Dotarłeś na miejsce. Pokonany dystans: "+t.distance.toFixed(1)+" km. Odkryto okolicę w promieniu 10 km.");
 state.trip=null;$("trip-progress").classList.add("hidden");$("travel-destination").value="";$("trip-progress-fill").style.width="100%";
 Object.values(maps).forEach(m=>m.setView([cities[state.city].lat,cities[state.city].lon],9));
 refreshMapMarkers();hud();preview();toast("Dotarłeś do "+cities[state.city].name+"! Okolica została odkryta.");
}
function updateTrip(){
 if(!state.trip)return;const t=state.trip,elapsed=Date.now()-t.start,left=Math.max(0,t.duration-elapsed),pct=Math.min(100,elapsed/t.duration*100);
 $("trip-progress-fill").style.width=pct+"%";$("trip-remaining").textContent="Pozostało około "+Math.ceil(left/60000)+" min rzeczywistych";
 if(left<=0)finishTrip();
}
$("cancel-travel").addEventListener("click",()=>{
 if(!state.trip)return;const t=state.trip,elapsed=Date.now()-t.start;
 if(elapsed>0)addLog("Przerwanie podróży","Przerwano trasę do "+cities[t.id].name+". Czas podróży upłynął, ale nie dotarłeś do celu.");
 state.trip=null;$("trip-progress").classList.add("hidden");$("start-travel").disabled=false;preview();hud();toast("Podróż została przerwana.");
});
// 1 sekunda rzeczywista = 30 sekund w świecie gry; 1 minuta = 30 minut.
setInterval(()=>{
 if($("game-shell").classList.contains("hidden"))return;
 state.date=new Date(state.date.getTime()+30000);hud();updateTrip();
},1000);
Object.entries(cities).forEach(([key,c])=>{if(key==="swinoujscie"&&!Array.from($("travel-destination").options).some(o=>o.value===key)){const o=document.createElement("option");o.value=key;o.textContent=c.name;$("travel-destination").appendChild(o)}});
hud();preview();
})();