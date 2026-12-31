import { getCollection, type CollectionEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';

export type Articulo = CollectionEntry<'articulos'>;

export async function getArticulos(): Promise<Articulo[]> {
  const todos = await getCollection('articulos', ({ data }) => import.meta.env.DEV || !data.borrador);
  return todos.sort((a, b) => Number(b.data.destacado) - Number(a.data.destacado) || +b.data.fecha - +a.data.fecha || a.id.localeCompare(b.id));
}
export async function getDiccionario() {
  return (await getCollection('diccionario')).sort((a, b) => a.data.termino.localeCompare(b.data.termino, 'es'));
}
export async function getCategorias() {
  return (await getCollection('categorias')).sort((a, b) => a.data.orden - b.data.orden);
}

const medios = import.meta.glob<{ default: ImageMetadata }>('/src/assets/media/*.{webp,png,jpg,jpeg,avif,svg}', { eager: true });
/** Resuelve la ruta que guarda el CMS a una imagen optimizable. */
export function getImagen(ruta?: string): ImageMetadata | undefined {
  if (!ruta) return undefined;
  return medios[`/src/assets/media/${decodeURIComponent(ruta.split('/').pop()!)}`]?.default;
}

export const formatoFecha = (d: Date) =>
  new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);

export const minutos = (cuerpo = '') => Math.max(1, Math.round(cuerpo.split(/\s+/).length / 200));

export const textoPlano = (md = '') =>
  md.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[\d+\]/g, '').replace(/[#*_>`]/g, '').replace(/\s+/g, ' ').trim();

export const esPendiente = (t?: string) => !t || t.trim().startsWith('[Pendiente');

/** Por afinidad: primero misma categoría, luego los más recientes. */
export const relacionados = (actual: Articulo, todos: Articulo[], n = 2) =>
  todos.filter((a) => a.id !== actual.id)
    .sort((a, b) => Number(b.data.categoria === actual.data.categoria) - Number(a.data.categoria === actual.data.categoria))
    .slice(0, n);

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Señala en el HTML los datos que faltan: «[Pendiente: …]». */
export const marcar = (html: string) =>
  html.replace(/\[Pendiente:\s*([^\]]+)\]/g, '<mark class="pendiente"><strong>Pendiente:</strong> $1</mark>');
export const marcarTexto = (t = '') => marcar(esc(t));
/** Títulos: «*texto*» pasa a la cursiva dorada de la marca. */
export const realce = (t = '') => esc(t).replace(/\*([^*]+)\*/g, '<em>$1</em>');
export const liso = (t = '') => t.replace(/\*/g, '');
/** Convierte «[2]» o «[1, 3]» en llamadas enlazadas a la lista de referencias. */
export const citar = (html: string, total: number) =>
  html.replace(/\s*\[(\d+(?:\s*,\s*\d+)*)\]/g, (todo, lista: string) => {
    const ns = lista.split(',').map((x) => Number(x.trim()));
    if (ns.some((n) => n < 1 || n > total)) return todo;
    return `<sup class="cita">${ns.map((n) => `<a href="#ref-${n}" aria-label="Referencia ${n}">${n}</a>`).join(', ')}</sup>`;
  });
