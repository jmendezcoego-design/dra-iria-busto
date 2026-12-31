import { getArticulos, getCategorias, textoPlano, liso } from '../lib/contenido';
export async function GET() {
  const cats = Object.fromEntries((await getCategorias()).map((c) => [c.id, c.data.nombre]));
  const datos = Object.fromEntries((await getArticulos()).map((a) => [a.id,
    [liso(a.data.titulo), a.data.introduccion, cats[a.data.categoria], ...a.data.claves, ...a.data.evidencia.map((e) => e.texto), textoPlano(a.body)].join(' ')]));
  return new Response(JSON.stringify(datos), { headers: { 'Content-Type': 'application/json' } });
}
