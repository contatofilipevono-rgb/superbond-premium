/**
 * Regras da simulação. Puro (sem DOM, sem Three.js) para poder ser testado.
 *
 * Valores com fonte no cartão de uso do fabricante (Sun Medical):
 *   primer 20 s, proporção 4:1:1 colher pequena, líquido ativado até 5 min,
 *   ~80 s de trabalho a 23 °C desde o início da mistura, presa de 7 a 8 min.
 * A janela de remoção do excesso (JANELA) é ilustrativa: o cartão diz apenas
 * "borrachoide, antes da polimerização completa".
 */

export type Tecnica = 'perola' | 'bulk';
export type Ferramenta =
  | 'primer' | 'ar' | 'monomero' | 'catalisador'
  | 'pincel' | 'espatula' | 'colher' | 'casulo' | 'seringa' | 'pino' | 'sonda';
export type Zona = 'liquido' | 'po' | 'pote' | 'gaze' | 'dente';
export type EtapaId =
  | 'primer' | 'secar' | 'po' | 'monomero' | 'catalisador' | 'ativar' | 'molhar'
  | 'perolas' | 'virar' | 'misturar' | 'injetar' | 'pino' | 'excesso' | 'fim';

export const PRIMER_S = 20;
export const GOTAS_MONOMERO = 4;
export const GOTAS_CATALISADOR = 1;
export const TRABALHO_S = 80;
export const LIQUIDO_S = 300;
export const PRESA_S = 450;
export const PEROLAS = 3;
/** Duração do gesto de virar o casulo do pó sobre o do líquido. */
export const VIRADA_S = 2.4;
export const JANELA: [number, number] = [0.42, 0.8];
/** Aceleração das esperas longas. O tempo de trabalho corre em tempo real. */
export const ACEL_PRIMER = 4;
export const ACEL_PRESA = 28;

export interface Estado {
  tecnica: Tecnica;
  primer: number;
  seco: number;
  monomero: number;
  catalisador: number;
  ativacao: number;
  /** pó dispensado no casulo da direita */
  po: number;
  /** Bulk-Mix: quanto desse pó já caiu sobre o líquido ativado */
  virado: number;
  mistura: number;
  colherCheia: boolean;
  colheradas: number;
  pincel: 'limpo' | 'molhado' | 'perola' | 'sujo';
  gesto: number;
  molhado: number;
  perolas: number;
  seringa: number;
  canal: number;
  pino: number;
  presa: number;
  excesso: number;
  idadeLiquido: number;
  idadeMistura: number;
  trabalhoUsado: number;
  perdido: null | 'proporcao' | 'gel' | 'velho';
  trocas: number;
  erros: string[];
}

export interface Resposta {
  estado: Estado;
  /** gesto concluído, a ferramenta pode seguir para o próximo ponto */
  completou?: boolean;
  erro?: string;
  /** houve avanço contínuo neste quadro */
  ativo?: boolean;
}

export const inicial = (tecnica: Tecnica): Estado => ({
  tecnica, primer: 0, seco: 0, monomero: 0, catalisador: 0, ativacao: 0, po: 0, virado: 0, mistura: 0,
  colherCheia: false, colheradas: 0, pincel: 'limpo', gesto: 0, molhado: 0, perolas: 0,
  seringa: 0, canal: 0, pino: 0, presa: 0, excesso: 0,
  idadeLiquido: 0, idadeMistura: 0, trabalhoUsado: 0, perdido: null, trocas: 0, erros: [],
});

export const ETAPAS: Record<Tecnica, EtapaId[]> = {
  perola: ['primer', 'secar', 'po', 'monomero', 'catalisador', 'ativar', 'molhar', 'perolas'],
  bulk: ['primer', 'secar', 'po', 'monomero', 'catalisador', 'ativar', 'virar', 'misturar', 'injetar', 'pino', 'excesso'],
};

