import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, HttpError } from '../middleware/http.js';
import { estimateFoodNutrition, searchNutritionFoods } from '../lib/nutrition.js';

const router = Router();

const estimateSchema = z.object({
  name: z.string().trim().min(1, 'Enter a food name.').max(200),
  servingSize: z.string().trim().min(1, 'Enter a serving size.').max(100),
  servings: z.coerce.number().finite().gt(0, 'Number of servings must be greater than zero.').max(100),
  details: z.string().max(1000).optional().default(''),
});

// POST /api/nutrition/estimate  -> { calories, protein, carbs, fat, matchedName, source, isEstimated, servingSize, servings, note }
router.post('/estimate', asyncHandler(async (req, res) => {
  const input = estimateSchema.parse(req.body);
  try {
    res.json(estimateFoodNutrition(input));
  } catch (err) {
    throw new HttpError(400, err.message);
  }
}));

// GET /api/nutrition/search?q=biry
router.get('/search', asyncHandler(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : '';
  res.json(searchNutritionFoods(q));
}));

export default router;
