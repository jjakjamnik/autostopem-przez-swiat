(()=>{"use strict";
const $=id=>document.getElementById(id),KEY="autostop_race_shared_engine_v1";
const avatars=["person-0","person-1","person-2","person-3"],colors=["#438ec5","#5caa68","#a477c7","#d3a13f"];
let cityList=[],race=null,ready=false,working=false;
let setupPlayers=[{name:"Gracz 1",avatar:avatars[0]},{name:"Gracz 2",avatar:avatars[1]}];
const frame=$("game-frame");
function bridge(){return frame.contentWindow&&frame.contentWindow.__raceBridge}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function addLog(t){if(!race)return;race.log.unshift(t);race.log=race.log.slice(0,18);renderLog();saveRace()}
function saveRace(){if(!race)return;try{localStorage.setItem(KEY,JSON.stringify(race))}catch(e){$("turn-hint").textContent="Nie udało się zapisać wyścigu w tej przeglądarce."}}
function cityName(id){return cityList.find(c=>c.id===id)?.name||id||"—"}
function statusOf(p){return p.snapshot?{city:p.snapshot.city,date:p.snapshot.date,cash:p.snapshot.cash,needs:p.snapshot.needs||{},trip:p.snapshot.trip,activity:p.snapshot.activity,hitchhike:p.snapshot.hitchhike,sleep:p.snapshot.sleep,pendingBusTicket:p.snapshot.pendingBusTicket,gameOver:p.snapshot.gameOver,travelHistory:p.snapshot.travelHistory||[]}:{}}
function activeIndex(){return race?race.turn:-1}
function activePlayer(){return race?.players[race.turn]||null}
function formatHours(h){const n=Math.max(0,Number(h)||0);return Math.floor(n)+" godz. "+Math.round((n%1)*60)+" min"}
function formatClock(date){return new Date(date).toLocaleString("pl-PL",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})}
const palettes={shirt:[["Bordowa","#a83242"],["Czerwona","#df453d"],["Pomarańczowa","#e78332"],["Żółta","#e4c34d"],["Zielona","#4d9957"],["Turkusowa","#36a9a0"],["Niebieska","#3979bd"],["Granatowa","#303e78"],["Fioletowa","#8754aa"],["Różowa","#d66b9c"]],pants:[["Czarna","#252a30"],["Grafitowa","#4b5058"],["Szara","#858b91"],["Biała","#e5e3d9"],["Beżowa","#b99b70"],["Brązowa","#765039"],["Oliwkowa","#687341"],["Granatowa","#293b67"],["Niebieska","#397bb4"],["Bordowa","#813a48"]],cap:[["Czarna","#252a30"],["Biała","#e8e5da"],["Czerwona","#d8443d"],["Pomarańczowa","#e78332"],["Żółta","#e4c34d"],["Zielona","#4d9957"],["Turkusowa","#36a9a0"],["Niebieska","#3979bd"],["Fioletowa","#8754aa"],["Różowa","#d66b9c"]]};
const defaults={shirt:"#438ec5",pants:"#30343a",cap:"#d8443d"};
function personSvg(person){const p=typeof person==="object"&&person?person:{};const i=typeof person==="number"?person:Number(p.avatarIndex||0),hair=["#3b2923","#6b4026","#242424","#8a5a32"][i%4],shirt=p.shirt||defaults.shirt,pants=p.pants||defaults.pants,cap=p.cap||defaults.cap;return '<svg viewBox="0 0 36 48" aria-hidden="true"><path d="M8 17a10 10 0 0 1 20 0v5H8z" fill="'+hair+'"/><circle cx="18" cy="13" r="8" fill="#e6b98f"/><path d="M9 12c0-11 18-13 19 1-4-3-7-5-11-5-3 0-5 2-8 4" fill="'+hair+'"/><path d="M7 8q11-9 22 0l-2 4H9z" fill="'+cap+'"/><path d="M6 11h25v3H6z" fill="'+cap+'"/><path d="M8 26q10-8 20 0l3 13H5z" fill="'+shirt+'"/><path d="M12 37h5v10h-6zM20 37h5l2 10h-6z" fill="'+pants+'"/><path d="M7 29 2 38l4 2 6-9M29 29l5 9-4 2-6-9" fill="#e6b98f"/></svg>'}
function renderSetupPlayers(){
 $("players-setup").innerHTML=setupPlayers.map((p,i)=>'<div class="player-card"><span class="race-setup-avatar">'+personSvg({...p,avatarIndex:i})+'</span><div class="player-fields"><label>GRACZ '+(i+1)+'<input maxlength="24" data-player="'+i+'" value="'+esc(p.name)+'"></label><div class="avatar-choices">'+["shirt","pants","cap"].map(item=>'<label>'+({shirt:"KOSZULKA",pants:"SPODNIE",cap:"CZAPKA"}[item])+'<select data-player-item="'+i+'" data-item="'+item+'">'+palettes[item].map(([label,color])=>'<option value="'+color+'"'+((p[item]||defaults[item])===color?' selected':'')+'>'+label+'</option>').join("")+'</select></label>').join("")+'</div></div></div>').join("");
 $("add-player").disabled=setupPlayers.length>=4;
}
$("players-setup").addEventListener("input",e=>{if(e.target.matches("[data-player]"))setupPlayers[+e.target.dataset.player].name=e.target.value});
$("players-setup").addEventListener("change",e=>{if(e.target.matches("[data-player-item]")){const p=setupPlayers[+e.target.dataset.playerItem];p[e.target.dataset.item]=e.target.value;renderSetupPlayers()}});
$("add-player").addEventListener("click",()=>{if(setupPlayers.length<4){setupPlayers.push({name:"Gracz "+(setupPlayers.length+1),avatar:avatars[setupPlayers.length]});renderSetupPlayers()}});
function fillCities(){
 const dl=$("race-cities");dl.innerHTML=cityList.map(c=>'<option value="'+esc(c.name)+'"></option>').join("");
 $("connection-status").textContent=cityList.length+" MIEJSCOWOŚCI · SILNIK GOTOWY";
 $("start-race").disabled=false;
}
function findCity(name){const n=String(name||"").trim().toLocaleLowerCase("pl");return cityList.find(c=>c.name.toLocaleLowerCase("pl")===n||c.id===n)}
function getPlayerName(i){return String(setupPlayers[i].name||"").trim()||"Gracz "+(i+1)}
async function startRace(){
 if(!ready||working)return;
 const from=findCity($("race-start").value),to=findCity($("race-finish").value);
 if(!from||!to){alert("Wybierz start i metę z podpowiedzi listy miejscowości.");return}
 if(from.id===to.id){alert("Start i meta muszą być różne.");return}
 working=true;$("start-race").disabled=true;
 try{
  const snapshot=bridge().start(from.id,"2026-07-01T08:00:00",to.id);
  if(!snapshot)throw new Error("Nie udało się rozpocząć kampanii zawodnika.");
  const routeInfo=await bridge().configureRaceRoute(from.id,to.id);
  race={version:5,start:from.id,finish:to.id,routeDistance:routeInfo.distance||0,turn:0,players:setupPlayers.map((p,i)=>({name:getPlayerName(i),avatar:p.avatar,avatarIndex:i,color:colors[i],shirt:p.shirt||defaults.shirt,pants:p.pants||defaults.pants,cap:p.cap||defaults.cap,snapshot:JSON.parse(JSON.stringify(snapshot)),personalHours:0,finished:false,finishAtHours:null,eliminated:false})),log:[]};
  addLog("Start wyścigu: "+from.name+" → "+to.name+".");
  $("setup").classList.add("hidden");$("race-game").classList.remove("hidden");
  activateTurn();
 }catch(e){alert(e.message||"Nie udało się uruchomić wyścigu.");}
 finally{working=false;$("start-race").disabled=false}
}
function saveCurrentSnapshot(){const p=activePlayer();if(p&&bridge())p.snapshot=bridge().exportState()}
async function activateTurn(){
 if(!race)return;
 let guard=0;
 while(guard++<race.players.length&&(race.players[race.turn]?.finished||race.players[race.turn]?.eliminated))race.turn=(race.turn+1)%race.players.length;
 if(race.players.every(p=>p.finished||p.eliminated)){finishRace();return}
 const p=activePlayer();
 try{bridge().importState(p.snapshot)}catch(e){$("turn-hint").textContent="Nie udało się przywrócić stanu gracza: "+e.message;return}
 renderRace();
}
function renderRace(){
 if(!race)return;
 $("race-route-title").textContent=cityName(race.start)+" → "+cityName(race.finish);
 
 const p=activePlayer();bridge().setRacePlayers(race.players.map(pl=>({city:pl.snapshot?.city,avatar:pl.avatar,name:pl.name,color:pl.color,avatarIndex:pl.avatarIndex??0,shirt:pl.shirt,pants:pl.pants,cap:pl.cap,active:pl===p})));const s=bridge().getStatus();
 $("turn-player").textContent=p?.name||"—";
 $("turn-location").textContent=cityName(s.city);
 $("raceboard").innerHTML=race.players.map((pl,i)=>{const st=statusOf(pl);const tag=pl.finished?"META · "+formatHours(pl.finishAtHours):pl.eliminated?"WYELIMINOWANY":i===race.turn?"AKTYWNY":"W GRZE";return '<article class="race-player '+(i===race.turn?"active ":"")+(pl.finished?"done":"")+'"><strong>'+tag+'</strong><b><span class="race-board-avatar" ">'+personSvg(pl)+'</span>'+esc(pl.name)+'</b><small>'+esc(cityName(st.city))+" · "+formatHours(pl.personalHours||0)+" własnego czasu"+'</small></article>'}).join("");
 $("save-race").disabled=false;$("end-turn").disabled=!!s.trip;
 const hitch=s.hitchhike||{};
 $("commit-turn").disabled=!(hitch.offer&&s.selectedStopId);
 $("wait-hour").disabled=!hitch.active;
 if(hitch.active){$("turn-hint").textContent="Łapiesz autostop. Czas oczekiwania płynie automatycznie. Możesz w każdej chwili skończyć turę.";$("wait-hour").textContent="OCZEKIWANIE TRWA";$("commit-turn").textContent="PODEJMIJ DECYZJĘ →";}
 else if(hitch.searching){$("turn-hint").textContent="Szukamy kierowcy i wyznaczamy jego prawdziwą trasę…";$("wait-hour").textContent="SZUKAMY KIEROWCY";}
 else if(hitch.offer){$("turn-hint").textContent=s.selectedStopId?"Wybrano: "+cityName(s.selectedStopId)+". Dopiero zatwierdzenie rozpocznie przejazd.":"Kierowca czeka. Wybierz miejscowość na jego trasie.";$("commit-turn").textContent="PODEJMIJ DECYZJĘ →";$("wait-hour").textContent="CZEKAJ NA KIEROWCĘ";}
 else{$("turn-hint").textContent="Kliknij ŁAP AUTOSTOP na mapie, aby rozpocząć szukanie kierowcy.";$("wait-hour").textContent="CZEKAJ NA KIEROWCĘ";$("commit-turn").textContent="PODEJMIJ DECYZJĘ →";}
 renderLog();saveRace();
}
function renderLog(){$("race-log").innerHTML=(race?.log||[]).map(x=>"<li>"+esc(x)+"</li>").join("")}
function busyState(s){return !!(s.trip||s.activity||s.sleep||s.hitchhike?.active||s.hitchhike?.searching||s.pendingBusTicket)}
async function advanceActivePlayer(hours){
 if(hours<=0)return;
 const p=activePlayer();if(!p||p.finished||p.eliminated)return;
 p.snapshot=await bridge().advanceHours(hours);
 if(p.snapshot.city===race.finish){p.finished=true;p.finishAtHours=Number(p.personalHours)||0;addLog(p.name+" dotarł do mety po "+formatHours(p.finishAtHours)+" własnego czasu.")}
 if(p.snapshot.gameOver&&!p.finished){p.eliminated=true;addLog(p.name+" nie może kontynuować wyprawy.")}
}
async function commitTurn(forceHour){
 if(!race||working)return;
 working=true;$("commit-turn").disabled=true;$("wait-hour").disabled=true;
 try{
  saveCurrentSnapshot();
  const p=activePlayer(),s=bridge().getStatus();
  if(s.hitchhike?.offer){if(!s.selectedStopId)throw new Error("Wybierz przystanek kierowcy przed zatwierdzeniem decyzji.");const accepted=bridge().commitHitchhikeStop();p.snapshot=accepted.snapshot;if(accepted.hours>0){p.personalHours=(Number(p.personalHours)||0)+accepted.hours;await advanceActivePlayer(accepted.hours)}addLog(p.name+" wsiada do kierowcy. Przejazd został rozliczony.");}
  else if(s.hitchhike?.active){throw new Error("Najpierw poczekaj na kierowcę. Twoja kolejka nie przechodzi dalej.");}
  else{throw new Error("Najpierw kliknij ŁAP AUTOSTOP na mapie i rozpocznij oczekiwanie.");}
  if(!p.finished&&!p.eliminated){const fresh=statusOf(p);if(fresh.city===race.finish){p.finished=true;p.finishAtHours=Number(p.personalHours)||0;addLog(p.name+" dotarł do mety!")}}
  if(race.players.every(x=>x.finished||x.eliminated)){finishRace();return}
  race.turn=(race.turn+1)%race.players.length;
  addLog("Teraz decyzję podejmuje "+activePlayer().name+".");
  await activateTurn();
 }catch(e){$("turn-hint").textContent="Błąd podczas aktualizacji czasu: "+(e.message||e);saveCurrentSnapshot()}
 finally{working=false;if(race){$("commit-turn").disabled=false;$("wait-hour").disabled=false}}
}
function finishRace(){
 const winners=race.players.filter(p=>p.finished).sort((a,b)=>a.finishAtHours-b.finishAtHours);
 $("commit-turn").disabled=true;$("wait-hour").disabled=true;
 $("race-result").classList.remove("hidden");
 $("race-result").innerHTML=winners.length?"🏆 ZWYCIĘZCA: "+esc(winners[0].name)+" · "+formatHours(winners[0].finishAtHours):"KONIEC WYŚCIGU · NIKT NIE DOTARŁ DO METY";
 addLog("Wyścig zakończony.");saveRace();
}
$("start-race").addEventListener("click",startRace);
$("commit-turn").addEventListener("click",()=>commitTurn(false));
$("wait-hour").hidden=true;$("wait-hour").disabled=true;
$("end-turn").addEventListener("click",async()=>{if(!race||working)return;const s=bridge().getStatus();if(s.trip){$("turn-hint").textContent="Najpierw zakończ rozpoczęty przejazd.";return}working=true;$("end-turn").disabled=true;try{saveCurrentSnapshot();bridge().finishRaceTurn();saveCurrentSnapshot();const leavingName=activePlayer().name;race.turn=(race.turn+1)%race.players.length;addLog(leavingName+" kończy turę. Teraz decyzję podejmuje "+activePlayer().name+".");await activateTurn()}catch(e){$("turn-hint").textContent=e.message||String(e)}finally{working=false;renderRace()}});
let lastAutoTick=Date.now();setInterval(async()=>{const now=Date.now(),elapsed=Math.max(0,Math.min(1500,now-lastAutoTick));lastAutoTick=now;if(!race||working||document.hidden||!elapsed)return;const status=bridge()?.getStatus();if(!status?.hitchhike?.active)return;const hours=(elapsed/1000)*80/3600;working=true;try{saveCurrentSnapshot();const p=activePlayer();p.personalHours=(Number(p.personalHours)||0)+hours;p.snapshot=await bridge().advanceHours(hours);if(p.snapshot.city===race.finish){p.finished=true;p.finishAtHours=Number(p.personalHours)||0;addLog(p.name+" dotarł do mety!")}renderRace()}catch(e){$("turn-hint").textContent="Nie udało się rozliczyć oczekiwania: "+(e.message||e)}finally{working=false}},1000);
$("save-race").addEventListener("click",()=>{saveCurrentSnapshot();saveRace();$("turn-hint").textContent="Wyścig zapisany. Możesz wrócić do niego po odświeżeniu strony."});
$("back-to-setup").addEventListener("click",()=>{if(!confirm("Zakończyć bieżący wyścig i wrócić do ustawień?"))return;race=null;localStorage.removeItem(KEY);$("race-game").classList.add("hidden");$("setup").classList.remove("hidden");$("race-result").classList.add("hidden")});
$("resume-race").addEventListener("click",async()=>{
 if(!ready)return;try{race=JSON.parse(localStorage.getItem(KEY)||"null");if(!race||![3,4,5].includes(race.version))throw new Error("Brak zgodnego zapisu wyścigu.");if(race.version===3){race.players.forEach(p=>p.personalHours=0);race.version=4;saveRace()}race.players.forEach(p=>p.personalHours=Number(p.personalHours)||0);$("setup").classList.add("hidden");$("race-game").classList.remove("hidden");await activateTurn()}catch(e){alert(e.message||"Nie udało się wznowić wyścigu.")}
});
window.addEventListener("message",e=>{
 if(e.origin!==location.origin||e.source!==frame.contentWindow)return;
 if(e.data?.type==="autostop-race-state"){saveCurrentSnapshot();renderRace();return}
 if(e.data?.type==="autostop-race-selection"){renderRace();return}
 if(e.data?.type!=="autostop-race-ready")return;
 ready=true;cityList=bridge().getCities();fillCities();
 try{const saved=JSON.parse(localStorage.getItem(KEY)||"null");if(saved?.version===3||saved?.version===4||saved?.version===5)$("resume-race").classList.remove("hidden")}catch{}
});
frame.src="/autostopem-przez-swiat/index.html?race=1";
renderSetupPlayers();
})();