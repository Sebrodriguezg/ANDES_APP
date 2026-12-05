/* Vista HOJA — la hoja de repaso, dentro de la app.

   Es el mismo material que produce 07_APP/tuberia/hoja_definitiva.py como
   página suelta, pero servido desde el corpus que la app ya tiene: los diez
   patrones, las ecuaciones por área, las constantes, los casos de descarte y el
   protocolo del día. El reparto sale del examen elegido.

   Dos cosas que conviene no olvidar:

   - El material llega en `contenido/hoja.bin`, un paquete aparte. Estas
     cuarenta tarjetas están dispersas por las trece tandas, y reunirlas desde
     el feed obligaría a bajarse 1,2 MB para usar el 1,5 %.
   - El material nació de un diagnóstico personal (el «D1»). Esas referencias
     se limpian al mostrarlo: la hoja es para cualquiera. */

import * as datos from './datos.js';
import * as almacen from './almacen.js';
import { renderFormula, renderMixto } from './formula.js';
import { escapar, mate } from './mate.js';
import * as config from './config.js';

const $ = id => document.getElementById(id);

/* El orden en que caen en el examen, no el alfabético. */
const ORDEN_AREAS = [
  'mecanica', 'electromagnetismo', 'termo_estadistica',
  'relatividad', 'moderna_cuantica', 'optica_ondas', 'transversal',
];

/* Quita las referencias al diagnóstico personal con que se escribió el material. */
function sinD1(texto) {
  if (typeof texto !== 'string') return texto;
  return texto
    .replace(/El error que te costó la pregunta \d+ del D1/g, 'El término de energía que se olvida')
    .replace(/:\s*(el error de )?la pregunta \d+ del D1/g, '')
    .replace(/\s*Es[ea] (es el error de|fue) la pregunta \d+ del D1\./g, '');
}
const limpiar = t => Object.fromEntries(Object.entries(t).map(([k, v]) => [k, sinD1(v)]));

const SECCIONES = [
  ['reparto', 'Reparto'],
  ['tuyo', 'Lo tuyo'],
  ['patrones', 'Patrones'],
  ['ecuaciones', 'Ecuaciones'],
  ['constantes', 'Constantes'],
  ['descarte', 'Descarte'],
  ['protocolo', 'Protocolo'],
];

/* ── Piezas ───────────────────────────────────────────────── */

function barraReparto(reparto) {
  const total = reparto.reduce((s, r) => s + r.preguntas, 0);
  reparto = reparto.map(r => ({ ...r, pct: Math.round(100 * r.preguntas / total) }));
  return `<div class="hoja-barra">${reparto.map(r => `
    <div class="hoja-tramo" style="flex:${r.pct};--color-area:var(--${r.area})">
      <span class="pc">${r.pct}%</span>
      <span class="nb">${escapar(r.nombre)}</span>
      <span class="np">${r.preguntas} preg.</span>
    </div>`).join('')}</div>`;
}

function fichaExpresion(e) {
  const fecha = new Date(e.ts).toLocaleDateString('es-CO',
    { day: 'numeric', month: 'short' });
  return `
    <article class="hoja-mia" data-id="${escapar(e.id)}">
      <header>
        <span class="codigo">${escapar(e.codigo || '—')}</span>
        <span class="cuando">${escapar(fecha)}</span>
      </header>
      <div class="cuerpo">${renderMixto(e.texto, mate)}</div>
      <button type="button" class="editar" data-editar>✎ Editar</button>
    </article>`;
}

/* Editar una nota desde la propia Hoja.

   Antes solo se podía escribir en el momento de fallar la tarjeta, y para
   corregir una errata había que esperar a que la pregunta volviera a salir.
   Con la vista previa en vivo además se ve el error de sintaxis antes de
   guardar: escribir `frac{h}{mv}` sin la barra invertida compila como texto
   y no como fracción, y así se nota de inmediato. */
function abrirEdicion(ficha) {
  if (ficha.querySelector('.editor-nota')) return;
  const id = ficha.dataset.id;
  const previa = almacen.expresionDe(id);
  const cuerpo = ficha.querySelector('.cuerpo');
  const original = cuerpo.innerHTML;

  cuerpo.innerHTML = `
    <div class="editor-nota">
      <textarea rows="3" maxlength="280">${escapar(previa?.texto || '')}</textarea>
      <div class="vista-previa"></div>
      <div class="acciones-nota">
        <button type="button" data-guardar>Guardar</button>
        <button type="button" data-cancelar>Cancelar</button>
        <button type="button" class="borrar" data-borrar>Borrar</button>
      </div>
    </div>`;

  const caja = cuerpo.querySelector('textarea');
  const previsualiza = () => {
    cuerpo.querySelector('.vista-previa').innerHTML =
      caja.value.trim() ? renderMixto(caja.value, mate)
                        : '<span class="vacia">la vista previa aparece aquí</span>';
  };
  caja.addEventListener('input', previsualiza);
  previsualiza();
  caja.focus();

  cuerpo.querySelector('[data-cancelar]')
    .addEventListener('click', () => { cuerpo.innerHTML = original; });

  cuerpo.querySelector('[data-guardar]').addEventListener('click', () => {
    const texto = caja.value.trim();
    if (!texto) return;
    almacen.anotarExpresion(id, texto,
      { codigo: previa?.codigo, area: previa?.area });
    cuerpo.innerHTML = renderMixto(texto, mate);
  });

  cuerpo.querySelector('[data-borrar]').addEventListener('click', () => {
    almacen.anotarExpresion(id, '');
    ficha.remove();
  });
}

