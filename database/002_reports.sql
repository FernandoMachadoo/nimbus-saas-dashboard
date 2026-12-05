-- Consultas de conferência: batem com os números exibidos no dashboard.

-- MRR atual
SELECT SUM(monthly_amount) AS mrr
FROM subscriptions
WHERE started_at <= NOW()
  AND (canceled_at IS NULL OR canceled_at > NOW());

-- Clientes e receita por plano
SELECT plan, COUNT(*) AS customers, SUM(monthly_amount) AS revenue
FROM subscriptions
WHERE started_at <= NOW()
  AND (canceled_at IS NULL OR canceled_at > NOW())
GROUP BY plan
ORDER BY revenue DESC;

-- Churn dos últimos 30 dias (0 a 100): dos ativos no início do período, quantos cancelaram nele.
-- Quem assinou durante o período fica fora do numerador e do denominador.
SELECT COALESCE(ROUND(
    100.0 * COUNT(*) FILTER (WHERE canceled_at IS NOT NULL AND canceled_at <= NOW())
    / NULLIF(COUNT(*), 0), 2
), 0) AS churn_pct
FROM subscriptions
WHERE started_at <= NOW() - INTERVAL '30 days'
  AND (canceled_at IS NULL OR canceled_at > NOW() - INTERVAL '30 days');