export const TITULOS: Record<EtapaId, string> = {
  primer: 'Aplicar o Teeth Primer',
  secar: 'Secar com ar',
  po: 'Dispensar o polímero',
  monomero: 'Quatro gotas de monômero',
  catalisador: 'Uma gota de Catalyst V',
  ativar: 'Ativar o líquido',
  molhar: 'Molhar a superfície',
  perolas: 'Formar e aplicar a pérola',
  virar: 'Virar o pó sobre o líquido',
  misturar: 'Misturar o cimento',
  injetar: 'Preencher o conduto',
  pino: 'Assentar o pino',
  excesso: 'Remover o excesso',
  fim: 'Prática concluída',
};

export const PERDIDO: Record<'proporcao' | 'gel' | 'velho', string> = {
  proporcao: 'Dose fora da proporção', gel: 'O cimento gelificou', velho: 'Líquido vencido',
};

export function etapa(s: Estado): EtapaId {
  if (s.primer < PRIMER_S) return 'primer';
  if (s.seco < 1) return 'secar';
  if (s.tecnica === 'perola') {
    if (s.perolas >= PEROLAS) return 'fim';
  } else if (s.excesso >= 1) return 'fim';
  else if (s.pino >= 1) return 'excesso';
  if (s.po < 1) return 'po';
  if (s.monomero < GOTAS_MONOMERO) return 'monomero';
  if (s.catalisador < GOTAS_CATALISADOR) return 'catalisador';
  if (s.ativacao < 1) return 'ativar';
  if (s.tecnica === 'perola') return s.molhado < 1 ? 'molhar' : 'perolas';
  if (s.virado < 1) return 'virar';
  if (s.mistura < 1) return 'misturar';
  if (s.canal < 1) return 'injetar';
  return 'pino';
}

/** O próximo gesto correto. Alimenta o destaque na bancada e a demonstração. */
export function guia(s: Estado): { ferramenta: Ferramenta; zona: Zona } | null {
  switch (etapa(s)) {
    case 'primer': return { ferramenta: 'primer', zona: 'dente' };
    case 'secar': return { ferramenta: 'ar', zona: 'dente' };
    case 'po': return { ferramenta: 'colher', zona: s.colherCheia ? 'po' : 'pote' };
    case 'monomero': return { ferramenta: 'monomero', zona: 'liquido' };
    case 'catalisador': return { ferramenta: 'catalisador', zona: 'liquido' };
    case 'ativar': case 'misturar': return { ferramenta: 'espatula', zona: 'liquido' };
    case 'molhar': return { ferramenta: 'pincel', zona: s.pincel === 'molhado' ? 'dente' : 'liquido' };
    case 'perolas':
      return {
        ferramenta: 'pincel',
        zona: ({ sujo: 'gaze', limpo: 'liquido', molhado: 'po', perola: 'dente' } as const)[s.pincel],
      };
    case 'virar': return { ferramenta: 'casulo', zona: 'liquido' };
    case 'injetar': return { ferramenta: 'seringa', zona: s.seringa < 1 ? 'liquido' : 'dente' };
    case 'pino': return { ferramenta: 'pino', zona: 'dente' };
    case 'excesso': return { ferramenta: 'sonda', zona: 'dente' };
    default: return null;
  }
}

