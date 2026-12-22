/**
 * Peças do Super-Bond Universal Starter Kit vendido no Brasil, modeladas a
 * partir das fotos de superbond.com.br. O pote verde é o polímero Radiopaque,
 * vendido avulso; o que vem na caixa é o Clear, rosado.
 *
 * Convenção: a origem de cada ferramenta é a sua ponta útil.
 */
import * as THREE from 'three';
import { malha, monte, rotuloTextura, faixa, torno, tubo, fis, FONTE, type Materiais } from './modelos';
import { bloco, corte, disco, malhaDe, uniao } from './sdf';

type Ponto = [number, number, number?];
const suave = THREE.MathUtils.smoothstep;

/** Torno com estrias verticais entre y0 e y1: topo plano e sulco estreito, como em tampa injetada. */
export function estriado(pontos: Ponto[], y0: number, y1: number, dentes: number, prof: number, mat: THREE.Material) {
  // subdivide a faixa estriada, para o relevo nascer e morrer suavemente
  const p: Ponto[] = [];
  pontos.forEach((a, i) => {
    p.push(a); const b = pontos[i + 1]; if (!b || Math.abs(b[1] - a[1]) < 0.3) return;
    for (const t of [0.04, 0.09, 0.5, 0.91, 0.96]) p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  });
  const g = torno(p, dentes * 5), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), y = q.getY(i), z = q.getZ(i), r = Math.hypot(x, z);
    const m = suave(y, y0, y0 + 0.07) * (1 - suave(y, y1 - 0.07, y1)); if (m <= 0 || r < 0.01) continue;
    const s = suave(0.5 + 0.5 * Math.cos(Math.atan2(z, x) * dentes), 0.45, 0.95), k = 1 - (prof * m * s) / r;
    q.setX(i, x * k); q.setZ(i, z * k);
  }
  g.computeVertexNormals(); costura(g, dentes * 5);
  return malha(g, mat);
}
/** Iguala as normais na emenda do torno, que de outro modo aparece como um risco. */
function costura(g: THREE.BufferGeometry, seg: number) {
  const n = g.attributes.normal, anel = n.count / (seg + 1), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let j = 0; j < anel; j++) { a.fromBufferAttribute(n, j); b.fromBufferAttribute(n, seg * anel + j); a.add(b).normalize(); n.setXYZ(j, a.x, a.y, a.z); n.setXYZ(seg * anel + j, a.x, a.y, a.z); }
}
/** Filete helicoidal de rosca. */
function rosca(r: number, y0: number, passo: number, voltas: number, esp: number, mat: THREE.Material) {
  const pts: [number, number, number][] = [], n = Math.round(voltas * 28);
  for (let i = 0; i <= n; i++) { const a = (i / 28) * Math.PI * 2; pts.push([Math.cos(a) * r, y0 + (a / (Math.PI * 2)) * passo, Math.sin(a) * r]); }
  return tubo(pts, (t) => esp * Math.min(1, Math.min(t, 1 - t) * 14 + 0.05), mat, n * 3, 10);
}

/* --------------------------------------------------------------- frascos */

interface Rotulo { cor: string; fundo?: string; texto?: string; nome: [string, string]; volume: string; nota: string; bloco?: boolean }
const LARG = 1300, ALT = 480;
function rotuloFrasco(o: Rotulo) {
  return rotuloTextura(LARG, ALT, (c) => {
    c.fillStyle = o.fundo ?? '#f7f8f7'; c.fillRect(0, 0, LARG, ALT);
    const x = LARG / 2 - 235, tinta = o.texto ?? '#1b2426';
    if (o.bloco) {
      c.fillStyle = o.cor; c.fillRect(0, 34, LARG, 16); c.fillRect(x - 18, 92, 510, 164);
      c.fillStyle = '#fff'; c.font = `650 74px ${FONTE}`; c.fillText(o.nome[0], x, 164); c.fillText(o.nome[1], x, 236);
    } else {
      c.fillStyle = tinta; c.font = `700 150px ${FONTE}`; c.fillText(o.nome[0], x - 14, 188);
      c.font = `500 74px ${FONTE}`; c.fillText(o.nome[1], x - 10, 266);
    }
    c.fillStyle = tinta; c.font = `600 52px ${FONTE}`; c.textAlign = 'right'; c.fillText(o.volume, x + 480, o.bloco ? 320 : 264); c.textAlign = 'left';
    c.font = `500 34px ${FONTE}`; c.fillText('Super-Bond', x, 318); c.globalAlpha = 0.7; c.font = `450 28px ${FONTE}`; c.fillText(o.nota, x, 366);
    c.fillText('Uso profissional', x, 408);
  });
}

