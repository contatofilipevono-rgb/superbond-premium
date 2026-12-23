# Super-Bond Lab

Simulador de bancada em 3D e guia de uso do cimento Super-Bond, em português. Site estático: não precisa de servidor.

| Página | O que tem |
| --- | --- |
| Simulador | Técnica da pérola (trinca em molar) e Bulk-Mix (pino em raiz seccionada, com trinca no conduto) |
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
- `src/sim/kit.ts`: peças do kit brasileiro (pote, dosador, espátula de mistura, pincel, frascos, Catalyst V, porta-casulo), feitas a partir das fotos de superbond.com.br.
- `src/sim/sdf.ts`: sólidos com cantos arredondados, usados no dosador, na espátula e no porta-casulo.
- `src/sim/modelos.ts`: materiais, dente, raiz e os itens que não vêm no kit.
- `src/sim/seringa.ts`: seringa de inserção do Bulk-Mix, que não vem no kit.
- `src/sim/caixa.ts`: cena da caixa aberta, usada só para gerar `public/guia/kit.webp`.
- `src/pages/`: as quatro páginas.
- `public/guia/`: imagens do guia, tiradas da própria cena.

## De onde vêm os números

Do cartão de uso da Sun Medical: 20 s de primer, 4 gotas de monômero para 1 de Catalyst V e 1 medida pequena do dosador, 5 min de validade do líquido ativado, cerca de 80 s de trabalho a 23 °C e 7 a 8 min até a polimerização.

São escolhas da simulação, e não do fabricante: a janela de remoção do excesso, as três pérolas por prática, o uso da seringa de inserção (tipo insulina, com a agulha alongada), a espátula de mistura para mexer o líquido e o cimento (o cartão mostra o pincel), o pó do Bulk-Mix dispensado em um casulo e virado sobre o líquido (no cartão, a medida vai do dosador direto para o líquido) e a aceleração das esperas (primer 4×, presa 28×).

O simulador usa o polímero Radiopaque (pote verde, avulso). A caixa brasileira traz o Clear (pote rosado). Os rótulos são redesenhados, sem o logotipo da marca, e as proporções foram ajustadas para a bancada.

Material de estudo. Não substitui as instruções que acompanham o lote.
