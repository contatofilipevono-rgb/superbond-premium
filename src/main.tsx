import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/host-grotesk';
import './estilo.css';

const pagina = document.body.dataset.pagina ?? 'simulador';

const LINKS = [
  ['simulador', './index.html', 'Simulador'],
  ['guia', './guia.html', 'Guia'],
  ['quimica', './quimica.html', 'Química'],
  ['estudos', './estudos.html', 'Estudos'],
] as const;

export function Topo() {
  return (
    <header className="topo">
      <a className="marca" href="./index.html">Super-Bond <span>Lab</span></a>
      <nav aria-label="Principal">
        {LINKS.map(([id, href, nome]) => (
          <a key={id} href={href} aria-current={id === pagina ? 'page' : undefined}>{nome}</a>
        ))}
      </nav>
    </header>
  );
}

function Pagina({ children }: { children: ReactNode }) {
  return (
    <>
      <Topo />
      <main className="pagina">{children}</main>
      <footer className="rodape">
        <p>Material educacional para profissionais e estudantes de odontologia. Na clínica, siga a instrução de uso do produto que está na sua mão.</p>
        <p>O Super-Bond é uma resina 4-META/MMA-TBB. Não tem relação com colas de cianoacrilato.</p>
      </footer>
    </>
  );
}

const alvo = createRoot(document.getElementById('raiz')!);
async function abrir() {
  if (pagina === 'simulador') {
    const { default: Simulador } = await import('./pages/Simulador');
    // sem StrictMode: a cena WebGL é montada uma única vez
    return alvo.render(<><Topo /><Simulador /></>);
  }
  const { default: Conteudo } = pagina === 'guia' ? await import('./pages/Guia') : pagina === 'quimica' ? await import('./pages/Quimica') : await import('./pages/Estudos');
  alvo.render(<StrictMode><Pagina><Conteudo /></Pagina></StrictMode>);
}
void abrir();
