import { useEffect, useRef, useState } from 'react';
import { Bancada, FERRAMENTAS, NOMES, type Instantaneo } from '../sim/cena';
import { som } from '../sim/som';
import {
  ETAPAS, LIQUIDO_S, PERDIDO, PRESA_S, PRIMER_S, TITULOS, TRABALHO_S,
  etapa, inicial, instrucao, progresso, type Estado, type Tecnica,
} from '../sim/regras';

const NOME: Record<Tecnica, string> = { perola: 'Técnica da pérola', bulk: 'Bulk-Mix' };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** O relógio que importa agora, com o rótulo do que ele mede. */
function relogio(s: Estado): { rotulo: string; valor: string; urgente?: boolean } | null {
  const e = etapa(s);
  if (e === 'fim' || s.perdido) return null;
  if (e === 'primer' && s.primer > 0) return { rotulo: `Primer, de ${PRIMER_S} s`, valor: `${Math.floor(s.primer)} s` };
  if (e === 'excesso') return { rotulo: 'Presa, tempo acelerado', valor: mmss(s.presa * PRESA_S) };
  if (s.idadeMistura > 0) { const r = Math.max(0, TRABALHO_S - s.idadeMistura); return { rotulo: 'Tempo de trabalho', valor: `${Math.ceil(r)} s`, urgente: r < 25 }; }
  if (s.idadeLiquido > 0) { const r = LIQUIDO_S - s.idadeLiquido; return { rotulo: 'Validade do líquido ativado', valor: mmss(r), urgente: r < 45 }; }
  return null;
}

