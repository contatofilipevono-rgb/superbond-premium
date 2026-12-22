import { useMemo, useState } from 'react';

const FASES = [
  ['Dentina preparada', 'A superfície limpa e tratada expõe uma rede de fibras de colágeno, com espaços entre elas.'],
  ['O monômero entra', 'O 4-META tem uma parte que se dá bem com água e outra que se dá bem com resina. Isso ajuda o monômero a penetrar entre as fibras.'],
  ['A cadeia cresce', 'O TBB inicia a polimerização e o MMA se encadeia ali mesmo, em volta do colágeno.'],
  ['Camada híbrida', 'Resina e colágeno ficam entrelaçados em uma zona de transição entre o dente e o cimento.'],
] as const;

const aleatorio = (semente: number) => () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };

/** Corte esquemático da interface. Sem escala: mostra a ideia, não uma micrografia. */
function Interface({ fase }: { fase: number }) {
  const d = useMemo(() => {
    const r = aleatorio(77);
    const fibras = Array.from({ length: 46 }, (_, i) => {
      const x = (i / 45) * 840 - 20 + r() * 16, h = 88 + r() * 62, dx = (r() - 0.5) * 70, c = (r() - 0.5) * 60;
      return { d: `M${x} 384 C${x + c} ${384 - h * 0.35} ${x + dx - c} ${384 - h * 0.7} ${x + dx} ${384 - h}`, w: 3.2 + r() * 2.4 };
    });
    const monomeros = Array.from({ length: 150 }, () => {
      const x = 14 + r() * 772, y0 = 34 + r() * 160, fundo = r() < 0.62;
      return { x, y0, x1: x + (r() - 0.5) * 60, y1: fundo ? 246 + r() * 128 : 40 + r() * 190, meta: r() < 0.3, a: r() * 360 };
    });
    const cadeias = Array.from({ length: 17 }, () => {
      const x = r() * 760 - 20, y = 60 + r() * 290; let p = `M${x.toFixed(0)} ${y.toFixed(0)}`, cx = x, cy = y;
      for (let k = 0; k < 6; k++) { const nx = cx + 26 + r() * 30, ny = Math.min(374, Math.max(30, cy + (r() - 0.42) * 74)); p += ` Q${(cx + 14 + r() * 16).toFixed(0)} ${(cy + (r() - 0.5) * 60).toFixed(0)} ${nx.toFixed(0)} ${ny.toFixed(0)}`; cx = nx; cy = ny; }
      return p;
    });
    const tubulos = [118, 318, 532, 716];
    return { fibras, monomeros, cadeias, tubulos };
  }, []);
  const t = { transition: 'transform 1.5s cubic-bezier(.3,.1,.2,1), opacity 1s, stroke-dashoffset 2s ease-out' };
  return (
    <div className="interface">
      <svg viewBox="0 0 800 560" role="img" aria-label={`${FASES[fase][0]}. ${FASES[fase][1]}`}>
        <rect width="800" height="560" fill="#e3f0ee" />
        <rect width="800" height="386" fill="#f1dfae" style={{ ...t, opacity: fase >= 2 ? (fase === 3 ? 0.95 : 0.5) : 0 }} />
        <rect y="238" width="800" height="150" fill="#dda567" style={{ ...t, opacity: fase === 3 ? 0.62 : 0 }} />
        <path d="M0 384 Q100 376 200 384 T400 383 T600 385 T800 382 V560 H0Z" fill="#d9b679" />
        {d.tubulos.map((x) => <path key={x} d={`M${x} 384 l-9 176 h34 l-9 -176z`} fill="#c19a5b" />)}
        <g fill="none" stroke="#b9774f" strokeLinecap="round">{d.fibras.map((f, i) => <path key={i} d={f.d} strokeWidth={f.w} />)}</g>
        <g fill="none" stroke="#8d3a10" strokeWidth="2.6" strokeLinecap="round">
          {d.cadeias.map((p, i) => <path key={i} d={p} pathLength={1} strokeDasharray={1} style={{ ...t, strokeDashoffset: fase >= 2 ? 0 : 1, opacity: fase >= 2 ? 0.8 : 0, transitionDelay: `${i * 40}ms` }} />)}
        </g>
        {d.monomeros.map((m, i) => (
          <g key={i} style={{ ...t, transform: `translate(${fase ? m.x1 : m.x}px, ${fase ? m.y1 : m.y0 - 130}px)`, opacity: fase === 0 ? 0 : fase === 3 ? 0.25 : 1, transitionDelay: `${(i % 20) * 14}ms` }}>
            {m.meta
              ? <g transform={`rotate(${m.a})`}><path d="M0 0h15" stroke="#1f63b8" strokeWidth="3" /><circle r="5.4" fill="#1f63b8" /></g>
              : <circle r="3.8" fill="#3c8f86" />}
          </g>
        ))}
        <g fontSize="19" fontWeight="600" fill="#12211e">
          <text x="24" y="534">Dentina</text>
          {fase === 0 && <text x="24" y="214">Colágeno exposto</text>}
          {fase === 1 && <g><circle cx="540" cy="528" r="5.500" fill="#1f63b8" /><text x="554" y="534">4-META</text><circle cx="652" cy="528" r="4.500" fill="#3c8f86" /><text x="666" y="534">MMA</text></g>}
          {fase === 3 && <><text x="24" y="44">Cimento</text><text x="24" y="270" stroke="#e9bd86" strokeWidth="7" strokeLinejoin="round" paintOrder="stroke">Camada híbrida</text></>}
        </g>
      </svg>
    </div>
  );
}

