// Consentimiento para contenido de Instagram. No se carga nada de terceros sin aceptarlo.
const CLAVE = 'contenido-instagram';
const leer = () => { try { return localStorage.getItem(CLAVE) === 'si'; } catch { return false; } };
const guardar = (v: boolean) => { try { localStorage.setItem(CLAVE, v ? 'si' : 'no'); } catch { /* sin almacenamiento */ } };

const dialogo = document.querySelector<HTMLDialogElement>('#preferencias');
const casilla = dialogo?.querySelector<HTMLInputElement>('input');
document.querySelectorAll('[data-preferencias]').forEach((b) => b.addEventListener('click', () => {
  if (casilla) casilla.checked = leer();
  dialogo?.showModal();
}));

const cargar = (hueco: HTMLElement) => {
  const f = document.createElement('iframe');
  f.src = hueco.dataset.instagram!; f.title = 'Publicación de Instagram'; f.loading = 'lazy';
  hueco.replaceChildren(f);
};
const huecos = document.querySelectorAll<HTMLElement>('[data-instagram]');
if (leer()) huecos.forEach(cargar);
huecos.forEach((h) => h.querySelector('button')?.addEventListener('click', () => { guardar(true); huecos.forEach(cargar); }));

dialogo?.addEventListener('close', () => {
  if (dialogo.returnValue !== 'guardar' || !casilla) return;
  const antes = leer();
  guardar(casilla.checked);
  if (casilla.checked && !antes) huecos.forEach(cargar);
  if (!casilla.checked && antes && huecos.length) location.reload();
});