function Ficha({ s, novo, outra }: { s: Estado; novo: () => void; outra: () => void }) {
  const linhas: [string, string][] = [
    ['Primer', `${Math.round(s.primer)} s e secagem`],
    ['Proporção', `${s.monomero} de monômero para ${s.catalisador} de Catalyst\u00a0V`],
    s.tecnica === 'perola'
      ? ['Pérolas aplicadas', String(s.perolas)]
      : ['Assentamento', `${Math.round(s.trabalhoUsado)} s após o início da mistura`],
    ['Casulos descartados', String(s.trocas)],
  ];
  const limpo = s.erros.length === 0;
  return (
    <section className="ficha" aria-labelledby="ficha-t">
      <h2 id="ficha-t">{limpo ? 'Sequência perfeita.' : 'Prática concluída.'}</h2>
      <dl>{linhas.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
      {!limpo && (
        <>
          <h3>Para rever</h3>
          <ul>{[...new Set(s.erros)].map((e) => <li key={e}>{e}</li>)}</ul>
        </>
      )}
      <div className="acoes">
        <button className="botao cheio" onClick={outra}>{s.tecnica === 'perola' ? 'Praticar Bulk-Mix' : 'Praticar a pérola'}</button>
        <button className="botao" onClick={novo}>Repetir</button>
      </div>
    </section>
  );
}

export default function Simulador() {
  const tela = useRef<HTMLCanvasElement>(null), eF = useRef<HTMLDivElement>(null), eA = useRef<HTMLDivElement>(null);
  const b = useRef<Bancada | null>(null);
  const [fase, setFase] = useState<'intro' | 'pratica'>('intro');
  const [pronto, setPronto] = useState<'nao' | 'sim' | 'falhou'>('nao');
  const [i, setI] = useState<Instantaneo>({ estado: inicial('perola'), mao: null, demo: 'nao', erro: null });
  const [erroVisivel, setErroVisivel] = useState(false);
  const [audio, setAudio] = useState(true);

  useEffect(() => {
    let vivo = true;
    let cena: Bancada | null = null;
    (async () => {
      try {
        await document.fonts.load('700 60px "Host Grotesk Variable"');
        if (!vivo || !tela.current) return;
        cena = new Bancada(tela.current, { ferramenta: eF.current!, alvo: eA.current! }, setI);
        b.current = cena;
        if (import.meta.env.DEV) (window as unknown as { bancada: Bancada }).bancada = cena;
        await cena.carregar(import.meta.env.BASE_URL);
        if (vivo) setPronto('sim');
      } catch (e) { console.error(e); if (vivo) setPronto('falhou'); }
    })();
    return () => { vivo = false; cena?.destruir(); };
  }, []);

  const erroId = i.erro?.id;
  useEffect(() => {
    if (!erroId) return setErroVisivel(false);
    setErroVisivel(true);
    const t = setTimeout(() => setErroVisivel(false), 6500);
    return () => clearTimeout(t);
  }, [erroId]);

  useEffect(() => {
    if (fase !== 'pratica') return;
    const tec = i.estado.tecnica;
    const emControle = (e: KeyboardEvent) => (e.target as HTMLElement).closest('button, a, input');
    const baixo = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const n = e.key === '0' ? 10 : Number(e.key);
      if (n >= 1 && n <= FERRAMENTAS[tec].length) return b.current?.pegar(FERRAMENTAS[tec][n - 1]);
      if (e.key === 'Escape') return b.current?.largar();
      if (e.code === 'Space' && !emControle(e)) { e.preventDefault(); if (!e.repeat) b.current?.teclaAcao(true); }
      if (e.key === 'ArrowLeft') b.current?.girar(-0.12, 1);
      if (e.key === 'ArrowRight') b.current?.girar(0.12, 1);
    };
    const cima = (e: KeyboardEvent) => { if (e.code === 'Space') b.current?.teclaAcao(false); };
    addEventListener('keydown', baixo); addEventListener('keyup', cima);
    return () => { removeEventListener('keydown', baixo); removeEventListener('keyup', cima); };
  }, [fase, i.estado.tecnica]);

  const iniciar = (t: Tecnica) => { b.current?.comecar(t); setErroVisivel(false); setFase('pratica'); };
  const s = i.estado, e = etapa(s), lista = ETAPAS[s.tecnica], n = lista.indexOf(e), r = relogio(s), fim = e === 'fim';

  return (
    <main className="simulador" data-fase={fase} data-fim={fase === 'pratica' && fim ? '1' : '0'}>
      <div className="palco">
        <canvas ref={tela} aria-label="Bancada tridimensional com o kit Super-Bond" data-pronto={pronto} />
        <div className="etiqueta" ref={eF} data-ver="0"><span /></div>
        <div className="etiqueta alvo" ref={eA} data-ver="0"><span /></div>
      </div>

      {pronto === 'falhou' && (
        <div className="aviso-gl" role="alert">
          <p>A cena 3D não abriu neste navegador. Ative a aceleração de hardware ou use o <a href="./guia.html">guia de bancada</a>, que tem as mesmas etapas em imagens.</p>
        </div>
      )}

      {fase === 'intro' ? (
        <section className="abertura">
          <h1>Erre aqui, não no dente.</h1>
          <p>Um kit de Super-Bond em 3D para treinar a dose, a ordem e o tempo. Escolha a técnica e pegue o primeiro frasco.</p>
          <div className="escolhas">
            <button onClick={() => iniciar('perola')} disabled={pronto !== 'sim'}>
              <strong>Técnica da pérola</strong><span>Pincel, líquido e pó separados, sobre uma trinca</span>
            </button>
            <button onClick={() => iniciar('bulk')} disabled={pronto !== 'sim'}>
              <strong>Bulk-Mix</strong><span>Mistura no casulo, para um conduto com trinca e pino</span>
            </button>
          </div>
          <p className="nota" aria-live="polite">{pronto === 'nao' ? 'Montando a bancada…' : 'Cada prática leva de 2 a 4 minutos.'}</p>
        </section>
      ) : (
        <>
          <div className="barra">
            {r && <div className="relogio" data-urgente={r.urgente ? '1' : '0'}><span>{r.rotulo}</span><strong>{r.valor}</strong></div>}
            <div className="ferramentas-barra">
              <button onClick={() => { b.current?.intro(); setFase('intro'); }}>Trocar técnica</button>
              <button onClick={() => iniciar(s.tecnica)}>Recomeçar</button>
              <button onClick={() => setAudio(som.alternar())} aria-pressed={audio}>{audio ? 'Som ligado' : 'Som desligado'}</button>
            </div>
          </div>

          {fim ? <Ficha s={s} novo={() => iniciar(s.tecnica)} outra={() => iniciar(s.tecnica === 'perola' ? 'bulk' : 'perola')} /> : (
            <section className="etapa" aria-label={NOME[s.tecnica]}>
              <div className="trilho" role="progressbar" aria-label="Etapas" aria-valuemin={0} aria-valuemax={lista.length} aria-valuenow={n}>
                {lista.map((x, k) => <i key={x} title={TITULOS[x]}><b style={{ transform: `scaleX(${k < n ? 1 : k === n ? progresso(s) : 0})` }} /></i>)}
              </div>
              <p className="conta">{NOME[s.tecnica]}, etapa {n + 1} de {lista.length}</p>
              <h2>{s.perdido ? PERDIDO[s.perdido] : TITULOS[e]}</h2>
              <p className="instrucao" aria-live="polite">{instrucao(s)}</p>
              <p className="dica" hidden={!!s.perdido}>{i.demo !== 'nao' ? 'Demonstração em andamento.' : i.mao ? 'Mantenha pressionado sobre o alvo. Toque fora para soltar.' : 'Toque em um instrumento para pegar. Arraste o fundo para girar.'}</p>
              {erroVisivel && i.erro && !s.perdido && <p className="erro" role="alert">{i.erro.texto}</p>}
              <div className="acoes">
                {s.perdido
                  ? <button className="botao cheio" onClick={() => b.current?.trocar()}>Trocar o casulo</button>
                  : i.demo !== 'nao'
                    ? <button className="botao cheio" onClick={() => b.current?.demonstrar('nao')}>Assumir o controle</button>
                    : <>
                        <button className="botao" onClick={() => b.current?.demonstrar('etapa')}>Mostrar esta etapa</button>
                        <button className="botao" onClick={() => b.current?.demonstrar('tudo')}>Assistir tudo</button>
                      </>}
              </div>
              <div className="dock" role="group" aria-label="Ferramentas">
                {FERRAMENTAS[s.tecnica].map((f) => (
                  <button key={f} aria-pressed={i.mao === f} disabled={i.demo !== 'nao'} onClick={() => (i.mao === f ? b.current?.largar() : b.current?.pegar(f))}>{NOMES[f]}</button>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
