(()=>{"use strict";
const $=id=>document.getElementById(id),KEY="autostop_race_shared_engine_v1";
const avatars=["🧢","🎒","🧭","🥾"],colors=["#438ec5","#5caa68","#a477c7","#d3a13f"];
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
function renderSetupPlayers(){
 $("players-setup").innerHTML=setupPlayers.map((p,i)=>'<div class="player-card"><span class="player-avatar">'+p.avatar+'</span><div class="player-fields"><label>GRACZ '+(i+1)+'<input maxlength="24" data-player="'+i+'" value="'+esc(p.name)+'"></label></div></div>').join("");
 $("add-player").disabled=setupPlayers.length>=4;
}
$("players-setup").addEventListener("input",e=>{if(e.target.matches("[data-player]"))setupPlayers[+e.target.dataset.player].name=e.target.value});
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
  race={version:3,start:from.id,finish:to.id,routeDistance:routeInfo.distance||0,worldHours:0,worldDate:snapshot.date,turn:0,players:setupPlayers.map((p,i)=>({name:getPlayerName(i),avatar:p.avatar,color:colors[i],snapshot:JSON.parse(JSON.stringify(snapshot)),finished:false,finishAtHours:null,eliminated:false})),log:[]};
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
 $("world-clock").textContent=formatClock(race.worldDate);
 $("world-elapsed").textContent=formatHours(race.worldHours)+" od startu";
 const p=activePlayer(),s=bridge().getStatus();
 $("turn-player").textContent=p?.name||"—";
 $("turn-location").textContent=cityName(s.city);
 $("raceboard").innerHTML=race.players.map((pl,i)=>{const st=statusOf(pl);const tag=pl.finished?"META · "+formatHours(pl.finishAtHours):pl.eliminated?"WYELIMINOWANY":i===race.turn?"AKTYWNY":"W GRZE";return '<article class="race-player '+(i===race.turn?"active ":"")+(pl.finished?"done":"")+'"><strong>'+tag+'</strong><b>'+esc(pl.avatar+" "+pl.name)+'</b><small>'+esc(cityName(st.city))+' · '+Math.round(st.cash||0)+' zł · energia '+Math.round(st.needs?.energy??100)+'% · głód '+Math.round(st.needs?.hunger??100)+'%</small></article>'}).join("");
 $("commit-turn").disabled=false;$("wait-hour").disabled=false;$("save-race").disabled=false;
 const hitch=s.hitchhike||{};if(hitch.active){$("turn-hint").textContent="Łapiesz autostop. Kliknij CZEKAJ NA KIEROWCĘ — kolejka pozostaje Twoja aż do wyboru przystanku i zatwierdzenia przejazdu.";$("wait-hour").textContent="CZEKAJ NA KIEROWCĘ";}else if(hitch.offer){$("turn-hint").textContent=s.selectedStopId?"Wybrano: "+cityName(s.selectedStopId)+". Kliknij PODEJMIJ DECYZJĘ, aby dopiero teraz rozpocząć przejazd.":"Kierowca czeka. Wybierz miejscowość na jego trasie, a potem kliknij PODEJMIJ DECYZJĘ.";$("commit-turn").textContent="PODEJMIJ DECYZJĘ →";$("wait-hour").textContent="CZEKAJ NA KIEROWCĘ";}else{$("turn-hint").textContent="Wykonaj jedną decyzję w grze po lewej, a następnie ją zatwierdź.";$("commit-turn").textContent="ZATWIERDŹ DECYZJĘ →";$("wait-hour").textContent="ODCZEKAJ GODZINĘ";}
 renderLog();saveRace();
}
function renderLog(){$("race-log").innerHTML=(race?.log||[]).map(x=>"<li>"+esc(x)+"</li>").join("")}
function busyState(s){return !!(s.trip||s.activity||s.sleep||s.hitchhike?.active||s.hitchhike?.searching||s.pendingBusTicket)}
async function advanceWorld(hours){
 if(hours<=0)return;
 for(let i=0;i<race.players.length;i++){
  const p=race.players[i];if(p.finished||p.eliminated)continue;
  await bridge().importState(p.snapshot);
  p.snapshot=await bridge().advanceHours(hours);
  if(p.snapshot.city===race.finish){p.finished=true;p.finishAtHours=race.worldHours+hours;addLog(p.name+" dotarł do mety po "+formatHours(p.finishAtHours)+".")}
  if(p.snapshot.gameOver&&!p.finished){p.eliminated=true;addLog(p.name+" nie może kontynuować wyprawy.")}
 }
 race.worldHours+=hours;
 race.worldDate=race.players.find(p=>p.snapshot)?.snapshot.date||race.worldDate;
}
async function commitTurn(forceHour){
 if(!race||working)return;
 working=true;$("commit-turn").disabled=true;$("wait-hour").disabled=true;
 try{
  saveCurrentSnapshot();
  const p=activePlayer(),s=bridge().getStatus();
  if(s.hitchhike?.offer){if(!s.selectedStopId)throw new Error("Wybierz przystanek kierowcy przed zatwierdzeniem decyzji.");const accepted=bridge().commitHitchhikeStop();p.snapshot=accepted.snapshot;if(accepted.hours>0)await advanceWorld(accepted.hours);addLog(p.name+" wsiada do kierowcy. Przejazd został rozliczony.");}
  else if(s.hitchhike?.active){throw new Error("Najpierw poczekaj na kierowcę. Twoja kolejka nie przechodzi dalej.");}
  else{const hours=forceHour?1:(busyState(s)?1:0);if(hours)await advanceWorld(hours);else addLog(p.name+" zakończył decyzję bez upływu czasu.");}
  if(!p.finished&&!p.eliminated){const fresh=statusOf(p);if(fresh.city===race.finish){p.finished=true;p.finishAtHours=race.worldHours;addLog(p.name+" dotarł do mety!")}}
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
$("wait-hour").addEventListener("click",async()=>{if(!race||working)return;const s=bridge().getStatus();if(!s.hitchhike?.active){commitTurn(true);return}working=true;$("wait-hour").disabled=true;$("commit-turn").disabled=true;try{const hours=Math.max(0,(Number(s.hitchhike.nextAt)||0)-(Number(s.hitchhike.waitedHours)||0));if(hours>0)await advanceWorld(hours);await activateTurn();if(bridge().getStatus().hitchhike?.offer)addLog("Zatrzymał się kierowca dla "+activePlayer().name+". Wybierz przystanek i zatwierdź przejazd.");else addLog(activePlayer().name+" czekał "+formatHours(hours)+", ale oferta jeszcze się nie pojawiła.");}catch(e){$("turn-hint").textContent=e.message||String(e)}finally{working=false;if(race){$("wait-hour").disabled=false;$("commit-turn").disabled=false}}});
$("save-race").addEventListener("click",()=>{saveCurrentSnapshot();saveRace();$("turn-hint").textContent="Wyścig zapisany. Możesz wrócić do niego po odświeżeniu strony."});
$("back-to-setup").addEventListener("click",()=>{if(!confirm("Zakończyć bieżący wyścig i wrócić do ustawień?"))return;race=null;localStorage.removeItem(KEY);$("race-game").classList.add("hidden");$("setup").classList.remove("hidden");$("race-result").classList.add("hidden")});
$("resume-race").addEventListener("click",async()=>{
 if(!ready)return;try{race=JSON.parse(localStorage.getItem(KEY)||"null");if(!race||race.version!==3)throw new Error("Brak zgodnego zapisu wyścigu.");$("setup").classList.add("hidden");$("race-game").classList.remove("hidden");await activateTurn()}catch(e){alert(e.message||"Nie udało się wznowić wyścigu.")}
});
window.addEventListener("message",e=>{
 if(e.origin!==location.origin||e.source!==frame.contentWindow)return;
 if(e.data?.type==="autostop-race-selection"){renderRace();return}
 if(e.data?.type!=="autostop-race-ready")return;
 ready=true;cityList=bridge().getCities();fillCities();
 try{const saved=JSON.parse(localStorage.getItem(KEY)||"null");if(saved?.version===3)$("resume-race").classList.remove("hidden")}catch{}
});
frame.src="../../index.html?race=1";
renderSetupPlayers();
})();