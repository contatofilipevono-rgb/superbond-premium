# Super-Bond Lab

Simulador de bancada em 3D e guia de uso do cimento Super-Bond, em português. Site estático: não precisa de servidor.

| Página | O que tem |
| --- | --- |
| Simulador | Técnica da pérola (trinca em molar) e Bulk-Mix (pino em raiz seccionada) |
| Guia | Doses, tempos e etapas ilustradas, com versão para impressão |
| Química | O que acontece na interface, hipoclorito e um teste rápido |
| Estudos | 15 referências conferidas no PubMed, cada uma com seu limite |

## Comandos

```
npm install
npm run dev      # desenvolvimento
npm test         # regras da simulação
npm run build    # gera dist/, pronto para qualquer hospedagem estática
npm run dente    # refaz o modelo do molar (public/modelos)
```

## Organização

- `src/sim/regras.ts`: doses, tempos, erros e ordem das etapas. Sem 3D, coberto por `npm test`.
- `src/sim/cena.ts`: câmera, movimento, entrada por mouse, toque e teclado.
- `src/sim/modelos.ts`: frascos, instrumentos, dente e raiz. Toda a geometria é gerada por código.
- `src/pages/`: as quatro páginas.
- `public/guia/`: imagens do guia, tiradas da própria cena.

## De onde vêm os números

Do cartão de uso da Sun Medical: 20 s de primer, 4 gotas de monômero para 1 de Catalyst V e 1 colher pequena, 5 min de validade do líquido ativado, cerca de 80 s de trabalho a 23 °C e 7 a 8 min até a polimerização.

São escolhas da simulação, e não do fabricante: a janela de remoção do excesso, as três pérolas por prática, o uso da seringa Centrix e a aceleração das esperas (primer 4×, presa 28×).

Material de estudo. Não substitui as instruções que acompanham o lote.
