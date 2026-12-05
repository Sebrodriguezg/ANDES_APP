/* El examen para el que se prepara cada quien.

   DREAMGEAR sirve para varios exámenes: el catálogo vive en
   contenido/examenes.json (reparto, formato, fechas y paleta de cada uno).
   Aquí se guarda cuál eligió el usuario, su fecha (si quiere fijar una
   propia) y se aplica la paleta del examen a toda la app. */

const CLAVE_EXAMEN = 'dreamgear.examen';
const CLAVE_FECHA = 'dreamgear.fecha';
const CLAVE_INICIO = 'dreamgear.inicio';   // el día en que empezó el plan

let catalogo = null;

const leer = k => { try { return localStorage.getItem(k); } catch { return null; } };
const escribir = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };

export async function cargarCatalogo() {
  if (!catalogo) {
    const resp = await fetch('contenido/examenes.json', { cache: 'no-cache' });
    if (!resp.ok) throw new Error(`No pude cargar el catálogo de exámenes (${resp.status})`);
    catalogo = await resp.json();
  }
  return catalogo;
}

export const examenes = () => catalogo?.examenes || [];
export const protocolo = () => catalogo?.protocolo || [];
export const verificado = () => catalogo?.verificado || '';

export function elegido() {
  const id = leer(CLAVE_EXAMEN);
  return examenes().find(e => e.id === id) || null;
}

export function elegir(id) {
  escribir(CLAVE_EXAMEN, id);
  escribir(CLAVE_FECHA, null);      // la fecha propia era para el examen anterior
  escribir(CLAVE_INICIO, hoyISO());  // el plan arranca hoy
  const ex = elegido();
  if (ex) aplicarTema(ex);
  return ex;
}

const hoyISO = () => new Date().toLocaleDateString('sv-SE');

/** La próxima convocatoria del examen (la primera de tipo examen que no haya pasado). */
export function proxima(ex = elegido()) {
  if (!ex) return null;
  const hoy = hoyISO();
  return ex.fechas.filter(f => f.tipo === 'examen')
    .find(f => (f.hasta || f.fecha) >= hoy) || null;
}

/** La fecha con la que trabaja la app: la propia si la fijó, si no la próxima del catálogo. */
export function fechaExamen(ex = elegido()) {
  const propia = leer(CLAVE_FECHA);
  if (propia && /^\d{4}-\d{2}-\d{2}$/.test(propia)) return { fecha: propia, propia: true };
  const p = proxima(ex);
  return p ? { fecha: p.fecha, propia: false, estimada: p.estimada, evento: p.evento } : null;
}

export function fijarFecha(iso) { escribir(CLAVE_FECHA, iso || null); }

/** Volver a armar el plan desde hoy (por ejemplo, después de un examen). */
export function reiniciarPlan() { escribir(CLAVE_INICIO, hoyISO()); }

/* ── Paleta ───────────────────────────────────────────────── */

const ORDEN_RAMPA = [
  'mecanica', 'electromagnetismo', 'termo_estadistica', 'moderna_cuantica',
  'relatividad', 'optica_ondas', 'transversal',
];

export function aplicarTema(ex) {
  const p = ex?.paleta;
  if (!p) return;
  const r = document.documentElement.style;
  const pares = {
    '--fondo': p.fondo, '--fondo-alto': p.fondoAlto, '--tarjeta': p.tarjeta,
    '--tarjeta-alta': p.tarjetaAlta, '--borde': p.borde, '--borde-vivo': p.bordeVivo,
    '--acento': p.acento, '--ok': p.ok, '--aviso': p.aviso,
  };
  for (const [k, v] of Object.entries(pares)) if (v) r.setProperty(k, v);
  (p.logo || []).forEach((c, i) => r.setProperty(`--logo-${i}`, c));
  ORDEN_RAMPA.forEach((a, i) => p.rampa?.[i] && r.setProperty(`--${a}`, p.rampa[i]));
  document.documentElement.dataset.examen = ex.id;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', p.fondo);
}

/* ── Plan genérico ────────────────────────────────────────────
   Del día de hoy a la fecha del examen: una semana de diagnóstico si hay
   tiempo, semanas por área en proporción a su peso en el examen, y las dos
   últimas de simulacros. Reemplaza al cronograma fijo de 14 semanas. */

const MATERIAL = {
  mecanica: ['Conquering the Physics GRE, cap. 1', 'Halliday–Resnick, caps. 2–15', 'Taylor o Morin para la analítica (Lagrange, Hamilton)'],
  electromagnetismo: ['Conquering, cap. 2', 'Griffiths, Introduction to Electrodynamics, caps. 2–7', 'Simulaciones: Gauss y Ampère, imágenes, circuitos'],
  termo_estadistica: ['Conquering, cap. 4', 'Schroeder, Thermal Physics, caps. 1–6', 'Simulaciones: termo y estadística'],
  moderna_cuantica: ['Conquering, caps. 5 y 7', 'Griffiths, Quantum Mechanics, caps. 2–4', 'Simulación de cuántica'],
  relatividad: ['Conquering, cap. 6', 'Simulación de relatividad (dilatación, contracción, Doppler, nave)'],
  optica_ondas: ['Conquering, cap. 3', 'Simulación de ondas y óptica'],
  transversal: ['Conquering, caps. 7–9 (laboratorio, temas especiales, trucos)', 'Boas o Arfken para los métodos matemáticos'],
};