function fichaPatron(t) {
  return `
    <article class="hoja-patron virgen" id="hoja-${escapar(t.patron)}">
      <header>
        <span class="num">${escapar(t.patron)}</span>
        <div class="cab">
          <h3>${mate(t.titulo)}</h3>
          <p class="meta">
            <span class="area" style="--color-area:var(--${t.area})">${escapar(nombreArea(t.area))}</span>

          </p>
        </div>
      </header>
      <p class="idea">${mate(t.idea)}</p>
      <div class="formula">${renderFormula(t.formula)}</div>
      <div class="hoja-nota">
        <span class="rotulo">Cuándo aparece</span>
        <p>${mate(t.cuando)}</p>
      </div>
      <div class="hoja-nota trampa">
        <span class="rotulo">La trampa</span>
        <p>${mate(t.trampa)}</p>
      </div>
    </article>`;
}

function fichaEcuacion(t) {
  return `
    <article class="hoja-ecuacion">
      <h3>${mate(t.titulo)}</h3>
      <div class="formula">${renderFormula(t.formula)}</div>
      <p class="significa">${mate(t.significa)}</p>
      <p class="hoja-trampilla"><span class="rotulo">Trampa</span> ${mate(t.trampa)}</p>
    </article>`;
}

function fichaDato(t) {
  const filas = String(t.tabla || '').split('\n').map(linea => {
    if (!linea.trim()) return '<tr class="hueco"><td colspan="2"></td></tr>';
    const m = linea.match(/^(.*?)\s{2,}(.+)$/) || linea.match(/^(.*?[:=])\s*(.+)$/);
    if (!m) return `<tr><td colspan="2">${mate(linea)}</td></tr>`;
    return `<tr><td>${mate(m[1].replace(/:$/, ''))}</td><td>${mate(m[2])}</td></tr>`;
  }).join('');

  return `
    <article class="hoja-dato">
      <h3>${mate(t.titulo)}</h3>
      <p class="porque">${mate(t.porque)}</p>
      <table>${filas}</table>
    </article>`;
}

function fichaDescarte(t) {
  const falsas = (t.opciones_falsas || [])
    .map(o => `<li>${mate(o)}</li>`).join('');
  return `
    <article class="hoja-descarte">
      <header>
        <span class="tecnica">${escapar(t.tecnica)}</span>
      </header>
      <h3>${mate(t.titulo)}</h3>
      <p class="situacion">${mate(t.situacion)}</p>
      <span class="rotulo">Muere por descarte</span>
      <ul class="hoja-falsas">${falsas}</ul>
      <p class="conclusion">${mate(t.conclusion)}</p>
      <p class="hoja-trampilla"><span class="rotulo">La regla</span> ${mate(t.regla)}</p>
    </article>`;
}


function nombreArea(a) {
  const N = {
    mecanica: 'Mecánica', electromagnetismo: 'Electromagnetismo',
    termo_estadistica: 'Termo y estadística', moderna_cuantica: 'Cuántica y moderna',
    relatividad: 'Relatividad', optica_ondas: 'Óptica y ondas',
    transversal: 'Transversal',
  };
  return N[a] || a || '—';
}

/* ── La vista ─────────────────────────────────────────────── */

