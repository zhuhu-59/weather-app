import { geocode, forecast as omForecast } from './api/openmeteo.js';
import { forecast as metForecast } from './api/metno.js';
import { forecast as owmForecast } from './api/openweather.js';
import { formatTemp, formatWind, formatPrecip } from './utils/units.js';
import { fmtDate, dateYMD } from './utils/time.js';
import { ensureCompareUI, initChart, buildSlots24h, mapSeriesToSlots, updateHourlyChart } from './ui/hourlyChart.js';

const $ = (sel, el = document) => el.querySelector(sel);
const store = { get(k,f=null){try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}}, set(k,v){localStorage.setItem(k,JSON.stringify(v))} };

const state = { units:store.get('units','C'), theme:store.get('theme','night'), tz:'UTC', currentCity:store.get('currentCity',null), favorites:store.get('favorites',[]) };
let lastOM=null,lastMET=null,lastOWM=null; let slots24=null;
const SNAP_KEY='snapshot_last_city';

function applyUnitsBadge(){$('#units-badge').textContent=state.units}
function applyTheme(t){state.theme=t;document.body.setAttribute('data-theme',t);store.set('theme',t)}
function toggleTheme(){applyTheme(state.theme==='day'?'night':'day')}
function toast(msg,kind='ok'){const t=$('#toast');if(!t)return;t.className=`toast ${kind}`;t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),1800)}

function conditionKind(code){if(code==null)return'cloud';if(code===0)return'clear';if([1,2,3,45,48].includes(code))return'cloud';if([51,53,55,56,57,61,63,65,66,67,80,81,82,95,96,99].includes(code))return'rain';if([71,73,75,77,85,86].includes(code))return'snow';if(code===800)return'clear';if(code>=801&&code<=804)return'cloud';if((code>=200&&code<300)||(code>=300&&code<600))return'rain';if(code>=600&&code<700)return'snow';return'cloud'}
function applyWxBg(kind){const b=document.body;b.classList.remove('wx-clear','wx-cloud','wx-rain','wx-snow');b.classList.add(`wx-${kind}`)}
function iconFor(code,day=true){if([0,800].includes(code))return day?'☀️':'🌙';if([1,2,3].includes(code)||(code>=801&&code<=804))return'⛅';if([45,48,701,741].includes(code))return'🌫️';if([51,53,55,56,57,61,63,65,66,67,80,81,82,300,301,302,310,311,312,313,314,321,500,501,502,503,504,511,520,521,522,531,200,201,202,210,211,212,221,230,231,232].includes(code))return'🌧️';if([71,73,75,77,85,86,600,601,602,611,612,613,615,616,620,621,622].includes(code))return'❄️';if([95,96,99].includes(code))return'⛈️';return'⛅'}

function renderNow(d,daily,tz){
  const today=dateYMD(d.ts,tz);
  let rec=daily.find(x=>dateYMD(x.date,tz)===today);
  if(!rec&&daily.length){const now=new Date(d.ts).getTime();rec=daily.slice().sort((a,b)=>Math.abs(new Date(a.sunrise).getTime()-now)-Math.abs(new Date(b.sunrise).getTime()-now))[0]}
  let daylight=true;
  if(rec){const now=new Date(d.ts).getTime();const sr=new Date(rec.sunrise).getTime();const ss=new Date(rec.sunset).getTime();daylight=(now>=sr&&now<ss)}
  applyWxBg(conditionKind(d.code));
  const cityName=(state.currentCity?.name)||'Current location';
  const wIcon=iconFor(d.code,daylight);
  const dnIcon=daylight?'☀️':'🌙';
  const temp=formatTemp(d.tempC,state.units);
  const feels=formatTemp(d.feelsC,state.units);
  const humidity=(d.humidity??d.rh??null);const humidityStr=humidity!=null?`${humidity}%`:'—';
  const windStr=formatWind(d.windMS);
  const precipStr=formatPrecip(d.precipMM);
  const pressure=(d.pressureHPa??d.pressure??null);const pressureStr=pressure!=null?`${Math.round(pressure)} hPa`:'—';
  const uv=(d.uvIndex??d.uvi??null);const uvStr=uv!=null?`${Number(uv).toFixed(1)}`:'—';
  const metric=(label,value)=>`<div class="metric-card"><div class="label">${label}</div><div class="value">${value}</div></div>`;
  $('#now-content').innerHTML=`
    <div class="now-card">
      <div class="now-title">${cityName}</div>
      <div class="now-main">
        <div class="now-icon">${wIcon}</div>
        <div class="now-temp">
          <div class="dn" title="${daylight?'Day':'Night'}">${dnIcon}</div>
          <div class="t">${temp}°${state.units}</div>
          <div class="feel">Feels like ${feels}°</div>
        </div>
      </div>
      <div class="metric-grid">
        ${metric('Humidity',humidityStr)}
        ${metric('Wind',windStr)}
        ${metric('Precip',precipStr)}
        ${metric('Pressure',pressureStr)}
        ${metric('UV',uvStr)}
      </div>
    </div>
  `;
}