export function instrucao(s: Estado): string {
  const alvo = s.tecnica === 'perola' ? 'a trinca' : 'o conduto';
  if (s.perdido === 'proporcao') return 'A dose saiu da proporção 4:1. Troque o casulo e dose de novo.';
  if (s.perdido === 'gel') return 'Passaram 80 segundos e o cimento começou a gelificar. Prepare uma nova mistura.';
  if (s.perdido === 'velho') return 'O líquido ativado perde atividade depois de 5 minutos. Prepare outro.';
  switch (etapa(s)) {
    case 'primer': return `Pegue o aplicador e mantenha sobre ${alvo} por 20 segundos.`;
    case 'secar': return `Direcione o jato de ar para ${alvo} até a superfície secar.`;
    case 'po':
      if (!s.colherCheia) return 'Encha o lado 1.0 do dosador no pote de polímero.';
      return s.tecnica === 'perola' ? 'Despeje no casulo da direita. O pó fica separado do líquido.' : 'Despeje no casulo da direita. Depois ele será virado sobre o líquido.';
    case 'monomero': return 'Vire o frasco âmbar sobre o casulo da esquerda. Cada toque solta uma gota.';
    case 'catalisador': return 'Com a seringa na vertical, gire a rosca para soltar uma única gota.';
    case 'ativar': return 'Mexa de leve com a espátula de mistura. O resultado é o líquido ativado.';
    case 'molhar':
      return s.pincel === 'molhado' ? 'Pincele o líquido ativado sobre a trinca.' : 'Molhe a ponta do pincel no líquido ativado.';
    case 'perolas':
      return {
        sujo: 'Limpe a ponta na gaze antes de molhar de novo.',
        limpo: 'Molhe a ponta do pincel no líquido ativado.',
        molhado: 'Encoste a ponta molhada no pó. A pérola se forma sozinha.',
        perola: 'Leve a pérola até a trinca. Ao tocar, ela se espalha.',
      }[s.pincel];
    case 'virar': return 'Pegue o casulo do pó e vire sobre o líquido ativado.';
    case 'misturar': return 'Misture com a espátula até ficar cremoso. São 80 segundos a partir do primeiro movimento.';
    case 'injetar':
      return s.seringa < 1 ? 'Carregue a seringa de inserção com o cimento do casulo.' : 'Injete do fundo para a borda, recuando a ponta. O cimento entra também na trinca.';
    case 'pino': return 'Assente o pino no conduto antes que o cimento gelifique.';
    case 'excesso':
      return s.presa < JANELA[0]
        ? 'Segure a posição. O excesso ainda está fluido.'
        : 'O excesso está borrachoide. Remova agora com a sonda.';
    default:
      return s.tecnica === 'perola'
        ? 'A trinca está recoberta. Aguarde a presa sem mexer.'
        : 'Trinca preenchida, pino assentado e excesso removido.';
  }
}

const falha = (s: Estado, erro: string, conta = true): Resposta => ({
  estado: conta ? { ...s, gesto: 0, erros: [...s.erros, erro] } : { ...s, gesto: 0 },
  erro,
});

/** Uma gota. Usada pelos dois dispensadores de líquido. */
export function gota(s: Estado, f: 'monomero' | 'catalisador', zona: Zona): Resposta {
  if (zona === 'dente') return falha(s, 'O líquido é dosado no casulo, nunca direto no dente.');
  if (zona !== 'liquido') return falha(s, 'Dose no casulo da esquerda. O pó precisa continuar seco.');
  if (s.perdido) return falha(s, instrucao(s), false);
  const e = etapa(s);
  if (e === 'primer' || e === 'secar') return falha(s, 'Prepare a superfície primeiro. O líquido ativado tem prazo.');
  if (e === 'po') return falha(s, 'Dispense o pó antes. Depois de ativado, o líquido não espera.');
  if (f === 'monomero') {
    const monomero = s.monomero + 1;
    const n = { ...s, monomero };
    if (monomero > GOTAS_MONOMERO)
      return falha({ ...n, perdido: 'proporcao' }, `${monomero} gotas de monômero. Uma dose leva 4.`);
    return { estado: n, completou: monomero === GOTAS_MONOMERO };
  }
  if (s.monomero < GOTAS_MONOMERO) return falha(s, 'O catalisador entra sobre as 4 gotas de monômero, não antes.');
  const catalisador = s.catalisador + 1;
  const n = { ...s, catalisador };
  if (catalisador > GOTAS_CATALISADOR)
    return falha({ ...n, perdido: 'proporcao' }, 'Duas gotas de Catalyst V pedem 8 de monômero.');
  return { estado: n, completou: true };
}

