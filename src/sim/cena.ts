import * as THREE from 'three';
import {
  type Estado, type Ferramenta, type Tecnica, type Zona,
  JANELA, PEROLAS, PRIMER_S, etapa, gota, guia, inicial, passar, trocarCasulo, usar,
} from './regras';
import * as K from './modelos';
import { som } from './som';

export const NOMES: Record<Ferramenta, string> = {
  primer: 'Teeth Primer', ar: 'Jato de ar', polimero: 'Polymer Brush-dip', monomero: 'Quick Monomer', catalisador: 'Catalyst V',
  pincel: 'Pincel', colher: 'Colher dosadora', centrix: 'Seringa Centrix', pino: 'Pino de fibra', sonda: 'Sonda',
};
export const FERRAMENTAS: Record<Tecnica, Ferramenta[]> = {
  perola: ['primer', 'ar', 'polimero', 'monomero', 'catalisador', 'pincel'],
  bulk: ['primer', 'ar', 'monomero', 'catalisador', 'pincel', 'colher', 'centrix', 'pino', 'sonda'],
};
const NOME_ZONA: Record<Zona, string> = { liquido: 'Casulo do líquido', po: 'Casulo do pó', pote: 'Pote de polímero', gaze: 'Gaze', dente: 'Dente' };

export type Vista = 'intro' | 'bancada' | 'casulo' | 'dente';
export interface Instantaneo { estado: Estado; mao: Ferramenta | null; demo: 'nao' | 'etapa' | 'tudo'; erro: { texto: string; id: number } | null }
export interface Etiquetas { ferramenta: HTMLElement; alvo: HTMLElement }

