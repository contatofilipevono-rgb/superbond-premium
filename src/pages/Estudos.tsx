import { useState } from 'react';

type Tema = 'Fratura radicular' | 'Mecanismo' | 'Hipoclorito' | 'Pinos e trincas';
interface Estudo { ano: number; titulo: string; autores: string; revista: string; pmid: string; tema: Tema; achado: string; limite: string }

/** Títulos, autores e PMIDs conferidos no PubMed em 22/12/2026. Resumos redigidos a partir dos abstracts. */
const ESTUDOS: Estudo[] = [
  { ano: 2025, tema: 'Fratura radicular', pmid: '41207684', autores: 'Masaka K', revista: 'Dent Mater J 44(6):681-696', titulo: 'Fractured root adhesion treatment with 4-META/MMA-TBB resin cement: Up to 39-year longitudinal study of 369 fractured roots',
    achado: 'Sobrevida de 92,7% em 5 anos e 65,9% em 10 anos, com mediana de 15 anos. Idade e tipo de fratura influenciaram o resultado.', limite: 'Uma única clínica, sem grupo de comparação.' },
  { ano: 2019, tema: 'Fratura radicular', pmid: '30145002', autores: 'Okaguchi M, Kuo T, Ho YC', revista: 'J Formos Med Assoc 118(3):671-678', titulo: 'Successful treatment of vertical root fracture through intentional replantation and root fragment bonding with 4-META/MMA-TBB resin',
    achado: 'Seis dentes com fratura vertical completa, colados e reimplantados, seguiam em função após 33 a 74 meses.', limite: 'Série de seis casos.' },
  { ano: 2011, tema: 'Fratura radicular', pmid: '21902699', autores: 'Unver S, Onay EO, Ungor M', revista: 'Int Endod J 44(11):1069-1078', titulo: 'Intentional re-plantation of a vertically fractured tooth repaired with an adhesive resin',
    achado: 'Pré-molar superior assintomático após 36 meses, com bolsa e perda óssea reduzidas.', limite: 'Relato de um caso.' },
  { ano: 2004, tema: 'Fratura radicular', pmid: '15055431', autores: 'Hayashi M, Kinomoto Y, Takeshige F, Ebisu S', revista: 'J Endod 30(3):145-148', titulo: 'Prognosis of intentional replantation of vertically fractured roots reconstructed with dentin-bonded resin',
    achado: 'Em 26 raízes, a longevidade caiu de 88,5% em 12 meses para 59,3% em 60 meses. Fraturas além de dois terços da raiz duraram menos.', limite: 'As falhas ocorreram todas em pré-molares e molares. Os autores consideram o sucesso a longo prazo abaixo do ideal.' },
  { ano: 2002, tema: 'Fratura radicular', pmid: '11841465', autores: 'Kawai K, Masaka N', revista: 'Dent Traumatol 18(1):42-45', titulo: 'Vertical root fracture treated by bonding fragments and rotational replantation',
    achado: 'Raiz colada e reimplantada com rotação de cerca de 180 graus. Houve regeneração óssea em 3 anos.', limite: 'Dois casos.' },
  { ano: 2001, tema: 'Fratura radicular', pmid: '11585144', autores: 'Sugaya T, Kawanami M, Noguchi H, Kato H, Masaka N', revista: 'Dent Traumatol 17(4):174-179', titulo: 'Periodontal healing after bonding treatment of vertical root fracture',
    achado: 'Em 23 dentes, a profundidade de sondagem média caiu de cerca de 7 mm para 4,5 mm em 6 meses. Cinco raízes foram extraídas.', limite: 'Acompanhamento médio de 22 a 33 meses.' },
  { ano: 1992, tema: 'Mecanismo', pmid: '1470541', autores: 'Nakabayashi N', revista: 'Oper Dent Suppl 5:125-130', titulo: 'Adhesive bonding with 4-META',
    achado: 'Descreve a camada híbrida: resina 4-META entrelaçada ao colágeno exposto da dentina.', limite: 'Dentina tratada com ácido cítrico a 10% e cloreto férrico a 3%.' },
  { ano: 1991, tema: 'Mecanismo', pmid: '2066491', autores: 'Imai Y, Kadoma Y, Kojima K, et al.', revista: 'J Dent Res 70(7):1088-1091', titulo: 'Importance of polymerization initiator systems and interfacial initiation of polymerization in adhesive bonding of resin to dentin',
    achado: 'Cloreto férrico na dentina junto com TBB oxidado aumentou a união, o que sugere início da polimerização na interface.', limite: 'Laboratório. Os autores tratam o início na interface como possível, não como provado.' },
  { ano: 1982, tema: 'Mecanismo', pmid: '7085687', autores: 'Nakabayashi N, Kojima K, Masuhara E', revista: 'J Biomed Mater Res 16(3):265-273', titulo: 'The promotion of adhesion by the infiltration of monomers into tooth substrates',
    achado: 'O trabalho de origem. O 4-META facilitou a infiltração do monômero e a união à dentina chegou a 18 MPa.', limite: 'Laboratório, com dentina condicionada.' },
  { ano: 2016, tema: 'Hipoclorito', pmid: '26723482', autores: 'Pimentel Corrêa AC, Cecchin D, de Almeida JF, et al.', revista: 'J Endod 42(2):284-288', titulo: 'Sodium Thiosulfate for Recovery of Bond Strength to Dentin Treated with Sodium Hypochlorite',
    achado: 'Tiossulfato a 5% por 10 minutos devolveu a adesão ao nível do controle.', limite: 'Dentina bovina e outro sistema adesivo.' },
  { ano: 2004, tema: 'Hipoclorito', pmid: '15287553', autores: 'Soeno K, Taira Y, Matsumura H, et al.', revista: 'Dent Mater J 23(2):100-105', titulo: 'Adhesion of 4-META/MMA-TBB resin to collagen-depleted dentin: effect of conditioner with ascorbic acid/ferric chloride',
    achado: 'Ácido ascórbico com cloreto férrico melhorou a união do Super-Bond à dentina tratada com hipoclorito.', limite: 'Condicionador experimental, em laboratório.' },
  { ano: 2001, tema: 'Hipoclorito', pmid: '11771583', autores: 'Morris MD, Lee KW, Agee KA, Bouillaguet S, Pashley DH', revista: 'J Endod 27(12):753-757', titulo: 'Effects of sodium hypochlorite and RC-prep on bond strengths of resin cement to endodontic surfaces',
    achado: 'NaOCl a 5% reduziu muito a união do C&B Metabond. Ácido ascórbico ou ascorbato a 10% reverteram a queda.', limite: 'Laboratório, 24 horas de armazenamento.' },
  { ano: 2001, tema: 'Hipoclorito', pmid: '11706952', autores: 'Lai SC, Mak YF, Cheung GS, et al.', revista: 'J Dent Res 80(10):1919-1924', titulo: 'Reversal of compromised bonding to oxidized etched dentin',
    achado: 'O ascorbato de sódio reverteu a perda de adesão causada por oxidantes. A explicação proposta é o potencial redox do substrato.', limite: 'Adesivos convencionais, não 4-META/TBB.' },
  { ano: 2008, tema: 'Pinos e trincas', pmid: '18570984', autores: 'Opdam NJ, Roeters JJ, Loomans BA, Bronkhorst EM', revista: 'J Endod 34(7):808-811', titulo: 'Seven-year clinical evaluation of painful cracked teeth restored with a direct composite restoration',
    achado: 'Em 7 anos, nenhuma restauração com recobrimento de cúspide falhou. Sem recobrimento, a falha anual foi de 6%.', limite: 'Resina composta direta, não Super-Bond.' },
  { ano: 2007, tema: 'Pinos e trincas', pmid: '17963968', autores: "D'Arcangelo C, D'Amario M, De Angelis F, et al.", revista: 'J Endod 33(11):1378-1382', titulo: 'Effect of application technique of luting agent on the retention of three types of fiber-reinforced post systems',
    achado: 'Lentulo, cimento no pino ou seringa: a forma de levar o cimento ao conduto não mudou a retenção de modo significativo.', limite: 'Terço apical, com outros cimentos resinosos.' },
];
const TEMAS: ('Todos' | Tema)[] = ['Todos', 'Fratura radicular', 'Mecanismo', 'Hipoclorito', 'Pinos e trincas'];

