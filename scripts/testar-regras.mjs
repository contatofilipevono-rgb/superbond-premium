import assert from 'node:assert/strict';
import {
  inicial, usar, gota, passar, guia, etapa, trocarCasulo, ETAPAS, PEROLAS, TRABALHO_S, LIQUIDO_S, JANELA,
} from '../src/sim/regras.ts';

const DT = 1 / 30;

/** Executa sempre o gesto sugerido pelo guia, como faz a demonstração. */
function seguirGuia(tecnica, ate = 'fim', limite = 400) {
  let s = inicial(tecnica);
  const vistas = [];
  for (let t = 0; t < limite; t += DT) {
    const e = etapa(s);
    if (vistas.at(-1) !== e) vistas.push(e);
    if (e === ate) return { s, vistas, t };
    const g = guia(s);
    s = passar(s, DT).estado;
    if (e === 'excesso' && s.presa < JANELA[0]) continue;
    s = usar(s, g.ferramenta, g.zona, DT).estado;
  }
  throw new Error(`não chegou em ${ate}`);
}

for (const tecnica of ['perola', 'bulk']) {
  const { s, vistas } = seguirGuia(tecnica);
  assert.deepEqual(vistas, [...ETAPAS[tecnica], 'fim'], 'etapas na ordem declarada');
  assert.deepEqual(s.erros, [], 'o caminho do guia não comete erros');
  assert.equal(s.monomero, 4);
  assert.equal(s.catalisador, 1);
}
assert.equal(seguirGuia('perola').s.perolas, PEROLAS);
assert.ok(seguirGuia('bulk').s.trabalhoUsado < TRABALHO_S);

// dosagem
let s = seguirGuia('bulk', 'catalisador').s;
let r = gota(s, 'monomero', 'liquido');
assert.equal(r.estado.perdido, 'proporcao', 'quinta gota estraga a dose');
assert.equal(etapa(trocarCasulo(r.estado)), 'monomero');
assert.equal(trocarCasulo(r.estado).primer, 20, 'trocar o casulo preserva o preparo do dente');
s = seguirGuia('bulk', 'monomero').s;
r = gota(s, 'catalisador', 'liquido');
assert.ok(r.erro); assert.equal(r.estado.catalisador, 0);
r = gota(inicial('bulk'), 'monomero', 'liquido');
assert.ok(r.erro); assert.equal(r.estado.monomero, 0, 'não dosa antes do primer');

// pérola
s = seguirGuia('perola', 'perolas').s;
assert.equal(s.pincel, 'limpo');
assert.match(usar(s, 'pincel', 'po', DT).erro, /seca/);
assert.match(usar(s, 'pincel', 'dente', DT).erro, /pérola/);
assert.match(usar({ ...s, pincel: 'sujo' }, 'pincel', 'liquido', DT).erro, /gaze/);
assert.equal(passar({ ...s, idadeLiquido: LIQUIDO_S }, 1).estado.perdido, 'velho');
assert.equal(trocarCasulo({ ...s, perdido: 'velho', perolas: 2 }).perolas, 2, 'pérolas aplicadas permanecem');

// bulk
s = seguirGuia('bulk', 'injetar').s;
assert.match(usar(s, 'centrix', 'dente', DT).erro, /vazia/);
assert.match(usar(s, 'pino', 'dente', DT).erro, /conduto/);
r = passar({ ...s, idadeMistura: TRABALHO_S }, 1);
assert.equal(r.estado.perdido, 'gel');
assert.ok(usar(r.estado, 'centrix', 'liquido', DT).erro);
s = seguirGuia('bulk', 'excesso').s;
assert.match(usar(s, 'sonda', 'dente', DT).erro, /fluido/);
assert.equal(usar({ ...s, presa: 0.95 }, 'sonda', 'dente', DT).estado.erros.length, 1, 'remoção tardia conta');

// aplicador e ar
assert.match(usar({ ...inicial('bulk'), primer: 8 }, 'ar', 'dente', DT).erro, /20 segundos/);

console.log('OK: sequência das duas técnicas, proporção, prazos, pérola, injeção e excesso.');
