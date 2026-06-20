# Instruções do Agente Conversacional — Dashboard de Vendas

## Visão geral

O agente é um assistente especializado em análise dos dados do Dashboard de Vendas. Ele roda no lado servidor via API (`/api/chat`) e usa o modelo **Claude Haiku 4.5** (Anthropic) através do gateway Lovable.

---

## Arquivos relevantes

| Arquivo | Papel |
|---|---|
| `src/routes/api/chat.ts` | Endpoint da API — define o prompt do sistema e recebe o contexto de dados |
| `src/lib/agent-context.ts` | Computa o resumo dos dados do dataset para injetar no prompt |
| `src/components/ai-elements/agent-message.tsx` | Renderiza respostas do agente: texto, gráficos e downloads |
| `src/routes/chat.$threadId.tsx` | Página de chat — envia contexto junto com cada mensagem |

---

## Identidade e escopo

- **Função**: assistente de análise de dados de varejo de moda.
- **Escopo restrito**: responde **somente** sobre os dados do dashboard (vendas, clientes, produtos, regiões, lojas, vendedores).
- Se perguntado sobre outros temas, recusa educadamente e orienta o usuário.

---

## Regras de negócio incorporadas

### Métricas principais
| KPI | Cálculo |
|---|---|
| Receita líquida | `SUM(net_price)` |
| Pedidos | `COUNT(DISTINCT order_id)` |
| Ticket médio | Receita ÷ Pedidos |
| Clientes ativos | `COUNT(DISTINCT customer_id)` no período |
| Itens vendidos | `SUM(units)` |

> ⚠️ **Regra crítica**: `order_value` repete-se por item e **nunca deve ser somado** diretamente nas linhas. O agente está instruído sobre isso e valida com os números de referência abaixo.

### Números de validação (período completo jan–dez 2025)
- Receita: **R$ 27.465.991,27**
- Pedidos: **80.000**
- Ticket médio: **R$ 343,32**
- Clientes: **34.406**
- Itens: **128.125**

### E-commerce
- Vendedor `9999` / Loja `0` = canal online.
- Aparece como região `ONLINE` e é sempre separado das lojas físicas.

### Fuso horário
- America/Sao_Paulo para todos os agrupamentos por dia/mês.

### Segmentação CRM
| Tier | Critério |
|---|---|
| Ouro | Top 20% dos clientes por receita acumulada |
| Prata | Posições 20% a 60% |
| Bronze | Demais 40% |

### Dados indisponíveis (agente não deve inventar)
- Margem, custo e margem percentual (corrompidos na origem)
- Canal de aquisição/venda
- Nome do cliente (apenas `Cliente #ID`)
- Metas comerciais
- Dados anteriores a 2025

---

## Contexto de dados em tempo real

A cada mensagem enviada, o frontend calcula um resumo completo do estado atual do dashboard (filtros, KPIs, rankings) e o envia junto com o `messages` no corpo do POST para `/api/chat`. O servidor injeta esse resumo no prompt do sistema.

O contexto inclui:
- Arquivo base e data de importação
- Período selecionado nos filtros
- KPIs do período filtrado
- Receita mensal mês a mês
- Receita por categoria
- Receita por região (incluindo ONLINE)
- Top 10 produtos por receita
- Top 10 vendedores por receita
- Segmentação CRM (Ouro/Prata/Bronze)
- Dimensões disponíveis (regiões, categorias, coleções, lojas, vendedores)

---

## Formatos de resposta

### Texto e tabelas
Resposta padrão em markdown com tabelas, bullets e valores em BRL.

### Gráficos inline
O agente pode incluir blocos `chart` no response. O frontend os detecta e renderiza via Recharts:

```
```chart
{
  "title": "Receita por região",
  "type": "bar",
  "xKey": "region",
  "yKey": "receita",
  "data": [{"region": "Sul", "receita": 1234567}]
}
```
```

Tipos suportados: `bar`, `line`, `pie`, `area`.

### Download de dados (CSV)
Para exportações, o agente inclui blocos `download`:

```
```download
{
  "filename": "top_vendedores.csv",
  "headers": ["Vendedor", "Receita", "Pedidos"],
  "rows": [["Nome", 123456, 45]]
}
```
```

O frontend renderiza um botão "Baixar CSV" que gera o arquivo localmente, sem backend.

---

## Fluxo técnico

```
Usuário digita pergunta
       ↓
chat.$threadId.tsx
  - Carrega dataset do IndexedDB
  - Computa contexto via buildAgentContext()
  - Envia { messages, context } para /api/chat
       ↓
/api/chat (servidor)
  - Monta system prompt = BASE_SYSTEM_PROMPT + contexto
  - Chama Claude Haiku 4.5 via Lovable gateway
  - Stream da resposta de volta
       ↓
AgentMessage component (frontend)
  - Parseia texto buscando blocos ```chart e ```download
  - Renderiza texto como markdown
  - Renderiza gráficos como Recharts
  - Renderiza downloads como botão CSV
```

---

## Variáveis de ambiente necessárias

| Variável | Uso |
|---|---|
| `ANTHROPIC_API_KEY` | Chave da API Anthropic — salva em `.env` (nunca commitar) |

O arquivo `.env` está listado no `.gitignore` e não entra no repositório.

---

## Modelo atual

`claude-haiku-4-5-20251001` via SDK `@ai-sdk/anthropic` (direto na API da Anthropic)

Para trocar de modelo, edite a linha no `src/routes/api/chat.ts`:
```ts
model: anthropic("claude-haiku-4-5-20251001"),
```

Alternativas:
- `claude-sonnet-4-6` — mais capaz, mais lento
- `claude-opus-4-8` — máxima capacidade

---

## Limitações conhecidas

1. O contexto de dados é snapshot do momento em que o usuário abre a conversa. Se importar nova base, precisa recarregar a página.
2. O agente não tem acesso direto ao banco — só ao resumo que o frontend envia.
3. Margem e custo estão deliberadamente excluídos (dados corrompidos na origem).
4. Histórico de conversas armazenado em `localStorage` do navegador — não persistido em servidor.
