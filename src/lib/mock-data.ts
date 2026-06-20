// Dados fictícios — substituir por dados reais do time de desenvolvimento.

export const monthlyRevenue = [
  { month: "Jan", receita: 285000, meta: 300000 },
  { month: "Fev", receita: 312000, meta: 300000 },
  { month: "Mar", receita: 298000, meta: 310000 },
  { month: "Abr", receita: 345000, meta: 320000 },
  { month: "Mai", receita: 389000, meta: 340000 },
  { month: "Jun", receita: 412000, meta: 360000 },
  { month: "Jul", receita: 398000, meta: 380000 },
  { month: "Ago", receita: 445000, meta: 400000 },
  { month: "Set", receita: 478000, meta: 420000 },
  { month: "Out", receita: 502000, meta: 440000 },
  { month: "Nov", receita: 531000, meta: 460000 },
  { month: "Dez", receita: 568000, meta: 480000 },
];

export const productSales = [
  { produto: "Outplacement Executivo", receita: 1850000, vendas: 124 },
  { produto: "Outplacement Gerencial", receita: 1240000, vendas: 218 },
  { produto: "Recolocação em Grupo", receita: 890000, vendas: 56 },
  { produto: "Coaching de Carreira", receita: 640000, vendas: 312 },
  { produto: "Assessment & DISC", receita: 420000, vendas: 487 },
  { produto: "Consultoria RH", receita: 1120000, vendas: 38 },
];

export const channelSales = [
  { canal: "Indicação", receita: 2480000, share: 38 },
  { canal: "Vendas Diretas", receita: 1860000, share: 28 },
  { canal: "Parcerias", receita: 1240000, share: 19 },
  { canal: "Inbound Marketing", receita: 720000, share: 11 },
  { canal: "Eventos & RH Brasil", receita: 280000, share: 4 },
];

export const topClients = [
  { cliente: "Banco Iguaçu S.A.", segmento: "Financeiro", receita: 485000, contratos: 18 },
  { cliente: "TechNova Brasil", segmento: "Tecnologia", receita: 412000, contratos: 24 },
  { cliente: "Grupo Aurora Varejo", segmento: "Varejo", receita: 386000, contratos: 32 },
  { cliente: "Mineração Vale Verde", segmento: "Indústria", receita: 358000, contratos: 12 },
  { cliente: "Construtora Horizonte", segmento: "Construção", receita: 312000, contratos: 9 },
  { cliente: "Energia Sul-Brasil", segmento: "Energia", receita: 289000, contratos: 14 },
  { cliente: "Farma Plus Saúde", segmento: "Saúde", receita: 264000, contratos: 11 },
  { cliente: "Logística Andina", segmento: "Logística", receita: 218000, contratos: 8 },
];

export const segments = [
  { segmento: "Enterprise (>1000)", clientes: 12, receita: 2840000, ticketMedio: 236666, ltv: 980000 },
  { segmento: "Large (250-1000)", clientes: 28, receita: 1920000, ticketMedio: 68571, ltv: 312000 },
  { segmento: "Mid-Market (50-250)", clientes: 54, receita: 1240000, ticketMedio: 22962, ltv: 98000 },
  { segmento: "SMB (<50)", clientes: 86, receita: 580000, ticketMedio: 6744, ltv: 24000 },
];

export const segmentDistribution = [
  { name: "Enterprise", value: 2840000, color: "var(--chart-1)" },
  { name: "Large", value: 1920000, color: "var(--chart-2)" },
  { name: "Mid-Market", value: 1240000, color: "var(--chart-3)" },
  { name: "SMB", value: 580000, color: "var(--chart-4)" },
];

export const crmPipeline = [
  { etapa: "Prospect", clientes: 142, valor: 2840000 },
  { etapa: "Qualificado", clientes: 86, valor: 1920000 },
  { etapa: "Proposta", clientes: 48, valor: 1480000 },
  { etapa: "Negociação", clientes: 24, valor: 980000 },
  { etapa: "Fechado", clientes: 18, valor: 720000 },
];

export function formatBRL(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}
