# Novidades do Vellum

Para lançar uma versão nova, escreva um item no topo desta lista: o número que estiver aqui em cima é a versão que o app mostra. As versões seguem o formato MAIOR.MENOR.CORREÇÃO: muda o MENOR quando chega algo novo e a CORREÇÃO quando é ajuste ou conserto.

## 1.21.9 — 26/12/2026

- Gastos do mês: com o mês começando num dia maior que 1, as parcelas da fatura que o banco ainda não informou contam no mês financeiro do vencimento, como as das outras faturas. Antes iam para o mês seguinte e voltavam quando a fatura oficial chegava.
- Parcelas nas próximas faturas:
  - duas compras iguais na mesma loja são projetadas as duas;
  - uma compra dividida entre categorias conta inteira;
  - uma compra marcada "Ignorar nos totais" continua na fatura, porque o banco cobra.
- Fatura aberta: a previsão de fechamento usa só o ritmo das compras à vista, sem contar as parcelas como gasto diário.
- Previsão do mês: conta fixa já paga não acelera mais o ritmo do dia a dia.
- Visão geral: tocar numa categoria abre só as compras do dia a dia dela, com o mesmo total do painel.
- Orçamento: ao salvar uma meta com Tab, o foco segue para o próximo item.
- Duas abas abertas: o que uma grava passa a valer na outra, sem uma apagar a edição da outra.
- Se as faturas não vierem numa atualização, o app avisa que os valores são os da última vez.
- Valores quase zero não aparecem mais como −R$ 0,00.

## 1.21.8 — 26/12/2026

- Estornos: um estorno com nome de loja (por exemplo, "ESTORNO LOJA X") só cancela as próximas parcelas de uma compra parcelada da mesma loja. Antes, bastava ter o mesmo valor, e o estorno de uma compra à vista podia cancelar o parcelado de outra loja. "Estorno de compra", sem nome, continua funcionando como antes.
- Troca de conta no mesmo aparelho:
  - os dados guardados no aparelho ficam ligados à conta; se outra conta entrar, eles são apagados antes, e nada da conta anterior (chaves, conexões, metas, transações) vai para a nova;
  - ao sair em uma aba, as outras abas deixam de usar os dados que tinham na memória;
  - uma atualização com o banco que estava em andamento ao sair não grava mais por cima;
  - ao sair, os avisos deste aparelho são desligados, para não continuar recebendo os alertas da conta que saiu;
  - se houver alterações ainda não enviadas (sem internet), o app avisa antes de sair.

## 1.21.7 — 26/12/2026

- Valores em reais aceitam o formato brasileiro em todos os campos (metas, renda, lançamentos, objetivos, empréstimos, divisão de compras): "1.500" é mil e quinhentos, "1.234,56" e "R$ 99,90" também valem. Antes, "1.500" virava R$ 1,50 sem aviso. Os valores já preenchidos aparecem como 1.234,56, e um texto que não é número não deixa salvar.
- Visão geral: a tela não quebra mais quando o mês começa num dia maior que 1 (por exemplo, dia 25) e hoje ainda é antes desse dia.

## 1.21.6 — 26/12/2026

- Visão geral: a caixinha "marque as que já pagou" na lista de faturas agora funciona (antes ficava marcada, mas não salvava nem mudava a conta).
- Atualização com o banco mais segura:
  - se uma conexão não devolver nenhum cartão ou conta (banco atualizando, conexão reautorizada), o Vellum mantém os dados anteriores dela e avisa, em vez de apagar o histórico;
  - se a busca de transações parar no meio, nada do que já estava salvo é apagado;
  - se a busca das faturas falhar, as faturas anteriores continuam;
  - se nenhuma conexão devolver contas, os dados salvos não são trocados por uma lista vazia;
  - transações repetidas entre páginas da Pluggy não entram duas vezes.
- Ajustes: ao remover uma conexão, o aviso diz que o histórico dessas contas sai do Vellum e que, ao conectar de novo, voltam os últimos 12 meses.

## 1.21.5 — 26/12/2026

- Visão geral: o painel ficou dividido em duas colunas de tamanho parecido. A lista das faturas do período (com a caixinha de paga) foi para a esquerda, debaixo do número principal; a conta fica sozinha à direita.

## 1.21.4 — 26/12/2026

