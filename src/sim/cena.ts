import * as THREE from 'three';
import {
  type Estado, type Ferramenta, type Tecnica, type Zona,
  JANELA, PEROLAS, PRIMER_S, VIRADA_S, etapa, gota, guia, inicial, passar, trocarCasulo, usar,
} from './regras';
import * as K from './modelos';
import * as P from './kit';
import { SERINGA, criarSeringa, encherSeringa } from './seringa';
import { som } from './som';

export const NOMES: Record<Ferramenta, string> = {
  primer: 'Teeth Primer', ar: 'Jato de ar', monomero: 'Quick Monomer', catalisador: 'Catalyst V',
  pincel: 'Pincel', colher: 'Dosador', espatula: 'Espátula de mistura', casulo: 'Casulo do pó', seringa: 'Seringa de inserção', pino: 'Pino de fibra', sonda: 'Sonda',
};
export const FERRAMENTAS: Record<Tecnica, Ferramenta[]> = {
  perola: ['primer', 'ar', 'colher', 'monomero', 'catalisador', 'espatula', 'pincel'],
  bulk: ['primer', 'ar', 'colher', 'monomero', 'catalisador', 'espatula', 'casulo', 'seringa', 'pino', 'sonda'],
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
const POTE_P = V(-2.8, 0, -3.5);
const COR_FUNDO = '#dfe9e5';
/** Dose do Catalyst V, em segundos: uma volta para baixo, a gota cai, meia-volta de retorno. */
const DOSE = { gira: 1.15, cai: 1.25, volta: 1.6, voltou: 2.2, fim: 2.5 };
/** Avanço da rosca por radiano; é o mesmo passo da hélice modelada em kit.ts. */
const PASSO = 1 / 62;

/** Borda do casulo por onde o pó escorre, na posição local da peça. */
const BICO = V(-1.08, 0.17, 0);
/** Ponto fixo dessa borda acima do casulo do líquido. */
const BOCA = V(0.3, 1.55, 0);
/** Parte do pó que já caiu, dado o avanço do gesto de virar. */
const caiu = (v: number) => THREE.MathUtils.smoothstep(v, 0.24, 0.84);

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
  private montePo!: THREE.Mesh; private casuloPo = new THREE.Group(); private montinho!: THREE.Mesh; private fio!: THREE.Mesh; private molhado = { value: 0 }; private nivel = 0;
  private gotas: { m: THREE.Mesh; v: number; ate: number }[] = []; private poeira!: THREE.Points; private poeiraD: { v: THREE.Vector3; vida: number }[] = []; private poeiraI = 0;
  private molar?: THREE.Group; private faixa?: K.FaixaTrinca; private deposito?: THREE.Mesh; private espalha = [0, 0, 0];
  private raiz?: THREE.Group; private coluna?: K.ColunaCimento; private naTrinca?: K.CimentoTrinca; private colunaM?: THREE.Mesh; private excesso?: THREE.Mesh; private brilhoCanal?: THREE.MeshPhysicalMaterial; private nivelCanal = -1;
  private pote?: THREE.Group; private gaze?: THREE.Group; private carga: Awaited<ReturnType<typeof K.carregarMolar>> | null = null;
  private obs: ResizeObserver; private calmo = matchMedia('(prefers-reduced-motion: reduce)').matches; private fim = false;
  private limpar: (() => void)[] = [];
  /** dose do Catalyst V em andamento; `depois` guarda o que foi pedido enquanto ela roda */
  private dose: { t: number; caiu: boolean; retorno: boolean; gota: THREE.Mesh; it: Item; depois: Ferramenta | 'largar' | null } | null = null; private anguloRosca = 0;
  private anguloMistura = 0; private cheia = 0; private abertura = 0;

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
    const sup = P.criarSuporte(M); sup.position.copy(SUPORTE);
    const ct = K.contato(9.8, 6.8, 0.4, false); ct.position.set(SUPORTE.x, 0.006, SUPORTE.z); this.cena.add(sup, ct, this.grupoTec);
    const pocos = sup.userData.pocos as THREE.Vector3[];
    const pos = pocos.map((p) => p.clone().add(SUPORTE));
    this.zonas.liquido.copy(pos[0]); this.zonas.po.copy(pos[1]);
    pos.forEach((p, i) => { const c = K.criarCasulo(M); if (i === 1) this.casuloPo.add(c); else { c.position.copy(p); this.cena.add(c); } });
    // fundo do poço, visível quando o casulo do pó sai do lugar
    const fundo = new THREE.Mesh(new THREE.CircleGeometry(1.24, 64), M.suporte); fundo.rotation.x = -Math.PI / 2; fundo.position.copy(pos[1]).add(V(0, -1.2, 0)); fundo.receiveShadow = true; this.cena.add(fundo);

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
    this.montePo = new THREE.Mesh(K.monte(0.86, 0.42), M.po); this.montePo.visible = false; this.montePo.receiveShadow = true; this.casuloPo.add(this.montePo);
    // pó virado: o fio que escorre da borda e o monte que fica por cima do líquido até a mistura
    this.montinho = new THREE.Mesh(K.monte(0.86, 0.42), M.po); this.montinho.visible = false; this.montinho.receiveShadow = true;
    this.fio = K.malha(P.criarFioPo(), M.po); this.fio.visible = false; this.cena.add(this.montinho, this.fio);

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
    const cp = this.itens.get('casulo'); if (cp) cp.obj.remove(cp.proxy);
    this.grupoTec.clear(); this.itens.clear(); this.mao = null; this.espalha = [0, 0, 0]; this.nivelCanal = -1; this.abertura = this.cheia = 0;
    this.molar = this.raiz = undefined; this.pote = this.gaze = undefined; this.deposito = undefined;
    for (const g of this.gotas) this.cena.remove(g.m); this.gotas = []; this.dose = null; this.anguloRosca = 0;
    const G = this.grupoTec, sombra = (x: number, z: number, w: number, d: number, f = 0.42, red = true) => { const s = K.contato(w, d, f, red); s.position.x = x; s.position.z = z; G.add(s); };

    // frascos ao fundo
    const emPe = (id: Ferramenta, o: THREE.Group, x: number, z: number, giro: number) => {
      const h = o.userData.altura as number, tampaH = 1.4;
      this.registrar(id, o, V(x, h, z), Q(0, giro, 0), Q(0, 0.5, Math.PI - 0.2), [V(0, -h / 2 + tampaH / 2, 0), V(2.5, h + tampaH, 2.5)], 1.5,
        { tampaCasa: V(x, -(-0.95 - 0.55 + 0.06) , z) });
      sombra(x, z, 3.7, 3.7);
    };
    emPe('monomero', P.criarMonomero(M), -8.4, -2.4, 0.12);
    const fp = P.criarPrimerFrasco(M); fp.position.set(-6.1, fp.userData.altura, -4.1); fp.rotation.y = 0.1; G.add(fp); sombra(-6.1, -4.1, 3.3, 3.3);
    const pote = P.criarPote(M); this.pote = pote; pote.position.set(POTE_P.x, 0, POTE_P.z); pote.rotation.y = 0.1; G.add(pote); sombra(POTE_P.x, POTE_P.z, 5.8, 5.8);
    this.zonas.pote.copy(pote.position).add(V(0, P.POTE.po, 0));
    this.registrar('colher', P.criarColher(M), V(0.4, 0.62, -4.7), Q(0, -0.04, 0), Q(0, 0.35, 0.42), [V(P.DOSADOR / 2, -0.2, 0), V(P.DOSADOR + 1.6, 1.1, 1.5)], 0.8);
    // bandeja de instrumentos
    const larg = 5.7, cx = 1.6, bz = 1.55;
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
    const passo = (larg - 1.1) / 4, x0 = cx - larg / 2 + 0.45;
    deita('primer', K.criarAplicador(M), x0, frente - 1.1, 0.56, 0.12, 5.4);
    deita('ar', K.criarAr(M), x0 + passo, frente, 0.72, 0.42, 7.2);
    deita('catalisador', P.criarCatalisador(M), x0 + passo * 2 - 0.05, frente - 0.4, 0, 0.32, 6.7);
    deita('espatula', P.criarEspatula(M), x0 + passo * 3 - 0.08, frente, 0, 0.13, 8.2); this.itens.get('espatula')!.maoQ = Q(-0.1, -0.35, -0.3);
    if (t === 'perola') deita('pincel', P.criarPincel(M), x0 + passo * 4 + 0.15, frente, 0.52, 0.24, 8);
    this.itens.get('catalisador')!.tampaCasa = V(x0 + passo * 2 - 0.05, 0.35, frente + 0.3);
    const cat = this.itens.get('catalisador')!; cat.casaQ = Q(0, 0, 0).multiply(Q(-Math.PI / 2, 0, 0)); cat.maoQ = Q(0, 0.15, 0);

    if (t === 'perola') {
      this.casuloPo.position.copy(this.zonas.po); this.casuloPo.quaternion.identity(); this.cena.add(this.casuloPo);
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
      this.registrar('casulo', this.casuloPo, this.zonas.po, Q(), Q(0, 0, 0.12), [V(0, -0.2, 0), V(2.7, 1.3, 2.7)], 0.8);
      this.registrar('seringa', criarSeringa(M), V(-1.9, 0.48, 8.2), Q(0, 0.14 - Math.PI / 2, 0).multiply(Q(-Math.PI / 2, 0, 0)), Q(-0.1, 0.12, -0.24), [V(0, SERINGA.total / 2, 0), V(1.9, SERINGA.total + 0.3, 1.3)], 0.8);
      deita('sonda', K.criarSonda(M), x0 + passo * 4 - 0.1, frente, 0.48, 0.22, 7.2);

      const g = K.criarRaiz(M, this.molhado); this.raiz = g; g.scale.setScalar(K.RAIZ.escala); g.position.set(DENTE.x, 6.35, DENTE.z); g.rotation.y = -0.16; G.add(g);
      this.brilhoCanal = g.userData.parede.material;
      this.coluna = new K.ColunaCimento(); const claro = M.resina.clone(); claro.color.set('#ffffff'); this.colunaM = new THREE.Mesh(this.coluna.geometria, claro); this.colunaM.castShadow = this.colunaM.receiveShadow = true; this.colunaM.visible = false; this.naTrinca = new K.CimentoTrinca(claro); g.add(this.colunaM, this.naTrinca.malha);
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
  trocar() { this.encerrarDose(); this.estado = trocarCasulo(this.estado); this.erro = null; this.largar(); this.uLiq.uGiro.value = 0; som.pousar(); this.notificar(); }
  pegar(id: Ferramenta) {
    const it = this.itens.get(id); if (!it) return;
    if (this.dose) { this.dose.depois = it === this.mao ? null : id; return; }
    if (this.mao === it) return;
    this.mao = it; this.consumido = false; this.toque = 0; this.pressionado = false; this.zona = null; this.naZona = 0; som.pegar(); this.notificar();
  }
  largar() { if (!this.mao) return; if (this.dose) { this.dose.depois = 'largar'; return; } this.mao = null; this.zona = null; this.pressionado = false; this.toque = 0; som.pousar(); this.notificar(); }
  /** Teclado: leva a ferramenta em mãos ao alvo indicado e executa enquanto pressionado. */
  teclaAcao(baixo: boolean) {
    if (this.demo !== 'nao') return;
    if (baixo && !this.pressionado && !this.dose) { const g = guia(this.estado); if (!g) return; if (!this.mao) this.pegar(g.ferramenta); this.zona = this.zonaPadrao(); this.temPonteiro = false; this.pressionado = true; this.toque = 0; this.agiu = false; this.consumido = false; this.gotaEm = 0.35; }
    else if (!baixo) this.soltarBotao();
  }
  private zonaPadrao(): Zona {
    const g = guia(this.estado); if (g && this.mao?.id === g.ferramenta) return g.zona;
    return this.mao && ['primer', 'ar', 'seringa', 'pino', 'sonda'].includes(this.mao.id) ? 'dente' : 'liquido';
  }
  girar(az: number, zoom: number) { this.orbita.az = THREE.MathUtils.clamp(this.orbita.az + az, -0.9, 0.9); this.orbita.zoom = THREE.MathUtils.clamp(this.orbita.zoom * zoom, 0.6, 1.35); }
  private notificar() { this.sujo = false; this.avisoEm = 0; this.avisar({ estado: this.estado, mao: this.mao?.id ?? null, demo: this.demo, erro: this.erro }); }

  /* ------------------------------------------------------------ entrada */

  private eventos() {
    const t = this.tela, on = <E extends keyof HTMLElementEventMap>(e: E, f: (ev: HTMLElementEventMap[E]) => void, o?: AddEventListenerOptions) => { t.addEventListener(e, f, o); this.limpar.push(() => t.removeEventListener(e, f)); };
    const ler = (e: PointerEvent) => { const b = t.getBoundingClientRect(); this.ponteiro.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); this.temPonteiro = true; };
    on('pointerdown', (e) => {
      if (this.vista === 'intro' || this.demo !== 'nao' || !e.isPrimary) return;
      ler(e); if (this.dose) return; t.setPointerCapture(e.pointerId);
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
  private soltarBotao() { if (this.pressionado && !this.agiu && !this.consumido && this.mao && this.zona) this.toque = this.mao.id === 'casulo' ? VIRADA_S + 0.3 : this.mao.id === 'colher' ? 1 : 0.45; else { this.pressionado = false; this.toque = 0; } }
  private atingido(): Ferramenta | null {
    this.raio.setFromCamera(this.ponteiro, this.cam);
    const alvos = [...this.itens.values()].filter((i) => i !== this.mao && !(i.id === 'pino' && this.estado.pino >= 1)).map((i) => i.proxy);
    return (this.raio.intersectObjects(alvos, false)[0]?.object.userData.id as Ferramenta) ?? null;
  }
  private zonasAtivas(): Zona[] { return this.estado.tecnica === 'perola' ? ['liquido', 'po', 'pote', 'gaze', 'dente'] : this.mao?.id === 'casulo' ? ['liquido', 'pote', 'dente'] : ['liquido', 'po', 'pote', 'dente']; }
  private acharZona() {
    if (!this.temPonteiro || this.dose) return;
    const w = this.tela.clientWidth, h = this.tela.clientHeight, v = V(); let melhor: Zona | null = null, md = 1;
    for (const z of this.zonasAtivas()) {
      const p = this.zonas[z]; v.copy(p).project(this.cam);
      const dist = this.cam.position.distanceTo(p), px = (h / 2) / Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)) / dist;
      const rw = { liquido: 1.5, po: 1.5, pote: 2.3, gaze: 1.6, dente: 2.6 }[z] * px;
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
      if (this.dose) this.dosar(dt);
      else if (this.demo !== 'nao') this.piloto(dt);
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
    const m = this.mao, z = this.zona; if (!m || !z || this.dose) return;
    this.naZona += dt;
    const arrastando = this.arrasto?.tipo === 'ferramenta' && this.naZona > 0.3;
    if (!(this.pressionado || arrastando) || this.consumido) return;
    if (m.obj.position.distanceTo(this.pontoAlvo(m, z, true)) > 1.1 || (z === 'pote' && this.abertura < 1)) return; // espera a mão chegar e a tampa abrir
    if (m.id === 'monomero' || m.id === 'catalisador') {
      this.gotaEm -= dt; if (this.gotaEm > 0) return;
      this.gotaEm = this.demo !== 'nao' ? 0.62 : 0.85;
      this.agiu = true; if (this.toque) { this.toque = 0; this.pressionado = false; }
      const r = gota(this.estado, m.id, z);
      if (r.estado.catalisador > this.estado.catalisador) { this.girarRosca(m); return; }
      if (r.estado.monomero > this.estado.monomero) this.soltarGota(m, this.fazerGota(m.id));
      this.estado = r.estado; this.sujo = true;
      if (r.erro) this.falhou(r.erro); else if (this.demo !== 'nao' && r.completou) { this.consumido = true; this.demoEspera = 0.7; }
      return;
    }
    if (this.toque) { this.toque -= dt; if (this.toque <= 0) { this.toque = 0; this.pressionado = false; } } else this.agiu = true;
    const r = usar(this.estado, m.id, z, dt); this.estado = r.estado;
    if (r.erro) return this.falhou(r.erro);
    if (r.ativo) {
      if (m.id === 'ar') { som.fundo('ar'); if (Math.random() < 0.7) this.particula(m.obj.position, V((Math.random() - 0.5) * 2, -5, (Math.random() - 0.5) * 2 - 1.5), 0.16, 0.05); }
      else if (m.id === 'colher' && z !== 'pote') { for (let i = 0; i < 4; i++) this.particula(m.obj.position, V((Math.random() - 0.5) * 0.8, -0.6, (Math.random() - 0.5) * 0.8), 0.35, 0.2); }
      else if (m.id === 'casulo') { const v = this.estado.virado; if (v > 0.24 && v < 0.84) { som.fundo('mexer'); const p = this.zonas.liquido.clone().add(BOCA); for (let i = 0; i < 3; i++) this.particula(p, V((Math.random() - 0.5) * 0.7, -1.2, (Math.random() - 0.5) * 0.7), 0.34, 0.13); } }
      else if (m.id === 'pincel' || m.id === 'espatula' || m.id === 'primer') { som.fundo('mexer'); if (z === 'liquido') { this.uLiq.uGiro.value += dt * 5; } }
      else if (m.id === 'sonda' && Math.random() < 0.3) this.particula(m.obj.position, V((Math.random() - 0.5) * 3, 1, Math.random() * 2), 0.8, 0.05);
    }
    if (r.completou) { this.consumido = true; this.pressionado = this.demo === 'nao' && this.pressionado && !this.toque; this.toque = 0; this.sujo = true; if (this.demo !== 'nao') this.demoEspera = 0.35; }
  }

  /* --------------------------------------------------------- movimento */

  /** Onde a ponta da ferramenta deve estar sobre cada zona. */
  private pontoAlvo(it: Item, z: Zona, agindo: boolean): THREE.Vector3 {
    const s = this.estado, p = this.zonas[z].clone(), t = this.tempo, id = it.id;
    if (id === 'casulo' && z !== 'dente') return z === 'liquido' ? p.add(BOCA).sub(BICO.clone().applyQuaternion(this.giroCasulo())) : p.add(V(0, 2.4, 0));
    if (z === 'liquido' || z === 'po') {
      if (id === 'monomero' || id === 'catalisador') return p.add(V(0, 0.95, 0));
      if (id === 'colher') return p.add(V(-0.1, 1.0, 0));
      const fundo = z === 'liquido' ? K.CASULO.fundo + 0.06 : -0.26 + 0.1;
      if (!agindo) return p.add(V(0.1, 0.9, 0));
      if (z === 'po') { return p.add(V(Math.cos(t * 5) * 0.1, fundo, Math.sin(t * 5) * 0.1)); }
      if (id === 'pincel' || id === 'espatula') {
        const mexe = etapa(s) === 'ativar' || etapa(s) === 'misturar'; this.anguloMistura += 0.09;
        const r = mexe ? 0.34 : 0.06; return p.add(V(Math.cos(this.anguloMistura) * r, fundo + 0.05, Math.sin(this.anguloMistura) * r));
      }
      return p.add(V(0, fundo, 0));
    }
    if (z === 'pote') {
      // entra no pó de lado, raspa e sobe cheio
      if (id !== 'colher') return p.add(V(0, 1.1, 0)); if (!agindo || s.colherCheia) return p.add(V(0.25, 0.95, 0));
      return p.add(V(THREE.MathUtils.lerp(0.5, -0.45, s.gesto), 0.12 - 0.22 * Math.sin(Math.PI * Math.min(1, s.gesto * 1.15)), 0.1));
    }
    if (z === 'gaze') return p.add(agindo ? V(Math.sin(t * 9) * 0.45, 0.02, Math.cos(t * 4.5) * 0.12) : V(0, 0.6, 0));

    // dente
    if (s.tecnica === 'perola' && this.molar && this.faixa) {
      const nor = V(), q = V(); let u = 0.5 - 0.44 * Math.cos(t * 1.7), fora = agindo ? 0.18 : 2.0;
      if (id === 'pincel' && etapa(s) === 'perolas') { u = CENTROS[Math.min(PEROLAS - 1, s.perolas)]; fora = agindo ? 0.35 : 1.6; }
      if (!agindo) u = id === 'pincel' && etapa(s) === 'perolas' ? u : 0.45;
      if (id === 'ar') { fora = 3.4; u = 0.5 - 0.3 * Math.cos(t * 1.3); }
      if (id === 'monomero' || id === 'catalisador' || id === 'colher') { u = 0.25; fora = 4; }
      this.faixa.ponto(u, q, nor); q.addScaledVector(nor, fora); return this.molar.localToWorld(q);
    }
    if (this.raiz) {
      const R = K.RAIZ, y = V(); let h = R.topo + 1.6;
      if (agindo) {
        if (id === 'primer') h = THREE.MathUtils.lerp(R.fundoPreparo + 0.5, R.topo - 0.5, 0.5 + 0.5 * Math.cos(t * 1.6));
        else if (id === 'seringa' && s.seringa >= 1) h = THREE.MathUtils.lerp(R.fundoPreparo + 0.35, R.topo - 0.4, Math.max(0, s.canal * 0.9 - 0.04));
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

  /** O casulo gira em torno da borda: o bico fica parado sobre o líquido. */
  private giroCasulo() {
    const v = this.estado.virado, ss = THREE.MathUtils.smoothstep;
    return Q(0, 0, 0.3 + 1.95 * ss(v, 0, 0.42) + (v < 1 ? 0.07 * Math.sin(v * 60) * ss(v, 0.5, 0.62) * (1 - ss(v, 0.86, 0.97)) : 0));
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
          if (this.zona === 'dente' && it.id === 'seringa') q = Q(0.03, 0.12, 0);
          if (it.id === 'casulo' && this.zona === 'liquido') q = this.giroCasulo();
          if (it.id === 'monomero') q = Q(0, 0.5, agindo(it) ? Math.PI : Math.PI - 0.35);
          if (it.id === 'colher' && this.zona !== 'pote' && agindo(it)) q = Q(1.9 * THREE.MathUtils.smoothstep(this.estado.po, 0, 0.35), 0.35, 0.42);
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

  /** A dose só entra na conta quando a gota se solta. */
  private girarRosca(it: Item) {
    const gota = this.fazerGota('catalisador'); gota.scale.setScalar(0.01); it.obj.add(gota);
    // consumido: segurar o botão não emenda uma segunda gota
    this.consumido = true; this.dose = { t: 0, caiu: false, retorno: false, gota, it, depois: null }; som.rosca(9, DOSE.gira);
  }
  private dosar(dt: number) {
    const d = this.dose!, ss = THREE.MathUtils.smoothstep; d.t += dt;
    const ang = this.anguloRosca - 2 * Math.PI * ss(d.t, 0, DOSE.gira) + Math.PI * ss(d.t, DOSE.volta, DOSE.voltou);
    const { embolo, seta } = d.it.obj.userData as { embolo: THREE.Object3D; seta: THREE.Object3D };
    embolo.rotation.y = ang; embolo.position.y = ang * PASSO;
    // visto de cima: horário na ida, anti-horário na volta
    const volta = d.t > (DOSE.cai + DOSE.volta) / 2, ve = volta ? ss(d.t, DOSE.volta - 0.12, DOSE.volta) * (1 - ss(d.t, DOSE.voltou, DOSE.voltou + 0.15)) : ss(d.t, 0, 0.15) * (1 - ss(d.t, DOSE.gira - 0.05, DOSE.gira + 0.1));
    seta.visible = ve > 0.01; seta.rotation.y = ang + (volta ? 2.2 : 0.6); seta.scale.z = volta ? -1 : 1; ((seta.children[0] as THREE.Mesh).material as THREE.Material).opacity = ve;
    if (volta && !d.retorno) { d.retorno = true; som.rosca(5, DOSE.voltou - DOSE.volta + 0.15); }
    if (!d.caiu) {
      const k = Math.max(0.01, ss(d.t, 0.3, DOSE.cai)); d.gota.scale.set(k, k * (1 + 0.25 * k), k); d.gota.position.y = -0.12 * k;
      if (d.t >= DOSE.cai) {
        d.caiu = true; const r = gota(this.estado, 'catalisador', 'liquido'); d.it.obj.remove(d.gota);
        if (r.estado.catalisador > this.estado.catalisador) this.soltarGota(d.it, d.gota); else d.gota.geometry.dispose();
        this.estado = r.estado; this.sujo = true; if (r.erro) { this.consumido = false; this.falhou(r.erro); }
      }
    }
    if (d.t < DOSE.fim) return;
    this.anguloRosca -= Math.PI; this.dose = null; this.demoEspera = 0.2;
    if (d.depois === 'largar') this.largar(); else if (d.depois) this.pegar(d.depois);
  }
  private encerrarDose() {
    const d = this.dose; if (!d) return; this.dose = null; d.it.obj.remove(d.gota); d.it.obj.userData.seta.visible = false;
    this.anguloRosca = (d.it.obj.userData.embolo as THREE.Object3D).rotation.y;
  }

  private fazerGota(id: Ferramenta) {
    return new THREE.Mesh(K.torno([[0, -0.1], [0.075, -0.075, 0.03], [0.1, 0, 0.08], [0.05, 0.12, 0.05], [0, 0.22]], 20), id === 'monomero' ? this.M.gota : new THREE.MeshPhysicalMaterial({ color: '#f1dc9a', roughness: 0.05, clearcoat: 1 }));
  }
  private soltarGota(it: Item, g: THREE.Mesh) {
    g.scale.setScalar(1); g.position.copy(it.obj.position).add(V(0, -0.12, 0)); this.cena.add(g); this.gotas.push({ m: g, v: 0, ate: this.zonas.liquido.y + this.alturaLiquido() });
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
    const bulkPo = caiu(s.virado);
    const alvoN = (s.monomero + s.catalisador - this.gotas.length) * 0.082 + bulkPo * 0.16 - s.seringa * 0.42;
    this.nivel += (Math.max(0, alvoN) - this.nivel) * amortece(7, dt);
    this.liquido.visible = this.nivel > 0.02;
    if (this.liquido.visible) { const y = this.alturaLiquido(), r = K.raioCasulo(y) * 0.99; this.liquido.position.set(this.zonas.liquido.x, this.zonas.liquido.y + y, this.zonas.liquido.z); this.liquido.scale.set(r, 1, r); }
    u.uPo.value += (bulkPo - u.uPo.value) * amortece(6, dt); u.uMis.value = s.mistura; u.uCat.value += ((s.catalisador ? 0.35 + 0.65 * s.ativacao : 0) - u.uCat.value) * amortece(3, dt);

    { const k = s.po * (1 - bulkPo); this.montePo.visible = k > 0.01; const y = -0.82 + 0.24 * k, r = K.raioCasulo(y) * 0.97 / 0.86 * (0.55 + 0.45 * Math.sqrt(k)); this.montePo.scale.set(r, 0.15 + 0.85 * k, r); this.montePo.position.y = y; }
    const mm = bulkPo * (1 - THREE.MathUtils.smoothstep(s.mistura, 0, 0.4)); this.montinho.visible = mm > 0.02 && this.liquido.visible;
    if (this.montinho.visible) { const y = this.alturaLiquido(), r = K.raioCasulo(y) * (0.45 + 0.5 * Math.sqrt(mm)) / 0.86; this.montinho.position.copy(this.zonas.liquido).add(V(0, y - 0.03, 0)); this.montinho.scale.set(r, 0.95 * mm, r); }
    const jorro = THREE.MathUtils.smoothstep(s.virado, 0.24, 0.32) * (1 - THREE.MathUtils.smoothstep(s.virado, 0.76, 0.86)); this.fio.visible = jorro > 0.02;
    if (this.fio.visible) { const alto = BOCA.y - this.alturaLiquido() - 0.1; this.fio.position.copy(this.zonas.liquido).add(BOCA); this.fio.rotation.y = this.tempo * 7; this.fio.scale.set(jorro, alto, jorro); }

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
    const sg = this.itens.get('seringa')?.obj.userData; if (sg) { this.cheia += (s.seringa * (1 - 0.96 * s.canal) - this.cheia) * amortece(10, dt); encherSeringa(sg as Parameters<typeof encherSeringa>[0], this.cheia); }

    // gaze e pote
    if (this.gaze) this.gaze.userData.mancha.material.opacity = Math.min(0.75, Math.max(0, s.perolas - (s.pincel === 'sujo' ? 1 - s.gesto : 0)) * 0.35);
    if (this.pote) {
      const d = this.pote.userData, e0 = etapa(s), abre = this.mao?.id === 'colher' || (e0 === 'po' && this.demo !== 'nao'), t = d.tampa as THREE.Object3D;
      const k = this.abertura = THREE.MathUtils.clamp(this.abertura + (abre ? dt : -dt) * 0.95, 0, 1);
      // desenrosca subindo pelo passo da rosca, depois sai em arco e pousa atrás do pote
      const gira = THREE.MathUtils.smoothstep(k, 0, 0.5), sai = THREE.MathUtils.smoothstep(k, 0.45, 1), base = P.POTE.corpo + 0.03;
      t.rotation.y = gira * Math.PI * 4; t.position.set(2.3 * sai, (base + gira * 0.36) * (1 - sai) + 0.02 * sai + Math.sin(sai * Math.PI) * 1.7, -4.1 * sai);
      const mexido = s.colherCheia || s.po > 0 || (this.zona === 'pote' && s.gesto > 0.55), g = mexido ? d.usado : d.cheio; if (d.po.geometry !== g) d.po.geometry = g;
    }
    const mist = this.itens.get('espatula')?.obj.userData; if (mist) mist.cimento.visible = s.mistura > 0.15;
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
      if (Math.abs(n - this.nivelCanal) > 0.002) { this.nivelCanal = n; this.coluna.nivel(n); this.naTrinca?.nivel(n); }
      const rig = Math.min(1, s.idadeMistura / 80) * 0.25 + s.presa * 0.3; (this.colunaM.material as THREE.MeshPhysicalMaterial).roughness = 0.16 + rig;
      const ex = this.excesso!, k = THREE.MathUtils.smoothstep(s.pino, 0.55, 1) * (1 - s.excesso); ex.visible = k > 0.02; ex.scale.set(0.72 + 0.28 * k, 0.72 + 0.28 * k, Math.max(0.05, k)); (ex.material as THREE.MeshPhysicalMaterial).roughness = 0.16 + s.presa * 0.5;
    }
  }

  /* ------------------------------------------------------------- câmera */

  private alvoCamera(): { p: THREE.Vector3; a: THREE.Vector3; larg: number; dx: number; dy: number } {
    const larga = this.tela.clientWidth >= 900, bulk = this.estado.tecnica === 'bulk';
    // na abertura, o kit ocupa só o espaço livre à direita do texto (430 px mais margens)
    const livre = 0.95 - 460 / Math.max(900, this.tela.clientWidth);
    if (this.vista === 'intro') return larga ? { p: V(-8, 9.5, 27), a: V(0.2, 1.6, 0.6), larg: Math.max(32, 20.5 / livre), dx: Math.max(0.165, 0.48 - livre / 2), dy: -0.02 } : { p: V(-7.6, 13, 25), a: V(-0.3, 1, 1), larg: 22.5, dx: 0, dy: 0.17 };
    const g = guia(this.estado); let v: Vista = 'bancada';
    if (this.mao && g && (this.mao.id === g.ferramenta)) v = g.zona === 'dente' ? 'dente' : 'casulo';
    if (etapa(this.estado) === 'fim' || (etapa(this.estado) === 'excesso' && !this.mao)) v = 'dente';
    if (this.vistaFixa) v = this.vistaFixa;
    // a rosca fica no alto da seringa: enquadra a peça inteira até o fim da dose
    if (this.dose || (v === 'casulo' && this.mao?.id === 'catalisador')) return { p: V(-4.6, 9.4, 14.2), a: V(-6.9, 5.3, 1.5), larg: larga ? 14.5 : 7.4, dx: larga ? 0.1 : 0, dy: larga ? 0 : 0.12 };
    // a seringa é alta: o enquadramento abre para mostrar o êmbolo subindo e descendo
    if (this.mao?.id === 'seringa' && v === 'casulo') return { p: V(-4.4, 11.4, 19.5), a: V(-5.0, 6.4, 1.3), larg: larga ? 23 : 12.6, dx: larga ? 0.1 : 0, dy: larga ? 0 : 0.145 };
    if (this.mao?.id === 'seringa' && v === 'dente') return { p: V(8.4, 10.6, 22.5), a: V(6.9, 7.0, 0.7), larg: larga ? 21 : 11, dx: larga ? 0.08 : 0, dy: larga ? 0.02 : 0.12 };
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
    if (it) { pt = it.proxy.getWorldPosition(V()); pt.y += it.id === 'monomero' ? 3.3 : 0.45; }
    por(this.etq.ferramenta, pt, it ? NOMES[it.id] : '', !!it && it.id === g?.ferramenta);
    // alvo: onde levar, ou contagem de gotas
    let z: Zona | null = this.zona ?? (this.mao && g?.ferramenta === this.mao.id ? g.zona : null); if (!this.mao || etapa(this.estado) === 'fim') z = null;
    let txt = z ? NOME_ZONA[z] : '';
    if (z === 'liquido' && this.estado.monomero && ['monomero', 'catalisador'].includes(this.mao!.id)) { const n = this.mao!.id === 'monomero' ? this.estado.monomero : this.estado.catalisador; if (n) txt = `${n} ${n === 1 ? 'gota' : 'gotas'}`; }
    if (z === 'dente') txt = this.estado.tecnica === 'perola' ? 'Trinca' : w < 700 ? 'Conduto' : 'Conduto com trinca';
    const pz = z ? this.zonas[z].clone().add(z === 'dente' ? (this.estado.tecnica === 'perola' ? V(-1.9, 0.6, 1.2) : V(-1.2, 0, 0.6)) : z === 'po' ? V(0.6, 0, 2.2) : z === 'liquido' && w < 700 ? V(-1.2, -0.7, 3.2) : V(-1.6, 0.05, -0.9)) : null; // no celular, a etiqueta fica na frente do suporte, sem cobrir os casulos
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
