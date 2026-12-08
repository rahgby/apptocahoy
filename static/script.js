const $ = id => document.getElementById(id);
const DAY = 24 * 60 * 60 * 1000;
const KEY = 'quetocahoy_calendarios_v2';

/* ---------- Tipos de evaluación ---------- */
const BASE = {
  "CASO":                   { c: "var(--c-caso)",     l: "Caso" },
  "PARTICIPACION EN CLASE": { c: "var(--c-clase)",    l: "Participación en clase" },
  "TRABAJO FINAL":          { c: "var(--c-trabajo)",  l: "Trabajo final" },
  "PROYECTO FINAL":         { c: "var(--c-proyecto)", l: "Proyecto final" },
  "AVANCE":                 { c: "var(--c-avance)",   l: "Avance" },
  "TAREA ACADEMICA":        { c: "var(--c-tarea)",    l: "Tarea académica" },
  "PRACTICA CALIFICADA":    { c: "var(--c-practica)", l: "Práctica calificada" },
  "EXAMEN FINAL":           { c: "var(--c-examen)",   l: "Examen final" },
};
const PALETA = ["#B5651D", "#2F7F6F", "#8E5572", "#5C6B9E", "#A34A28", "#4F7942", "#7A5C99", "#B08D57"];

function norm(t) {
  return String(t || 'OTRO').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim() || 'OTRO';
}
function hash(s) { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }
function metaDe(t) {
  const k = norm(t);
  if (BASE[k]) return BASE[k];
  return { c: PALETA[hash(k) % PALETA.length], l: k.charAt(0) + k.slice(1).toLowerCase() };
}