- Visão geral: na conta do painel, o sinal fica junto do valor, à direita (−R$ 500,00 em vermelho claro, +R$ 20,00 em verde), em vez de antes do nome.
- As faturas do período viraram uma lista: uma linha por fatura, com a caixinha para marcar como paga, o vencimento e o valor. As pagas ficam riscadas na mesma lista.
- A linha do mês mostra os valores: "Já gastou R$ X de R$ Y da renda de dezembro (Z%)".

## 1.21.3 — 26/12/2026

- Visão geral: uma conta só, que parte da renda do mês e chega no que sobra ou falta na conta: renda, menos os gastos do mês, menos as contas fixas que ainda vão cair, menos as compras do mês anterior que estão nas faturas de agora, menos (ou mais) o saldo com que o mês começou, e outros. Saiu a frase de explicação.
- As faturas a pagar no período e as já pagas ficam numa linha embaixo da conta, com a caixinha para marcar ou desmarcar como paga.
- A linha do mês mostra só a porcentagem da renda já gasta, a barra e o ritmo, sem repetir os valores da conta.

## 1.21.2 — 26/12/2026

- Visão geral: a explicação de por que falta na conta virou uma frase só, debaixo do número (ex.: "Pela renda de dezembro sobrariam R$ 1.000, mas as faturas até 9 de jan trazem R$ 2.000 de compras de novembro e o mês começou com a conta em −R$ 300."). Saiu a segunda conta, que repetia o resultado.
- As faturas já marcadas como pagas saíram da conta do saldo e ficaram numa linha só embaixo ("Já pagas, fora da conta"), com a caixinha para desmarcar.

## 1.21.1 — 26/12/2026

- Visão geral: quando falta (ou sobra menos) na conta do que sobra da renda do mês, o painel explica por quê, numa conta curta que fecha no número de cima: sobra da renda, menos o quanto as faturas do período passam do que você gastou no cartão no mês (são compras do mês anterior pagas agora), menos ou mais o saldo com que o mês começou, e outras diferenças. Aberta quando o painel diz que falta e a renda ainda tem sobra; fechada (só a pergunta) nos outros casos.

## 1.21.0 — 26/12/2026

- Visão geral: o painel do topo ficou com uma resposta só. No mês atual, com saldo das contas conectado, ele mostra quanto sobra ou falta na conta até o fim do mês, e logo ao lado a conta que leva a esse número: saldo, renda a receber, cada fatura que vence no período e as contas fixas que ainda vão cair.
- O orçamento virou uma linha embaixo: quanto já foi gasto da renda do mês (contas fixas e parcelas, dia a dia), a barra e para onde o ritmo atual leva. Saíram os números repetidos e a comparação "vale o menor dos dois".
- Faturas no painel: o botão "já paguei" virou uma caixinha "marcar como paga". A fatura marcada continua na lista, riscada e fora da conta, e dá para desmarcar ali mesmo.

## 1.20.10 — 26/12/2026

- Corrigido: parcela prevista com 1 centavo a mais. Os bancos põem o arredondamento na 1ª parcela (ex.: 100,96 e depois 100,95), e o app repetia o valor da 1ª nas seguintes. Agora ele guarda o valor total da compra, que a Pluggy informa, e calcula as próximas parcelas a partir dele.
- Na primeira atualização depois desta versão, as parcelas ainda em andamento são buscadas de novo no banco, uma vez só, para trazer o valor total das compras antigas.

## 1.20.9 — 26/12/2026