const PERGUNTAS: { q: string; o: string[]; c: number; e: string }[] = [
  {
    q: 'Você contou 5 gotas de Quick Monomer para 1 de Catalyst V. E agora?',
    o: ['Coloco um pouco mais de pó para compensar', 'Descarto o casulo e doso de novo', 'Sigo assim, a diferença é pequena'],
    c: 1, e: 'A proporção do fabricante é 4 para 1. Descartar custa cinco gotas; seguir custa a previsibilidade da presa.',
  },
  {
    q: 'Na técnica da pérola, onde o pó encontra o líquido?',
    o: ['No casulo do líquido', 'No frasco de polímero', 'Na ponta molhada do pincel'],
    c: 2, e: 'A ponta molhada toca o pó e forma a pérola. Misturar no casulo é Bulk-Mix, outra técnica.',
  },
  {
    q: 'O líquido ativado foi preparado há 7 minutos. Dá para usar?',
    o: ['Sim, se ainda parecer fluido', 'Não, ele perde atividade depois de 5 minutos', 'Sim, com mais uma gota de catalisador'],
    c: 1, e: 'O manual pede o uso em até 5 minutos. A aparência não revela a perda de atividade.',
  },
  {
    q: 'A dentina recebeu hipoclorito. O que os estudos in vitro mostram?',
    o: ['A adesão tende a cair, e um redutor pode recuperá-la', 'A adesão aumenta, porque o canal está limpo', 'Nada muda com resinas 4-META'],
    c: 0, e: 'Morris e colaboradores (2001) viram grande queda com NaOCl a 5% e reversão com ácido ascórbico ou ascorbato de sódio a 10%.',
  },
  {
    q: 'Quando remover o excesso de cimento?',
    o: ['Logo após assentar, ainda fluido', 'No estágio borrachoide', 'Depois da presa completa'],
    c: 1, e: 'Fluido, ele borra e desloca a peça. Rígido, exige instrumento rotatório. O cartão pede a remoção no estágio borrachoide.',
  },
];

function Pergunta({ p }: { p: (typeof PERGUNTAS)[number] }) {
  const [r, setR] = useState<number | null>(null);
  return (
    <fieldset>
      <legend>{p.q}</legend>
      {p.o.map((o, k) => (
        <button key={o} type="button" className="opcao" disabled={r !== null} data-r={r === null ? undefined : k === p.c ? 'certa' : k === r ? 'errada' : undefined} onClick={() => setR(k)}>{o}</button>
      ))}
      <div aria-live="polite">{r !== null && <p className="explica"><strong>{r === p.c ? 'Certo.' : 'Não é essa.'}</strong> {p.e}</p>}</div>
    </fieldset>
  );
}

export default function Quimica() {
  const [fase, setFase] = useState(0);
  return (
    <>
      <header>
        <h1>Resina que entra na dentina</h1>
        <p>A adesão do Super-Bond não depende de encaixe em retenções. O monômero penetra no tecido e endurece lá dentro.</p>
      </header>

      <section>
        <h2>O que acontece na interface</h2>
        <div className="duas">
          <Interface fase={fase} />
          <div className="fases">
            {FASES.map(([t, d], i) => <button key={t} aria-pressed={fase === i} onClick={() => setFase(i)}><strong>{t}</strong><span>{d}</span></button>)}
          </div>
        </div>
        <p className="lide">Desenho esquemático, sem escala. O mecanismo foi descrito por Nakabayashi, Kojima e Masuhara em 1982; o nome camada híbrida aparece nos trabalhos seguintes do grupo.</p>
      </section>

      <section>
        <h2>Três frascos, três funções</h2>
        <div className="componentes">
          <div><h3>Quick Monomer</h3><p>MMA com 4-META. O MMA forma o corpo da resina. O 4-META faz a ponte com o dente.</p></div>
          <div><h3>Catalyst V</h3><p>TBB, um iniciador à base de boro. Dá a partida na reação sem luz. Reage com o ar, por isso a seringa volta fechada.</p></div>
          <div><h3>Polímero</h3><p>Pó de PMMA. Engrossa o líquido, dá corpo ao cimento e, na versão radiopaca, aparece na radiografia.</p></div>
        </div>
      </section>

      <section>
        <h2>Hipoclorito e adesão</h2>
        <div className="prosa">
          <p>O hipoclorito desinfeta o canal, mas deixa a dentina oxidada. Em raízes tratadas com NaOCl a 5%, Morris e colaboradores (2001) mediram grande redução da resistência de união de um cimento 4-META. Ácido ascórbico ou ascorbato de sódio, a 10%, reverteram a perda.</p>
          <p>Com tiossulfato de sódio, Corrêa e colaboradores (2016) recuperaram a adesão em dentina bovina usando a solução a 5% por 10 minutos. O adesivo testado foi outro, não o Super-Bond.</p>
          <p>São ensaios de laboratório. Eles orientam a decisão, mas não definem sozinhos um protocolo clínico.</p>
        </div>
        <div className="alerta">
          <h3>Nunca junte ácido e hipoclorito</h3>
          <p>A mistura libera gás cloro, que é tóxico. Aspire e enxágue bem o canal antes de qualquer solução ácida.</p>
        </div>
      </section>

      <section>
        <h2>Teste rápido</h2>
        <div className="perguntas">{PERGUNTAS.map((p) => <Pergunta key={p.q} p={p} />)}</div>
      </section>
    </>
  );
}
