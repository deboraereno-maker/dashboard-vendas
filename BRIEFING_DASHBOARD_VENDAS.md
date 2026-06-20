# Briefing — conexão do Dashboard de Vendas com dados reais

## Objetivo

Substituir somente os dados fictícios da página **Dashboard de Vendas** (rota /) pelos dados de Bases_Workshop.xlsx.

Fora de escopo: CRM, agente/chat, funil comercial e qualquer reescrita do histórico Git publicado.

## Decisões confirmadas pelo negócio

- Bases_Workshop.xlsx é uma base real de produção.
- A atualização dos dados será feita por upload de arquivo.
- Serão fornecidas bases separadas de metas e de cadastro de clientes.
- “Clientes ativos” significa clientes que compraram no período selecionado.
- Datas, dias e meses devem ser fechados no fuso de Brasília/São Paulo (America/Sao_Paulo).
- Canal de venda ainda não possui fonte confirmada e permanece fora do MVP.

## Diagnóstico atual

- A tela está em **src/routes/index.tsx** e lê todos os números de **src/lib/mock-data.ts**.
- Não há camada de banco de dados ou integração de vendas configurada.
- A tela diz 2026, mas o arquivo contém vendas de **01/01/2025 a 25/12/2025**.
- A linguagem atual (contratos, serviços de RH e FinanceRH) não corresponde à base, que contém varejo de moda, pedidos, lojas, vendedores e SKUs.

## Estrutura recebida

### sales_history_rows — fatos de venda

128.125 linhas, 80.000 pedidos e 14 campos.

- chave da linha: order_id + order_line_id;
- relacionamentos: seller_id, store_id, sku_id e customer_id;
- receita líquida da linha: net_price;
- valor total do pedido: order_value;
- desconto: discount_pct;
- quantidade: units.

Regra crítica: **order_value está repetido em cada item do pedido e nunca pode ser somado diretamente na tabela de linhas.** Para receita, usar SUM(net_price); para valor por pedido, agrupar primeiro por order_id. As duas formas reconciliam em R$ 27.465.991,27.

### sales_org — estrutura comercial

801 vendedores, 81 lojas e 6 campos.

- seller_id identifica o vendedor;
- store_id identifica a loja;
- dimensões: vendedor, loja, nível da loja e região;
- vendedor 9999 / loja 0 representa o e-commerce.

### catalog — catálogo

6.000 SKUs, 1.496 produtos e 11 campos.

- sku_id liga o catálogo às vendas;
- product_id reúne tamanhos/variações do mesmo produto;
- dimensões: produto, categoria, coleção, mês de lançamento e tamanho.

## Qualidade e limitações

Os relacionamentos principais estão íntegros: não há vendas sem SKU, vendedor ou loja correspondente, nem chaves duplicadas nas entidades principais.

Problemas:

- 431 valores de unit_cost nas vendas estão como datas;
- 2.724 valores de margin_value estão como datas;
- 19 valores de unit_cost no catálogo estão como datas;
- 5.744 valores de margin_pct são maiores que 1 e aparentam escala/formato incorreto.

Consequência: **não publicar margem, custo ou margem percentual na primeira entrega**. Receita, pedidos, ticket, clientes, produtos, vendedores, lojas e regiões podem ser publicados.

Não existem no arquivo:

- metas comerciais;
- canal de aquisição/venda;
- nome ou segmento do cliente;
- cadastro com status de cliente ativo;
- dados anteriores a 2025.

## Regras de negócio do MVP

Todas as métricas devem responder aos mesmos filtros. Usar America/Sao_Paulo para agrupamentos por dia e mês.

| Indicador            | Cálculo                                |
| -------------------- | -------------------------------------- |
| Receita líquida      | SUM(net_price)                         |
| Pedidos              | COUNT(DISTINCT order_id)               |
| Ticket médio         | receita líquida / pedidos              |
| Clientes compradores | COUNT(DISTINCT customer_id) no período |
| Itens vendidos       | SUM(units)                             |
| Desconto médio       | média ponderada pelo preço de lista    |

Validação para todo o período:

- receita líquida: **R$ 27.465.991,27**;
- pedidos: **80.000**;
- ticket médio: **R$ 343,32**;
- clientes compradores: **34.406**;
- itens vendidos: **128.125**.

Na interface, o indicador pode ser chamado de **Clientes ativos**, definido como clientes distintos que compraram no período selecionado.

## Adaptação da tela

Manter o estilo atual e trocar conteúdo e alimentação:

