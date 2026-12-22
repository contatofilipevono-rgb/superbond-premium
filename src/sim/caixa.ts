/**
 * Caixa do Super-Bond Universal Starter Kit aberta, com cada item no seu nicho.
 * Só gera a imagem public/guia/kit.webp (ver README); não entra no site publicado.
 */
import * as THREE from 'three';
import { criarCasulo, contato, fis, FONTE, malha, rotuloTextura, type Materiais } from './modelos';
import { criarCatalisador, criarColher, criarMC, criarMonomero, criarEspatula, criarPincel, criarPote, criarPrimerFrasco, criarSuporte } from './kit';

const PISO = 0.25, PAINEL = 1.35, W = 20.4, D = 15.2;

function retangulo(alvo: THREE.Path, x: number, y: number, a: number, b: number, r: number, horario = false) {
  const p: [number, number][] = [[x - a, y - b], [x + a, y - b], [x + a, y + b], [x - a, y + b]]; if (horario) p.reverse();
  for (let i = 0; i < 4; i++) {
    const c = p[i], n = p[(i + 1) % 4], q = p[(i + 3) % 4], u = (m: [number, number]) => { const l = Math.hypot(m[0] - c[0], m[1] - c[1]); return [c[0] + ((m[0] - c[0]) / l) * r, c[1] + ((m[1] - c[1]) / l) * r] as const; };
    const e = u(q), s = u(n); if (i) alvo.lineTo(...e); else alvo.moveTo(...e); alvo.quadraticCurveTo(c[0], c[1], ...s);
  }
  alvo.closePath();
}