const sobe = (v: number, dt: number, dur: number) => Math.min(1, v + dt / dur);

/** Gesto contínuo de `dt` segundos com a ferramenta sobre a zona. */
export function usar(s: Estado, f: Ferramenta, zona: Zona, dt: number): Resposta {
  if (f === 'monomero' || f === 'catalisador') return gota(s, f, zona);
  const e = etapa(s);
  if (e === 'fim') return { estado: s, completou: true };
  const usaCasulo = zona === 'liquido' || (f === 'seringa' && zona === 'dente') || (f === 'pino' && zona === 'dente')
    || (f === 'pincel' && s.tecnica === 'perola');
  if (s.perdido && usaCasulo) return falha(s, instrucao(s), false);

  if (f === 'primer') {
    if (zona !== 'dente') return falha(s, 'O Teeth Primer vai na superfície do dente, não no casulo.');
    if (e !== 'primer') return { estado: s, completou: true };
    const primer = Math.min(PRIMER_S, s.primer + dt * ACEL_PRIMER);
    return { estado: { ...s, primer }, ativo: true, completou: primer >= PRIMER_S };
  }
  if (f === 'ar') {
    if (zona !== 'dente') return falha(s, 'O jato de ar espalharia o material do casulo.');
    if (e === 'primer') return falha(s, `O primer precisa de 20 segundos. Foram ${Math.floor(s.primer)}.`);
    if (e !== 'secar') return { estado: s, completou: true };
    const seco = sobe(s.seco, dt, 2.4);
    return { estado: { ...s, seco }, ativo: true, completou: seco >= 1 };
  }
  if (e === 'primer' || e === 'secar') return falha(s, 'A superfície vem primeiro: primer por 20 segundos e secagem.');

  if (f === 'colher') {
    if (zona === 'pote') {
      if (s.colherCheia || s.po >= 1) return { estado: s, completou: true };
      const gesto = sobe(s.gesto, dt, 0.7);
      if (gesto < 1) return { estado: { ...s, gesto }, ativo: true };
      return { estado: { ...s, gesto: 0, colherCheia: true }, completou: true };
    }
    if (zona === 'liquido') return s.tecnica === 'perola'
      ? falha(s, 'Nesta técnica o pó não vai no líquido. Ele fica no casulo da direita.')
      : falha(s, 'Dispense o pó no casulo da direita. Depois é só virar um casulo no outro.', false);
    if (zona !== 'po') return falha(s, 'O dosador leva o pó do pote para o casulo da direita.');
    if (s.po >= 1) return { estado: s, completou: true };
    if (!s.colherCheia) return falha(s, 'O dosador está vazio. Encha no pote antes.', false);
    const po = sobe(s.po, dt, 0.9);
    return { estado: { ...s, po, colherCheia: po < 1, colheradas: po >= 1 ? 1 : 0 }, ativo: true, completou: po >= 1 };
  }

  if (f === 'casulo') {
    if (s.po < 1) return falha(s, 'O casulo do pó está vazio. Encha com o dosador antes.', false);
    if (zona !== 'liquido') return falha(s, 'O pó deste casulo vai sobre o líquido ativado.', false);
    if (s.virado >= 1) return { estado: s, completou: true };
    if (e !== 'virar') return falha(s, 'Ative o líquido antes de virar o pó sobre ele.');
    const virado = sobe(s.virado, dt, VIRADA_S);
    return { estado: { ...s, virado }, ativo: true, completou: virado >= 1 };
  }

  const incompleto = e === 'monomero' || e === 'catalisador' || e === 'po';
  if (f === 'espatula') {
    if (zona === 'pote') return falha(s, 'A espátula mistura. Para o pó, use o dosador.', false);
    if (zona === 'po') return falha(s, s.tecnica === 'perola' ? 'Nesta técnica o pó fica seco no casulo dele. A espátula mexe só o líquido.' : 'A mistura é no casulo do líquido, depois de virar o pó sobre ele.', false);
    if (zona !== 'liquido') return falha(s, 'A espátula de mistura trabalha dentro do casulo.', false);
    if (incompleto) return falha(s, 'O líquido ainda não está completo: 4 gotas de monômero e 1 de Catalyst V.');
    if (e === 'ativar') {
      const ativacao = sobe(s.ativacao, dt, 2.4);
      return { estado: { ...s, ativacao }, ativo: true, completou: ativacao >= 1 };
    }
    if (e === 'misturar') {
      const mistura = sobe(s.mistura, dt, 5);
      return { estado: { ...s, mistura }, ativo: true, completou: mistura >= 1 };
    }
    return { estado: s, completou: true };
  }
  if (f === 'pincel') {
    if (zona === 'liquido') {
      if (incompleto) return falha(s, 'O líquido ainda não está completo: 4 gotas de monômero e 1 de Catalyst V.');
      if (e === 'ativar') return falha(s, 'Misture antes com a espátula. O pincel entra com o líquido já ativado.', false);
      if (s.pincel === 'sujo') return falha(s, 'Limpe a ponta na gaze antes, ou o resto de pó contamina o líquido.');
      if (s.pincel === 'perola') return falha(s, 'A pérola se desmancha no líquido. Leve-a direto ao dente.');
      if (s.pincel === 'molhado') return { estado: s, completou: true };
      const gesto = sobe(s.gesto, dt, 0.7);
      if (gesto < 1) return { estado: { ...s, gesto }, ativo: true };
      return { estado: { ...s, gesto: 0, pincel: 'molhado' }, completou: true };
    }
    if (zona === 'pote') return falha(s, 'Pincel no pote de estoque contamina o pó. Use o dosador.');
    if (zona === 'gaze') {
      if (s.pincel === 'limpo') return { estado: s, completou: true };
      const gesto = sobe(s.gesto, dt, 0.8);
      if (gesto < 1) return { estado: { ...s, gesto }, ativo: true };
      return { estado: { ...s, gesto: 0, pincel: 'limpo' }, completou: true };
    }
    if (zona === 'po') {
      if (s.pincel === 'perola') return { estado: s, completou: true };
      if (s.pincel !== 'molhado') return falha(s, 'Ponta seca não forma pérola. Molhe no líquido ativado antes.');
      if (e === 'molhar') return falha(s, 'Primeiro molhe a superfície do dente. A pérola se espalha sobre ela.');
      const gesto = sobe(s.gesto, dt, 1.2);
      if (gesto < 1) return { estado: { ...s, gesto }, ativo: true };
      return { estado: { ...s, gesto: 0, pincel: 'perola' }, completou: true };
    }
    // dente
    if (e === 'molhar') {
      if (s.pincel !== 'molhado') return falha(s, 'O pincel está seco. Molhe no líquido ativado.');
      const molhado = sobe(s.molhado, dt, 2.2);
      return { estado: { ...s, molhado, pincel: molhado >= 1 ? 'limpo' : 'molhado' }, ativo: true, completou: molhado >= 1 };
    }
    if (e !== 'perolas') return falha(s, 'O líquido ativado ainda não está pronto.');
    if (s.pincel !== 'perola') return falha(s, 'Falta a pérola: líquido, depois pó, depois dente.');
    const gesto = sobe(s.gesto, dt, 1.1);
    if (gesto < 1) return { estado: { ...s, gesto }, ativo: true };
    return { estado: { ...s, gesto: 0, pincel: 'sujo', perolas: s.perolas + 1 }, completou: true };
  }

  if (f === 'seringa') {
    if (zona === 'liquido') {
      if (e !== 'injetar') return falha(s, s.canal >= 1 ? 'O conduto já está preenchido.' : 'Termine a mistura antes de carregar a seringa.');
      if (s.seringa >= 1) return { estado: s, completou: true };
      const seringa = sobe(s.seringa, dt, 1.6);
      return { estado: { ...s, seringa }, ativo: true, completou: seringa >= 1 };
    }
    if (zona !== 'dente') return falha(s, 'A seringa vai do casulo para o conduto.');
    if (s.seringa < 1) return falha(s, 'A seringa está vazia. Carregue no casulo.');
    if (s.canal >= 1) return { estado: s, completou: true };
    const canal = sobe(s.canal, dt, 4.5);
    return { estado: { ...s, canal }, ativo: true, completou: canal >= 1 };
  }

  if (f === 'pino') {
    if (zona !== 'dente') return falha(s, 'O pino vai direto para o conduto preenchido.');
    if (s.canal < 1) return falha(s, 'Preencha o conduto antes de assentar o pino.');
    if (s.pino >= 1) return { estado: s, completou: true };
    const pino = sobe(s.pino, dt, 2.4);
    return { estado: { ...s, pino, trabalhoUsado: s.idadeMistura }, ativo: true, completou: pino >= 1 };
  }

  // sonda
  if (zona !== 'dente') return falha(s, 'A sonda remove o excesso ao redor do pino.');
  if (s.pino < 1) return falha(s, 'Ainda não há excesso para remover.');
  if (s.presa < JANELA[0]) return falha(s, 'Ainda está fluido. Mexer agora desloca o pino e borra a margem.');
  const tarde = s.excesso === 0 && s.presa > JANELA[1];
  const excesso = sobe(s.excesso, dt, 1.8);
  const n: Estado = { ...s, excesso };
  if (tarde) n.erros = [...s.erros, 'O excesso já estava rígido na remoção.'];
  return { estado: n, ativo: true, completou: excesso >= 1 };
}

