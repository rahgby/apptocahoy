const CYCLE_START = new Date(2026, 7, 10); 
const TOTAL_WEEKS = 18;

const TYPES = {
  "CASO":                 { color: "var(--c-caso)",     label: "Caso" },
  "PARTICIPACION EN CLASE": { color: "var(--c-clase)",  label: "Participación en clase" },
  "TRABAJO FINAL":        { color: "var(--c-trabajo)",  label: "Trabajo final" },
  "PROYECTO FINAL":       { color: "var(--c-proyecto)", label: "Proyecto final" },
  "AVANCE":               { color: "var(--c-avance)",   label: "Avance" },
  "TAREA ACADEMICA":      { color: "var(--c-tarea)",    label: "Tarea académica" },
  "PRACTICA CALIFICADA":  { color: "var(--c-practica)", label: "Práctica calificada" },
  "EXAMEN FINAL":         { color: "var(--c-examen)",   label: "Examen final" },
};

const COURSES = [
  { name: "Formación Profesional con Enfoque en Discapacidad e Inclusión",
    events: [{w:13,t:"CASO"},{w:16,t:"AVANCE"},{w:18,t:"PROYECTO FINAL"}] },
  { name: "Herramientas de Desarrollo Profesional TIC",
    events: [{w:4,t:"TAREA ACADEMICA"},{w:7,t:"TAREA ACADEMICA"},{w:10,t:"TAREA ACADEMICA"},
              {w:13,t:"TAREA ACADEMICA"},{w:16,t:"TAREA ACADEMICA"},{w:18,t:"PROYECTO FINAL"}] },
  { name: "Ingeniería Económica",
    events: [{w:5,t:"PRACTICA CALIFICADA"},{w:10,t:"PRACTICA CALIFICADA"},
              {w:15,t:"PRACTICA CALIFICADA"},{w:18,t:"EXAMEN FINAL"}] },
  { name: "Planeamiento Estratégico de las TICs",
    events: [{w:6,t:"AVANCE"},{w:12,t:"AVANCE"},{w:17,t:"PARTICIPACION EN CLASE"},{w:18,t:"PROYECTO FINAL"}] },
  { name: "Servicios Cloud",
    events: [{w:3,t:"PRACTICA CALIFICADA"},{w:12,t:"PRACTICA CALIFICADA"},
              {w:17,t:"PARTICIPACION EN CLASE"},{w:18,t:"PROYECTO FINAL"}] },
  { name: "Taller de Investigación Sistemas",
    events: [{w:3,t:"AVANCE"},{w:7,t:"AVANCE"},{w:13,t:"AVANCE"},
              {w:17,t:"PARTICIPACION EN CLASE"},{w:18,t:"PROYECTO FINAL"}] },
  { name: "Ética Profesional",
    events: [{w:5,t:"CASO"},{w:14,t:"CASO"},{w:16,t:"CASO"},
              {w:17,t:"PARTICIPACION EN CLASE"},{w:18,t:"TRABAJO FINAL"}] },
];

const DAY = 24*60*60*1000;
function addDays(date, n){ return new Date(date.getTime() + n*DAY); }
function weekRange(weekNum){
  const start = addDays(CYCLE_START, (weekNum-1)*7);
  const end = addDays(start, 6);
  return {start, end};
}
function fmtShort(d){
  return d.toLocaleDateString('es-PE', {day:'numeric', month:'short'}).replace('.', '');
}
function fmtLong(d){
  return d.toLocaleDateString('es-PE', {weekday:'long', day:'numeric', month:'long', year:'numeric'});
}
function currentWeekNumber(today){
  const diff = Math.floor((today - CYCLE_START) / DAY);
  return Math.floor(diff/7) + 1;
}

const today = new Date();
today.setHours(0,0,0,0);
const rawWeek = currentWeekNumber(today);
const week = Math.min(Math.max(rawWeek,1), TOTAL_WEEKS);

document.getElementById('todayDate').textContent = fmtLong(today);