function frasco(M: Materiais, vidro: THREE.Material, tampaM: THREE.Material, rot: Rotulo) {
  const g = new THREE.Group(), R = 1, bico = 0.95, pesc = 0.55, topo = -bico - pesc, base = topo - 2.45;
  g.add(malha(torno([[0, base + 0.09], [R * 0.62, base + 0.09, 0.05], [R * 0.72, base, 0.06], [R, base, 0.17], [R, topo - 0.3, 0.42], [0.74, topo - 0.02, 0.12], [0.7, topo + 0.05, 0.03], [0.7, topo + pesc, 0.06], [0, topo + pesc]], 96), vidro));
  g.add(rosca(0.71, topo + 0.1, 0.17, 2.1, 0.045, vidro));
  // bico conta-gotas
  g.add(malha(torno([[0.56, topo + pesc - 0.06], [0.54, topo + pesc + 0.1, 0.05], [0.24, topo + pesc + 0.2, 0.09], [0.13, -0.05, 0.03], [0.105, 0, 0.02], [0.05, 0], [0.05, -0.2]], 48), M.bico));
  const alt = 1.62, lab = faixa(R + 0.006, alt, rotuloFrasco(rot), (alt * LARG) / ALT / R); lab.position.y = base + 0.24 + alt / 2; g.add(lab);
  const y = topo - 0.02, tampa = new THREE.Group(); tampa.name = 'tampa';
  tampa.add(estriado([[0.8, y], [0.94, y, 0.03], [0.945, y + 0.16, 0.03], [0.915, y + 0.2, 0.02], [0.88, y + 1.3, 0.08], [0.74, y + 1.42, 0.1], [0.56, y + 1.47, 0.12], [0.5, y + 2.14, 0.03], [0.52, y + 2.26, 0.05], [0.43, y + 2.3, 0.03], [0.41, y + 2.25, 0.02], [0, y + 2.25]], y + 0.2, y + 1.26, 34, 0.045, tampaM));
  g.add(tampa); g.userData = { altura: -base, tampa };
  return g;
}
export const criarMonomero = (M: Materiais) => frasco(M, M.ambar, M.azulTampa, { cor: '#3f9fd3', nome: ['Quick', 'Monomer'], volume: '3,5 mL', nota: 'Cimento resinoso adesivo', bloco: true });
export const criarPrimerFrasco = (M: Materiais) => frasco(M, M.marinho, M.azulPrimer, { cor: '#1f63b8', nome: ['Teeth', 'Primer'], volume: '3 mL', nota: 'Condicionador do dente', bloco: true });
export const criarMC = (M: Materiais, l: 'A' | 'B') => frasco(M, M.ambar, l === 'A' ? M.pretoTampa : M.branco, { cor: '#111', fundo: l === 'A' ? '#17191a' : undefined, texto: l === 'A' ? '#f4f4f2' : undefined, nome: [`M&C ${l}`, 'PRIMER'], volume: '2 mL', nota: 'Metal e cerâmica' });

/* ------------------------------------------------------- pote de polímero */