export function montarCaixa(M: Materiais) {
  const g = new THREE.Group(), cartao = fis({ color: '#fbfbfa', roughness: 0.55 }), berco = fis({ color: '#f1f4f7', roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.3 }), rosa = fis({ color: '#e287a8', roughness: 0.45 });

  // bandeja: moldura de cartão e berço termoformado com nichos
  const mold = new THREE.Shape(); retangulo(mold, 0, 0, W / 2 + 0.5, D / 2 + 0.5, 0.12); const vao = new THREE.Path(); retangulo(vao, 0, 0, W / 2, D / 2, 0.1, true); mold.holes.push(vao);
  const mm = malha(new THREE.ExtrudeGeometry(mold, { depth: 2.5, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }), cartao); mm.rotation.x = -Math.PI / 2; g.add(mm);
  const piso = malha(new THREE.PlaneGeometry(W, D), berco); piso.rotation.x = -Math.PI / 2; piso.position.y = PISO; g.add(piso);
  const pn = new THREE.Shape(); retangulo(pn, 0, 0, W / 2 - 0.05, D / 2 - 0.05, 0.3);
  // nichos: x, z, meia largura, meia profundidade, raio
  const nichos: [number, number, number, number, number][] = [[-2.2, -6.2, 6.6, 0.62, 0.5], [-2.2, -4.55, 6.6, 0.6, 0.5], [-3, -3.0, 5.9, 0.62, 0.5], [-3.4, -1.45, 5.6, 0.68, 0.5], [7.2, -2.7, 2.35, 2.35, 2.2], [-6.9, 3.6, 2.95, 3.85, 0.5], [-2.4, 3.6, 1.5, 3.6, 0.7], [4.75, 4.45, 5.15, 2.75, 0.5]];
  for (const [x, z, a, b, r] of nichos) { const h = new THREE.Path(); retangulo(h, x, -z, a, b, r, true); pn.holes.push(h); }
  const pm = malha(new THREE.ExtrudeGeometry(pn, { depth: PAINEL - PISO - 0.12, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 6, curveSegments: 20 }), berco); pm.rotation.x = -Math.PI / 2; pm.position.y = PISO; g.add(pm);

  const pontos: Record<string, THREE.Vector3> = {};
  const por = (nome: string, o: THREE.Object3D, x: number, y: number, z: number, e = 1) => { o.position.set(x, y, z); o.scale.setScalar(e); g.add(o); if (nome) pontos[nome] = new THREE.Vector3(x, y, z); };
  /** deita ao longo de x, com a ponta para a esquerda */
  const deitar = (o: THREE.Object3D, giro = 0) => { const e = new THREE.Group(), m = new THREE.Group(); m.add(o); m.rotation.y = giro; e.add(m); e.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); return e; };
  // o cabo do pincel fica reto no nicho, com a ponta curvada para cima
  const pincel = criarPincel(M); pincel.rotation.z = 0.76; pincel.position.x = 1.16;
  por('catalisador', deitar(criarCatalisador(M), 0.75), -8.2, 1.15, -6.2, 1.72);
  por('espatula', deitar(criarEspatula(M)), -8.5, 0.95, -4.55, 1.45);
  por('pincel', deitar(pincel, -Math.PI / 2), -8.6, 1.15, -3.0, 1.12);
  por('dosador', criarColher(M), -8.2, 1.35, -1.45, 1.22);
  const pote = criarPote(M, 'Clear'); pote.rotation.y = -0.12; por('polimero', pote, 7.2, PISO, -2.7);
  const sup = criarSuporte(M); sup.rotation.y = Math.PI / 2; por('suporte', sup, -7.1, PISO, 3.6, 0.96);
  const pilha = new THREE.Group(); for (let i = 0; i < 19; i++) { const c = criarCasulo(M); c.position.y = i * 0.27; pilha.add(c); }
  pilha.rotation.x = -Math.PI / 2; por('casulos', pilha, -2.4, 1.35, 5.9, 0.98);
  const frascos = [['mca', criarMC(M, 'A')], ['mcb', criarMC(M, 'B')], ['monomero', criarMonomero(M)], ['primer', criarPrimerFrasco(M)]] as const;
  frascos.forEach(([n, f], i) => { f.rotation.x = -Math.PI / 2; const x = 1.02 + i * 2.48; por(n, f, x, 1.3, 7 - (f.userData.altura as number)); pontos[n].z += 2.4; });

  // tampa da caixa, em pé atrás
  const cx = new THREE.Group(), cw = W + 1.4, ch = D + 1.3, cd = 2.6;
  cx.add(malha(new THREE.BoxGeometry(cw, ch, cd), rosa));
  const face = rotuloTextura(1860, 1400, (c) => {
    c.fillStyle = '#f6f5f6'; c.fillRect(0, 0, 1860, 1400);
    c.strokeStyle = '#d9c9a6'; c.lineWidth = 4;
    for (const [x, y, r] of [[1330, 260, 130], [1530, 170, 110], [1660, 370, 120], [1440, 470, 78], [1740, 120, 90], [1620, 640, 46], [1790, 520, 70]]) { c.beginPath(); for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.2; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.stroke(); }
    c.fillStyle = '#e07a9f'; c.font = `italic 600 86px ${FONTE}`; c.fillText('Super-Bond', 96, 190);
    c.fillStyle = '#25282b'; c.font = `350 150px ${FONTE}`; c.fillText('Super-Bond', 90, 730);
    c.fillStyle = '#ec9db8'; c.fillRect(0, 780, 1860, 46); c.fillStyle = '#c9a25a'; c.fillRect(0, 826, 1860, 8);
    c.fillStyle = '#e587a7'; c.font = `350 126px ${FONTE}`; c.fillText('Universal Starter Kit', 90, 972);
    c.fillStyle = '#25282b'; c.font = `600 56px ${FONTE}`; c.fillText('SUN MEDICAL', 96, 1290);
  });
  const fr = malha(new THREE.PlaneGeometry(cw - 0.14, ch - 0.14), fis({ map: face, roughness: 0.4, clearcoat: 0.25 }), false); fr.position.z = cd / 2 + 0.01; cx.add(fr);
  cx.position.set(-5.5, ch / 2 - 0.3, -12.4); cx.rotation.x = -0.13; g.add(cx); pontos.caixa = new THREE.Vector3(-8, 6, -11);

  for (const [x, z, w, d, f] of [[0, 0, W + 6, D + 6, 0.5], [-5.5, -11.6, cw + 4, 7, 0.5]]) { const s = contato(w, d, f, false); s.position.set(x, 0.006, z); g.add(s); }
  g.userData = { pontos };
  return g;
}