export default function Estudos() {
  const [t, setT] = useState<(typeof TEMAS)[number]>('Todos');
  const lista = ESTUDOS.filter((e) => t === 'Todos' || e.tema === t);
  return (
    <>
      <header>
        <h1>O que os estudos dizem, e até onde vão</h1>
        <p>{ESTUDOS.length} referências sobre 4-META/MMA-TBB e temas próximos. Cada uma traz o achado e o limite, com link para o PubMed.</p>
      </header>
      <div className="filtros" role="group" aria-label="Filtrar por tema">
        {TEMAS.map((x) => <button key={x} className="botao" aria-pressed={t === x} onClick={() => setT(x)}>{x}</button>)}
      </div>
      <ul className="estudos">
        {lista.map((e) => (
          <li key={e.pmid}>
            <time dateTime={String(e.ano)}>{e.ano}</time>
            <div>
              <h2><a lang="en" href={`https://pubmed.ncbi.nlm.nih.gov/${e.pmid}/`} target="_blank" rel="noreferrer">{e.titulo}</a></h2>
              <small>{e.autores}. {e.revista}</small>
            </div>
            <div><p>{e.achado}</p><p className="limite">Limite: {e.limite.charAt(0).toLowerCase() + e.limite.slice(1)}</p></div>
          </li>
        ))}
      </ul>
    </>
  );
}