1. Cabeçalho: remover “dados de demonstração”, exibir o intervalo selecionado e não fixar 2026.
2. Cards: Receita líquida, Pedidos, Ticket médio e Clientes ativos.
3. Gráfico principal: “Receita mensal”. Remover a meta enquanto não houver fonte. Mostrar comparação anterior somente quando existir período comparável.
4. Produtos: receita por categoria e Top 10 produtos. Agrupar produto por product_id + product_name, não por SKU/tamanho.
5. Segundo gráfico: substituir “Mix por Canal de Venda” por “Receita por região”, incluindo ONLINE.
6. Tabela final: substituir “Top Clientes” por “Top Vendedores”, com vendedor, loja, região, pedidos e receita. Se o negócio mantiver clientes, exibir “Cliente #ID” até chegar o cadastro.
7. Filtros: período, região, loja, vendedor, categoria e coleção. Listas dependentes devem respeitar os filtros anteriores.

## Arquitetura recomendada

Não ler o XLSX no navegador e não converter as 128 mil linhas em TypeScript. A importação deve ocorrer no servidor.

### Ingestão idempotente

1. Receber o XLSX por uma área administrativa de upload restrita a usuários autorizados.
2. Validar abas e colunas obrigatórias.
3. Normalizar tipos, datas UTC e casas decimais.
4. Aplicar upsert nas dimensões.
5. Aplicar upsert nas vendas por order_id + order_line_id.
6. Registrar arquivo, horário, quantidades lida/inserida/atualizada/rejeitada.
7. Colocar inválidos em quarentena, sem derrubar a carga inteira.
8. Invalidar ou atualizar os agregados do dashboard.

Usar o banco relacional já adotado no ambiente. Se ainda não houver banco, Postgres/Supabase é adequado para o volume e para Lovable. Credenciais nunca devem ir ao frontend.

Modelo mínimo:

- sales_order_lines: linhas de venda, chave composta order_id + order_line_id;
- sellers: vendedor e vínculo com loja;
- stores: loja, nível e região;
- products: produto;
- skus: SKU, tamanho, preço e dimensões;
- sales_import_runs: auditoria das cargas;
- sales_import_errors: rejeitados e motivo.

Usar decimal/numeric para dinheiro, não ponto flutuante. IDs devem permanecer identificadores.

### API agregada

Exemplo:

GET /api/sales/dashboard?from=2025-01-01&to=2025-12-31&region=&storeId=&sellerId=&category=&collection=

Formato:

```json
{
  "period": { "from": "2025-01-01", "to": "2025-12-31", "timezone": "America/Sao_Paulo" },
  "kpis": {
    "netRevenue": 27465991.27,
    "orders": 80000,
    "averageOrderValue": 343.32,
    "activeCustomers": 34406
  },
  "monthlyRevenue": [],
  "revenueByCategory": [],
  "revenueByRegion": [],
  "topProducts": [],
  "topSellers": [],
  "filterOptions": {}
}
```

A API deve validar filtros, devolver números (não strings monetárias), aplicar os mesmos filtros a todos os blocos, limitar rankings e nunca enviar as linhas brutas ao frontend.

No React:

- substituir os imports de mock-data.ts por consulta com TanStack Query;
- formatar moeda apenas na camada visual;
- implementar carregamento, vazio e erro;
- manter dados anteriores durante troca de filtro;
- remover somente os mocks de vendas após validar a nova tela; não mexer nos mocks do CRM.

## Segurança e operação

- importação somente para usuário autorizado;
- validar extensão, tamanho e estrutura;
- usar staging/transação antes de promover a carga;
- criar índices por data, vendedor, loja, SKU e cliente;
- reimportar o mesmo arquivo não pode duplicar vendas;
- não registrar dados sensíveis desnecessários.

## Critérios de aceite

1. Os cinco números de validação conferem no período completo.
2. A soma mensal e a soma por categoria conferem com a receita total.
3. Filtros alteram cards, gráficos e rankings de forma consistente.
4. E-commerce aparece como ONLINE.
5. Nenhum componente inventa meta, canal, segmento ou nome de cliente.
6. Nenhum KPI soma order_value diretamente nas linhas.
7. Custos e margens corrompidos não afetam os KPIs publicados.
8. Reimportar mantém 80.000 pedidos e 128.125 linhas.
9. CRM e agente permanecem inalterados.
10. Build, lint e testes da agregação passam antes do commit.
11. Não rebasear, fazer force push ou reescrever commits publicados, por causa da sincronização com Lovable.

## Próximas definições necessárias

1. Receber o layout das futuras bases de metas e cadastro de clientes.
2. Definir se essas bases serão carregadas na mesma tela de upload ou em áreas separadas.
3. Confirmar se haverá uma fonte futura para canal de venda.