export const POTE = { r: 2, corpo: 1.42, po: 1.86, borda: 2.12 };
export function criarPote(M: Materiais, tipo: 'Radiopaque' | 'Clear' = 'Radiopaque') {
  const g = new THREE.Group(), P = POTE, mat = tipo === 'Clear' ? M.rosado : M.menta, forte = tipo === 'Clear' ? '#e9cfd9' : '#b9dfc6';
  g.add(malha(torno([[0, 0.07], [1.35, 0.07, 0.05], [1.45, 0, 0.04], [1.82, 0, 0.3], [1.93, 0.42, 0.35], [1.94, P.corpo - 0.03, 0.05], [1.7, P.corpo, 0.05], [1.7, P.borda, 0.05], [1.58, P.borda, 0.05], [1.56, P.borda - 0.2, 0.03], [1.56, 0.3, 0.25], [0, 0.24]], 140), mat));
  g.add(rosca(1.715, P.corpo + 0.12, 0.2, 1.9, 0.055, mat));
  // pó: superfície cheia e a mesma superfície com a marca do dosador
  const cheio = monte(1.57, 0.13), usado = monte(1.57, 0.13), q = usado.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), z = q.getZ(i), d = Math.hypot((x - 0.05) / 0.72, (z - 0.1) / 0.42);
    q.setY(i, q.getY(i) - 0.27 * (1 - suave(d, 0.35, 1)) + 0.05 * Math.exp(-(((d - 1.12) / 0.16) ** 2)));
  }
  usado.computeVertexNormals();
  const po = malha(cheio, M.po); po.position.y = P.po - 0.1; g.add(po);

  const tampa = new THREE.Group(), h = 1.62;
  tampa.add(estriado([[1.76, 0.02], [1.97, 0, 0.03], [2, 0.1, 0.04], [1.97, h - 0.2, 0.16], [1.8, h, 0.14], [1.52, h, 0.04], [1.49, h - 0.045, 0.02], [0, h - 0.045]], 0.1, h - 0.02, 104, 0.042, mat));
  const interno = malha(torno([[1.76, 0.02], [1.76, h - 0.3, 0.05], [0, h - 0.28]], 80), mat); tampa.add(interno);
  const tex = rotuloTextura(1024, 1024, (c) => {
    c.fillStyle = '#eef1f0'; c.beginPath(); c.arc(512, 512, 510, 0, 7); c.fill();
    c.textAlign = 'center'; c.fillStyle = '#20292a'; c.font = `700 88px ${FONTE}`; c.fillText('Super-Bond', 512, 236);
    c.font = `450 84px ${FONTE}`; c.fillText('Universal Polymer', 512, 356);
    c.fillStyle = forte; c.fillRect(150, 402, 640, 112); c.fillStyle = '#20292a'; c.font = `500 100px ${FONTE}`; c.letterSpacing = '7px'; c.fillText(tipo, 474, 494); c.letterSpacing = '0px';
    c.font = `650 74px ${FONTE}`; c.fillText(tipo === 'Clear' ? '3g' : '5g', 868, 494);
    c.fillStyle = '#4f5b5b'; c.font = `450 46px ${FONTE}`; c.fillText('Pó de polímero', 512, 650); c.fillText('Feche bem após o uso', 512, 716);
    c.font = `650 48px ${FONTE}`; c.fillText('SUN MEDICAL', 512, 838);
  });
  const lab = malha(new THREE.CircleGeometry(1.36, 96), fis({ map: tex, roughness: 0.42, clearcoat: 0.3, transparent: true }), false);
  lab.rotation.x = -Math.PI / 2; lab.position.y = h - 0.038; tampa.add(lab);
  tampa.position.y = P.corpo + 0.03; g.add(tampa);
  g.userData = { tampa, po, cheio, usado };
  return g;
}

/* --------------------------------------------------------------- dosador */

