// Motor 3D: el mismo modelo de Blender, dibujado en directo sobre un escenario prerrenderizado.
import {
  Color, DirectionalLight, DoubleSide, FrontSide, BackSide, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  VSMShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, ShadowMaterial, SphereGeometry, SRGBColorSpace,
  TextureLoader, Vector3, WebGLRenderer, type Material, type Object3D,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const Z0 = -2.15;
const v = (x: number, y: number, z: number) => new Vector3(x, z, -y); // ejes de Blender a three
const G = Math.PI / 180;
// azimut, elevación, distancia, focal, objetivo, proporción, desplazamiento y giro máximo (como en escultura.py)
type Toma = [number, number, number, number, Vector3, number, number, number];
const TOMAS: Record<string, Toma> = {
  hero: [-90, 10, 17.5, 80, v(0, 0, -.22), 16 / 9, -.2, 180],
  retrato: [-90, 10, 14.5, 80, v(0, 0, -.22), 3 / 4, 0, 180],
  perlas: [-90, 34, 11, 85, v(.35, .9, Z0 + .2), 4 / 3, 0, 30],
  hematies: [-90, 38, 11, 85, v(.3, .9, Z0 + .3), 4 / 3, 0, 35],
  fibras: [-74, 20, 15.5, 85, v(.3, -.3, Z0 + .95), 4 / 3, 0, 180],
  colageno: [-78, 44, 10, 85, v(.2, .5, Z0 + .3), 4 / 3, 0, 25],
  uvas: [-90, 24, 13, 85, v(.15, 0, Z0 + .45), 4 / 3, 0, 180],
  equipo: [-90, 17, 17, 85, v(.25, 0, Z0 + .75), 4 / 3, 0, 180],
  dialogo: [-90, 13, 14, 85, v(0, 0, Z0 + 1.1), 4 / 3, 0, 180],
};
const EJE = v(-.5, -.62, .6).normalize();

/** Estudio de luces para los reflejos: cielo claro, suelo claro y tres paneles. */
function estudio(r: WebGLRenderer) {
  const s = new Scene();
  const panel = (x: number, y: number, z: number, w: number, h: number, f: number) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(f, f, f), side: DoubleSide }));
    m.position.copy(v(x, y, z)); m.lookAt(0, 0, 0); s.add(m);
  };
  s.add(new Mesh(new SphereGeometry(20, 32, 16), new MeshBasicMaterial({ color: new Color('#b9c8d8'), side: BackSide })));
  panel(0, 0, -6, 30, 30, .8);
  panel(-4.5, 1.8, 5.2, 3.2, 3.2, 13);
  panel(4.5, -4, 3.5, 3.5, 3.5, 2.2);
  panel(-5, -3, 1.2, .6, 5, 9);
  panel(0, 9, 1, 14, 3, .1);
  panel(7, 3, 0, 5, 4, .12);
  const g = new PMREMGenerator(r), t = g.fromScene(s, .02).texture;
  g.dispose();
  return t;
}

const oro = () => new MeshStandardMaterial({ color: '#cfa765', metalness: 1, roughness: .24, envMapIntensity: 1.15 });

type Lado = typeof FrontSide | typeof BackSide;
const DENSIDAD: Record<string, number> = { equipo: .1, perlas: .28, hematies: .22, uvas: .42, colageno: .36, fibras: .55 };

/** Vidrio: translúcido de frente y más denso en el filo, para que se vea lo que hay dentro. */
function capa(color: Color, lado: Lado, denso: number) {
  const m = new MeshPhysicalMaterial({ color, roughness: .2, envMapIntensity: .8, transparent: true, depthWrite: false, side: lado, clearcoat: .6, clearcoatRoughness: .08 });
  const base = denso.toFixed(3);
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      float filo = 1.0 - abs(dot(normalize(vViewPosition), normal));
      diffuseColor.a = clamp(mix(${base}, .82, pow(filo, 2.4)) + dot(totalSpecular + clearcoatSpecularDirect + clearcoatSpecularIndirect, vec3(.33)) * .5, 0.0, 1.0);
      outgoingLight *= mix(vec3(1.0), diffuseColor.rgb * .8, .25 + .6 * smoothstep(.35, 1.0, filo));
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `capa${base}${lado}`;
  return m;
}

export interface Pieza { giro: number; apertura: number; inclina: number; limite: number; dibujar(): void; medir(): void; precision(n: number): void }

