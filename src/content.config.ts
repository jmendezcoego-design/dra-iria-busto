import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const texto = z.string().nullish().transform((v) => v ?? '');
const fechaOpcional = z.preprocess((v) => (v === '' || v == null ? null : v), z.coerce.date().nullable());

const articulos = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/articulos' }),
  schema: z.object({
    titulo: z.string(),
    introduccion: z.string(),
    categoria: z.string(),
    fecha: z.coerce.date(),
    revisado: fechaOpcional,
    tipo: z.enum(['evidencia', 'opinion']).default('evidencia'),
    por_revisar: z.boolean().default(false),
    destacado: z.boolean().default(false),
    borrador: z.boolean().default(false),
    imagen: texto,
    imagen_alt: texto,
    modelo: z.preprocess((v) => v || undefined, z.enum(['hematies', 'colageno', 'dialogo', 'fibras', 'perlas', 'uvas']).optional()),
    claves: z.array(z.string()).nullish().transform((v) => v ?? []),
    evidencia: z.array(z.object({ nivel: z.enum(['demostrado', 'asocia', 'estudio']), texto: z.string() })).nullish().transform((v) => v ?? []),
    cuando_consultar: texto,
    referencias: z.array(z.object({ cita: z.string(), enlace: texto })).nullish().transform((v) => v ?? []),
  }),
});

const categorias = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/categorias' }),
  schema: z.object({ nombre: z.string(), descripcion: texto, orden: z.number().default(99) }),
});

const hito = z.object({ titulo: z.string(), lugar: texto, anio: z.coerce.string().optional(), enlace: texto });
const paginas = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/paginas' }),
  schema: z.object({
    titulo: z.string(),
    revisado: fechaOpcional.optional(),
    entradilla: texto, foto: texto, foto_alt: texto,
    numero_colegiado: texto, idiomas: texto,
    titulaciones: z.array(hito).nullish().transform((v) => v ?? []),
    experiencia: z.array(z.string()).nullish().transform((v) => v ?? []),
  }),
});

const diccionario = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/diccionario' }),
  schema: z.object({ termino: z.string(), definicion: z.string(), articulo: texto }),
});

export const collections = { articulos, categorias, paginas, diccionario };