const NOMBRE_AREA = {
  mecanica: 'Mecánica', electromagnetismo: 'Electromagnetismo', termo_estadistica: 'Termo y estadística',
  moderna_cuantica: 'Moderna y cuántica', relatividad: 'Relatividad', optica_ondas: 'Óptica y ondas',
  transversal: 'Experimental y métodos',
};

const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

function sumar(iso, n) {
  const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n);
  return d.toLocaleDateString('sv-SE');
}

function diasSemana(inicio, tipo, area) {
  const PLANTILLAS = {
    area: [
      ['teoria', `Teoría de ${NOMBRE_AREA[area]}: lo central y sus derivaciones`, 3],
      ['problemas', 'Problemas resueltos a mano, cronometrados', 3],
      ['teoria', 'Segunda pasada: lo que no quedó claro, con las simulaciones', 2.5],
      ['problemas', 'Problemas de nivel examen', 3],
      ['mc', 'Feed: preguntas de opción múltiple del área', 2],
      ['repaso', 'Mini simulacro del área y repaso de errores', 2],
      ['descanso', 'Descanso', 0],
    ],
    diagnostico: [
      ['mc', 'Diagnóstico: un simulacro completo, sin preparar', 3],
      ['repaso', 'Revisa cada error y clasifícalo (concepto, cuentas, lectura, tiempo)', 2],
      ['teoria', 'Repaso de lo básico que falló', 2.5],
      ['problemas', 'Problemas de lo básico', 2.5],
      ['mc', 'Feed', 2],
      ['repaso', 'Arma tu formulario: una página por área', 2],
      ['descanso', 'Descanso', 0],
    ],
    simulacros: [
      ['mc', 'Simulacro completo, con el tiempo real', 3],
      ['repaso', 'Revisión de cada error, sin mirar primero la solución', 2.5],
      ['teoria', 'El área más floja del simulacro', 2.5],
      ['mc', 'Simulacro completo', 3],
      ['repaso', 'Revisión y hoja de repaso', 2],
      ['repaso', 'Repaso ligero de la hoja y del protocolo del día', 1.5],
      ['descanso', 'Descanso', 0],
    ],
  };
  const base = PLANTILLAS[tipo];
  return Array.from({ length: 7 }, (_, i) => {
    const fecha = sumar(inicio, i);
    const dow = new Date(fecha + 'T00:00:00').getDay();
    // La plantilla empieza el lunes: se rota según el día real.
    const [bloque, que, horas] = base[(dow + 6) % 7];
    return { fecha, dia: DIAS[dow], bloque, que, horas };
  });
}

export function plan(ex = elegido(), fecha = fechaExamen(ex)?.fecha) {
  const hoy = hoyISO();
  if (!ex || !fecha) return { semanas: [], examen: fecha };
  // El plan se ancla al día en que se eligió el examen, para que las semanas
  // avancen. Si ese día ya no sirve (fecha cambiada, examen pasado), arranca hoy.
  let inicio = leer(CLAVE_INICIO);
  if (!inicio || inicio > hoy || inicio >= fecha) { inicio = hoy; escribir(CLAVE_INICIO, hoy); }
  const dias = Math.round((new Date(fecha + 'T00:00:00') - new Date(inicio + 'T00:00:00')) / 86400000);
  const n = Math.max(1, Math.ceil(Math.max(dias, 1) / 7));

  const tipos = [];
  const cierre = n >= 3 ? 2 : n;
  const diagnostico = n >= 6 ? 1 : 0;
  const deArea = n - cierre - diagnostico;

  // Semanas por área, proporcionales a su peso (mayor resto).
  const reparto = ex.reparto.filter(r => r.preguntas > 0);
  const total = reparto.reduce((s, r) => s + r.preguntas, 0);
  const cuotas = reparto.map(r => ({ r, q: deArea * r.preguntas / total }));
  cuotas.forEach(c => { c.n = Math.floor(c.q); });
  let resto = deArea - cuotas.reduce((s, c) => s + c.n, 0);
  [...cuotas].sort((a, b) => (b.q - b.n) - (a.q - a.n)).forEach(c => { if (resto > 0) { c.n++; resto--; } });
  const areas = [];
  cuotas.sort((a, b) => b.r.preguntas - a.r.preguntas).forEach(c => { for (let i = 0; i < c.n; i++) areas.push(c.r); });

  if (diagnostico) tipos.push({ tipo: 'diagnostico' });
  areas.forEach(r => tipos.push({ tipo: 'area', r }));
  for (let i = 0; i < cierre; i++) tipos.push({ tipo: 'simulacros' });

  const semanas = tipos.map((t, i) => {
    const ini = sumar(inicio, i * 7), fin = sumar(inicio, i * 7 + 6);
    const area = t.tipo === 'area' ? t.r.area : 'transversal';
    return {
      id: `S${i + 1}`, inicio: ini, fin, area, tipo: t.tipo,
      titulo: t.tipo === 'area' ? t.r.nombre : t.tipo === 'diagnostico' ? 'Diagnóstico y formulario' : 'Simulacros y repaso final',
      material: t.tipo === 'area' ? MATERIAL[t.r.area] || [] : t.tipo === 'diagnostico'
        ? ['Un simulacro completo en la pestaña Simulacro', 'Tu formulario propio: una página por área']
        : ['Simulacros en la app con el tiempo real', 'Hoja de repaso y protocolo del día'],
      dias: diasSemana(ini, t.tipo, area),
    };
  });
  return { semanas, examen: fecha };
}

export function semanaDe(p, iso = hoyISO()) {
  return p.semanas.find(s => iso >= s.inicio && iso <= s.fin) || p.semanas[0] || null;
}