interface Item {
  id: Ferramenta; obj: THREE.Group; casaP: THREE.Vector3; casaQ: THREE.Quaternion; maoQ: THREE.Quaternion;
  proxy: THREE.Mesh; tampa?: THREE.Object3D; tampaCasa?: THREE.Vector3; altoEtiqueta: number; pega?: THREE.Object3D[];
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = (x = 0, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const amortece = (k: number, dt: number) => 1 - Math.exp(-k * dt);
const SUPORTE = V(-5.5, 0, 2.0), DENTE = V(6.9, 0, 0.7);
const COR_FUNDO = '#dfe9e5';

export class Bancada {
  estado: Estado = inicial('perola');
  private r: THREE.WebGLRenderer; private cena = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(27, 1, 0.5, 120);
  private M = K.criarMateriais(); private itens = new Map<Ferramenta, Item>(); private grupoTec = new THREE.Group();
  private raio = new THREE.Raycaster(); private ponteiro = new THREE.Vector2(0, 0); private temPonteiro = false;
  private mao: Item | null = null; private pressionado = false; private consumido = false; private zona: Zona | null = null;
  private arrasto: null | { x: number; y: number; t: number; tipo: 'ferramenta' | 'orbita'; moveu: boolean; pegouAgora: boolean } = null;
  /** toque curto: o gesto continua até a mão chegar e agir uma vez */
  private toque = 0; private agiu = false;
  private gotaEm = 0; private naZona = 0; private demo: 'nao' | 'etapa' | 'tudo' = 'nao'; private demoEtapa = ''; private demoEspera = 0;
  private erro: { texto: string; id: number } | null = null; private erroId = 0;
  private sobre: Ferramenta | null = null; private tempo = 0; private ult = 0; private quadro = 0; private avisoEm = 0; private sujo = true;
  private vista: Vista = 'intro'; private camP = V(); private camA = V(); private orbita = { az: 0, el: 0, zoom: 1 }; private camPronta = false;
  private desl = { x: 0, y: 0 };
  private zonas: Record<Zona, THREE.Vector3> = { liquido: V(), po: V(), pote: V(), gaze: V(), dente: V() };
  private liquido!: THREE.Mesh; private uLiq = { uT: { value: 0 }, uImp: { value: 9 }, uPo: { value: 0 }, uMis: { value: 0 }, uGiro: { value: 0 }, uCat: { value: 0 } };
  private montePo!: THREE.Mesh; private molhado = { value: 0 }; private nivel = 0;
  private gotas: { m: THREE.Mesh; v: number; ate: number }[] = []; private poeira!: THREE.Points; private poeiraD: { v: THREE.Vector3; vida: number }[] = []; private poeiraI = 0;
  private molar?: THREE.Group; private faixa?: K.FaixaTrinca; private deposito?: THREE.Mesh; private espalha = [0, 0, 0];
  private raiz?: THREE.Group; private coluna?: K.ColunaCimento; private colunaM?: THREE.Mesh; private excesso?: THREE.Mesh; private brilhoCanal?: THREE.MeshPhysicalMaterial; private nivelCanal = -1;
  private pote?: THREE.Group; private gaze?: THREE.Group; private carga: Awaited<ReturnType<typeof K.carregarMolar>> | null = null;
  private obs: ResizeObserver; private calmo = matchMedia('(prefers-reduced-motion: reduce)').matches; private fim = false;
  private limpar: (() => void)[] = [];
  private anguloMistura = 0;

  constructor(private tela: HTMLCanvasElement, private etq: Etiquetas, private avisar: (s: Instantaneo) => void) {
    this.r = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.r.toneMapping = THREE.NeutralToneMapping; this.r.toneMappingExposure = 1.02;
    this.r.localClippingEnabled = true; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.shadowMap.autoUpdate = false;
    this.estudio(); this.fixos();
    this.obs = new ResizeObserver(() => this.redimensionar()); this.obs.observe(tela.parentElement!);
    this.redimensionar(); this.eventos();
  }

  async carregar(base: string) {
    this.carga = await K.carregarMolar(base);
    if (this.fim) return;
    this.montar(this.estado.tecnica);
    this.ult = performance.now(); this.quadro = requestAnimationFrame(this.laco);
  }

  /* ------------------------------------------------------------ cenário */

  private estudio() {
    // estúdio de produto: painéis difusos grandes, para reflexos limpos em vidro e metal
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.MeshBasicMaterial({ color: '#94a7a2', side: THREE.BackSide })));
    const painel = (w: number, h: number, p: [number, number, number], i: number, cor = '#ffffff') => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(i), side: THREE.DoubleSide }));
      m.position.set(...p); m.lookAt(0, 0, 0); s.add(m);
    };
    painel(20, 12, [-14, 18, 8], 5.2, '#fffaf0'); painel(5, 24, [22, 8, 6], 3.6, '#eef6ff'); painel(26, 5, [0, 12, -22], 3.2);
    painel(4, 16, [-24, 5, -4], 2.6); painel(40, 40, [0, -14, 0], 0.55, '#dfe9e5');
    const pm = new THREE.PMREMGenerator(this.r); this.cena.environment = pm.fromScene(s, 0.02).texture; pm.dispose();
    this.cena.environmentIntensity = 0.7;

    const sol = new THREE.DirectionalLight('#fff6e8', 2.3); sol.position.set(-9, 19, 9); sol.target.position.set(1, 0, 1);
    sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 5; sol.shadow.normalBias = 0.03; sol.shadow.bias = -0.0003;
    Object.assign(sol.shadow.camera, { left: -14, right: 14, top: 13, bottom: -13, near: 4, far: 46 });
    this.cena.add(sol, sol.target);
    const contra = new THREE.DirectionalLight('#dcecff', 0.7); contra.position.set(10, 8, -10); this.cena.add(contra);
    const frente = new THREE.DirectionalLight('#fff8ee', 0.75); frente.position.set(4, 7, 20); this.cena.add(frente);

    const chao = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ color: '#1c3a34', opacity: 0.2 }));
    chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; this.cena.add(chao);
  }

  private fixos() {
    const M = this.M;
    const sup = K.criarSuporte(M); sup.position.copy(SUPORTE);
    const ct = K.contato(9.8, 6.8, 0.4, false); ct.position.set(SUPORTE.x, 0.006, SUPORTE.z); this.cena.add(sup, ct, this.grupoTec);
    const pocos = sup.userData.pocos as THREE.Vector3[];
    const pos = pocos.map((p) => p.clone().add(SUPORTE));
    this.zonas.liquido.copy(pos[0]); this.zonas.po.copy(pos[1]);
    for (const p of pos) { const c = K.criarCasulo(M); c.position.copy(p); this.cena.add(c); }

    const g = K.monte(1, 0);
    const mat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, clearcoat: 1, transparent: true, envMapIntensity: 1.5 });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uLiq);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uT,uImp,uMis; varying vec2 vP;')
        .replace('#include <beginnormal_vertex>', `float rr=length(position.xz); float env=exp(-uImp*3.2)*exp(-rr*0.8)*step(rr,uImp*2.6+0.05);
          float dw=env*0.55*cos(rr*20.0-uImp*20.0); vec3 objectNormal=normalize(vec3(-dw*position.x/(rr+0.001),1.0,-dw*position.z/(rr+0.001)));`)
        .replace('#include <begin_vertex>', 'vec3 transformed=position; vP=position.xz; transformed.y+=env*0.045*sin(rr*20.0-uImp*20.0)+0.05*pow(rr,6.0);');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform float uPo,uMis,uGiro,uCat; varying vec2 vP;
          float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
          float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float r=length(vP); float an=uGiro*(1.0-r*0.7); vec2 q=mat2(cos(an),-sin(an),sin(an),cos(an))*vP;
          float n=ns(q*3.2+ns(q*2.0)*1.6)*0.65+ns(q*11.0)*0.35;
          float cob=smoothstep(1.0-uPo*1.15,1.12-uPo*0.62,mix(n,0.62,uMis));
          vec3 liq=mix(vec3(0.74,0.86,0.86),vec3(0.90,0.84,0.62),uCat*0.55); vec3 creme=mix(vec3(0.97,0.96,0.92),vec3(0.96,0.92,0.80),uMis);
          diffuseColor.rgb=mix(liq,creme,cob); diffuseColor.a=mix(0.62,1.0,max(cob,uPo*0.6));`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(0.05,mix(0.8,0.16,uMis),cob);');
    };
    this.liquido = new THREE.Mesh(g, mat); this.liquido.visible = false; this.liquido.receiveShadow = true; this.cena.add(this.liquido);
    this.montePo = new THREE.Mesh(K.monte(0.86, 0.42), M.po); this.montePo.position.copy(this.zonas.po).add(V(0, -0.62, 0)); this.montePo.visible = false; this.montePo.receiveShadow = true; this.cena.add(this.montePo);

    const n = 260, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-50), 3));
    this.poeira = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#fffdf6', size: 0.055, transparent: true, opacity: 0.9 }));
    this.poeira.frustumCulled = false; this.poeiraD = Array.from({ length: n }, () => ({ v: V(), vida: 0 })); this.cena.add(this.poeira);
  }

  private registrar(id: Ferramenta, obj: THREE.Group, p: THREE.Vector3, casaQ: THREE.Quaternion, maoQ: THREE.Quaternion, caixa: [THREE.Vector3, THREE.Vector3], alto: number, extra: Partial<Item> = {}) {
    const [c, t] = caixa, proxy = new THREE.Mesh(new THREE.BoxGeometry(t.x, t.y, t.z)); proxy.position.copy(c); proxy.visible = false; proxy.userData.id = id;
    obj.add(proxy); obj.position.copy(p); obj.quaternion.copy(casaQ); this.grupoTec.add(obj);
    const tampa = obj.userData.tampa as THREE.Object3D | undefined;
    this.itens.set(id, { id, obj, casaP: p.clone(), casaQ, maoQ, proxy, tampa, altoEtiqueta: alto, ...extra });
  }

  private montar(t: Tecnica) {
    const M = this.M;
    for (const it of this.itens.values()) if (it.tampa?.parent === this.cena) this.cena.remove(it.tampa);
    this.grupoTec.clear(); this.itens.clear(); this.mao = null; this.espalha = [0, 0, 0]; this.nivelCanal = -1;
    this.molar = this.raiz = undefined; this.pote = this.gaze = undefined; this.deposito = undefined;
    for (const g of this.gotas) this.cena.remove(g.m); this.gotas = [];
    const G = this.grupoTec, sombra = (x: number, z: number, w: number, d: number, f = 0.42, red = true) => { const s = K.contato(w, d, f, red); s.position.x = x; s.position.z = z; G.add(s); };

    // frascos ao fundo
    const emPe = (id: Ferramenta, o: THREE.Group, x: number, z: number, giro: number) => {
      const h = o.userData.altura as number, tampaH = 1.4;
      this.registrar(id, o, V(x, h, z), Q(0, giro, 0), Q(0, 0.5, Math.PI - 0.2), [V(0, -h / 2 + tampaH / 2, 0), V(2.5, h + tampaH, 2.5)], 1.5,
        { tampaCasa: V(x, -(-0.95 - 0.55 + 0.06) , z) });
      sombra(x, z, 3.7, 3.7);
    };
    emPe('monomero', K.criarMonomero(M), -7.3, -2.9, 0.12);
    if (t === 'perola') emPe('polimero', K.criarPolimero(M), -4.2, -3.5, 0.05);
    const fp = K.criarPrimerFrasco(M); const fx = t === 'perola' ? 2.0 : 4.3; fp.position.set(fx, fp.userData.altura, -4.3); fp.rotation.y = -0.08; G.add(fp); sombra(fx, -4.3, 2.8, 2.8);

    // bandeja de instrumentos
    const larg = t === 'perola' ? 4.9 : 5.7, cx = t === 'perola' ? 1.3 : 1.6, bz = 1.55;
    const band = new THREE.Group();
    const forma = new THREE.Shape(), a = larg / 2, b = 4.75, rr = 0.6;
    forma.moveTo(-a + rr, -b); forma.lineTo(a - rr, -b); forma.quadraticCurveTo(a, -b, a, -b + rr); forma.lineTo(a, b - rr); forma.quadraticCurveTo(a, b, a - rr, b); forma.lineTo(-a + rr, b); forma.quadraticCurveTo(-a, b, -a, b - rr); forma.lineTo(-a, -b + rr); forma.quadraticCurveTo(-a, -b, -a + rr, -b);
    const bg = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: 0.1, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 5, curveSegments: 20 }), M.tampo);
    bg.rotation.x = -Math.PI / 2; bg.position.y = 0.08; bg.receiveShadow = bg.castShadow = true; band.add(bg); band.position.set(cx, 0, bz); G.add(band); sombra(cx, bz, larg + 1.7, 11.2, 0.3, false);

    const alturaB = 0.27, frente = bz + 3.7;
    const deita = (id: Ferramenta, o: THREE.Group, x: number, z: number, curva: number, raio: number, comp: number, larguraP = 0.85) => {
      const dx = Math.sin(curva), dy = Math.cos(curva);
      this.registrar(id, o, V(x, alturaB + raio, z), Q(0, curva, 0).multiply(Q(-Math.PI / 2, 0, 0)), Q(-0.12, -0.35, 0), [V(dx * comp / 2, dy * comp / 2, 0), V(larguraP, comp, 0.7)], 0.7);
      const pr = this.itens.get(id)!.proxy; pr.rotation.z = -curva;
    };
    const n = t === 'perola' ? 4 : 5, passo = (larg - 1.1) / (n - 1), x0 = cx - larg / 2 + 0.45;
    deita('primer', K.criarAplicador(M), x0, frente - 1.1, 0.56, 0.12, 5.4);
    deita('ar', K.criarAr(M), x0 + passo, frente, 0.72, 0.42, 7.2);
    deita('catalisador', K.criarCatalisador(M), x0 + passo * 2 - 0.05, frente - 0.4, 0, 0.42, 6.4);
    deita('pincel', K.criarPincel(M), x0 + passo * 3 + 0.05, frente, 0.52, 0.24, 7.6);
    this.itens.get('catalisador')!.tampaCasa = V(x0 + passo * 2 - 0.05, 0.35, frente + 0.3);
    const cat = this.itens.get('catalisador')!; cat.casaQ = Q(0, 0, 0).multiply(Q(-Math.PI / 2, 0, 0)); cat.maoQ = Q(0, 0.15, 0);

    if (t === 'perola') {
      this.gaze = K.criarGaze(); this.gaze.position.set(-3.5, 0, 7.6); this.gaze.scale.setScalar(1.05); G.add(this.gaze); this.zonas.gaze.copy(this.gaze.position).add(V(0, 0.22, 0));
      const g = new THREE.Group(), e = K.ESCALA_MOLAR; this.molar = g;
      const md = K.materialDente(this.molhado); md.clippingPlanes = [new THREE.Plane(V(0, 1, 0), -1.2)];
      const dente = new THREE.Mesh(this.carga!.geometria, md); dente.castShadow = dente.receiveShadow = true;
      const fenda = K.criarFenda(this.carga!.trinca);
      this.faixa = new K.FaixaTrinca(this.carga!.trinca); this.faixa.modelar(() => -0.08);
      const mr = M.resina.clone(); mr.color.set('#fdf3da'); mr.roughness = 0.12; this.deposito = new THREE.Mesh(this.faixa.geometria, mr); this.deposito.castShadow = this.deposito.receiveShadow = true; this.deposito.visible = false; this.deposito.frustumCulled = false;
      g.add(dente, fenda, this.deposito); g.scale.setScalar(e); g.position.set(DENTE.x, 3.35, DENTE.z); g.rotation.set(0.05, 1.02, 0.0); G.add(g);
      const base = K.criarBaseDente(M, 2.5, 1.5); base.position.copy(DENTE); G.add(base);
      const bloco = new THREE.Mesh(K.torno([[0, 0], [1.95, 0, 0.1], [1.95, 0.62, 0.22], [0, 0.66]], 96), new THREE.MeshPhysicalMaterial({ color: '#cf9a90', roughness: 0.5, clearcoat: 0.35 })); bloco.position.set(DENTE.x, 1.4, DENTE.z); bloco.castShadow = bloco.receiveShadow = true; G.add(bloco);
      g.updateMatrixWorld(true); this.faixa.ponto(0.45, this.zonas.dente); g.localToWorld(this.zonas.dente);
    } else {
      const pote = K.criarPote(M); this.pote = pote; pote.position.set(-3.6, 0, -3.6); G.add(pote); sombra(-3.6, -3.6, 4.4, 4.4); this.zonas.pote.copy(pote.position).add(V(0, 1.35, 0));
      const colher = K.criarColher(M);
      this.registrar('colher', colher, V(-1.5, 0.36, -4.5), Q(0, -0.06, 0), Q(0, 0.35, 0.3), [V(2.3, 0, 0), V(6, 0.9, 1.4)], 0.8);
      const cz = K.criarCentrix(M); cz.scale.setScalar(0.82);
      this.registrar('centrix', cz, V(-0.4, 0.36, 7.7), Q(0, 0.38 - Math.PI / 2, 0).multiply(Q(-Math.PI / 2, 0, 0)), Q(-0.1, -1.0, 0), [V(2.3, 5.6, 0), V(2.2, 12.4, 0.9)], 0.9);
      this.itens.get('centrix')!.proxy.rotation.z = -0.4;
      deita('sonda', K.criarSonda(M), x0 + passo * 4 - 0.1, frente, 0.48, 0.22, 7.2);

      const g = K.criarRaiz(M, this.molhado); this.raiz = g; g.scale.setScalar(K.RAIZ.escala); g.position.set(DENTE.x, 6.35, DENTE.z); g.rotation.y = -0.16; G.add(g);
      this.brilhoCanal = g.userData.parede.material;
      this.coluna = new K.ColunaCimento(); const claro = M.resina.clone(); claro.color.set('#ffffff'); this.colunaM = new THREE.Mesh(this.coluna.geometria, claro); this.colunaM.castShadow = this.colunaM.receiveShadow = true; this.colunaM.visible = false; g.add(this.colunaM);
      this.excesso = K.criarExcesso(M); (this.excesso.material as THREE.MeshPhysicalMaterial).color.set('#ffffff'); this.excesso.position.y = K.RAIZ.topo + 0.1; this.excesso.visible = false; g.add(this.excesso);
      const base = K.criarBaseDente(M, 2.4, 1.5); base.position.copy(DENTE); G.add(base);
      const garra = new THREE.Mesh(K.torno([[0, 0], [0.72, 0, 0.05], [0.8, 0.75, 0.12], [0.62, 0.82, 0.05], [0, 0.82]], 64), M.acoFosco); garra.position.set(DENTE.x + 0.2, 1.38, DENTE.z - 0.06); garra.castShadow = true; G.add(garra);

      const pino = K.criarPino(M, 5.0, 0.18, 0.33);
      this.registrar('pino', pino, V(10.6, 0.33, 3.4), Q(0, 0.1, 0).multiply(Q(-Math.PI / 2, 0, 0)), Q(), [V(0, 2.8, 0), V(1.1, 6, 1.1)], 0.7);
      sombra(DENTE.x, DENTE.z, 1, 1, 0);
      g.updateMatrixWorld(true); this.zonas.dente.set(0, K.RAIZ.topo - 2, 0.4); g.localToWorld(this.zonas.dente);
    }
    sombra(DENTE.x, DENTE.z, 7.4, 7.4, 0.42);
  }

  /* ----------------------------------------------------------- comandos */

  comecar(t: Tecnica) {
    this.estado = inicial(t); this.demo = 'nao'; this.erro = null; this.pressionado = false; this.orbita = { az: 0, el: 0, zoom: 1 };
    this.molhado.value = 0; this.nivel = 0; this.uLiq.uGiro.value = 0;
    if (this.carga) this.montar(t);
    this.vista = 'bancada'; this.notificar();
  }
  intro() { this.vista = 'intro'; this.demo = 'nao'; this.largar(); this.notificar(); }
  demonstrar(modo: 'nao' | 'etapa' | 'tudo') { this.demo = modo; this.demoEtapa = etapa(this.estado); this.demoEspera = 0.15; this.pressionado = false; this.consumido = false; this.arrasto = null; if (modo === 'nao') this.largar(); this.notificar(); }
  trocar() { this.estado = trocarCasulo(this.estado); this.erro = null; this.largar(); this.uLiq.uGiro.value = 0; som.pousar(); this.notificar(); }
  pegar(id: Ferramenta) {
    const it = this.itens.get(id); if (!it || this.mao === it) return;
    this.mao = it; this.consumido = false; this.toque = 0; this.pressionado = false; this.zona = null; this.naZona = 0; som.pegar(); this.notificar();
  }
  largar() { if (!this.mao) return; this.mao = null; this.zona = null; this.pressionado = false; this.toque = 0; som.pousar(); this.notificar(); }
  /** Teclado: leva a ferramenta em mãos ao alvo indicado e executa enquanto pressionado. */
  teclaAcao(baixo: boolean) {
    if (this.demo !== 'nao') return;
    if (baixo && !this.pressionado) { const g = guia(this.estado); if (!g) return; if (!this.mao) this.pegar(g.ferramenta); this.zona = this.zonaPadrao(); this.temPonteiro = false; this.pressionado = true; this.toque = 0; this.agiu = false; this.consumido = false; this.gotaEm = 0.35; }
    else if (!baixo) this.soltarBotao();
  }
  private zonaPadrao(): Zona {
    const g = guia(this.estado); if (g && this.mao?.id === g.ferramenta) return g.zona;
    return this.mao && ['primer', 'ar', 'centrix', 'pino', 'sonda'].includes(this.mao.id) ? 'dente' : 'liquido';
  }
  girar(az: number, zoom: number) { this.orbita.az = THREE.MathUtils.clamp(this.orbita.az + az, -0.9, 0.9); this.orbita.zoom = THREE.MathUtils.clamp(this.orbita.zoom * zoom, 0.6, 1.35); }
  private notificar() { this.sujo = false; this.avisoEm = 0; this.avisar({ estado: this.estado, mao: this.mao?.id ?? null, demo: this.demo, erro: this.erro }); }

  /* ------------------------------------------------------------ entrada */

  private eventos() {
    const t = this.tela, on = <E extends keyof HTMLElementEventMap>(e: E, f: (ev: HTMLElementEventMap[E]) => void, o?: AddEventListenerOptions) => { t.addEventListener(e, f, o); this.limpar.push(() => t.removeEventListener(e, f)); };
    const ler = (e: PointerEvent) => { const b = t.getBoundingClientRect(); this.ponteiro.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); this.temPonteiro = true; };
    on('pointerdown', (e) => {
      if (this.vista === 'intro' || this.demo !== 'nao' || !e.isPrimary) return;
      ler(e); t.setPointerCapture(e.pointerId);
      const base = { x: e.clientX, y: e.clientY, t: performance.now(), moveu: false };
      if (e.button === 0) {
        if (this.mao) { this.acharZona(); if (this.zona) { this.pressionado = true; this.toque = 0; this.agiu = false; this.consumido = false; this.gotaEm = 0.35; this.arrasto = null; return; } }
        const id = this.atingido();
        if (id) { const novo = this.mao?.id !== id; if (novo) this.pegar(id); this.arrasto = { ...base, tipo: 'ferramenta', pegouAgora: novo }; return; }
      }
      this.arrasto = { ...base, tipo: 'orbita', pegouAgora: false };
    });
    on('pointermove', (e) => {
      if (!e.isPrimary) return; ler(e);
      const a = this.arrasto; if (!a) return;
      if (Math.hypot(e.clientX - a.x, e.clientY - a.y) > 9) a.moveu = true;
      if (a.tipo === 'orbita' && a.moveu) { this.orbita.az = THREE.MathUtils.clamp(this.orbita.az - e.movementX * 0.005, -0.9, 0.9); this.orbita.el = THREE.MathUtils.clamp(this.orbita.el + e.movementY * 0.004, -0.35, 0.4); }
    });
    const solta = () => {
      const a = this.arrasto; this.arrasto = null; this.soltarBotao(); this.naZona = 0;
      if (!a) return;
      if (a.tipo === 'ferramenta' && (a.moveu || !a.pegouAgora)) this.largar();
      else if (a.tipo === 'orbita' && !a.moveu) this.largar();
    };
    on('pointerup', solta); on('pointercancel', solta);
    on('pointerleave', () => { if (!this.arrasto) this.sobre = null; });
    on('wheel', (e) => { if (this.vista === 'intro') return; e.preventDefault(); this.orbita.zoom = THREE.MathUtils.clamp(this.orbita.zoom * Math.exp(e.deltaY * 0.0008), 0.6, 1.35); }, { passive: false });
    on('contextmenu', (e) => e.preventDefault());
  }
  private soltarBotao() { if (this.pressionado && !this.agiu && !this.consumido && this.mao && this.zona) this.toque = 0.45; else { this.pressionado = false; this.toque = 0; } }
  private atingido(): Ferramenta | null {
    this.raio.setFromCamera(this.ponteiro, this.cam);
    const alvos = [...this.itens.values()].filter((i) => i !== this.mao && !(i.id === 'pino' && this.estado.pino >= 1)).map((i) => i.proxy);
    return (this.raio.intersectObjects(alvos, false)[0]?.object.userData.id as Ferramenta) ?? null;
  }
  private zonasAtivas(): Zona[] { return this.estado.tecnica === 'perola' ? ['liquido', 'po', 'gaze', 'dente'] : ['liquido', 'pote', 'dente']; }
  private acharZona() {
    if (!this.temPonteiro) return;
    const w = this.tela.clientWidth, h = this.tela.clientHeight, v = V(); let melhor: Zona | null = null, md = 1;
    for (const z of this.zonasAtivas()) {
      const p = this.zonas[z]; v.copy(p).project(this.cam);
      const dist = this.cam.position.distanceTo(p), px = (h / 2) / Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)) / dist;
      const rw = { liquido: 1.5, po: 1.5, pote: 1.8, gaze: 1.6, dente: 2.6 }[z] * px;
      // tolerância extra para cima: a mão se aproxima por cima do casulo
      const dx = ((v.x - this.ponteiro.x) * w) / 2, dy = ((v.y - this.ponteiro.y) * h) / 2;
      const d = Math.hypot(dx, dy < 0 ? dy * 0.62 : dy) / (Math.max(rw, 34) * (z === this.zona ? 1.35 : 1));
      if (d < md) { md = d; melhor = z; }
    }
    if (melhor !== this.zona) { this.zona = melhor; this.naZona = 0; this.consumido = false; this.gotaEm = 0.35; }
  }

  /* --------------------------------------------------------------- laço */

  private laco = (agora: number) => {
    if (this.fim) return; this.quadro = requestAnimationFrame(this.laco);
    const dt = Math.min(0.05, (agora - this.ult) / 1000); this.ult = agora; if (dt <= 0) return;
    this.passo(dt);
    // sombra em quadros alternados: metade do custo, sem diferença visível
    this.r.shadowMap.needsUpdate = (this.quadros++ & 1) === 0;
    this.r.render(this.cena, this.cam); this.medir(dt);
  };

  private quadros = 0; private qualidade = 1; private soma = 0; private amostra = 0; private anterior = 0; private estavel = false;
  /** Reduz a resolução em máquinas lentas; desfaz e para se isso não acelerar. */
  private medir(dt: number) {
    if (this.estavel || this.quadros < 40) return;
    this.soma += dt; if (++this.amostra < 45) return;
    const media = this.soma / this.amostra; this.soma = this.amostra = 0;
    if (this.anterior && media > this.anterior * 0.93) { this.qualidade /= 0.82; this.estavel = true; }
    else if (media < 0.021) { this.anterior = 0; return; }
    else if (this.qualidade < 0.68) { this.estavel = true; return; }
    else { this.anterior = media; this.qualidade *= 0.82; }
    this.redimensionar();
  }

  private passo(dt: number) {
    this.tempo += dt; const antes = etapa(this.estado);
    if (this.vista !== 'intro') {
      if (this.demo !== 'nao') this.piloto(dt);
      else if (this.mao && !this.pressionado) this.acharZona();
      const p = passar(this.estado, dt);
      if (p.erro) this.falhou(p.erro);
      this.estado = p.estado;
      this.trabalhar(dt);
      const depois = etapa(this.estado);
      if (depois !== antes) {
        this.sujo = true; som.feito();
        const g = guia(this.estado);
        // guarda a ferramenta quando ela não tem mais uso (as de gotas ficam: contar é com o usuário)
        if (this.demo === 'nao' && this.mao && g?.ferramenta !== this.mao.id && this.mao.id !== 'monomero' && this.mao.id !== 'catalisador' && !this.arrasto) setTimeout(() => { if (this.demo === 'nao' && !this.pressionado) this.largar(); }, 450);
      }
      this.avisoEm += dt; if (this.sujo || this.avisoEm > 0.12) this.notificar();
      if (!this.mao && !this.arrasto && this.temPonteiro) { const s = this.atingido(); if (s !== this.sobre) this.sobre = s; } else if (this.mao) this.sobre = null;
      this.tela.style.cursor = this.mao ? (this.zona ? 'pointer' : 'grabbing') : this.sobre ? 'grab' : 'default';
    }
    this.mover(dt); this.efeitos(dt); this.camera(dt); this.rotulos();
  }

  private piloto(dt: number) {
    const e = etapa(this.estado), g = guia(this.estado);
    if (!g || (this.demo === 'etapa' && e !== this.demoEtapa)) { this.demo = 'nao'; this.pressionado = false; this.largar(); this.sujo = true; return; }
    if (this.estado.perdido) { this.trocar(); return; }
    this.demoEspera -= dt;
    if (this.mao?.id !== g.ferramenta) { this.pressionado = false; if (this.demoEspera <= 0) { this.mao = null; this.pegar(g.ferramenta); this.demoEspera = 0.55; } return; }
    if (this.zona !== g.zona) { this.zona = g.zona; this.pressionado = false; this.consumido = false; this.demoEspera = 0.75; return; }
    if (e === 'excesso' && this.estado.presa < JANELA[0] + 0.06) { this.pressionado = false; return; }
    if (this.demoEspera <= 0 && !this.pressionado) { this.pressionado = true; this.consumido = false; this.gotaEm = 0.2; }
  }

  private falhou(texto: string) {
    if (this.erro?.texto === texto && this.consumido) return;
    this.erro = { texto, id: ++this.erroId }; this.consumido = true; this.sujo = true; if (this.toque) { this.toque = 0; this.pressionado = false; } som.erro();
  }

  private trabalhar(dt: number) {
    som.fundo(null);
    const m = this.mao, z = this.zona; if (!m || !z) return;
    this.naZona += dt;
    const arrastando = this.arrasto?.tipo === 'ferramenta' && this.naZona > 0.3;
    if (!(this.pressionado || arrastando) || this.consumido) return;
    if (m.obj.position.distanceTo(this.pontoAlvo(m, z, true)) > 1.1) return; // espera a mão chegar
    if (m.id === 'monomero' || m.id === 'catalisador') {
      this.gotaEm -= dt; if (this.gotaEm > 0) return;
      this.gotaEm = this.demo !== 'nao' ? 0.62 : 0.85;
      this.agiu = true; if (this.toque) { this.toque = 0; this.pressionado = false; }
      const r = gota(this.estado, m.id, z);
      if (r.estado.monomero + r.estado.catalisador > this.estado.monomero + this.estado.catalisador) this.soltarGota(m);
      this.estado = r.estado; this.sujo = true;
      if (r.erro) this.falhou(r.erro); else if (this.demo !== 'nao' && r.completou) { this.consumido = true; this.demoEspera = 0.7; }
      return;
    }
    if (this.toque) { this.toque -= dt; if (this.toque <= 0) { this.toque = 0; this.pressionado = false; } } else this.agiu = true;
    const r = usar(this.estado, m.id, z, dt); this.estado = r.estado;
    if (r.erro) return this.falhou(r.erro);
    if (r.ativo) {
      if (m.id === 'ar') { som.fundo('ar'); if (Math.random() < 0.7) this.particula(m.obj.position, V((Math.random() - 0.5) * 2, -5, (Math.random() - 0.5) * 2 - 1.5), 0.16, 0.05); }
      else if (m.id === 'polimero') { som.fundo('mexer'); for (let i = 0; i < 5; i++) this.particula(m.obj.position, V((Math.random() - 0.5) * 0.7, -1.5, (Math.random() - 0.5) * 0.7), 0.42, 0.05); }
      else if (m.id === 'colher' && z === 'liquido') { for (let i = 0; i < 4; i++) this.particula(m.obj.position, V((Math.random() - 0.5) * 0.8, -0.6, (Math.random() - 0.5) * 0.8), 0.35, 0.2); }
      else if (m.id === 'pincel' || m.id === 'primer') { som.fundo('mexer'); if (z === 'liquido') { this.uLiq.uGiro.value += dt * 5; } }
      else if (m.id === 'sonda' && Math.random() < 0.3) this.particula(m.obj.position, V((Math.random() - 0.5) * 3, 1, Math.random() * 2), 0.8, 0.05);
    }
    if (r.completou) { this.consumido = true; this.pressionado = this.demo === 'nao' && this.pressionado && !this.toque; this.toque = 0; this.sujo = true; if (this.demo !== 'nao') this.demoEspera = 0.35; }
  }

  /* --------------------------------------------------------- movimento */

  /** Onde a ponta da ferramenta deve estar sobre cada zona. */
  private pontoAlvo(it: Item, z: Zona, agindo: boolean): THREE.Vector3 {
    const s = this.estado, p = this.zonas[z].clone(), t = this.tempo, id = it.id;
    if (z === 'liquido' || z === 'po') {
      if (id === 'monomero' || id === 'catalisador' || id === 'polimero') return p.add(V(0, 0.95, 0));
      if (id === 'colher') return p.add(V(0, 0.75, 0));
      const fundo = z === 'liquido' ? K.CASULO.fundo + 0.06 : -0.26 + 0.1;
      if (!agindo) return p.add(V(0.1, 0.9, 0));
      if (z === 'po') { return p.add(V(Math.cos(t * 5) * 0.1, fundo, Math.sin(t * 5) * 0.1)); }
      if (id === 'pincel') {
        const mexe = etapa(s) === 'ativar' || etapa(s) === 'misturar'; this.anguloMistura += 0.09;
        const r = mexe ? 0.36 : 0.06; return p.add(V(Math.cos(this.anguloMistura) * r, fundo + 0.05, Math.sin(this.anguloMistura) * r));
      }
      return p.add(V(0, fundo, 0));
    }
    if (z === 'pote') return id === 'colher' ? p.add(V(Math.sin(t * 2) * 0.1, agindo ? 0.05 : 0.7, 0)) : p.add(V(0, 0.8, 0));
    if (z === 'gaze') return p.add(agindo ? V(Math.sin(t * 9) * 0.45, 0.02, Math.cos(t * 4.5) * 0.12) : V(0, 0.6, 0));

    // dente
    if (s.tecnica === 'perola' && this.molar && this.faixa) {
      const nor = V(), q = V(); let u = 0.5 - 0.44 * Math.cos(t * 1.7), fora = agindo ? 0.18 : 2.0;
      if (id === 'pincel' && etapa(s) === 'perolas') { u = CENTROS[Math.min(PEROLAS - 1, s.perolas)]; fora = agindo ? 0.35 : 1.6; }
      if (!agindo) u = id === 'pincel' && etapa(s) === 'perolas' ? u : 0.45;
      if (id === 'ar') { fora = 3.4; u = 0.5 - 0.3 * Math.cos(t * 1.3); }
      if (id === 'monomero' || id === 'catalisador' || id === 'polimero' || id === 'colher') { u = 0.25; fora = 4; }
      this.faixa.ponto(u, q, nor); q.addScaledVector(nor, fora); return this.molar.localToWorld(q);
    }
    if (this.raiz) {
      const R = K.RAIZ, y = V(); let h = R.topo + 1.6;
      if (agindo) {
        if (id === 'primer') h = THREE.MathUtils.lerp(R.fundoPreparo + 0.5, R.topo - 0.5, 0.5 + 0.5 * Math.cos(t * 1.6));
        else if (id === 'centrix' && s.centrix >= 1) h = THREE.MathUtils.lerp(R.fundoPreparo + 0.35, R.topo - 0.4, Math.max(0, s.canal * 0.9 - 0.04));
        else if (id === 'pino' && s.canal >= 1) h = THREE.MathUtils.lerp(R.topo + 1.6, R.fundoPreparo + 0.15, THREE.MathUtils.smoothstep(s.pino, 0, 1));
        else if (id === 'ar') h = R.topo + 1.4;
      }
      const ex = K.eixoRaiz(h); y.set(ex, h, id === 'primer' && agindo ? 0.35 : 0.02);
      if (id === 'primer' && agindo) y.x += Math.sin(t * 5) * 0.35;
      if (id === 'sonda') { const a = agindo ? s.excesso * Math.PI * 1.7 + 0.4 : 0.6; y.set(Math.cos(a) * 1.7, R.topo + (agindo ? 0.35 : 1.6), Math.sin(a) * 1.7); }
      return this.raiz.localToWorld(y);
    }
    return p;
  }

  private mover(dt: number) {
    const agindo = (it: Item) => it === this.mao && (this.pressionado || this.arrasto?.tipo === 'ferramenta') && !!this.zona;
    for (const it of this.itens.values()) {
      const o = it.obj; let alvo = it.casaP, q = it.casaQ, k = 9;
      if (it.id === 'pino' && this.estado.pino >= 1 && this.raiz) { alvo = this.raiz.localToWorld(V(K.eixoRaiz(K.RAIZ.fundoPreparo + 0.15), K.RAIZ.fundoPreparo + 0.15, 0.02)); q = it.maoQ; k = 30; }
      else if (it === this.mao) {
        k = 13; q = it.maoQ;
        if (this.zona) {
          alvo = this.pontoAlvo(it, this.zona, agindo(it) && !this.estado.perdido);
          if (this.zona === 'dente' && ['primer', 'pincel', 'ar', 'sonda'].includes(it.id)) q = this.estado.tecnica === 'perola' ? Q(0.12, -1.0, -0.12) : Q(0.06, -1.15, -0.1);
          if (it.id === 'monomero' || it.id === 'polimero') q = Q(0, 0.5, agindo(it) ? Math.PI : Math.PI - 0.35);
          if (it.id === 'colher' && this.zona === 'liquido' && agindo(it)) q = Q(1.9 * THREE.MathUtils.smoothstep(this.estado.po, 0, 0.35), 0.35, 0.34);
          if (agindo(it) && (this.zona === 'liquido' || this.zona === 'dente') && it.id === 'pino') k = 20;
        } else if (this.temPonteiro && this.demo === 'nao') {
          this.raio.setFromCamera(this.ponteiro, this.cam); const P = V();
          alvo = this.raio.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -2.6), P) ?? it.casaP.clone().add(V(0, 2, 0));
          alvo.x = THREE.MathUtils.clamp(alvo.x, -11, 11); alvo.z = THREE.MathUtils.clamp(alvo.z, -6, 9);
        } else alvo = it.casaP.clone().add(V(0, 2.4, 0));
      } else {
        // volta por cima, sem atravessar a bancada
        const d = Math.hypot(o.position.x - alvo.x, o.position.z - alvo.z); if (d > 0.4) alvo = alvo.clone().add(V(0, Math.min(2.6, d * 0.55), 0));
      }
      // o deslocamento entre zonas também é em arco
      if (it === this.mao && this.zona) { const d = Math.hypot(o.position.x - alvo.x, o.position.z - alvo.z); if (d > 0.7) alvo = alvo.clone().setY(Math.max(alvo.y, Math.min(alvo.y + d * 0.5, alvo.y + 2.4))); }
      o.position.lerp(alvo, amortece(k, dt)); o.quaternion.slerp(q, amortece(k * 0.8, dt));
      if (it.tampa && it.tampaCasa) {
        const c = it.tampa, emUso = it === this.mao;
        if (emUso && c.parent === o) this.cena.attach(c);
        if (c.parent === this.cena) {
          if (emUso) { const d = it.id === 'catalisador' ? 0 : 1; const dest = it.tampaCasa.clone().setY(it.tampaCasa.y + 0.0 * d); c.position.lerp(dest, amortece(9, dt)); c.quaternion.slerp(Q(), amortece(9, dt)); }
          else { const w = o.position, qd = o.quaternion; if (w.distanceTo(it.casaP) < 0.3) { c.position.lerp(w, amortece(12, dt)); c.quaternion.slerp(qd, amortece(12, dt)); if (c.position.distanceTo(w) < 0.02) { o.attach(c); c.position.set(0, 0, 0); c.quaternion.identity(); } } }
        }
      }
    }
  }

  private soltarGota(it: Item) {
    const g = new THREE.Mesh(K.torno([[0, -0.1], [0.075, -0.075, 0.03], [0.1, 0, 0.08], [0.05, 0.12, 0.05], [0, 0.22]], 20), it.id === 'monomero' ? this.M.gota : new THREE.MeshPhysicalMaterial({ color: '#f1dc9a', roughness: 0.05, clearcoat: 1 }));
    g.position.copy(it.obj.position).add(V(0, -0.12, 0)); this.cena.add(g); this.gotas.push({ m: g, v: 0, ate: this.zonas.liquido.y + this.alturaLiquido() });
    const e = it.obj.userData.embolo as THREE.Object3D | undefined; if (e) e.userData.giro = (e.userData.giro ?? 0) + Math.PI;
  }
  private alturaLiquido() { return K.CASULO.fundo + Math.max(0.02, this.nivel); }

  private particula(p: THREE.Vector3, v: THREE.Vector3, vida: number, esp: number) {
    const i = this.poeiraI = (this.poeiraI + 1) % this.poeiraD.length, a = this.poeira.geometry.attributes.position as THREE.BufferAttribute;
    a.setXYZ(i, p.x + (Math.random() - 0.5) * esp * 2, p.y, p.z + (Math.random() - 0.5) * esp * 2); this.poeiraD[i].v.copy(v); this.poeiraD[i].vida = vida;
  }

  private efeitos(dt: number) {
    const s = this.estado, u = this.uLiq; u.uT.value = this.tempo; u.uImp.value += dt;
    for (let i = this.gotas.length - 1; i >= 0; i--) {
      const g = this.gotas[i]; g.v += 26 * dt; g.m.position.y -= g.v * dt; g.m.scale.set(1, 1 + g.v * 0.05, 1);
      if (g.m.position.y < g.ate) { this.cena.remove(g.m); this.gotas.splice(i, 1); u.uImp.value = 0; som.gota(); }
    }
    const pa = this.poeira.geometry.attributes.position as THREE.BufferAttribute;
    this.poeiraD.forEach((d, i) => { if (d.vida <= 0) return; d.vida -= dt; d.v.y -= 7 * dt; if (d.vida <= 0) pa.setXYZ(i, 0, -50, 0); else pa.setXYZ(i, pa.getX(i) + d.v.x * dt, pa.getY(i) + d.v.y * dt, pa.getZ(i) + d.v.z * dt); });
    pa.needsUpdate = true;

    // casulo do líquido
    const bulkPo = s.tecnica === 'bulk' ? s.po : 0;
    const alvoN = (s.monomero + s.catalisador - this.gotas.length) * 0.082 + bulkPo * 0.16 - s.centrix * 0.42;
    this.nivel += (Math.max(0, alvoN) - this.nivel) * amortece(7, dt);
    this.liquido.visible = this.nivel > 0.02;
    if (this.liquido.visible) { const y = this.alturaLiquido(), r = K.raioCasulo(y) * 0.99; this.liquido.position.set(this.zonas.liquido.x, this.zonas.liquido.y + y, this.zonas.liquido.z); this.liquido.scale.set(r, 1, r); }
    u.uPo.value += (bulkPo - u.uPo.value) * amortece(6, dt); u.uMis.value = s.mistura; u.uCat.value += ((s.catalisador ? 0.35 + 0.65 * s.ativacao : 0) - u.uCat.value) * amortece(3, dt);

    if (s.tecnica === 'perola') { const k = s.po; this.montePo.visible = k > 0.01; this.montePo.scale.set(0.35 + 0.65 * Math.sqrt(k), 0.15 + 0.85 * k, 0.35 + 0.65 * Math.sqrt(k)); this.montePo.position.y = this.zonas.po.y - 0.82 + 0.24 * k; } else this.montePo.visible = false;

    // superfície molhada: sobe com o primer, some com o ar, volta com o líquido ativado
    const alvoM = etapa(s) === 'primer' ? (s.primer / PRIMER_S) * 0.95 : etapa(s) === 'secar' ? 0.95 * (1 - s.seco) : s.tecnica === 'perola' ? s.molhado * 0.9 : 0.12;
    this.molhado.value += (alvoM - this.molhado.value) * amortece(6, dt);
    if (this.brilhoCanal) { this.brilhoCanal.roughness = 0.6 - 0.52 * this.molhado.value; this.brilhoCanal.clearcoat = this.molhado.value; }

    // pincel
    const pin = this.itens.get('pincel')?.obj.userData;
    if (pin) {
      const formando = this.zona === 'po' && s.pincel === 'molhado' ? s.gesto : 0, saindo = s.pincel === 'perola' && this.zona === 'dente' ? s.gesto : 0;
      const k = s.pincel === 'perola' ? 1 - saindo * 0.9 : formando; pin.perola.visible = k > 0.03; pin.perola.scale.setScalar(Math.max(0.01, Math.pow(k, 0.5))); pin.perola.material.roughness = 0.75 - 0.5 * k;
      (pin.cerdas.scale as THREE.Vector3).setScalar(1);
    }
    const col = this.itens.get('colher')?.obj.userData; if (col) { const k = s.colherCheia ? 1 - s.po : this.zona === 'pote' ? s.gesto : 0; col.po.visible = k > 0.05; col.po.scale.set(1, Math.max(0.05, k), 1); }
    const cat = this.itens.get('catalisador')?.obj.userData.embolo as THREE.Object3D | undefined;
    if (cat) { const g = cat.userData.giro ?? 0; cat.rotation.y += (g - cat.rotation.y) * amortece(7, dt); cat.position.y = -0.03 * cat.rotation.y / Math.PI; }
    const cz = this.itens.get('centrix')?.obj.userData; if (cz) { cz.embolo.position.y += (5.5 - 0.95 * s.canal - (1 - s.centrix) * 0.25 - cz.embolo.position.y) * amortece(8, dt); cz.conteudo.visible = s.centrix > 0.3; }

    // gaze e pote
    if (this.gaze) this.gaze.userData.mancha.material.opacity = Math.min(0.75, Math.max(0, s.perolas - (s.pincel === 'sujo' ? 1 - s.gesto : 0)) * 0.35);
    if (this.pote) {
      const abre = this.mao?.id === 'colher' || (etapa(s) === 'colher' && this.demo !== 'nao'), t = this.pote.userData.tampa as THREE.Object3D;
      const k = t.userData.k = THREE.MathUtils.clamp((t.userData.k ?? 0) + (abre ? dt : -dt) * 2, 0, 1), e = THREE.MathUtils.smoothstep(k, 0, 1);
      t.position.set(3.1 * e, 0.98 * (1 - e) + Math.sin(e * Math.PI) * 1.3, -0.3 * e); t.rotation.z = -Math.sin(e * Math.PI) * 0.35;
    }

    // pérolas espalhando sobre a trinca
    if (this.faixa && this.deposito && s.tecnica === 'perola') {
      let muda = false;
      for (let i = 0; i < PEROLAS; i++) { const alvo = i < s.perolas ? 1 : i === s.perolas && s.pincel === 'perola' && this.zona === 'dente' ? s.gesto * 0.25 : 0; const n = this.espalha[i] + (alvo - this.espalha[i]) * amortece(alvo ? 2.6 : 20, dt); if (Math.abs(n - this.espalha[i]) > 1e-4) muda = true; this.espalha[i] = n; }
      this.deposito.visible = this.espalha.some((e) => e > 0.01);
      if (muda && this.deposito.visible) {
        const L = THREE.MathUtils.lerp, E = this.espalha;
        this.faixa.depositar((uu, l) => {
          let resto = 1;
          for (let i = 0; i < PEROLAS; i++) { if (E[i] < 0.01) continue; const e = E[i], a = (uu - CENTROS[i]) / L(0.05, 0.235, e), b = (l * (1 + 0.07 * Math.sin(uu * 19 + i * 2) + 0.04 * Math.sin(uu * 47 + l * 2))) / L(0.32, 0.88, e), d = a * a * a * a + b * b; if (d < 1) resto *= 1 - Math.sqrt(1 - d) * L(0.5, 1, Math.min(1, e * 3)); }
          const h = 1 - resto; return h <= 0 ? 0 : h * (0.27 + 0.015 * Math.sin(uu * 31) * Math.cos(l * 4)) + 0.6 * h * E.reduce((v, e, i) => v + (e > 0.01 ? (1 - e) * Math.exp(-(((uu - CENTROS[i]) / 0.05) ** 2) - l * l * 6) : 0), 0);
        });
      }
    }
    // conduto
    if (this.coluna && this.colunaM && s.tecnica === 'bulk') {
      const n = s.canal * 0.86 + s.pino * 0.14; this.colunaM.visible = n > 0.01;
      if (Math.abs(n - this.nivelCanal) > 0.002) { this.nivelCanal = n; this.coluna.nivel(n); }
      const rig = Math.min(1, s.idadeMistura / 80) * 0.25 + s.presa * 0.3; (this.colunaM.material as THREE.MeshPhysicalMaterial).roughness = 0.16 + rig;
      const ex = this.excesso!, k = THREE.MathUtils.smoothstep(s.pino, 0.55, 1) * (1 - s.excesso); ex.visible = k > 0.02; ex.scale.set(0.72 + 0.28 * k, 0.72 + 0.28 * k, Math.max(0.05, k)); (ex.material as THREE.MeshPhysicalMaterial).roughness = 0.16 + s.presa * 0.5;
    }
  }

  /* ------------------------------------------------------------- câmera */

  private alvoCamera(): { p: THREE.Vector3; a: THREE.Vector3; larg: number; dx: number; dy: number } {
    const larga = this.tela.clientWidth >= 900, bulk = this.estado.tecnica === 'bulk';
    // na abertura, o kit ocupa só o espaço livre à direita do texto (430 px mais margens)
    const livre = 0.95 - 460 / Math.max(900, this.tela.clientWidth);
    if (this.vista === 'intro') return larga ? { p: V(-8, 9.5, 27), a: V(0.2, 1.6, 0.6), larg: Math.max(32, 20.5 / livre), dx: Math.max(0.165, 0.48 - livre / 2), dy: -0.02 } : { p: V(-7, 13, 25), a: V(0.2, 1, 1), larg: 19, dx: 0, dy: 0.17 };
    const g = guia(this.estado); let v: Vista = 'bancada';
    if (this.mao && g && (this.mao.id === g.ferramenta)) v = g.zona === 'dente' ? 'dente' : 'casulo';
    if (etapa(this.estado) === 'fim' || (etapa(this.estado) === 'excesso' && !this.mao)) v = 'dente';
    if (this.vistaFixa) v = this.vistaFixa;
    if (v === 'casulo') return { p: V(-3.6, 11.6, 14.6), a: V(-5.2, 2.7, 1.3), larg: larga ? 20 : 10.5, dx: larga ? 0.1 : 0, dy: larga ? 0 : 0.08 };
    if (v === 'dente') return bulk
      ? { p: V(8.2, 8.6, 18.5), a: V(6.9, 4.9, 0.7), larg: larga ? 17 : 9, dx: larga ? 0.08 : 0, dy: larga ? 0.02 : 0.1 }
      : { p: V(3.4, 11, 14.0), a: V(6.4, 4.0, 0.7), larg: larga ? 15 : 7.5, dx: larga ? 0.08 : 0, dy: larga ? 0 : 0.1 };
    return { p: V(-0.6, 19, 24), a: V(0.5, bulk ? 2.2 : 1.4, 1.2), larg: larga ? 30 : 21, dx: larga ? 0.085 : 0, dy: larga ? 0.02 : 0.1 };
  }
  vistaFixa: Vista | null = null;

  private camera(dt: number) {
    const c = this.alvoCamera(), asp = this.cam.aspect, fov = THREE.MathUtils.degToRad(this.cam.fov);
    const rel = c.p.clone().sub(c.a), base = rel.length(), precisa = c.larg / (2 * Math.tan(fov / 2) * Math.max(0.42, asp));
    const s = new THREE.Spherical().setFromVector3(rel); s.radius = Math.max(base, precisa) * this.orbita.zoom;
    if (this.vista !== 'intro') { s.theta += this.orbita.az; s.phi = THREE.MathUtils.clamp(s.phi - this.orbita.el, 0.25, 1.42); }
    else if (!this.calmo) s.theta += Math.sin(this.tempo * 0.16) * 0.09;
    const p = V().setFromSpherical(s).add(c.a), k = this.camPronta ? amortece(this.calmo ? 40 : 3.1, dt) : 1; this.camPronta = true;
    this.camP.lerp(p, k); this.camA.lerp(c.a, k); this.desl.x += (c.dx - this.desl.x) * k; this.desl.y += (c.dy - this.desl.y) * k;
    this.cam.position.copy(this.camP); this.cam.lookAt(this.camA);
    const w = this.tela.clientWidth, h = this.tela.clientHeight; this.cam.setViewOffset(w, h, -this.desl.x * w, this.desl.y * h, w, h); this.cam.updateMatrixWorld();
  }

  private rotulos() {
    const w = this.tela.clientWidth, h = this.tela.clientHeight, g = this.vista === 'intro' || this.demo === 'tudo' ? null : guia(this.estado), v = V();
    const por = (el: HTMLElement, p: THREE.Vector3 | null, texto = '', guiaDest = false) => {
      if (p) { v.copy(p).project(this.cam); if (Math.abs(v.x) > 0.97 || Math.abs(v.y) > 0.97) p = null; }
      el.dataset.ver = p ? '1' : '0'; if (!p) return;
      const sp = el.firstElementChild as HTMLElement; if (sp.textContent !== texto) sp.textContent = texto;
      // mantém a etiqueta inteira na tela: a do alvo cresce para a esquerda, a da ferramenta é centrada
      const lg = sp.offsetWidth, alvo = el === this.etq.alvo, x = THREE.MathUtils.clamp((v.x + 1) * w / 2, alvo ? lg + 20 : lg / 2 + 8, alvo ? w - 8 : w - lg / 2 - 8);
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round((1 - v.y) * h / 2)}px)`; el.dataset.guia = guiaDest ? '1' : '0';
    };
    const id = !this.mao ? (this.sobre ?? (this.estado.perdido ? null : g?.ferramenta) ?? null) : null, it = id && this.vista !== 'intro' && etapa(this.estado) !== 'fim' ? this.itens.get(id) : null;
    let pt: THREE.Vector3 | null = null;
    if (it) { pt = it.proxy.getWorldPosition(V()); pt.y += ['monomero', 'polimero'].includes(it.id) ? 3.3 : 0.45; }
    por(this.etq.ferramenta, pt, it ? NOMES[it.id] : '', !!it && it.id === g?.ferramenta);
    // alvo: onde levar, ou contagem de gotas
    let z: Zona | null = this.zona ?? (this.mao && g?.ferramenta === this.mao.id ? g.zona : null); if (!this.mao || etapa(this.estado) === 'fim') z = null;
    let txt = z ? NOME_ZONA[z] : '';
    if (z === 'liquido' && this.estado.monomero && ['monomero', 'catalisador'].includes(this.mao!.id)) { const n = this.mao!.id === 'monomero' ? this.estado.monomero : this.estado.catalisador; if (n) txt = `${n} ${n === 1 ? 'gota' : 'gotas'}`; }
    if (z === 'dente') txt = this.estado.tecnica === 'perola' ? 'Trinca' : 'Conduto';
    const pz = z ? this.zonas[z].clone().add(z === 'dente' ? (this.estado.tecnica === 'perola' ? V(-1.9, 0.6, 1.2) : V(-1.2, 0, 0.6)) : z === 'po' ? V(0.6, 0, 2.2) : V(-1.6, 0.05, -0.9)) : null;
    por(this.etq.alvo, pz, txt, false);
  }

  private redimensionar() {
    const p = this.tela.parentElement!, w = p.clientWidth, h = p.clientHeight; if (!w || !h) return;
    this.r.setPixelRatio(Math.min(devicePixelRatio, w < 700 ? 1.75 : 2) * this.qualidade); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }

  /** Avança sem depender do relógio da tela. Usado em testes e nas fotos do guia. */
  avancar(seg: number, passo = 1 / 30) { for (let t = 0; t < seg; t += passo) this.passo(passo); this.r.shadowMap.needsUpdate = true; this.r.render(this.cena, this.cam); }
  fotografar(w: number, h: number) {
    const el = this.tela, lw = el.clientWidth, lh = el.clientHeight; this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.clearViewOffset(); this.cam.updateProjectionMatrix();
    this.r.setClearColor(COR_FUNDO, 1); this.r.render(this.cena, this.cam); const d = el.toDataURL('image/webp', 0.9); this.r.setClearColor(0, 0); void lw; void lh; this.redimensionar(); return d;
  }

  destruir() {
    this.fim = true; cancelAnimationFrame(this.quadro); this.obs.disconnect(); this.limpar.forEach((f) => f()); som.fundo(null);
    this.cena.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => x.dispose()); }); this.r.dispose();
  }
}

const CENTROS = [0.2, 0.5, 0.8];
