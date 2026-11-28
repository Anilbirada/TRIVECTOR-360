import { Router } from 'express';
import { getDashboardKpis, getMonthlyRevenueChart, getTopSellingProducts } from './reports.service.js';

const router = Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.get('/kpis', wrap(async (_req, res) => {
  const kpis = await getDashboardKpis();
  res.json(kpis);
}));

router.get('/revenue-trend', wrap(async (_req, res) => {
  const trend = await getMonthlyRevenueChart();
  res.json(trend);
}));

router.get('/top-products', wrap(async (_req, res) => {
  const top = await getTopSellingProducts();
  res.json(top);
}));

export default router;