- Corrigido: com o mês financeiro começando depois do dia 1, as parcelas futuras eram projetadas a partir do mês financeiro da parcela, e não do mês da fatura. Com a fatura vencendo no dia 9 e o mês começando no dia 10, a parcela seguinte caía na mesma fatura e contava duas vezes (a fatura aberta ficava maior que a do banco).
- Corrigido: o saldo que "ficou da fatura anterior" (pagamento parcial) não entra mais quando você marcou a anterior como paga, e nunca passa do que o banco informa como limite em uso no cartão menos o que já está nas faturas. Antes, um pagamento feito por outro meio podia virar milhares de reais a mais na fatura atual.
- Corrigido: a tela Faturas abre na primeira fatura que ainda vai vencer. Depois do vencimento da fatura do mês (ex.: 26/12, com a de dezembro vencida em 9/12), ela abre na de janeiro.
- Corrigido: em Parcelas e assinaturas, o mês da fatura aberta (ainda não paga) não contava as parcelas já lançadas nela, e por isso parecia menor que o mês seguinte. O gráfico agora usa o mês do vencimento, como as faturas.
- Corrigido: o pagamento feito no dia do fechamento contava para a fatura errada. Pagar a fatura de dezembro no dia em que ela fechou fazia o app achar que ela ficou quase toda em aberto e somar o valor dela de novo na de janeiro. Agora ele quita a fatura que fechou, e o que você pagou depois (adiantado) abate a próxima, mesmo com a anterior marcada como paga.
- Corrigido: quando o banco lança a parcela seguinte com centavos diferentes (ex.: 45,51 numa, 45,48 na outra), o app achava que eram compras diferentes e previa a parcela de novo, contando duas vezes.
- Corrigido: compra parcelada estornada. O cartão devolve a parcela já cobrada ("Estorno de compra") e cancela as seguintes, mas elas continuavam aparecendo e sendo somadas na fatura aberta e nas próximas. Agora saem da fatura e dos gastos.
- Corrigido: faturas já fechadas recebiam parcelas "previstas" por cima das que o banco lançou e ficavam acima do valor oficial. Agora a previsão só entra nas faturas que ainda não fecharam.
- Testes: rodam com um relógio fixo, para não dependerem do dia em que são executados.

## 1.20.8 — 04/12/2026

- Mudou: em Relatórios, o comparativo do mês em andamento usa o mês anterior inteiro, do início ao fim do mês financeiro (ex.: Novembro de 10/10 a 9/11), contra o que o mês atual já gastou. Antes comparava só os mesmos dias, e o título dizia "Novembro até dia 25", que parecia o dia 25 do calendário. O total e o quadro por cartão seguem a mesma regra.

## 1.20.7 — 03/12/2026

- Melhorado: quando passou da renda ou falta dinheiro na conta, o valor do topo fica vermelho de verdade (antes era um rosa claro), e o título também fica avermelhado.
- Corrigido: a frase embaixo do valor não diz mais "sobrariam −R$ X". Agora diz "faltariam R$ X" ou "na conta faltam R$ X".

## 1.20.6 — 03/12/2026

- Melhorado: quando não sobra nada, o topo não mostra mais "Ainda dá para gastar −R$ X". O título vira "Passou da renda" (quando é o orçamento que limita) ou "Falta na conta" (quando é o saldo), com o valor em vermelho e sem o sinal de menos.

## 1.20.5 — 03/12/2026

- Corrigido: pagamento de empréstimo (categoria Empréstimos e financiamentos) agora conta em "Contas fixas e parcelas", não no dia a dia. O valor do "Ainda dá para gastar" não muda, só a divisão entre o que é fixo e o que é dia a dia (e "Para onde foi o dinheiro" deixa de mostrar o empréstimo como gasto do dia a dia).

## 1.20.4 — 03/12/2026

- Melhorado: o app ficou muito mais rápido para abrir e trocar de tela. A classificação de todos os lançamentos era refeita dezenas de vezes a cada desenho da tela (54 vezes só na Visão geral). Agora ela é feita uma vez e só é refeita quando chegam dados novos do banco ou você muda regras, categorias ou ajustes. O mesmo vale para o cálculo das faturas de cada cartão. Num teste com 3.000 lançamentos, a Visão geral caiu de cerca de 60 segundos para menos de 0,2 segundo.

## 1.20.3 — 03/12/2026

- Melhorado: no mês atual, o quadro "Saldo nas contas" (saldo − faturas do mês − contas a cair) aparece sempre ao lado da renda, não só quando é ele que limita o valor. O topo não muda mais de formato conforme os números, e a frase embaixo do valor diz qual dos dois limita.

## 1.20.2 — 03/12/2026

- Corrigido: a renda e o dia a dia mudavam depois de atualizar com o banco (ex.: R$ 3.000 a mais no dia a dia e R$ 500 a menos na renda). A regra de "ida e volta" (dinheiro que sai e volta com o mesmo valor em poucos dias) juntava a primeira entrada que achava, e essa ordem muda entre os dados salvos e os que chegam do banco. Agora ela escolhe sempre o melhor par (valor mais próximo, depois a data mais próxima), e o resultado é o mesmo em qualquer ordem. A função do servidor segue a mesma regra.
- Corrigido: transferência entre duas contas do app agora forma par uma vez só (a saída de uma com a entrada da outra). Antes, a mesma entrada podia "explicar" também um saque do mesmo valor feito no mesmo dia, e o saque sumia dos gastos.
- Novo: saque em dinheiro conta inteiro como gasto do dia a dia (categoria Saque), e depósito em dinheiro conta como entrada (categoria Depósito em dinheiro). Nenhum dos dois entra mais na regra de ida e volta.

