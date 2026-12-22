/**
 * Seringa de inserção: tipo insulina, de 1 mL, com êmbolo laranja. Não vem no kit.
 * A agulha é mais longa que a real para alcançar o fundo do conduto, que está ampliado.
 */
import * as THREE from 'three';
import { estriado } from './kit';
import { fis, FONTE, malha, rotuloTextura, torno, type Materiais } from './modelos';

export const SERINGA = { cilindro: 4, topo: 9.7, curso: 2.5, total: 11.4 };

export function criarSeringa(M: Materiais) {
  const g = new THREE.Group(), { cilindro: B, topo: T } = SERINGA, r = 0.38, ri = 0.325;
  const cristal = fis({ color: '#f4f8f8', roughness: 0.1, transparent: true, opacity: 0.26, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.4, side: THREE.DoubleSide, depthWrite: false });
  const leitoso = fis({ color: '#f1efef', roughness: 0.3, transparent: true, opacity: 0.62, clearcoat: 0.8, depthWrite: false });
  const laranja = fis({ color: '#f0641a', roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  const borracha = fis({ color: '#191b1d', roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.35 });

  // agulha com bisel e canhão translúcido em degraus
  const ag = new THREE.CylinderGeometry(0.036, 0.036, 3.4, 20, 40), p = ag.attributes.position; ag.translate(0, 1.7, 0);
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.001) p.setY(i, (p.getX(i) + 0.036) * 2.2);
  ag.computeVertexNormals(); g.add(malha(ag, M.aco));
  g.add(malha(torno([[0.036, 2.35], [0.075, 2.38, 0.02], [0.1, 2.72, 0.03], [0.15, 2.76, 0.02], [0.17, 3.0, 0.02], [0.2, 3.02, 0.01], [0.215, 3.62, 0.02], [0.27, 3.66, 0.02], [0.27, 3.76, 0.02], [0.17, 3.8, 0.02], [0.17, B, 0.02]], 48), leitoso));
  for (let i = 0; i < 4; i++) { const a = malha(new THREE.BoxGeometry(0.035, 0.55, 0.12), leitoso); a.position.set(Math.cos(i * Math.PI / 2) * 0.21, 3.32, Math.sin(i * Math.PI / 2) * 0.21); a.rotation.y = -i * Math.PI / 2 + Math.PI / 2; g.add(a); }

  // cilindro, com o anel da base e a escala impressa
  g.add(malha(torno([[0.1, B - 0.04], [0.34, B - 0.04, 0.03], [r, B + 0.03, 0.03], [r, T]], 72), cristal));
  const escala = rotuloTextura(1024, 2048, (c) => {
    c.translate(1024, 2048); c.rotate(Math.PI); // como na peça real, os números se leem com a agulha para cima
    c.fillStyle = '#15181a'; const y0 = 60, passo = 17.6;
    for (let i = 0; i <= 100; i++) { const w = i % 10 === 0 ? 128 : i % 5 === 0 ? 74 : 50; c.fillRect(620, y0 + i * passo - 2, w, i % 10 === 0 ? 7 : 4); }
    c.font = `650 118px ${FONTE}`; c.textAlign = 'right'; c.textBaseline = 'middle';
    for (let n = 10; n <= 100; n += 10) c.fillText(String(n), 600, y0 + n * passo + 4);
    c.font = `650 66px ${FONTE}`; c.textAlign = 'center'; c.fillText('UNITS', 520, y0 + 100 * passo + 100);
  });
  const alt = T - B - 0.65, imp = malha(new THREE.CylinderGeometry(r + 0.004, r + 0.004, alt, 72, 1, true, -Math.PI, Math.PI * 2), fis({ map: escala, transparent: true, roughness: 0.5, depthWrite: false }), false);
  imp.position.y = B + 0.12 + alt / 2; imp.renderOrder = 3; g.add(imp);

  // aba sextavada
  const f = new THREE.Shape(([[-1, 0], [-0.62, -0.42], [0.62, -0.42], [1, 0], [0.62, 0.42], [-0.62, 0.42]] as const).map(([x, y]) => new THREE.Vector2(x * 0.92, y)));
  const aba = malha(new THREE.ExtrudeGeometry(f, { depth: 0.1, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 5 }), fis({ color: '#f6eeec', roughness: 0.32, transparent: true, opacity: 0.86, clearcoat: 0.6 }));
  aba.rotation.x = -Math.PI / 2; aba.position.y = T; g.add(aba);

  // cimento aspirado: base em y = 0 para crescer com o êmbolo
  const coluna = new THREE.CylinderGeometry(ri, ri, 1, 48); coluna.translate(0, 0.5, 0);
  const conteudo = malha(coluna, M.resina); conteudo.position.y = B + 0.01; conteudo.visible = false; g.add(conteudo);

  // êmbolo: borracha preta com anéis, haste em cruz e pegador laranja
  const emb = new THREE.Group();
  emb.add(malha(torno([[0, 0], [ri - 0.05, 0, 0.02], [ri, 0.04, 0.02], [ri, 0.13, 0.02], [ri - 0.04, 0.16, 0.01], [ri - 0.04, 0.24, 0.01], [ri, 0.27, 0.02], [ri, 0.52, 0.02], [ri - 0.04, 0.55, 0.01], [ri - 0.04, 0.62, 0.01], [ri, 0.65, 0.02], [ri, 0.76, 0.03], [0, 0.78]], 56), borracha));
  const h = T - B - 0.6; for (const a of [0, Math.PI / 2]) { const b = malha(new THREE.BoxGeometry(0.5, h, 0.07), M.branco); b.position.y = 0.76 + h / 2; b.rotation.y = a + Math.PI / 4; emb.add(b); }
  const y = T - B + 0.17;
  emb.add(estriado([[0, y], [0.3, y, 0.02], [0.31, y + 1.18, 0.03], [0.37, y + 1.22, 0.03], [0.37, y + 1.38, 0.04], [0.3, y + 1.42, 0.03], [0, y + 1.4]], y + 0.03, y + 1.16, 10, 0.022, laranja));
  emb.position.y = B + 0.02; g.add(emb);
  g.userData = { embolo: emb, conteudo };
  return g;
}

/** Posiciona êmbolo e cimento. `n` vai de 0 (vazia) a 1 (cheia). */
export function encherSeringa(d: { embolo: THREE.Object3D; conteudo: THREE.Object3D }, n: number) {
  const h = SERINGA.curso * n; d.embolo.position.y = SERINGA.cilindro + 0.02 + h;
  d.conteudo.visible = h > 0.02; d.conteudo.scale.y = Math.max(0.01, h);
}