function renderDaily(daily,tz){
  const html=daily.slice(0,7).map(d=>{
    const ico=iconFor(d.code,true);
    const tmax=formatTemp(d.tMaxC,state.units);
    const tmin=formatTemp(d.tMinC,state.units);
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;background:var(--bg-soft);padding:10px;border-radius:10px;margin:6px 0;">
        <div>${fmtDate(d.date,tz)}</div>
        <div>${ico}</div>
        <div><strong>${tmax}°</strong>/<span class="muted">${tmin}°</span></div>
        <div class="muted">💧 ${formatPrecip(d.precipMM)}</div>
      </div>`;
  }).join('');
  $('#daily-content').innerHTML=html;
}

function isSameCity(a,b){if(!a||!b)return false;return a.name===b.name&&Math.abs(a.lat-b.lat)<1e-6&&Math.abs(a.lon-b.lon)<1e-6}
function isFavorited(city){return state.favorites.some(c=>isSameCity(c,city))}
function updateFavButton(){const btn=$('#btn-fav-toggle');if(!btn)return;if(!state.currentCity){btn.classList.remove('faved');btn.textContent='⭐ Favorite';return}if(isFavorited(state.currentCity)){btn.classList.add('faved');btn.textContent='★ Favorited'}else{btn.classList.remove('faved');btn.textContent='⭐ Favorite'}}
function toggleFavorite(){if(!state.currentCity){toast('Please select a city first','warn');return}if(isFavorited(state.currentCity)){state.favorites=state.favorites.filter(c=>!isSameCity(c,state.currentCity));toast('Removed from favorites','warn')}else{state.favorites.unshift(state.currentCity);toast('Added to favorites','ok')}store.set('favorites',state.favorites);renderFavorites();updateFavButton()}
function renderFavorites(){const list=$('#fav-list');list.innerHTML='';if(!state.favorites.length){list.innerHTML='<li>No favorites yet</li>';return}state.favorites.forEach((c,i)=>{const li=document.createElement('li');li.innerHTML=`<span>${c.name}</span><span><button class="btn btn-ghost" data-act="load" data-i="${i}">Open</button><button class="btn btn-ghost" data-act="del" data-i="${i}">Remove</button></span>`;list.appendChild(li)})}
function openFavorites(open=true){$('#favorites').classList.toggle('open',open)}

function buildHourlyListData(hourly,slots,tz,unit){
  const temps=mapSeriesToSlots(hourly,slots,tz,unit).values;
  const labels=slots.map(ts=>new Date(ts).toLocaleString('en-US',{hour:'2-digit',hour12:false,timeZone:tz}));
  const arr=(hourly||[]).map(h=>({ts:h.ts,code:h.code,precip:h.precipMM})).sort((a,b)=>a.ts-b.ts);
  function nearest(ts){if(!arr.length)return null;let lo=0,hi=arr.length-1,ans=-1;while(lo<=hi){const m=(lo+hi)>>1;if(arr[m].ts<=ts){ans=m;lo=m+1}else hi=m-1}const cand=[];if(ans>=0)cand.push(arr[ans]);if(ans+1<arr.length)cand.push(arr[ans+1]);cand.sort((x,y)=>Math.abs(x.ts-ts)-Math.abs(y.ts-ts));const pick=cand[0];if(!pick)return null;const MAX=3*3600*1000;if(Math.abs(pick.ts-ts)>MAX)return null;return pick}
  return slots.map((ts,i)=>{const n=nearest(ts)||{};return {label:labels[i],temp:temps[i],code:n.code,precip:n.precip??0}})
}

function renderHourlyList(primaryHourly){
  if(!slots24){$('#hourly-list').textContent='No data';return}
  const data=buildHourlyListData(primaryHourly,slots24,state.tz,state.units);
  const rows=data.map(d=>{
    const ico=iconFor(d.code,true);
    const t = d.temp==null ? '—' : `${d.temp.toFixed ? d.temp.toFixed(1) : d.temp}°${state.units}`;
    const p = formatPrecip(d.precip||0);
    return `<div class="list-row"><div class="time">${d.label}</div><div class="ico">${ico}</div><div class="temp">${t}</div><div class="precip">${p}</div></div>`;
  }).join('');
  $('#hourly-list').innerHTML=`<div class="list-rows">${rows}</div><div class="muted" style="margin-top:6px">Local time (${state.tz})</div>`;
}

function renderCompare(providers){
  const container=$('#compare-content');
  ensureCompareUI(container);
  const selA=$('#cmpA'),selB=$('#cmpB'); const options=[];
  if(providers.OM)options.push({key:'OM',label:'Open-Meteo'});
  if(providers.MET)options.push({key:'MET',label:'MET Norway'});
  if(providers.OWM)options.push({key:'OWM',label:'OpenWeather'});
  if(options.length<2)$('#hourly-fallback').textContent='Only one provider available, cannot compare.';else $('#hourly-fallback').textContent='';
  selA.innerHTML=options.map(o=>`<option value="${o.key}">${o.label}</option>`).join('');
  selB.innerHTML=options.map(o=>`<option value="${o.key}">${o.label}</option>`).join('');
  const defA=options.find(o=>o.key==='OM')||options[0];
  const defB=options.find(o=>o.key==='MET')||options[1]||options[0];
  selA.value=defA.key; selB.value=defB.key;
  const canvas=$('#hourly-canvas'); initChart(canvas,state.units,state.tz);
  function seriesFor(key){const p=key==='OM'?providers.OM:key==='MET'?providers.MET:providers.OWM;const label=key==='OM'?'Open-Meteo':key==='MET'?'MET Norway':'OpenWeather';const mapped=mapSeriesToSlots(p.hourly,slots24,state.tz,state.units);return {label,...mapped}}
  function refresh(){if(selA.value===selB.value){$('#hourly-fallback').textContent='Pick two different providers to compare.';return}$('#hourly-fallback').textContent='';const seriesA=seriesFor(selA.value);const seriesB=seriesFor(selB.value);updateHourlyChart({unit:state.units,tz:state.tz,slots:slots24,seriesA,seriesB})}
  selA.addEventListener('change',refresh); selB.addEventListener('change',refresh); refresh();
}

function showSuggest(items){const box=$('#suggest');if(!items?.length){box.classList.remove('open');box.innerHTML='';return}box.innerHTML=items.map((c,i)=>`<button role="option" data-i="${i}">${c.display}</button>`).join('');box.classList.add('open')}
function hideSuggest(){showSuggest([])}

async function loadCity(city){
  try{
    $('#provider-name').textContent='Open-Meteo / MET / OpenWeather';
    $('#tz-name').textContent=state.tz;
    $('#now-content').textContent='Loading…';
    $('#hourly-list').textContent='Loading…';
    $('#compare-content').textContent='Loading…';
    $('#daily-content').textContent='Loading…';

    const [om,met,owm]=await Promise.allSettled([
      omForecast(city.lat,city.lon,'auto'),
      metForecast(city.lat,city.lon),
      owmForecast(city.lat,city.lon)
    ]);
    if(om.status!=='fulfilled')toast('Open-Meteo failed','warn');
    if(met.status!=='fulfilled')toast('MET Norway failed','warn');
    if(owm.status!=='fulfilled')toast('OpenWeather failed','warn');

    lastOM=om.status==='fulfilled'?om.value:null;
    lastMET=met.status==='fulfilled'?met.value:null;
    lastOWM=owm.status==='fulfilled'?owm.value:null;
    if(!lastOM&&!lastMET&&!lastOWM)throw new Error('All providers failed');

    if(lastOM?.tz)state.tz=lastOM.tz;else if(city.timezone)state.tz=city.timezone;else state.tz='UTC';
    $('#tz-name').textContent=state.tz;
    state.currentCity=city;

    const nowData=lastOM?.current||lastMET?.current||lastOWM?.current;
    const dailyOM=lastOM?.daily||lastOWM?.daily||[];
    if(nowData)renderNow(nowData,dailyOM,state.tz);
    if(lastOM?.daily?.length)renderDaily(lastOM.daily,state.tz);
    else if(lastOWM?.daily?.length)renderDaily(lastOWM.daily,state.tz);
    else $('#daily-content').textContent='No 7-day data for this area.';

    slots24=buildSlots24h(Date.now(),state.tz);
    const primaryHourly=lastOM?.hourly?.length?lastOM.hourly:lastOWM?.hourly?.length?lastOWM.hourly:lastMET?.hourly||[];
    renderHourlyList(primaryHourly);
    renderCompare({OM:lastOM,MET:lastMET,OWM:lastOWM});

    store.set('currentCity',city); $('#q').value=city.name;
    const snap={city,ts:Date.now(),tz:state.tz,om:lastOM?{current:lastOM.current,daily:lastOM.daily,hourly:lastOM.hourly.slice(0,48)}:null,met:lastMET?{hourly:lastMET.hourly.slice(0,48)}:null,owm:lastOWM?{current:lastOWM.current,daily:lastOWM.daily,hourly:lastOWM.hourly.slice(0,48)}:null};
    store.set(SNAP_KEY,snap);
  }catch(e){
    const snap=store.get(SNAP_KEY,null);
    if(snap){
      toast('Online fetch failed, showing last cached data','warn');
      state.tz=snap.tz||state.tz; $('#tz-name').textContent=state.tz;
      state.currentCity=snap.city; $('#q').value=snap.city?.name||'';
      lastOM=snap.om; lastMET=snap.met; lastOWM=snap.owm;
      const nowData=lastOM?.current||lastOWM?.current;
      if(nowData)renderNow(nowData,lastOM?.daily||lastOWM?.daily||[],state.tz);
      if(lastOM?.daily?.length)renderDaily(lastOM.daily,state.tz);
      else if(lastOWM?.daily?.length)renderDaily(lastOWM.daily,state.tz);
      const baseTs=nowData?.ts??snap.ts;
      slots24=buildSlots24h(baseTs,state.tz);
      const primaryHourly=lastOM?.hourly||lastOWM?.hourly||lastMET?.hourly||[];
      renderHourlyList(primaryHourly);
      renderCompare({OM:lastOM,MET:lastMET,OWM:lastOWM});
    }else{
      alert('Failed to fetch weather. Please check your network and try again.');
      $('#compare-content').textContent='Load failed';
    }
  }
}

function bindEvents(){
  $('#unit-select').value=state.units;
  $('#unit-select').addEventListener('change',(e)=>{
    state.units=e.target.value;store.set('units',state.units);applyUnitsBadge();
    if(lastOM?.current)renderNow(lastOM.current,lastOM.daily||[],state.tz);
    else if(lastOWM?.current)renderNow(lastOWM.current,lastOWM.daily||[],state.tz);
    else if(lastMET?.current)renderNow(lastMET.current,lastOM?.daily||lastOWM?.daily||[],state.tz);
    if(lastOM?.daily?.length)renderDaily(lastOM.daily,state.tz);
    else if(lastOWM?.daily?.length)renderDaily(lastOWM.daily,state.tz);
    if(slots24&&(lastOM||lastMET||lastOWM)){
      const primaryHourly=lastOM?.hourly||lastOWM?.hourly||lastMET?.hourly||[];
      renderHourlyList(primaryHourly);
      renderCompare({OM:lastOM,MET:lastMET,OWM:lastOWM});
    }
  });

  $('#btn-theme').addEventListener('click',toggleTheme);
  $('#btn-close-fav').addEventListener('click',()=>openFavorites(false));
  $('#btn-open-fav').addEventListener('click',()=>openFavorites(true));
  $('#btn-fav-toggle').addEventListener('click',toggleFavorite);

  $('#fav-list').addEventListener('click',(e)=>{
    const btn=e.target.closest('button'); if(!btn)return;
    const i=Number(btn.dataset.i); const act=btn.dataset.act;
    if(Number.isNaN(i))return;
    if(act==='del'){state.favorites.splice(i,1);store.set('favorites',state.favorites);renderFavorites();updateFavButton()}
    else if(act==='load'){loadCity(state.favorites[i]);openFavorites(false)}
  });

  $('#search-form').addEventListener('submit',async(e)=>{
    e.preventDefault();
    const q=$('#q').value.trim(); if(!q)return;
    const items=await geocode(q); showSuggest(items);
    $('#suggest').onclick=(ev)=>{const btn=ev.target.closest('button');if(!btn)return;const idx=Number(btn.dataset.i);hideSuggest();loadCity(items[idx])};
  });

  $('#btn-locate').addEventListener('click',()=>{
    if(!navigator.geolocation){alert('Geolocation is not supported by this browser');return}
    navigator.geolocation.getCurrentPosition(
      async(pos)=>{const {latitude:lat,longitude:lon}=pos.coords;await loadCity({name:'Current location',lat,lon,country:''})},
      (err)=>alert('Location failed: '+err.message),
      {enableHighAccuracy:true,timeout:8000,maximumAge:60000}
    );
  });
}

function placeholder(){
  $('#now-content').textContent='Ready: search a city or tap "Locate".';
  $('#hourly-list').textContent='Waiting for hourly list…';
  $('#compare-content').textContent='Waiting for comparison chart…';
  $('#daily-content').textContent='Waiting for 7-day forecast…';
}
function init(){
  applyTheme(state.theme);applyUnitsBadge();
  $('#tz-name').textContent=state.tz;
  $('#provider-name').textContent='Open-Meteo / MET / OpenWeather';
  placeholder();renderFavorites();bindEvents();
  if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js').catch(()=>{})}
  if(state.currentCity)loadCity(state.currentCity)
}
document.addEventListener('DOMContentLoaded',init);