## 1.20.1 — 03/12/2026

- Melhorado: quando o dinheiro na conta limita o quanto ainda dá para gastar, o topo fica em três blocos lado a lado: o valor, a conta pela renda e a conta pelo saldo. Cada fatura que vence no mês aparece no bloco do saldo, com o botão "já paguei". O topo ficou bem mais baixo.
- Corrigido: nesse caso, o aviso verde "sobram R$ X no fim do mês" (que vem do orçamento) contradizia o valor negativo. Agora ele mostra quanto falta na conta para as faturas e as contas do mês.

## 1.20.0 — 03/12/2026

- Novo: em "Para onde foi o dinheiro", a linha "Outros N categorias" mostra quais categorias estão dentro dela e, ao tocar, abre a lista completa. "Mostrar só as 6 maiores" volta ao resumo.

## 1.19.10 — 03/12/2026

- Melhorado: a conta do "dinheiro na conta" não aparece mais duas vezes no topo. Ao lado da renda, ela agora é mostrada linha por linha (saldo, faturas que vencem no mês, contas que ainda vão cair). Embaixo do valor principal fica só o aviso de que ele está limitado pelo dinheiro na conta e quanto sobraria pelo orçamento.

## 1.19.9 — 02/12/2026

- Corrigido: ao abrir o app, o topo mostrava por alguns segundos os valores da última atualização (renda e dia a dia diferentes) até chegar o que está no banco agora. Enquanto atualiza, os valores aparecem esmaecidos com o aviso "Atualizando com o banco… estes valores são de (hora) e podem mudar".
- Corrigido: a atualização automática do servidor (a que manda os avisos) regravava as compras sem a fatura e sem o final do cartão, e o app abria com parcelas no mês errado até atualizar de novo. Agora grava os mesmos dados que o app.

## 1.19.8 — 02/12/2026
- Corrigido: com o mês financeiro começando depois do dia 1, a tela Faturas abria na fatura do mês anterior. Agora abre na fatura do mês do calendário (o mês do vencimento).

## 1.19.7 — 02/12/2026
- Ajustes → Seu mês: escolha se o período tem o nome do mês em que começa ou do mês em que termina. Com início no dia 10 e "mês em que termina", o período de 10/11 a 9/12 vira dezembro, o mesmo mês das faturas que vencem nele. As entradas extras e os inícios das rendas acompanham a troca.
- Vale também para os avisos no celular.

## 1.19.6 — 02/12/2026
- Fatura fechada lista os pagamentos dela ("Pagamentos desta fatura"), com a data e se foi crédito no cartão, saída da conta corrente ou marcado por você.

## 1.19.5 — 02/12/2026
- "Pelo dinheiro na conta" mostra, cartão por cartão, quais faturas está descontando, com o botão "já paguei".
- "Já paguei": marque uma fatura paga por uma conta que o app não acompanha (no topo da Visão geral ou na tela Faturas). Ela sai do que falta pagar; dá para desmarcar.
- Faturas fechadas mostram se foram pagas, pagas em parte ou se não há pagamento identificado, com quanto, quando e por onde (no cartão, pela conta corrente ou marcada por você).
- O cartão na Visão geral mostra como ficou a fatura anterior (paga · valor, ou quanto foi pago).

## 1.19.4 — 02/12/2026
- Transferências entre contas suas reconhecidas pelo nome do titular, mesmo quando o banco manda como Pix comum (o nome é aprendido das transferências que o banco marca como mesma titularidade). As saídas para contas suas deixam de contar como gasto.
- Ida e volta: uma saída e uma entrada na conta com quase o mesmo valor (a partir de R$ 300), em até 10 dias, viram movimentação entre contas; nenhuma conta como gasto nem como renda.
- Vale também para os avisos no celular.

## 1.19.3 — 02/12/2026
- "Pelo dinheiro na conta" só desconta as faturas que vencem até o fim do seu mês; as seguintes são pagas com a próxima renda.
- Fatura paga pela conta corrente conta como paga mesmo quando o banco do cartão não manda o crédito do pagamento (vale o pagamento de fatura com o valor dela).