let statusHTML = "";
if (rawWeek < 1) {
  const {start} = weekRange(1);
  statusHTML = `El ciclo aún no inicia. La <b>Semana 1</b> comienza el ${fmtShort(start)}.`;
} else if (rawWeek > TOTAL_WEEKS) {
  statusHTML = `El ciclo de 18 semanas ya <b>ha finalizado</b>.`;
} else {
  const {start,end} = weekRange(week);
  statusHTML = `Estamos en la <b>Semana ${week}</b> de ${TOTAL_WEEKS} · del ${fmtShort(start)} al ${fmtShort(end)}`;
}
document.getElementById('cycleStatus').innerHTML = statusHTML;
document.getElementById('progressFill').style.width = Math.min(100, Math.max(0,(week/TOTAL_WEEKS)*100)) + '%';

const {start:ws, end:we} = weekRange(week);
document.getElementById('stampWeek').textContent = week;
document.getElementById('stampRange').textContent = `${fmtShort(ws)} – ${fmtShort(we)}`;

function eventsForWeek(w){
  const out = [];
  COURSES.forEach(c=>{
    c.events.forEach(e=>{
      if(e.w === w) out.push({course:c.name, type:e.t});
    });
  });
  return out;
}

function renderCards(containerId, weekNum, dim){
  const el = document.getElementById(containerId);
  const evs = eventsForWeek(weekNum);
  el.innerHTML = "";
  if(evs.length === 0){
    el.innerHTML = `<div class="empty-note">Sin evaluaciones ni entregas registradas esta semana.</div>`;
    return;
  }
  evs.forEach(ev=>{
    const meta = TYPES[ev.type];
    const card = document.createElement('div');
    card.className = 'card' + (dim ? ' dim' : '');
    card.innerHTML = `
      <span class="badge" style="background:${meta.color}; color:#0f1720;">${meta.label}</span>
      <h3>${ev.course}</h3>
    `;
    el.appendChild(card);
  });
}

renderCards('thisWeekCards', week, false);
renderCards('nextWeekCards', Math.min(week+1, TOTAL_WEEKS), true);

document.getElementById('thisWeekTag').textContent = `SEM ${week} · ${fmtShort(ws)} – ${fmtShort(we)}`;
const nextW = week+1;
if(nextW <= TOTAL_WEEKS){
  const {start:ns,end:ne} = weekRange(nextW);
  document.getElementById('nextWeekTag').textContent = `SEM ${nextW} · ${fmtShort(ns)} – ${fmtShort(ne)}`;
} else {
  document.getElementById('nextWeekTag').textContent = `Fin de ciclo`;
  document.getElementById('nextWeekSub').textContent = `La Semana ${week} es la última del ciclo.`;
}
document.getElementById('thisWeekSub').textContent = `Actividades que corresponden entregar esta semana.`;

const grid = document.getElementById('ganttGrid');
let cellsHTML = `<div class="corner"></div>`;
for(let w=1; w<=TOTAL_WEEKS; w++){
  cellsHTML += `<div class="wk-head ${w===week?'current':''}">${w}</div>`;
}
COURSES.forEach(c=>{
  cellsHTML += `<div class="row-label" title="${c.name}">${c.name}</div>`;
  for(let w=1; w<=TOTAL_WEEKS; w++){
    const ev = c.events.find(e=>e.w===w);
    const bg = ev ? TYPES[ev.t].color : null;
    const cur = w===week ? 'current-col' : '';
    cellsHTML += `<div class="cell ${cur}" style="${bg?`background:${bg};`:''}" title="${ev? TYPES[ev.t].label : ''}"></div>`;
  }
});
grid.innerHTML = cellsHTML;

const legend = document.getElementById('legendBox');
legend.innerHTML = Object.entries(TYPES).map(([k,v])=>
  `<span><i style="background:${v.color}"></i>${v.label}</span>`
).join("");

function toggleGantt(){
  const section = document.getElementById('ganttSection');
  const btn = document.getElementById('toggleGanttBtn');
  const label = document.getElementById('toggleGanttLabel');
  const isOpen = section.style.display !== 'none';
  section.style.display = isOpen ? 'none' : 'block';
  btn.classList.toggle('open', !isOpen);
  label.textContent = isOpen ? 'Ver cronograma completo' : 'Ocultar cronograma completo';
  if(!isOpen){ section.scrollIntoView({behavior:'smooth', block:'start'}); }
}