/** Passagem do tempo, independente do que a mão está fazendo. */
export function passar(s: Estado, dt: number): Resposta {
  const e = etapa(s);
  if (e === 'fim') return { estado: s };
  let n = s;
  if (s.pino >= 1) return { estado: { ...s, presa: Math.min(1, s.presa + (dt * ACEL_PRESA) / PRESA_S) } };
  if (s.catalisador > 0 && s.mistura === 0) n = { ...n, idadeLiquido: s.idadeLiquido + dt };
  if (s.tecnica === 'bulk' && s.mistura > 0) n = { ...n, idadeMistura: s.idadeMistura + dt };
  if (!n.perdido && n.idadeMistura > TRABALHO_S)
    return falha({ ...n, perdido: 'gel' }, 'O cimento gelificou antes do assentamento.');
  if (!n.perdido && n.idadeLiquido > LIQUIDO_S)
    return falha({ ...n, perdido: 'velho' }, 'O líquido ativado passou de 5 minutos.');
  return { estado: n };
}

/** Descarta o casulo do líquido e recomeça a partir da dosagem. */
export function trocarCasulo(s: Estado): Estado {
  return {
    ...s, monomero: 0, catalisador: 0, ativacao: 0, mistura: 0, idadeLiquido: 0, idadeMistura: 0,
    po: s.virado > 0 ? 0 : s.po, virado: 0, colherCheia: false, colheradas: 0, gesto: 0,
    pincel: 'limpo', seringa: 0, canal: 0, pino: 0, perdido: null, trocas: s.trocas + 1,
  };
}

export function progresso(s: Estado): number {
  switch (etapa(s)) {
    case 'primer': return s.primer / PRIMER_S;
    case 'secar': return s.seco;
    case 'po': return s.po;
    case 'virar': return s.virado;
    case 'monomero': return s.monomero / GOTAS_MONOMERO;
    case 'ativar': return s.ativacao;
    case 'molhar': return s.molhado;
    case 'perolas': return s.perolas / PEROLAS;
    case 'misturar': return s.mistura;
    case 'injetar': return s.canal;
    case 'pino': return s.pino;
    case 'excesso': return s.excesso;
    case 'fim': return 1;
    default: return 0;
  }
}