## 1.19.2 — 02/12/2026
- "Ainda dá para gastar" nunca passa do dinheiro que existe de verdade: saldo nas contas + renda prevista − faturas dos cartões − contas que ainda vão cair. Quando isso é menor que a sobra do orçamento, o topo mostra esse valor e a conta.
- Renda: dinheiro mandado para uma conta sua fora do app ("Transferência para conta própria") não é gasto e desconta o que voltar dessas contas, para uma reserva que vai e volta não virar renda. Vale também para os avisos.

## 1.19.1 — 02/12/2026
- Renda: transferência recebida de uma conta sua que não está no app (ex.: o salário cai em outra conta e você manda para a conectada) agora conta como renda, na categoria "Transferência de conta própria". Só continua como movimentação entre contas quando a saída aparece em outra conta conectada. Resgate e aplicação seguem fora da renda.

## 1.19.0 — 02/12/2026
- Mês financeiro: em Ajustes → Seu mês, escolha em que dia o seu mês começa (ex.: dia 5, quando cai o salário). Com o dia 5, o mês de dezembro vai de 5/12 a 4/1, para gastos, renda, orçamento, relatórios e avisos. O padrão continua o dia 1 (mês do calendário).
- O app sugere o dia pelo dia em que o salário costuma cair. O seletor de mês mostra o período quando o mês não começa no dia 1.
- Faturas continuam no ciclo de cada cartão.
- Avisos no celular: passam a somar também as rendas de fora das contas e as entradas extras, como no app.

## 1.18.3 — 01/12/2026
- Renda: "rendas que não caem nas contas conectadas" e rendas fixas do modo manual passam a contar a partir do mês em que foram cadastradas, e não nos meses anteriores. As rendas fixas antigas continuam valendo como antes.

## 1.18.2 — 01/12/2026
- Visão geral: saiu o quadro Próximos vencimentos (continua em Parcelas e assinaturas). "Para onde foi o dinheiro" ocupa a largura toda, em duas colunas, e a Atenção vira uma faixa acima dele, só quando há aviso.
- Avisos de fatura fechada e parcela de empréstimo que vencem nos próximos dias voltam para a Atenção.

## 1.18.1 — 01/12/2026
- Visão geral: os cartões voltaram a aparecer com o visual, em tamanho menor, ao lado da fatura, do vencimento e do limite.
- Topo e quadros mais compactos (letras e espaçamentos menores).

## 1.18.0 — 01/12/2026
- Visão geral mais limpa: topo, quadros, "Para onde foi o dinheiro" ao lado de Atenção e Próximos vencimentos, depois o Ritmo do mês, Cartões e contas, Objetivos e os 5 últimos lançamentos.
- Cartões e contas numa lista compacta (fatura, vencimento, limite usado e saldo), no lugar dos cartões grandes e dos quadros da conta corrente. Tocar no cartão abre a fatura; o visual do cartão continua em Faturas.
- Avisos de limite alto viram um aviso só.
- Mercado, combustível, farmácia, delivery, compras e afins nunca são tratados como conta fixa, mesmo com valor parecido todo mês.

## 1.17.1 — 01/12/2026
- Corrigido: a lista de opções dentro de uma janela (ex.: categoria de um lançamento) não rolava com o mouse nem pela barra de rolagem.

## 1.17.0 — 01/12/2026
- Categorias parecidas agrupadas nas análises (Alimentação, Transporte, Moradia, Saúde, Compras, Lazer e viagens, Assinaturas e serviços, Educação, Impostos, tarifas e juros, Pix e transferências, Empréstimos). Cada grupo mostra as categorias de dentro com o valor de cada uma.
- Vale para "Para onde foi o dinheiro", Relatórios (resumo, "Para onde vai a renda" e comparativo) e Ano. O botão "Ver categorias" volta para a lista detalhada.
- Transações: dá para filtrar por grupo. Metas e regras continuam por categoria; a meta do grupo é a soma das metas das categorias dele.

## 1.16.13 — 01/12/2026
- Relatórios: o comparativo com o mês anterior fica ordenado pelo valor gasto no mês (maior primeiro), e não pela maior variação.