export const DOSADOR = 7.6;
/** Dosador "Standard": concha 1.0 na origem e concha 2.0 na outra ponta. */
export function criarColher(M: Materiais) {
  const g = new THREE.Group(), L = DOSADOR, r1 = 0.36, r2 = 0.5;
  const arco = (x: number) => -0.1 + 0.16 * Math.sin(Math.PI * THREE.MathUtils.clamp(x / L, 0, 1));
  const f = (x: number, y: number, z: number) => {
    const t = THREE.MathUtils.clamp(x / L, 0, 1), larg = 0.17 + 0.17 * suave(Math.min(t, 1 - t), 0.08, 0.3) + 0.03 * t;
    const barra = bloco(x - L / 2, y - arco(x), z, L / 2 - 0.35, 0.095, larg, 0.07) * 0.9;
    // a barra une-se às conchas com filete, sem invadir a cavidade
    let d = uniao(barra, disco(x, y + r1 * 0.52, z, r1 + 0.11, r1 * 0.52 + 0.02, 0.13), 0.16);
    d = uniao(d, disco(x - L, y + r2 * 0.52, z, r2 + 0.12, r2 * 0.52 + 0.02, 0.14), 0.18);
    d = corte(d, Math.hypot(x, y, z) - r1, 0.07);
    return corte(d, Math.hypot(x - L, y, z) - r2, 0.07);
  };
  g.add(malha(malhaDe(f, [-0.62, -0.72, -0.76], [L + 0.76, 0.26, 0.76], 0.04), M.creme));
  const tex = rotuloTextura(1536, 160, (c) => {
    c.fillStyle = '#23211c'; c.textBaseline = 'middle'; c.textAlign = 'center';
    c.font = `650 84px ${FONTE}`; c.fillText('Standard', 768, 84); c.font = `600 66px ${FONTE}`; c.fillText('1.0', 130, 84); c.fillText('2.0', 1406, 84);
    for (const [x, n] of [[350, '4'], [1186, '8']] as const) { // número de gotas de cada medida
      c.beginPath(); c.moveTo(x, 18); c.bezierCurveTo(x + 14, 48, x + 44, 66, x + 44, 100); c.arc(x, 100, 44, 0, Math.PI); c.bezierCurveTo(x - 44, 66, x - 14, 48, x, 18); c.fill();
      c.fillStyle = '#f1e8cc'; c.font = `700 62px ${FONTE}`; c.fillText(n, x, 102); c.fillStyle = '#23211c';
    }
  });
  const comp = 5, pg = new THREE.PlaneGeometry(comp, (comp * 160) / 1536, 40, 1), p = pg.attributes.position; pg.rotateX(-Math.PI / 2);
  for (let i = 0; i < p.count; i++) p.setY(i, arco(p.getX(i) + L / 2) + 0.108);
  const lt = malha(pg, fis({ map: tex, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }), false); lt.position.x = L / 2; g.add(lt);
  const po = malha(monte(r1 * 0.985, 0.012), M.po); po.position.y = -0.035; po.visible = false; g.add(po);
  g.userData = { po };
  return g;
}

/** Espátula de mistura preta: barra chata e reta, que afina até a ponta arredondada, com o cabo cortado reto. */
export function criarEspatula(M: Materiais) {
  const g = new THREE.Group(), L = 8.2, ponta = 0.125, ombro = L * 0.27, r = 0.045;
  const f = (x: number, y: number, z: number) => {
    // largura: cresce em linha reta até o ombro e quase não muda no cabo
    const t = y / ombro, a = uniao(ponta + (0.27 - ponta) * t, 0.27 - 0.022 * THREE.MathUtils.clamp((y - ombro) / (L - ombro), 0, 1), 0.03);
    const b = 0.07 + 0.055 * suave(y, 0, ombro);
    const p = Math.abs(x) - a + 0.05, q = y - L + 0.05;
    const plano = y < ponta ? Math.hypot(x, y - ponta) - ponta : Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0) - 0.05;
    const m = plano + r, n = Math.abs(z) - b + r;
    return (Math.hypot(Math.max(m, 0), Math.max(n, 0)) + Math.min(Math.max(m, n), 0) - r) * 0.95;
  };
  g.add(malha(malhaDe(f, [-0.38, -0.1, -0.22], [0.38, L + 0.1, 0.22], 0.035), M.pretoFosco));
  const cimento = malha(torno([[0, -0.03], [0.12, 0, 0.05], [0.19, 0.22, 0.12], [0.2, 0.55, 0.12], [0.1, 0.78, 0.1], [0, 0.8]], 32), M.resina.clone()); cimento.scale.z = 0.62; cimento.visible = false; g.add(cimento);
  g.userData = { cimento };
  return g;
}

/* ---------------------------------------------------- pincel e catalisador */

