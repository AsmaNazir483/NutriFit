import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateFoodNutrition, searchNutritionFoods } from '../src/lib/nutrition.js';

test('known food is matched and scaled by servings', () => {
  const r = estimateFoodNutrition({ name: 'Roti', servingSize: '1 medium piece', servings: 2, details: '' });
  assert.equal(r.matchedName, 'Roti');
  assert.equal(r.calories, 240);
});

test('unknown food falls back to a labelled estimate', () => {
  const r = estimateFoodNutrition({ name: 'Mystery stew', servingSize: '1 bowl', servings: 1 });
  assert.equal(r.matchedName, null);
  assert.equal(r.isEstimated, true);
});

test('invalid servings are rejected', () => {
  assert.throws(() => estimateFoodNutrition({ name: 'Roti', servingSize: '1 piece', servings: 0 }));
});

test('search finds foods by alias', () => {
  assert.ok(searchNutritionFoods('dahi').some(f => f.name === 'Yogurt'));
});
