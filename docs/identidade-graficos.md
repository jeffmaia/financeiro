# Identidade

Identidade Saúde, escolhida em 10 de dezembro de 2026. Parte do app Saúde do iPhone e do Oura. Fundo cinza claro, cartões brancos arredondados, ícones em círculos coloridos e barras arredondadas. Pensada primeiro para o iPhone 15 Pro, 393 por 852. Tudo mora em app/src/graficos.ts, app/src/icones.ts e app/src/estilo.css.

## Regras dos gráficos

| Regra | Valor |
| --- | --- |
| Traço de linha | 2,5px, junção e ponta arredondadas |
| Marcador | Um só em todos os gráficos, círculo de raio 4,5 com contorno de 2px na cor do cartão. Marca o último valor ou o pico |
| Cantos | 6px em barras, 10px nos blocos do mapa, trilhos e barras de composição em pílula |
| Respiro entre segmentos | 3px |
| Referência | Tracejado 4 4 em cinza, para teto, média e mês anterior |
| Destaque | Tocar num bloco, numa barra ou na legenda esmaece o resto no gráfico e na legenda |
| Rótulos | Inter 12px, afastados 17px para não se sobreporem. No mapa, nome e valor só aparecem se couberem |
| Números | Inter Tight, algarismos tabulares |
| Previsto | Segmento com hachura, para o que ainda não é fatura fechada e para o planejado a gastar |

## Cores

| Uso | Claro | Escuro |
| --- | --- | --- |
| Fundo | #f2f2f7 | #000000 |
| Cartão | #ffffff | #1c1c1e |
| Fixo | #5856d6 | #7d7aff |
| Variável | #ff9500 | #ff9f0a |
| Sobra e dentro do teto | #248a3d | #30d158 |
| Falta e acima do teto | #d70015 | #ff453a |
| Ação | #007aff | #0a84ff |
| Nubank | #af52de | #bf5af2 |
| Mercado Pago | #32ade6 | #64d2ff |

As categorias usam a paleta de cores de sistema do iOS. A cor e o ícone de cada categoria são escolhidos na aba Alimentar, tocando no ícone dela. O texto sobre cada cor fica escuro ou branco conforme o contraste.

## Ícones

Lucide, só os usados entram no pacote. Cada categoria começa com um ícone sugerido e pode trocar por qualquer um dos quarenta da grade.

## Componentes escolhidos

A1 topo com sobra e comprometido, B1 fixo contra variável, C3 mapa de áreas com legenda clicável, D2 planejado contra realizado, E1 ritmo dia a dia ou acumulado, G2 linha por categoria com o pico, H2 divisão de transação em partes ligadas à principal. Mais o módulo de parcelados por cartão.