/** Cabo de aço com três trechos recartilhados e ponta descartável roxa (Brush-Dip). */
export function criarPincel(M: Materiais) {
  const g = new THREE.Group();
  const cerdas = malha(torno([[0, -0.01], [0.022, 0.02, 0.012], [0.075, 0.3, 0.12], [0.1, 0.62, 0.05], [0.1, 0.72], [0, 0.72]], 36), M.cerdas); g.add(cerdas);
  g.add(malha(torno([[0, 0.6], [0.108, 0.6, 0.02], [0.135, 0.68, 0.03], [0.15, 1.2, 0.03], [0.12, 1.26, 0.02], [0, 1.26]], 36), M.roxo));
  g.add(tubo([[0, 1.2, 0], [0.01, 1.5, 0], [0.16, 1.98, 0], [0.72, 2.5, 0], [1.25, 2.96, 0], [1.6, 3.38, 0], [2.0, 3.8, 0]], (t) => 0.092 + 0.075 * suave(t, 0.35, 1), M.aco, 110, 28));
  const cabo = new THREE.Group();
  const pf: Ponto[] = [[0, 0], [0.165, 0, 0.03], [0.2, 0.12, 0.04]]; for (let i = 0; i < 3; i++) pf.push([0.2, 0.2 + i * 1.05], [0.17, 0.215 + i * 1.05, 0.01], [0.17, 0.265 + i * 1.05, 0.01], [0.2, 0.28 + i * 1.05]);
  cabo.add(malha(torno([...pf, [0.2, 3.32], [0.17, 3.335, 0.01], [0.17, 3.385, 0.01], [0.195, 3.4], [0.195, 4.9, 0.08], [0, 4.92]], 56), M.aco));
  for (let i = 0; i < 3; i++) { const k = malha(new THREE.CylinderGeometry(0.207, 0.207, 0.95, 56, 1, true), M.recartilha); k.position.y = 0.275 + 0.48 + i * 1.05; cabo.add(k); }
  cabo.position.set(1.95, 3.74, 0); cabo.rotation.z = -0.76; g.add(cabo);
  const perola = malha(new THREE.IcosahedronGeometry(0.2, 5), M.resina.clone()); perola.position.y = 0.05; perola.visible = false; g.add(perola);
  g.userData = { cerdas, perola };
  return g;
}

/** Seringa dosadora do Catalyst V: corpo prateado, anéis e êmbolo de rosca. */
export function criarCatalisador(M: Materiais) {
  const g = new THREE.Group(), anel = (y: number, r: number, h = 0.12) => g.add(malha(torno([[0, y], [r, y, 0.03], [r, y + h, 0.03], [0, y + h]], 48), M.niquel));
  g.add(malha(torno([[0.024, 0], [0.05, 0, 0.01], [0.055, 0.66, 0.02], [0.15, 0.76, 0.04], [0.19, 1.05, 0.04], [0, 1.05]], 36), M.aco));
  anel(1.02, 0.25, 0.1); g.add(malha(torno([[0, 1.1], [0.2, 1.1], [0.2, 1.26], [0, 1.26]], 40), M.aco)); anel(1.24, 0.29, 0.1);
  g.add(malha(torno([[0, 1.32], [0.3, 1.32, 0.03], [0.31, 1.4], [0.31, 4.2, 0.03], [0, 4.22]], 64), M.prata));
  anel(4.2, 0.27); anel(4.4, 0.23, 0.14);
  const tex = rotuloTextura(1300, 420, (c) => {
    c.fillStyle = '#17191b'; c.fillRect(40, 60, 560, 150); c.fillStyle = '#f6f7f7'; c.font = `650 104px ${FONTE}`; c.fillText('Catalyst V', 68, 172);
    c.fillStyle = '#24292b'; c.font = `600 88px ${FONTE}`; c.fillText('0,3 mL', 640, 168); c.fillStyle = '#4c5557'; c.font = `500 78px ${FONTE}`; c.fillText('Super-Bond', 48, 316);
    c.fillStyle = '#24292b'; c.fillRect(640, 292, 600, 7);
  });
  const placa = new THREE.CylinderGeometry(0.3135, 0.3135, 2.5, 48, 1, true, -1.29, 2.58), uv = placa.attributes.uv;
  for (let i = 0; i < uv.count; i++) { const x = uv.getX(i), y = uv.getY(i); uv.setXY(i, y, 1 - x); } // texto ao longo do corpo
  const lab = malha(placa, fis({ map: tex, transparent: true, roughness: 0.4 }), false); lab.position.y = 2.75; g.add(lab);
  const emb = new THREE.Group(), gr = new THREE.CylinderGeometry(0.085, 0.085, 1.75, 28, 190, true), p = gr.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + 0.17 * Math.sin(p.getY(i) * 62 + Math.atan2(p.getZ(i), p.getX(i))); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  gr.computeVertexNormals(); const haste = malha(gr, M.aco); haste.position.y = 5.3; emb.add(haste);
  emb.add(estriado([[0, 6.08], [0.25, 6.08, 0.03], [0.255, 6.12], [0.255, 6.5], [0.25, 6.54, 0.03], [0, 6.54]], 6.1, 6.52, 30, 0.026, M.niquel)); g.add(emb);
  const tampa = estriado([[0, -0.14], [0.22, -0.14, 0.06], [0.27, 0.05, 0.05], [0.29, 1.0, 0.04], [0, 1.02]], 0.02, 0.86, 18, 0.03, M.fume); tampa.name = 'tampa'; g.add(tampa);
  // seta que acompanha o giro da rosca; espelhada em z, indica o retorno
  const seta = new THREE.Group(), cor = new THREE.MeshBasicMaterial({ color: '#a8430f', transparent: true, opacity: 0, side: THREE.DoubleSide, toneMapped: false }), R = 0.5, fimA = Math.PI * 1.35;
  const arco = new THREE.CatmullRomCurve3(Array.from({ length: 28 }, (_, i) => { const a = (i / 27) * fimA; return new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R); }));
  const ponta = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 24), cor), tg = new THREE.Vector3(-Math.sin(fimA), 0, Math.cos(fimA));
  ponta.position.set(Math.cos(fimA) * R, 0, Math.sin(fimA) * R).addScaledVector(tg, 0.1); ponta.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tg);
  seta.add(new THREE.Mesh(new THREE.TubeGeometry(arco, 60, 0.042, 12), cor), ponta); seta.position.y = 6.32; seta.visible = false; g.add(seta);
  g.userData = { embolo: emb, tampa, seta };
  return g;
}