export async function pintar() {
  const caja = $('vista-hoja');
  caja.innerHTML = '<div class="cargando">Cargando la hoja…</div>';

  let material;
  const examen = { reparto: config.elegido().reparto, protocolo: config.protocolo() };
  try {
    material = (await datos.cargarHoja()).map(limpiar);
  } catch (e) {
    caja.innerHTML = `<p class="vacio">${e.message === 'sin-clave'
      ? 'Necesito la clave para abrir la hoja. Recarga y métela.'
      : 'No pude cargar la hoja de repaso.'}</p>`;
    return;
  }

  const de = tipo => material.filter(t => t.tipo === tipo);
  const patrones = de('patron').sort(
    (a, b) => Number(a.patron.slice(1)) - Number(b.patron.slice(1)));
  const ecuaciones = de('ecuacion');

  const mias = almacen.expresionesPorArea();
  const nMias = Object.values(mias).reduce((n, l) => n + l.length, 0);
  const gruposMios = ORDEN_AREAS.map(a => {
    const suyas = mias[a];
    if (!suyas?.length) return '';
    return `
      <h3 class="hoja-area" style="--color-area:var(--${a})">${nombreArea(a)}</h3>
      ${suyas.map(fichaExpresion).join('')}`;
  }).join('');

  const gruposEcuaciones = ORDEN_AREAS.map(a => {
    const suyas = ecuaciones.filter(e => e.area === a);
    if (!suyas.length) return '';
    return `
      <h3 class="hoja-area" style="--color-area:var(--${a})">${nombreArea(a)}</h3>
      ${suyas.map(fichaEcuacion).join('')}`;
  }).join('');

  caja.innerHTML = `
    <div class="cabecera-hoy">
      <div class="fecha">Para la noche antes del examen</div>
      <h1>Hoja de repaso</h1>
      <div class="semana">Los diez patrones, las ecuaciones, las constantes y
        las formas de descartar sin calcular</div>
    </div>

    <nav class="hoja-indice" id="hoja-indice">
      ${SECCIONES.map(([id, n]) =>
        `<button type="button" data-ir="hoja-${id}">${n}</button>`).join('')}
    </nav>

    <section id="hoja-reparto">
      <h2 class="seccion">Cómo se reparte el examen</h2>
      ${barraReparto(examen.reparto)}
      <p class="hoja-lectura">Buena parte se responde con física general bien
        hecha y rápida: <strong>ahí es donde se aprueba</strong>. El resto son
        patrones de pregrado superior, que no son difíciles <em>si los has
        visto</em> y son imposibles <em>si no</em>.</p>
    </section>

    <section id="hoja-tuyo">
      <h2 class="seccion">Lo tuyo</h2>
      ${nMias ? `
        <p class="hoja-lectura">Lo que anotaste al fallar, ${nMias === 1
          ? 'una entrada' : `${nMias} entradas`}. Esta sección no la escribió
          nadie más: son tus propios errores convertidos en formulario, que es
          justo lo que el plan pide y lo que de verdad se repasa la noche antes
          del examen. <strong>Toca cualquiera para corregirla</strong>; se
          previsualiza mientras escribes.</p>
        ${gruposMios}`
      : `<p class="hoja-lectura">Todavía vacía. Cuando falles una pregunta en el
          feed y anotes qué había que recordar, aparece aquí, bajo su área.</p>`}
    </section>

    <section id="hoja-patrones">
      <h2 class="seccion">Los diez patrones</h2>
      <p class="hoja-lectura">Si solo alcanza para repasar diez cosas, son
        estas: los patrones de pregrado superior que más se repiten.</p>
      ${patrones.map(fichaPatron).join('')}
    </section>

    <section id="hoja-ecuaciones">
      <h2 class="seccion">Las ecuaciones que sostienen el resto</h2>
      <p class="hoja-lectura">No son los patrones caros: son el 60 % del examen,
        lo que hay que tener automatizado para que sobre tiempo.</p>
      ${gruposEcuaciones}
    </section>

    <section id="hoja-constantes">
      <h2 class="seccion">Constantes, atajos y órdenes de magnitud</h2>
      ${de('dato').map(fichaDato).join('')}
    </section>

    <section id="hoja-descarte">
      <h2 class="seccion">Descartar sin calcular</h2>
      <p class="hoja-lectura">En un examen de opción múltiple sin penalización,
        descartar es tan valioso como resolver y cuesta un cuarto del tiempo.</p>
      ${de('descarte').map(fichaDescarte).join('')}
    </section>

    <section id="hoja-protocolo">
      <h2 class="seccion">Protocolo del día</h2>
      <ol class="hoja-protocolo">
        ${examen.protocolo.map(r => `
          <li><h4>${mate(r.titulo)}</h4><p>${mate(r.texto)}</p></li>`).join('')}
      </ol>
    </section>`;

  // El índice se queda pegado bajo la barra superior, que tiene alto variable
  // por el área segura del teléfono: se mide en vez de suponerlo.
  const barra = document.querySelector('.barra-superior');
  if (barra) {
    document.documentElement.style.setProperty(
      '--alto-barra', `${barra.offsetHeight}px`);
  }

  // El índice no puede navegar por href: la app enruta con el hash, así que un
  // "#hoja-patrones" dispararía hashchange y saltaría a la vista Hoy.
  caja.addEventListener('click', ev => {
    // Vale el botón o la nota entera: en el teléfono un botón de 9 px no se ve.
    const ficha = ev.target.closest('.hoja-mia');
    if (ficha && !ev.target.closest('.editor-nota')) abrirEdicion(ficha);
  });

  const enlaces = [...caja.querySelectorAll('.hoja-indice button')];
  for (const b of enlaces) {
    b.addEventListener('click', () => {
      const destino = $(b.dataset.ir);
      if (!destino) return;
      const alto = barra ? barra.offsetHeight : 0;
      const y = destino.getBoundingClientRect().top + window.scrollY - alto - 52;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    });
  }

  // Marcar en el índice la sección que se está leyendo.
  const vigia = new IntersectionObserver(entradas => {
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      for (const b of enlaces) {
        b.classList.toggle('aqui', b.dataset.ir === e.target.id);
      }
    }
  }, { rootMargin: '-25% 0px -70% 0px' });
  caja.querySelectorAll('section').forEach(s => vigia.observe(s));
}
