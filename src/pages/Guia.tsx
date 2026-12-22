const PEROLA: [string, string, string][] = [
  ['primer', 'Primer por 20 segundos', 'Limpe, enxágue e seque a superfície. Aplique o Teeth Primer, espere 20 segundos e seque com ar.'],
  ['p-po', 'Pó em um casulo', 'Dispense um pouco de polímero em um casulo só dele. Nunca encoste o pincel no frasco de estoque.'],
  ['p-dose', 'Líquido em outro casulo', 'Com os frascos na vertical, dose 4 gotas de Quick Monomer e 1 de Catalyst V. Mexa de leve.'],
  ['p-molhar', 'Molhe a superfície', 'Pincele o líquido ativado na área de trabalho. É sobre ela que a pérola vai se espalhar.'],
  ['p-perola', 'Forme a pérola', 'Molhe a ponta no líquido e encoste no pó. Uma pequena esfera se prende à ponta molhada.'],
  ['p-aplicar', 'Aplique e repita', 'Leve a pérola ao dente. Antes de cada nova pérola, limpe a ponta na gaze. Repita até recobrir a área.'],
];
const BULK: [string, string, string][] = [
  ['b-primer', 'Primer por 20 segundos', 'Limpe, enxágue e seque. Aplique o Teeth Primer, espere 20 segundos e seque com ar.'],
  ['b-dose', 'Líquido ativado', 'Dose 4 gotas de Quick Monomer e 1 de Catalyst V no mesmo casulo. Mexa de leve.'],
  ['b-po', 'Uma colher pequena de pó', 'Some o polímero ao líquido ativado. A partir da mistura, conte cerca de 80 segundos a 23 °C.'],
  ['b-injetar', 'Preencha o conduto', 'Leve o cimento do fundo para a borda. A seringa é um recurso desta prática: o cartão do fabricante mostra a aplicação com pincel.'],
  ['b-pino', 'Assente e segure', 'Posicione o pino antes que o cimento gelifique e mantenha sem movimento.'],
  ['b-excesso', 'Remova o excesso borrachoide', 'Retire a sobra antes da polimerização completa, que leva de 7 a 8 minutos.'],
];

function Passos({ itens }: { itens: [string, string, string][] }) {
  return (
    <ol className="passos">
      {itens.map(([foto, t, d]) => (
        <li key={foto}>
          <img src={`./guia/${foto}.webp`} alt="" width={960} height={720} loading="lazy" />
          <h3>{t}</h3>
          <p>{d}</p>
        </li>
      ))}
    </ol>
  );
}

export default function Guia() {
  return (
    <>
      <header>
        <h1>Guia de bancada</h1>
        <p>As doses, os tempos e a ordem das duas técnicas, para consultar ao lado do kit. Os valores vêm do cartão de uso da Sun Medical.</p>
      </header>

      <section>
        <div className="linha-titulo">
          <h2>Dose e tempo</h2>
          <button className="botao" onClick={() => print()}>Imprimir o guia</button>
        </div>
        <div className="doses">
          <table>
            <thead><tr><th scope="col">Dose</th><th scope="col">Quick Monomer</th><th scope="col">Catalyst V</th><th scope="col">Polímero no Bulk-Mix</th></tr></thead>
            <tbody>
              <tr><th scope="row">Padrão</th><td>4 gotas</td><td>1 gota</td><td>1 colher pequena</td></tr>
              <tr><th scope="row">Dupla</th><td>8 gotas</td><td>2 gotas</td><td>1 colher grande</td></tr>
            </tbody>
          </table>
        </div>
        <div className="tempos">
          <div><strong>20 s</strong><span>de Teeth Primer antes de secar</span></div>
          <div><strong>5 min</strong><span>de validade do líquido ativado</span></div>
          <div><strong>80 s</strong><span>de trabalho no Bulk-Mix, a 23 °C</span></div>
          <div><strong>7 a 8 min</strong><span>até a polimerização</span></div>
        </div>
        <p className="lide" style={{ marginTop: 30 }}>O calor encurta o tempo de trabalho. O manual recomenda trabalhar abaixo de 25 °C e, acima disso, usar a placa de cerâmica resfriada.</p>
      </section>

      <section>
        <h2>Técnica da pérola</h2>
        <p className="lide">Líquido e pó ficam separados. O pincel leva pequenas porções de cimento até o ponto exato.</p>
        <Passos itens={PEROLA} />
      </section>

      <section>
        <h2>Bulk-Mix</h2>
        <p className="lide">Líquido e pó se misturam no casulo. Serve para volumes maiores, com o relógio correndo.</p>
        <Passos itens={BULK} />
      </section>

      <section>
        <h2>Fonte</h2>
        <p className="lide"><a href="https://marketing.superbond.com.br/SUPER-BOND%20Instru%C3%A7%C3%B5es%20de%20Uso.pdf" target="_blank" rel="noreferrer">Instruções de uso do Super-Bond em português (PDF)</a>. Confira sempre a versão que acompanha o seu lote.</p>
      </section>
    </>
  );
}