/* ----------------------------------------------------------- porta-casulo */

export function criarSuporte(M: Materiais) {
  const g = new THREE.Group(), T = 1.45;
  const pocos: [number, number][] = [[-2.05, -0.35], [2.05, -0.35], [0, 0.95]];
  const f = (x: number, y: number, z: number) => {
    const abre = 1 + (T - y) * 0.035; // laterais com saída de molde
    let d = bloco(x / abre, y - T / 2 - 0.02, z / abre, 3.72, T / 2 - 0.02, 2.36, 0.2);
    d = uniao(d, bloco(x, y - 0.27, z - 2.52, 3.5, 0.25, 0.42, 0.14), 0.12); // aba frontal
    d = uniao(d, bloco(x, y - 0.4, z - 2.72, 1.5, 0.3, 0.24, 0.16), 0.14); // pega
    for (const [a, b] of pocos) d = corte(d, disco(x - a, y - T + 0.35, z - b, 1.15, 0.98, 0.06), 0.09);
    for (const s of [-1, 1]) d = corte(d, Math.hypot(x - s * 2.05, y - T - 0.2, z - 1.55) - 0.5, 0.07);
    d = corte(d, bloco(x, y - T, z + 1.42, 0.52, 0.07, 0.46, 0.05), 0.04); // plaqueta
    return d;
  };
  g.add(malha(malhaDe(f, [-4.1, -0.06, -2.7], [4.1, 1.56, 3.14], 0.08), M.suporte));
  const fundo = malha(new THREE.PlaneGeometry(6.8, 4), M.preto, false); fundo.rotation.x = -Math.PI / 2; fundo.position.y = 0.12; g.add(fundo);
  g.userData = { topo: T, pocos: pocos.map(([x, z]) => new THREE.Vector3(x, T, z)) };
  return g;
}

/** Fio de pó caindo, de y = 0 a y = -1, com contorno irregular. */
export function criarFioPo() {
  const g = new THREE.CylinderGeometry(0.2, 0.13, 1, 22, 26, true); g.translate(0, -0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    const k = 1 + 0.2 * Math.sin(a * 3 + y * 17) + 0.13 * Math.sin(a * 5 - y * 41);
    p.setXYZ(i, x * k, y, z * k * 0.8);
  }
  g.computeVertexNormals(); return g;
}
