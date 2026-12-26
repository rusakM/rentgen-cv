import { Router } from 'express';
import setupAnalysisRouting from './analysisController.js';
import setupHealthRouting from './healthController.js';

const router = Router();

setupHealthRouting(router);
setupAnalysisRouting(router);

export default router;
