import { describe, expect, it } from 'vitest';
import { estimateFoodNutrition, scaleNutrition, servingRatio } from './nutrition';

 describe('Automatic nutrition calculation', () => {
  it('doubles every nutrient for two servings', () => {
   expect(scaleNutrition({ calories:300, protein:7, carbs:40, fat:13 }, 2)).toEqual({ calories:600, protein:14, carbs:80, fat:26 });
  });
  it('uses a known Pakistani food without asking for manual macros', () => {
   const result = estimateFoodNutrition({ name:'Chicken Biryani', servingSize:'1 medium bowl', servings:2, details:'' });
   expect(result).toMatchObject({ calories:860, protein:44, carbs:104, fat:30, source:'Mock nutrition database', isEstimated:true });
  });
  it('adjusts a 200 g serving against a 100 g database serving', () => {
   expect(servingRatio('200 g', '100 g')).toBe(2);
   expect(estimateFoodNutrition({ name:'Chicken', servingSize:'200 g', servings:1, details:'' })).toMatchObject({ calories:330, protein:62, fat:7.2 });
  });
  it('uses a clearly labeled simulated AI fallback for unmatched foods', () => {
   const result = estimateFoodNutrition({ name:'Homemade rainbow casserole', servingSize:'1 medium bowl', servings:1, details:'baked with vegetables' });
   expect(result.source).toBe('Simulated AI estimate');
   expect(result.matchedName).toBeNull();
   expect(result.isEstimated).toBe(true);
  });
  it('accounts for optional cooking details and rejects invalid servings', () => {
   const plain = estimateFoodNutrition({ name:'Mixed Vegetables', servingSize:'1 cup', servings:1, details:'' });
   const fried = estimateFoodNutrition({ name:'Mixed Vegetables', servingSize:'1 cup', servings:1, details:'fried in oil' });
   expect(fried.calories - plain.calories).toBe(80);
   expect(fried.fat - plain.fat).toBe(9);
   expect(() => scaleNutrition({ calories:100, protein:2, carbs:10, fat:3 }, 0)).toThrow('greater than zero');
  });
 });