export async function crearPieza(lienzo: HTMLCanvasElement, modelo: string, toma: string, foco: [number, number]): Promise<Pieza> {
  const [az, el, dist, focal, objetivo, prop, desplaza, limite] = TOMAS[toma];
  const anidada = modelo === 'hero' || modelo === 'dialogo';
  const cargador = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [gltf, fondo] = await Promise.all([
    cargador.loadAsync(`/modelos/${modelo}.glb`),
    new TextureLoader().loadAsync(`/modelos/fondo-${toma}.webp`),
  ]);
  const r = new WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
  r.shadowMap.enabled = modelo !== 'hero'; r.shadowMap.type = VSMShadowMap;
  const escena = new Scene();
  fondo.colorSpace = SRGBColorSpace; escena.background = fondo;
  escena.environment = estudio(r);
  const sol = new DirectionalLight('#fffaf4', 1.6);
  sol.position.copy(v(-4.5, 1.8, 6.2)); escena.add(sol);

  const pieza = new Group();
  const ejeX = objetivo.x, ejeZ = objetivo.z;
  pieza.position.set(ejeX, 0, ejeZ);
  gltf.scene.position.set(-ejeX, 0, -ejeZ);
  pieza.add(gltf.scene); escena.add(pieza);

  const mallas: Mesh[] = [];
  gltf.scene.traverse((o) => { if ((o as Mesh).isMesh) mallas.push(o as Mesh); });
  const vidrios = new Map<string, Material>(), metal = oro();
  const vidrio = (o: MeshPhysicalMaterial, lado: Lado, denso: number) => {
    const k = `${o.uuid}${lado}${denso}`;
    if (!vidrios.has(k)) vidrios.set(k, capa(o.color, lado, denso));
    return vidrios.get(k)!;
  };
  const partes: { o: Object3D; base: Vector3; n: number }[] = [];
  for (const m of mallas) {
    const orig = m.material as MeshPhysicalMaterial;
    m.castShadow = true;
    if (orig.metalness > .5) m.material = metal;
    else if (orig.transmission > 0) {
      const nivel = anidada ? Math.min(4, Number(/membrana(\d+)/.exec(m.name + (m.parent?.name ?? ''))?.[1] ?? 0) % 10) : 0;
      const denso = anidada ? .13 + nivel * .035 : DENSIDAD[modelo] ?? .3;
      const atras = m.clone(); atras.castShadow = false;
      atras.material = vidrio(orig, BackSide, denso); m.material = vidrio(orig, FrontSide, denso);
      if (anidada) { atras.renderOrder = nivel; m.renderOrder = 20 - nivel; } else m.renderOrder = 1;
      m.parent!.add(atras);
    } else m.material = new MeshPhysicalMaterial({ color: '#13294b', roughness: .25, clearcoat: .8, clearcoatRoughness: .08 });
  }
  if (modelo === 'hero') for (const o of [...gltf.scene.children]) {
    const n = /membrana(\d)/.exec(o.name);
    partes.push({ o, base: o.position.clone(), n: n ? Number(n[1]) : 5 });
  }
  if (r.shadowMap.enabled) {
    sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.radius = 14; sol.shadow.blurSamples = 20; sol.shadow.bias = -.0005;
    Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: .5, far: 24 });
    const suelo = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ color: '#27405f', opacity: .2 }));
    suelo.rotation.x = -Math.PI / 2; suelo.position.y = Z0; suelo.receiveShadow = true; escena.add(suelo);
  }

  const tan = 18 / focal / (prop >= 1 ? prop : 1);
  const cam = new PerspectiveCamera(2 * Math.atan(tan) / G, prop, 1, 60);
  let ratio = Math.min(devicePixelRatio, 2);

  const p: Pieza = {
    giro: 0, apertura: 0, inclina: 0, limite,
    precision(n) { ratio = Math.min(ratio, n); p.medir(); },
    medir() {
      const W = lienzo.clientWidth, H = lienzo.clientHeight;
      if (!W || !H) return;
      r.setPixelRatio(ratio); r.setSize(W, H, false);
      // Mismo encuadre que la imagen fija con object-fit: cover
      const ancho = Math.max(W, H * prop), alto = ancho / prop;
      const x = (ancho - W) * foco[0], y = (alto - H) * foco[1];
      cam.aspect = prop; cam.setViewOffset(ancho, alto, x + desplaza * ancho, y, W, H);
      fondo.repeat.set(W / ancho, H / alto); fondo.offset.set(x / ancho, 1 - (y + H) / alto); fondo.updateMatrix();
      p.dibujar();
    },
    dibujar() {
      const e = (el - p.inclina) * G, a = az * G;
      cam.position.copy(v(Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)).multiplyScalar(dist)).add(objetivo);
      cam.lookAt(objetivo);
      pieza.rotation.y = p.giro * G;
      for (const { o, base, n } of partes) o.position.copy(base).addScaledVector(EJE, p.apertura * n * .4);
      r.render(escena, cam);
    },
  };
  p.medir();
  return p;
}