## 1.16.12 — 01/12/2026
- Fatura: quando o banco não manda o pagamento nos lançamentos (ex.: Sam's), o que ficou da fatura anterior é calculado pelo saldo em aberto que o banco informa. Vale só para cartão sem parcelas, com o valor oficial da fatura anterior.
- Conferir com o banco mostra o valor da fatura anterior, quanto foi pago e de onde veio a conta.

## 1.16.11 — 01/12/2026
- Faturas abre na fatura que vence no mês atual (a que você está pagando agora), e não na aberta, que pode ser a do mês que vem.
- Fatura já fechada mostra o valor informado pelo banco; se os lançamentos somarem diferente, o valor deles aparece ao lado.

## 1.16.10 — 01/12/2026
- Fatura: quando a anterior foi paga só em parte, o que faltou entra na fatura atual; quando foi paga a mais (com o valor oficial do banco), o excesso vira crédito. A tela Faturas e o Conferir com o banco mostram esse saldo.
- Para não inventar saldo, isso só vale depois que a anterior venceu e se houve algum pagamento reconhecido depois do fechamento dela.

## 1.16.9 — 01/12/2026
- Topo da Visão geral: a conta agora aparece em lista, uma linha por parte (renda recebida, renda prevista, contas fixas pagas, contas que ainda vão cair, dia a dia e o resultado).
- Renda automática e manual juntas: no modo automático dá para adicionar rendas que não caem nas contas conectadas (fixas) e entradas extras do mês.

## 1.16.8 — 01/12/2026
- Renda prevista mais rigorosa: salário (caiu em 2 dos últimos 3 meses) e outras entradas só se caíram nos 3 últimos meses, com quase o mesmo valor e a partir de R$ 500. Pix pequeno, cashback, rendimento e estorno não viram previsão.
- Topo da Visão geral mostra a conta por extenso (renda recebida + prevista − contas fixas e parcelas − dia a dia) e avisa quando está contando renda prevista.

## 1.16.7 — 23/11/2026
- Visão geral: "Ver o que entrou" nos quadros Dia a dia e Contas fixas e parcelas abre a lista desses lançamentos.
- Transações: novos filtros "Dia a dia" e "Contas fixas e parcelas".

## 1.16.6 — 23/11/2026
- Visão geral, Orçamento e Relatórios contam as parcelas de empréstimo do mês nas contas fixas. Só entram empréstimos com parcelas e vencimento; os sem prazo ficam de fora.
- Se a parcela já foi debitada na conta ou no cartão, ela não é contada duas vezes. Se você pagou por fora e registrou em Empréstimos, ela conta como paga.

## 1.16.5 — 23/11/2026
- Empréstimos: o contrato e o 1º vencimento agora pedem só mês e ano. A parcela vence no mês e só conta como atrasada depois que o mês acaba. Empréstimos já cadastrados com data completa continuam iguais.
- Registrar pagamento de empréstimo também pede só o mês da parcela (já vem com o mês da próxima), e o histórico mostra os meses.

## 1.16.4 — 23/11/2026
- Financiamento de fatura (ex.: "FINANCIAMENTO FATU01/12" do Itaú) não entra mais na fatura nem nos gastos: é pagamento de uma fatura antiga, e as compras dela já contaram.
- Corrigido o campo "Final do cartão", que recusava qualquer número.
- Crédito no cartão com o valor de uma fatura informada pelo banco conta como pagamento dela, qualquer que seja a descrição (ex.: débito automático). Antes podia virar estorno e a fatura paga continuava aparecendo.
- "Conferir com o banco" mostra qual fatura aparece no cartão e por quê, os pagamentos reconhecidos e os créditos tratados como estorno.

## 1.16.3 — 23/11/2026
- Fatura: quando o banco manda todas as parcelas de uma compra com a data da compra (como o Itaú), cada parcela agora vai para a sua fatura. Antes, todas caíam na fatura atual.
- Final do cartão pelo cartão usado nas compras (o banco às vezes informa outro na conta). Dá para corrigir em Personalizar cartão.
- A fatura fechada que o banco informa e ainda vai vencer aparece primeiro, pelo valor do banco; o vencimento segue o da última fatura do banco.
- Novo "Conferir com o banco" na tela Faturas: o que o banco mandou e como o app chegou no valor.

## 1.16.2 — 23/11/2026
- Fatura: compras feitas no dia do fechamento entram na fatura seguinte, como nos bancos.
- Compras marcadas para "ignorar nos totais" continuam na fatura, porque o banco cobra; só saem da análise dos gastos.
- Datas com horário são lidas no fuso de Brasília (uma compra às 22h não pula mais para o dia seguinte).
- O cartão mostra a fatura com centavos, e a tela Faturas diz quando o banco mandou os dados pela última vez.

## 1.16.1 — 23/11/2026
- Cartão: o valor da fatura agora vem dos lançamentos da fatura (ou do valor oficial do banco, quando ela já fechou). Antes aparecia o saldo em aberto do cartão, que inclui as parcelas futuras e é praticamente o limite usado.
- Vencimento sempre o próximo (antes podia mostrar uma data que já passou). Se a fatura fechou e ainda não foi paga, ela aparece primeiro.
- Lançamentos e parcelas vão para a fatura que o banco informa, quando ele informa.
- Estornos no cartão descontam do gasto do mês e da categoria, no app e nos avisos.

## 1.16.0 — 19/11/2026
- Relatórios em duas abas, Mês e Ano (a Visão anual virou a aba Ano).
- Aba Mês com resumo em frases, "Para onde vai a renda" e a evolução dos gastos separando contas fixas e dia a dia.
- Comparativo mostra só as maiores variações, com as outras categorias recolhidas; ranking de lugares e dias da semana consideram só o dia a dia.
- Orçamento: novo quadro "Quanto dá para o dia a dia" (renda menos contas fixas e o que você quer guardar) e a marca de onde cada meta deveria estar hoje.
- Faturas: previsão de fechamento da fatura aberta e resumo por categoria.

## 1.15.0 — 19/11/2026
- Gastos separados em contas fixas (aluguel, contas, assinaturas, parcelas) e dia a dia (mercado, delivery, transporte, compras).
- Visão geral nova: o topo mostra quanto ainda dá para gastar no mês e por dia, já separando as contas fixas, e como a renda está dividida.
- Ritmo do mês com a previsão até o fim do mês e a linha da renda.
- "Para onde foi o dinheiro" mostra só o dia a dia, com a marca de onde a meta deveria estar hoje.
- Novo quadro "Próximos vencimentos": contas fixas que ainda não caíram, faturas e parcelas.

## 1.14.2 — 19/11/2026
- Comparações do mês em andamento usam o mesmo período do mês anterior (Visão geral e Relatórios), e a fatura aberta é comparada com o mesmo ponto da fatura anterior. Antes, o mês incompleto parecia uma economia.
- Contas fixas (aluguel, luz, internet) separadas das assinaturas (streaming, apps, academia).
- Relatórios e Visão anual mostram, em tom claro, quanto ainda deve entrar no mês atual.
- As barras das faturas anteriores agora usam a escala certa.
- Ao reconectar um banco, os lançamentos não aparecem mais todos como "Nova".

## 1.14.1 — 19/11/2026
- Transações mostram o nome da categoria por extenso, discreto, com um pontinho na cor dela, no lugar da sigla.
- As janelas fecham ao clicar fora delas.

## 1.14.0 — 19/11/2026
- Logo novo: um V caligráfico, com um traço cheio e outro mais leve (o que entra e o que sai). Também nos ícones do celular e na aba do navegador.
- Nome com o subtítulo "finanças pessoais".
- Menu lateral em grupos (Planejar, Acompanhar), destaque mais leve na tela aberta e sua conta no rodapé, que leva aos Ajustes.

## 1.13.5 — 19/11/2026
- Barra do topo mais compacta: título, mês, filtro de conta e botões na mesma linha; nomes de conta longos não esticam mais o filtro.
- No computador, as listas de opções abrem no visual do app (claro e escuro), com busca por letra e navegação pelo teclado. No celular continua o seletor do sistema.

## 1.13.4 — 19/11/2026
- Ao abrir o link de confirmação, o app avisa que o e-mail foi confirmado (também quando o link abre em outro navegador) ou que o link expirou ou já foi usado.

## 1.13.3 — 19/11/2026
- Botão para reenviar o e-mail de confirmação, depois de criar a conta ou ao tentar entrar sem ter confirmado (um pedido por minuto).

## 1.13.2 — 19/11/2026
- Ao recarregar a página antes de conectar um banco, o menu completo não pisca mais antes do menu do tutorial.
- O app abre bem mais rápido ao recarregar: o aparelho lembra que seu acesso já foi liberado e confere em segundo plano, e a tela aparece sem esperar as transações chegarem.

## 1.13.1 — 19/11/2026
- Ajustes organizado em cartões (Pluggy, Bancos, Conta, Notificações, Aparência, Seus dados, Ajuda, Apagar dados), com índice ao lado em telas grandes.
- Durante a configuração, o menu mostra os passos do tutorial com o progresso e as telas que liberam depois de conectar um banco.

## 1.13.0 — 19/11/2026
- Ajustes virou uma página normal (#/ajustes), sem janela por cima; o que você digita não se perde quando os dados atualizam.
- Enquanto nenhum banco estiver conectado, o menu fica escondido e qualquer endereço leva ao tutorial.
- O tutorial pode ser reaberto a qualquer momento em Ajustes → Ajuda.

## 1.12.2 — 19/11/2026
- Tutorial e Ajustes explicam melhor os dois passos de um banco novo: autorizar no Meu Pluggy (Open Finance) e depois trazer para o Vellum.

## 1.12.1 — 19/11/2026
- Acesso liberado automaticamente quando a pessoa confirma o e-mail (ou entra com Google).
- E-mails de cadastro, recuperação de senha e troca de e-mail em português, no visual do Vellum.

## 1.12.0 — 19/11/2026
- Tela de entrada nova, pensada para o celular: entrar ou criar conta com e-mail e senha, ou com Google, e recuperar a senha.
- Tutorial no primeiro acesso: criar a conta no Meu Pluggy, a aplicação no Dashboard, colar e conferir o Client ID e o Secret e conectar o primeiro banco.

## 1.11.0 — 19/11/2026
- Versão do app no menu lateral (e em "Mais" no celular), com esta lista de novidades.
- A janela "Conectar banco" da Pluggy abre por cima dos Ajustes.
- Ajustes fecha ao clicar fora.
- A versão fica em um lugar só: este arquivo.
- Removida a opção de intermediário (Cloudflare Worker) dos Ajustes.

## 1.10.0 — 19/11/2026
- Conectar banco pelo próprio app (janela da Pluggy com o Meu Pluggy) e lista de bancos conectados com status, Renovar e remover.

## 1.9.2 — 19/11/2026
- Alimentação, Mercado, Restaurantes e Delivery conferidos pelo código do estabelecimento e pelo nome; Mercado Livre/Pago viram Compras online.

## 1.9.1 — 19/11/2026
- Orçamento: lista só com as categorias que têm meta, botão para tirar uma meta e "Limpar todas"; campos e seleções com visual novo.

## 1.9.0 — 18/11/2026
- Notificações quando o gasto chega perto da renda ou da meta de uma categoria, mesmo com o app fechado.
- Orçamento com resumo único e sugestão de metas pela média de 6 meses.

## 1.8.0 — 18/11/2026
- Cartões com o visual de cada banco (Itaú, Nubank, Ourocard, Sam's Club), nome e visual personalizáveis.

## 1.7.2 — 18/11/2026
- Renda prevista só com entradas regulares (sem apostas e valores variáveis); valores ao passar o mouse nos gráficos.

## 1.7.1 — 18/11/2026
- Projeção do mês sem multiplicar gastos pontuais; pagamento do cartão pela conta não conta em dobro; empréstimo recebido não é renda.

## 1.7.0 — 18/11/2026
- App instalável na Tela de Início, funcionando sem internet; categorias personalizadas; dividir uma compra; testes automáticos.

## 1.6.0 — 18/11/2026
- Conta corrente com renda automática; telas de Faturas, Objetivos e Visão anual; relatórios em PDF.

## 1.5.0 — 18/11/2026
- Transações salvas na conta, ajustes salvos por item e lista de e-mails com acesso.

## 1.4.1 — 18/11/2026
- Pagamento de fatura por Pix deixa de contar como estorno.

## 1.4.0 — 18/11/2026
- Login com Google (Supabase) e trava com Face ID.

## 1.3.0 — 18/11/2026
- Visual novo, várias rendas e sincronização entre aparelhos.

## 1.2.0 — 18/11/2026
- Renda do mês, modo escuro novo e categorias clicáveis.

## 1.1.0 — 18/11/2026
- Gestão completa de gastos: orçamento, parcelas e assinaturas, empréstimos e relatórios.

## 1.0.0 — 18/11/2026
- Primeira versão: cartões pela Pluggy, usando o GET /v2/transactions.
