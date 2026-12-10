# Identidade dos gráficos

Os componentes vieram de referências diferentes (Monarch, Copilot, YNAB, Mobills, Organizze, Lunch Money), então todos seguem as mesmas regras. Tudo isso mora em app/src/graficos.ts e app/src/estilo.css.

| Regra | Valor |
| --- | --- |
| Traço de linha | 2,5px, junção e ponta arredondadas |
| Marcador | Um só, círculo de raio 4,5 com contorno de 2px na cor do fundo do cartão. Marca o último valor de cada linha |
| Cantos | 6px em barras, blocos e trilhos |
| Respiro entre segmentos | 3px |
| Referência | Tracejado 4 4 em cinza, para teto e mês anterior |
| Rótulos | Inter 13px, à direita das linhas, afastados 17px para não se sobreporem |
| Números | Inter Tight, algarismos tabulares |
| Previsto | Segmento com hachura, para o que ainda não é fatura fechada |

## Cores

| Uso | Claro | Escuro |
| --- | --- | --- |
| Fixo | #1f2a44 | #8fa3d9 |
| Variável | #f0a020 | #f5b445 |
| Sobra e dentro do teto | #0f8f63 | #3fd19a |
| Falta e acima do teto | #d63b22 | #ff7a5c |
| Nubank | #6d3fd1 | #a98bf0 |
| Mercado Pago | #0b8fb0 | #4cc3e0 |

As categorias usam uma paleta de doze cores escuras o bastante para texto branco no mapa de áreas. Uma categoria nova pega a próxima cor, e a cor muda com um toque na aba Alimentar.

## Componentes escolhidos

A1 topo com sobra e comprometido, B1 fixo contra variável, C3 mapa de áreas, D2 planejado contra realizado, E1 ritmo acumulado, G2 linha por categoria, H2 divisão de transação.
