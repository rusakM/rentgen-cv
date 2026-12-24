import { Router } from 'express';
import setupHealthRouting from './healthController.js';

const router = Router();

setupHealthRouting(router);

export default router;
