import { Router } from 'express';
import setupAnalysisRouting from './analysisController.js';
import setupHealthRouting from './healthController.js';
import setupPaymentsRouting from './paymentsController.js';
import setupReportsRouting from './reportsController.js';
import setupWebhookRouting from './webhookController.js';

const router = Router();
export const webhookRouter = Router();

setupWebhookRouting(webhookRouter);

setupHealthRouting(router);
setupAnalysisRouting(router);
setupPaymentsRouting(router);
setupReportsRouting(router);

export default router;
