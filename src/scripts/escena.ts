// Prepara cada escena 3D cuando se acerca a la pantalla. Sin WebGL o con ahorro de datos queda la imagen fija.
import type { Pieza } from './motor3d';

const quieto = matchMedia('(prefers-reduced-motion: reduce)');
const lim = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

async function iniciar(el: HTMLElement) {
  const lienzo = el.querySelector('canvas')!, mando = el.querySelector<HTMLElement>('[role=slider]')!;
  const portada = el.dataset.modelo === 'hero';
  const ancha = matchMedia('(min-width: 800px)');
  const foco = (): [number, number] => {
    const [x, y] = getComputedStyle(el.querySelector('img')!).objectPosition.split(' ').map((n) => parseFloat(n) / 100);
    return [x, y];
  };
  let p: Pieza;
  try {
    const { crearPieza } = await import('./motor3d');
    p = await crearPieza(lienzo, el.dataset.modelo!, portada ? (ancha.matches ? 'hero' : 'retrato') : el.dataset.modelo!, foco());
  } catch (e) { console.warn('Sin 3D:', e); document.documentElement.classList.remove('con-3d'); return; }

  const libre = p.limite >= 180;
  let giro = 0, impulso = 0, puntero = 0, inclina = 0, apertura = 0, raf = 0, antes = 0, visible = true, arrastra = false, lentos = 0, cuadros = 0;
  let saludo = quieto.matches ? 1 : 0;
  const pedir = () => { if (!raf && visible) { antes = 0; raf = requestAnimationFrame(paso); } };
  const paso = (t: number) => {
    const dt = antes ? Math.min((t - antes) / 1000, .1) : 1 / 60;
    if (antes && ++cuadros > 5 && t - antes > 34 && ++lentos === 8) p.precision(1);
    antes = t;
    if (!arrastra && Math.abs(impulso) > 1) { giro += impulso * dt; impulso *= Math.exp(-2.6 * dt); } else if (!arrastra) impulso = 0;
    if (!libre && Math.abs(giro) > p.limite) { giro = lim(giro, -p.limite, p.limite); impulso = 0; }
    if (saludo < 1) saludo = Math.min(1, saludo + dt / 2.6);
    const vaiven = Math.sin(saludo * Math.PI * 2) * (1 - saludo) * 16; // un único gesto: «esto gira»
    const k = 1 - Math.exp(-7 * dt), meta = giro + vaiven + puntero * 7 + apertura * 24;
    p.giro += (meta - p.giro) * k; p.inclina += (inclina - p.inclina) * k; p.apertura += (apertura - p.apertura) * k;
    const quietud = Math.abs(meta - p.giro) < .02 && Math.abs(inclina - p.inclina) < .02 && Math.abs(apertura - p.apertura) < .001;
    p.dibujar();
    raf = quietud && !impulso && saludo === 1 && !arrastra ? 0 : requestAnimationFrame(paso);
  };
  const contar = () => {
    const g = Math.round(libre ? ((giro + 180) % 360 + 360) % 360 - 180 : giro);
    mando.setAttribute('aria-valuenow', String(g)); mando.setAttribute('aria-valuetext', `${g} grados`);
  };
  mando.setAttribute('aria-valuemin', String(-p.limite)); mando.setAttribute('aria-valuemax', String(p.limite));

  let x0 = 0, t0 = 0;
  mando.addEventListener('pointerdown', (e) => { arrastra = true; impulso = 0; saludo = 1; x0 = e.clientX; t0 = e.timeStamp; mando.setPointerCapture(e.pointerId); el.classList.add('tocada'); pedir(); });
  mando.addEventListener('pointermove', (e) => {
    if (!arrastra) return;
    const d = (e.clientX - x0) * (libre ? .42 : .15), dt = Math.max(e.timeStamp - t0, 1) / 1000;
    giro += d; impulso = quieto.matches ? 0 : lim(impulso * .5 + (d / dt) * .5, -260, 260); x0 = e.clientX; t0 = e.timeStamp; pedir();
  });
  const soltar = (e: PointerEvent) => { if (!arrastra) return; arrastra = false; if (e.timeStamp - t0 > 80) impulso = 0; contar(); pedir(); };
  mando.addEventListener('pointerup', soltar); mando.addEventListener('pointercancel', soltar);
  mando.addEventListener('keydown', (e) => {
    const s = { ArrowLeft: -10, ArrowDown: -10, ArrowRight: 10, ArrowUp: 10, PageUp: 45, PageDown: -45 }[e.key];
    if (e.key === 'Home') giro = 0; else if (s) giro += s; else return;
    if (!libre) giro = lim(giro, -p.limite, p.limite);
    e.preventDefault(); impulso = 0; saludo = 1; el.classList.add('tocada'); contar(); pedir();
  });

  if (!quieto.matches && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const zona = el.closest<HTMLElement>('.hero') ?? el;
    zona.addEventListener('pointermove', (e) => { const c = zona.getBoundingClientRect(); puntero = (e.clientX - c.left) / c.width * 2 - 1; inclina = ((e.clientY - c.top) / c.height * 2 - 1) * (portada ? .6 : 0); pedir(); });
    zona.addEventListener('pointerleave', () => { puntero = 0; inclina = 0; pedir(); });
  }
  // Portada: al bajar, la pieza se abre capa a capa
  const pista = el.closest<HTMLElement>('.pista');
  if (pista && !quieto.matches) {
    const alBajar = () => {
      const largo = pista.offsetHeight - pista.firstElementChild!.clientHeight;
      const q = largo > 0 ? lim((scrollY - pista.offsetTop) / largo, 0, 1) : 0;
      apertura = lim((q - .08) / .72, 0, 1);
      pista.style.setProperty('--q', q.toFixed(3)); pista.classList.toggle('abierta', q > .4); pedir();
    };
    addEventListener('scroll', alBajar, { passive: true }); alBajar();
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) pedir(); else { cancelAnimationFrame(raf); raf = 0; } }).observe(el);
  new ResizeObserver(() => p.medir()).observe(lienzo);
  if (portada) ancha.addEventListener('change', () => location.reload());
  lienzo.addEventListener('webglcontextlost', () => el.classList.remove('lista'));
  mando.hidden = false; el.classList.add('lista'); pedir();
}

if (document.documentElement.classList.contains('con-3d')) {
  const cerca = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { cerca.unobserve(e.target); iniciar(e.target as HTMLElement); } }), { rootMargin: '300px' });
  const mirar = () => document.querySelectorAll<HTMLElement>('[data-modelo]').forEach((e) => cerca.observe(e));
  document.readyState === 'complete' ? mirar() : addEventListener('load', mirar, { once: true });
}