/* ---------- Utilidades ---------- */
function esc(s) {
  return String(s).replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
function parseISO(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
function fmtShort(d) { return d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' }).replace('.', ''); }
function fmtDate(d) { return d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', ''); }
function fmtLong(d) { return d.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); }
function hoy() { const t = new Date(); t.setHours(0, 0, 0, 0); return t; }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function weekRange(c, w) { const s = addDays(parseISO(c.start), (w - 1) * 7); return { start: s, end: addDays(s, 6) }; }
function weekOf(c, today) { return Math.floor(Math.floor((today - parseISO(c.start)) / DAY) / 7) + 1; }

/* ---------- Estado ---------- */
let DB = [];
let currentId = null;

function cargar() {
  try { const x = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(x)) DB = x; }
  catch (e) { DB = []; }
}
function guardar() {
  try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { /* sin almacenamiento */ }
}
function cal() { return DB.find(c => c.id === currentId); }

/* ---------- Navegación ---------- */
function showHome() {
  currentId = null;
  $('viewCal').hidden = true;
  $('viewHome').hidden = false;
  renderHome();
}
function openCal(id) {
  currentId = id;
  $('viewHome').hidden = true;
  $('viewCal').hidden = false;
  $('ganttSection').hidden = true;
  $('toggleGanttLabel').textContent = 'Ver cronograma completo';
  $('uploadMsg').textContent = '';
  renderCal();
  window.scrollTo(0, 0);
}

/* ---------- Menú principal ---------- */
function renderHome() {
  $('todayDate').textContent = fmtLong(hoy());
  $('calCount').textContent = DB.length ? `${DB.length} calendario${DB.length > 1 ? 's' : ''}` : '';
  const list = $('calList');
  if (!DB.length) {
    list.innerHTML = `<div class="empty-note" style="grid-column:1/-1;background:var(--panel)">Aún no tienes calendarios. Crea el primero con el botón de abajo.</div>`;
    return;
  }
  list.innerHTML = DB.map(c => `
    <div class="cal-card" data-open="${c.id}" tabindex="0">
      <h3>${esc(c.name)}</h3>
      <p>${c.courses.length} curso${c.courses.length === 1 ? '' : 's'} · ${c.weeks} semanas</p>
      <p>Semana 1: ${fmtDate(parseISO(c.start))}</p>
      <button class="mini" type="button" data-del="${c.id}">Eliminar</button>
    </div>`).join('');
}

/* ---------- Vista de un calendario ---------- */
function eventosSemana(c, w) {
  const out = [];
  c.courses.forEach(co => co.events.forEach(e => {
    if (e.w === w) out.push({ course: co.name, t: e.t, nombre: e.nombre });
  }));
  return out;
}

function renderCards(containerId, c, w, dim, vacio) {
  const el = $(containerId);
  el.innerHTML = '';
  if (w === null) {
    el.innerHTML = `<div class="empty-note">${esc(vacio)}</div>`;
    return;
  }
  const evs = eventosSemana(c, w);
  if (!evs.length) {
    el.innerHTML = `<div class="empty-note">Sin evaluaciones ni entregas registradas esta semana.</div>`;
    return;
  }
  evs.forEach(ev => {
    const m = metaDe(ev.t);
    const card = document.createElement('div');
    card.className = 'card' + (dim ? ' dim' : '');
    card.innerHTML = `
      <span class="badge" style="background:${m.c}; color:#0f1720;">${esc(m.l)}</span>
      <h3>${esc(ev.course)}</h3>
      ${ev.nombre ? `<p class="card-sub">${esc(ev.nombre)}</p>` : ''}`;
    el.appendChild(card);
  });
}

function renderCal() {
  const c = cal();
  if (!c) { showHome(); return; }
  const raw = weekOf(c, hoy());
  const n = c.weeks;

  $('calTitle').textContent = c.name;
  $('calMeta').textContent = `${n} semanas · semana 1: ${fmtDate(parseISO(c.start))}`;

  let status;
  if (raw < 1) status = `El ciclo aún no inicia. La <b>Semana 1</b> comienza el ${fmtShort(parseISO(c.start))}.`;
  else if (raw > n) status = `El ciclo de ${n} semanas ya <b>ha finalizado</b>.`;
  else {
    const r = weekRange(c, raw);
    status = `Estamos en la <b>Semana ${raw}</b> de ${n} · del ${fmtShort(r.start)} al ${fmtShort(r.end)}`;
  }
  $('cycleStatus').innerHTML = status;
  $('progressFill').style.width = (raw < 1 ? 0 : Math.min(100, raw / n * 100)) + '%';

  // Cursos cargados
  $('courseList').innerHTML = c.courses.map((co, i) =>
    `<span class="chip">${esc(co.name)}<button type="button" title="Quitar curso" data-delcourse="${i}">×</button></span>`
  ).join('');

  // Actividades sin semana
  const pend = [];
  c.courses.forEach((co, ci) => co.events.forEach((e, ei) => { if (!e.w) pend.push({ co, ci, e, ei }); }));
  $('pendSection').hidden = pend.length === 0;
  $('pendList').innerHTML = pend.map(p => `
    <div class="pend-row">
      <span class="pend-txt"><b>${esc(p.co.name)}</b> · ${esc(metaDe(p.e.t).l)}${p.e.nombre ? ': ' + esc(p.e.nombre) : ''}${p.e.fecha ? ' (' + esc(p.e.fecha) + ')' : ''}</span>
      <input type="number" min="1" max="${n}" placeholder="Sem.">
      <button type="button" data-assign="${p.ci}-${p.ei}">Asignar</button>
      <button type="button" data-drop="${p.ci}-${p.ei}">Descartar</button>
    </div>`).join('');

  const conEventos = c.courses.some(co => co.events.some(e => e.w));
  $('emptyCal').hidden = conEventos;
  $('calBody').hidden = !conEventos;
  if (!conEventos) return;

  // Esta semana / próxima semana
  const thisW = (raw >= 1 && raw <= n) ? raw : null;
  const nextW = raw < 1 ? 1 : (raw < n ? raw + 1 : null);

  if (thisW) {
    const r = weekRange(c, thisW);
    $('thisWeekTag').textContent = `SEM ${thisW} · ${fmtShort(r.start)} – ${fmtShort(r.end)}`;
  } else $('thisWeekTag').textContent = '';
  $('thisWeekSub').textContent = 'Actividades que corresponden entregar esta semana.';
  renderCards('thisWeekCards', c, thisW, false,
    raw < 1 ? 'El ciclo aún no inicia.' : 'El ciclo ya finalizó.');

  if (nextW) {
    const r = weekRange(c, nextW);
    $('nextWeekTag').textContent = `SEM ${nextW} · ${fmtShort(r.start)} – ${fmtShort(r.end)}`;
    $('nextWeekSub').textContent = '';
  } else {
    $('nextWeekTag').textContent = 'Fin de ciclo';
    $('nextWeekSub').textContent = 'No quedan más semanas en este ciclo.';
  }
  renderCards('nextWeekCards', c, nextW, true, 'Sin más semanas.');

  // Cronograma completo (cada celda y cada nombre de curso abre el editor)
  $('ganttTag').textContent = `${n} semanas`;
  const grid = $('ganttGrid');
  grid.style.setProperty('--weeks', n);
  let html = `<div class="corner"></div>`;
  for (let w = 1; w <= n; w++) html += `<div class="wk-head ${w === raw ? 'current' : ''}">${w}</div>`;
  c.courses.forEach((co, ci) => {
    html += `<div class="row-label" role="button" tabindex="0" data-edit="${ci}" title="Editar actividades de ${esc(co.name)}">${esc(co.name)}</div>`;
    for (let w = 1; w <= n; w++) {
      const evs = co.events.filter(e => e.w === w);
      const bg = evs.length ? metaDe(evs[0].t).c : null;
      const tip = evs.map(e => metaDe(e.t).l + (e.nombre ? ': ' + e.nombre : '')).join(' + ');
      html += `<div class="cell ${w === raw ? 'current-col' : ''}" data-edit="${ci}" data-w="${w}" style="${bg ? `background:${bg};` : ''}" title="${esc(tip || 'Toca para agregar o editar')}"></div>`;
    }
  });
  grid.innerHTML = html;

  // Leyenda: solo los tipos que aparecen en este calendario
  const usados = new Map();
  c.courses.forEach(co => co.events.forEach(e => { if (e.w) usados.set(norm(e.t), metaDe(e.t)); }));
  $('legendBox').innerHTML = [...usados.values()].map(m =>
    `<span><i style="background:${m.c}"></i>${esc(m.l)}</span>`).join('');
}

/* ---------- Eventos: menú principal ---------- */
$('btnNuevoCal').addEventListener('click', () => {
  $('formNuevo').hidden = false;
  $('nuevoNombre').focus();
});
$('btnCancelarCal').addEventListener('click', () => {
  $('formNuevo').hidden = true;
  $('nuevoMsg').textContent = '';
});
$('btnCrearCal').addEventListener('click', () => {
  const name = $('nuevoNombre').value.trim();
  const start = $('nuevoInicio').value;
  const weeks = parseInt($('nuevoSemanas').value, 10);
  const msg = $('nuevoMsg');
  if (!name || !start) { msg.textContent = 'Escribe un nombre y la fecha de inicio de la semana 1.'; return; }
  if (!(weeks >= 1 && weeks <= 60)) { msg.textContent = 'Las semanas deben estar entre 1 y 60.'; return; }
  const c = { id: uid(), name, start, weeks, courses: [] };
  DB.push(c);
  guardar();
  $('nuevoNombre').value = '';
  $('nuevoInicio').value = '';
  $('nuevoSemanas').value = 18;
  $('formNuevo').hidden = true;
  msg.textContent = '';
  openCal(c.id);
});
$('calList').addEventListener('click', ev => {
  const del = ev.target.closest('[data-del]');
  if (del) {
    ev.stopPropagation();
    const c = DB.find(x => x.id === del.dataset.del);
    if (c && confirm(`¿Eliminar el calendario "${c.name}"?`)) {
      DB = DB.filter(x => x.id !== c.id);
      guardar();
      renderHome();
    }
    return;
  }
  const open = ev.target.closest('[data-open]');
  if (open) openCal(open.dataset.open);
});
$('calList').addEventListener('keydown', ev => {
  if (ev.key === 'Enter') { const o = ev.target.closest('[data-open]'); if (o) openCal(o.dataset.open); }
});

/* ---------- Eventos: vista de calendario ---------- */
$('btnVolver').addEventListener('click', showHome);

$('btnDelCal').addEventListener('click', () => {
  const c = cal();
  if (c && confirm(`¿Eliminar el calendario "${c.name}"?`)) {
    DB = DB.filter(x => x.id !== c.id);
    guardar();
    showHome();
  }
});

$('toggleGanttBtn').addEventListener('click', () => {
  const s = $('ganttSection');
  const abrir = s.hidden;
  s.hidden = !abrir;
  $('toggleGanttBtn').classList.toggle('open', abrir);
  $('toggleGanttLabel').textContent = abrir ? 'Ocultar cronograma completo' : 'Ver cronograma completo';
  if (abrir) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

$('courseList').addEventListener('click', ev => {
  const b = ev.target.closest('[data-delcourse]');
  if (!b) return;
  const c = cal();
  const co = c.courses[+b.dataset.delcourse];
  if (co && confirm(`¿Quitar el curso "${co.name}"?`)) {
    c.courses.splice(+b.dataset.delcourse, 1);
    guardar();
    renderCal();
  }
});

$('pendList').addEventListener('click', ev => {
  const c = cal();
  const asignar = ev.target.closest('[data-assign]');
  const soltar = ev.target.closest('[data-drop]');
  if (asignar) {
    const [ci, ei] = asignar.dataset.assign.split('-').map(Number);
    const w = parseInt(asignar.parentElement.querySelector('input').value, 10);
    if (!(w >= 1 && w <= c.weeks)) { alert(`Escribe una semana entre 1 y ${c.weeks}.`); return; }
    c.courses[ci].events[ei].w = w;
    guardar();
    renderCal();
  } else if (soltar) {
    const [ci, ei] = soltar.dataset.drop.split('-').map(Number);
    c.courses[ci].events.splice(ei, 1);
    guardar();
    renderCal();
  }
});

$('btnAnalizar').addEventListener('click', async () => {
  const c = cal();
  const archivos = [...$('cursoPdf').files];
  const msg = $('uploadMsg');
  const btn = $('btnAnalizar');
  if (!archivos.length) { msg.textContent = 'Elige al menos un PDF.'; return; }

  btn.disabled = true;
  const errores = [];
  let ok = 0;
  for (let i = 0; i < archivos.length; i++) {
    const f = archivos[i];
    const manual = $('cursoNombre').value.trim();
    const nombre = (archivos.length === 1 && manual) ? manual : f.name.replace(/\.pdf$/i, '');
    msg.textContent = `Analizando ${i + 1} de ${archivos.length}: ${nombre}…`;
    const fd = new FormData();
    fd.append('curso', nombre);
    fd.append('semanas', c.weeks);
    fd.append('inicio', c.start);
    fd.append('archivo', f);
    try {
      const r = await fetch('/api/analizar', { method: 'POST', body: fd });
      let data = {};
      try { data = await r.json(); } catch (_) { /* respuesta sin JSON */ }
      if (!r.ok) throw new Error(data.detail || r.status);
      c.courses = c.courses.filter(x => x.name !== nombre).concat([{ name: nombre, events: data.events }]);
      guardar();
      renderCal();
      ok++;
    } catch (err) {
      errores.push(`${nombre}: ${err.message}`);
    }
  }
  btn.disabled = false;
  $('cursoPdf').value = '';
  $('cursoNombre').value = '';
  msg.textContent = `${ok} de ${archivos.length} curso(s) agregado(s).` +
    (errores.length ? ' Errores → ' + errores.join(' | ') : '');
});

$('btnIcs').addEventListener('click', () => {
  const c = cal();
  const pad = n => String(n).padStart(2, '0');
  const f = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const t = s => String(s).replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, ' ');
  const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//QueTocaHoy//ES'];
  c.courses.forEach((co, i) => co.events.forEach((e, j) => {
    if (!e.w) return;
    const d = addDays(parseISO(c.start), (e.w - 1) * 7);
    l.push('BEGIN:VEVENT', `UID:${c.id}-${i}-${j}@quetocahoy`,
      `DTSTAMP:${f(d)}T000000Z`, `DTSTART;VALUE=DATE:${f(d)}`,
      `DTEND;VALUE=DATE:${f(addDays(d, 1))}`,
      `SUMMARY:${t(co.name + ' - ' + metaDe(e.t).l + (e.nombre ? ': ' + e.nombre : ''))}`,
      'END:VEVENT');
  }));
  l.push('END:VCALENDAR');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([l.join('\r\n')], { type: 'text/calendar' }));
  a.download = (c.name.replace(/[^\w-]+/g, '_') || 'calendario') + '.ics';
  a.click();
});

/* ---------- Editor de actividades (cronograma completo) ---------- */
let editCi = null;
let editRows = [];

function tiposConocidos() {
  const m = new Map();
  Object.entries(BASE).forEach(([k, v]) => m.set(k, v.l));
  cal().courses.forEach(co => co.events.forEach(e => {
    const k = norm(e.t);
    if (!m.has(k)) m.set(k, metaDe(e.t).l);
  }));
  return [...m.values()];
}

function openEditor(ci, semana) {
  const c = cal();
  const co = c.courses[ci];
  if (!co) return;
  editCi = ci;
  editRows = co.events.map(e => ({
    tipo: metaDe(e.t).l, nombre: e.nombre || '', w: e.w || '', fecha: e.fecha || null,
    foco: !!semana && e.w === semana
  }));
  // Si tocó una celda vacía, se agrega una fila con esa semana ya escrita
  if (semana && !editRows.some(r => r.foco)) {
    editRows.push({ tipo: '', nombre: '', w: semana, fecha: null, foco: true });
  }
  $('tiposList').innerHTML = tiposConocidos().map(l => `<option value="${esc(l)}">`).join('');
  $('editTitle').textContent = co.name;
  $('editHint').textContent =
    `Corrige el tipo, el nombre o la semana (1 a ${c.weeks}). Si dejas la semana vacía, la actividad pasa a «Por revisar».`;
  $('editMsg').textContent = '';
  renderEditRows();
  const d = $('editDialog');
  if (!d.open) d.showModal();
}

function renderEditRows() {
  const c = cal();
  $('editRows').innerHTML = editRows.length ? editRows.map((r, i) => `
    <div class="edit-row${r.foco ? ' foco' : ''}">
      <label>Tipo
        <input type="text" list="tiposList" data-f="tipo" data-i="${i}" value="${esc(r.tipo)}" placeholder="Ej. Práctica calificada">
      </label>
      <label>Nombre
        <input type="text" data-f="nombre" data-i="${i}" value="${esc(r.nombre)}" placeholder="Ej. PC1">
      </label>
      <label>Semana
        <input type="number" min="1" max="${c.weeks}" data-f="w" data-i="${i}" value="${esc(r.w)}">
      </label>
      <button type="button" class="mini" data-rm="${i}">Quitar</button>
    </div>`).join('')
    : `<p class="hint">Este curso no tiene actividades. Agrega una.</p>`;
}

$('editRows').addEventListener('input', ev => {
  const f = ev.target.dataset.f;
  if (f) editRows[+ev.target.dataset.i][f] = ev.target.value;
});
$('editRows').addEventListener('click', ev => {
  const b = ev.target.closest('[data-rm]');
  if (!b) return;
  editRows.splice(+b.dataset.rm, 1);
  renderEditRows();
});
$('editAdd').addEventListener('click', () => {
  editRows.push({ tipo: '', nombre: '', w: '', fecha: null, foco: false });
  renderEditRows();
  const ins = $('editRows').querySelectorAll('input[data-f="tipo"]');
  if (ins.length) ins[ins.length - 1].focus();
});
$('editCancel').addEventListener('click', () => $('editDialog').close());

$('editSave').addEventListener('click', () => {
  const c = cal();
  const msg = $('editMsg');
  const out = [];
  for (const r of editRows) {
    const tipo = String(r.tipo).trim();
    const nombre = String(r.nombre).trim();
    if (!tipo && !nombre) continue;               // las filas vacías se ignoran
    let w = null;
    if (String(r.w).trim() !== '') {
      w = parseInt(r.w, 10);
      if (!(w >= 1 && w <= c.weeks)) {
        msg.textContent = `La semana debe estar entre 1 y ${c.weeks}.`;
        return;
      }
    }
    out.push({ w, t: norm(tipo), nombre, fecha: r.fecha });
  }
  c.courses[editCi].events = out;
  guardar();
  $('editDialog').close();
  renderCal();
});

$('ganttGrid').addEventListener('click', ev => {
  const t = ev.target.closest('[data-edit]');
  if (t) openEditor(+t.dataset.edit, t.dataset.w ? +t.dataset.w : null);
});
$('ganttGrid').addEventListener('keydown', ev => {
  if (ev.key !== 'Enter' && ev.key !== ' ') return;
  const t = ev.target.closest('[data-edit]');
  if (t) {
    ev.preventDefault();
    openEditor(+t.dataset.edit, t.dataset.w ? +t.dataset.w : null);
  }
});

/* ---------- Inicio ---------- */
cargar();
showHome();