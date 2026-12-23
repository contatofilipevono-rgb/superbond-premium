const PEROLA: [string, string, string][] = [
  ['primer', 'Primer por 20 segundos', 'Limpe, enxágue e seque a superfície. Aplique o Teeth Primer, espere 20 segundos e seque com ar.'],
  ['p-po', 'Pó em um casulo', 'Com o dosador, leve um pouco de polímero do pote para um casulo só dele. Feche a tampa e nunca encoste o pincel no pote.'],
  ['p-dose', 'Líquido em outro casulo', 'Com os frascos na vertical, dose 4 gotas de Quick Monomer e 1 de Catalyst V. Mexa de leve com a espátula de mistura.'],
  ['p-molhar', 'Molhe a superfície', 'Pincele o líquido ativado na área de trabalho. É sobre ela que a pérola vai se espalhar.'],
  ['p-perola', 'Forme a pérola', 'Molhe a ponta no líquido e encoste no pó. Uma pequena esfera se prende à ponta molhada.'],
  ['p-aplicar', 'Aplique e repita', 'Leve a pérola ao dente. Antes de cada nova pérola, limpe a ponta na gaze. Repita até recobrir a área.'],
];
const BULK: [string, string, string][] = [
  ['b-primer', 'Primer por 20 segundos', 'Limpe, enxágue e seque. Aplique o Teeth Primer, espere 20 segundos e seque com ar.'],
  ['b-po', 'Uma medida 1.0 de pó', 'Encha o lado menor do dosador e deixe o polímero em um casulo separado. Assim ele já está pronto quando o líquido for ativado.'],
  ['b-dose', 'Líquido ativado', 'Em outro casulo, dose 4 gotas de Quick Monomer e 1 de Catalyst V. Mexa de leve com a espátula de mistura.'],
  ['b-virar', 'Vire o pó sobre o líquido', 'Vire o casulo do pó sobre o do líquido ativado. É sempre o pó que vai por cima. No cartão do fabricante, a medida sai do dosador direto para o líquido.'],
  ['b-misturar', 'Misture até ficar cremoso', 'Misture logo com a espátula. São cerca de 80 segundos a 23 °C, contados do início da mistura.'],
  ['b-injetar', 'Preencha o conduto', 'Com a seringa de inserção, leve o cimento do fundo para a borda. Na prática, o conduto tem uma trinca na parede, e o cimento entra nela também. A seringa é um recurso desta prática: o cartão do fabricante mostra a aplicação com pincel.'],
  ['b-pino', 'Assente e segure', 'Posicione o pino antes que o cimento gelifique e mantenha sem movimento.'],
  ['b-excesso', 'Remova o excesso borrachoide', 'Retire a sobra antes da polimerização completa, que leva de 7 a 8 minutos.'],
];

/** Itens do Universal Starter Kit e a posição de cada um na foto, em %. */
const KIT: [string, string, number, number][] = [
  ['Catalyst V, 0,3 mL', 'Seringa de rosca. Gire para soltar a gota.', 60.8, 38.8],
  ['Espátula de mistura', 'Preta. Mistura o líquido e o cimento dentro do casulo.', 53.8, 43.5],
  ['Pincel com ponta descartável', 'A ponta roxa forma a pérola.', 46.5, 47.7],
  ['Dosador Standard', 'Lado 1.0 para 4 gotas de monômero, lado 2.0 para 8.', 38.3, 53.4],
  ['Polímero Clear, 3 g', 'Pote com tampa de rosca. O pó fica solto dentro dele.', 64.1, 44.5],
  ['Porta-casulo', 'Apoia até três casulos.', 24.7, 67.6],
  ['Casulos', 'Descartáveis, um para cada mistura.', 43.5, 60.1],
  ['M&C Primer A, 2 mL', 'Para metal e cerâmica, usado com o B.', 52.9, 61.3],
  ['M&C Primer B, 2 mL', 'Para metal e cerâmica, usado com o A.', 59.7, 61.7],
  ['Quick Monomer, 3,5 mL', 'O líquido do cimento.', 66.6, 62],
  ['Teeth Primer, 3 mL', 'Prepara o dente por 20 segundos.', 73.5, 62.4],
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
              <tr><th scope="row">Padrão</th><td>4 gotas</td><td>1 gota</td><td>1 medida pequena (lado 1.0)</td></tr>
              <tr><th scope="row">Dupla</th><td>8 gotas</td><td>2 gotas</td><td>1 medida grande (lado 2.0)</td></tr>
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
        <h2>O que vem na caixa</h2>
        <p className="lide">O Super-Bond Universal Starter Kit vendido no Brasil rende cerca de 28 porções.</p>
        <div className="caixa">
          <div className="caixa-foto">
            <img src="./guia/kit.webp" alt="Caixa do Universal Starter Kit aberta, com os itens numerados da lista" width={1800} height={1080} loading="lazy" />
            {KIT.map(([nome, , x, y], i) => <span key={nome} aria-hidden="true" style={{ left: `${x}%`, top: `${y}%` }}>{i + 1}</span>)}
          </div>
          <ol>{KIT.map(([nome, uso]) => <li key={nome}><strong>{nome}</strong><span>{uso}</span></li>)}</ol>
        </div>
        <p className="lide">O simulador usa o polímero Radiopaque, de 5 g, do pote verde. Ele é vendido avulso, aparece na radiografia e ajuda a mascarar substrato escurecido.</p>
      </section>

      <section>
        <h2>Técnica da pérola</h2>
        <p className="lide">Líquido e pó ficam separados. O pincel leva pequenas porções de cimento até o ponto exato.</p>
        <Passos itens={PEROLA} />
      </section>

      <section>
        <h2>Bulk-Mix</h2>
        <p className="lide">O pó é virado sobre o líquido ativado e os dois se misturam no casulo. Serve para volumes maiores, com o relógio correndo.</p>
        <Passos itens={BULK} />
      </section>

      <section>
        <h2>Fonte</h2>
        <p className="lide">Conteúdo da caixa: <a href="https://www.superbond.com.br/kits/super-bond-universal-starter-kit" target="_blank" rel="noreferrer">Universal Starter Kit</a> e <a href="https://www.superbond.com.br/avulsos/bond-polimero-universal-radiopaco" target="_blank" rel="noreferrer">Polímero Universal Radiopaco</a>, no site brasileiro da marca.</p>
        <p className="lide"><a href="https://marketing.superbond.com.br/SUPER-BOND%20Instru%C3%A7%C3%B5es%20de%20Uso.pdf" target="_blank" rel="noreferrer">Instruções de uso do Super-Bond em português (PDF)</a>. Confira sempre a versão que acompanha o seu lote.</p>
      </section>
    </>
  );
}
