import { nutritionFoods } from './nutritionDatabase.js';

const round = (value, digits = 1) => Number(Number(value).toFixed(digits));
const normalize = value => String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, ' ').trim();

export function scaleNutrition(perServing, servings) {
 const count = Number(servings);
 if (!Number.isFinite(count) || count <= 0) throw new Error('Number of servings must be greater than zero.');
 return {
  calories: round(Number(perServing.calories) * count, 0),
  protein: round(Number(perServing.protein) * count),
  carbs: round(Number(perServing.carbs) * count),
  fat: round(Number(perServing.fat) * count),
 };
}

function parseServing(value) {
 const match = normalize(value).match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
 if (!match) return null;
 const aliases = { grams:'g', gram:'g', kilograms:'kg', kilogram:'kg', milliliters:'ml', milliliter:'ml', cups:'cup', pieces:'piece', 'medium pieces':'medium piece', bowls:'bowl', 'medium bowls':'medium bowl', slices:'slice', 'medium slices':'medium slice', eggs:'egg' };
 const rawUnit = match[2] || 'serving';
 return { amount:Number(match[1]), unit:aliases[rawUnit] || rawUnit };
}

export function servingRatio(requestedServing, databaseServing) {
 const requested = parseServing(requestedServing), base = parseServing(databaseServing);
 if (!requested || !base || requested.unit !== base.unit || base.amount <= 0) return 1;
 return requested.amount / base.amount;
}

export function findNutritionFood(foodName, foods = nutritionFoods) {
 const name = normalize(foodName);
 if (!name) return null;
 const exact = foods.find(food => [food.name, ...(food.aliases || [])].some(alias => normalize(alias) === name));
 if (exact) return exact;
 return [...foods].sort((a, b) => b.name.length - a.name.length).find(food => {
  const knownName = normalize(food.name);
  return knownName.length > 4 && name.includes(knownName);
 }) || null;
}

function cookingAdjustment(details) {
 const text = normalize(details);
 let adjustment = { calories:0, protein:0, carbs:0, fat:0 };
 if (/fried|ghee|oil|butter|cream/.test(text)) adjustment = { ...adjustment, calories:80, fat:9 };
 if (/sugar|honey|sweetened/.test(text)) adjustment = { ...adjustment, calories:adjustment.calories + 60, carbs:15 };
 if (/cheese|paneer/.test(text)) adjustment = { ...adjustment, calories:adjustment.calories + 90, protein:5, fat:adjustment.fat + 7 };
 return adjustment;
}

function genericEstimate(foodName) {
 const name = normalize(foodName);
 if (/fruit|apple|banana|mango|orange|melon/.test(name)) return { calories:95, protein:1, carbs:25, fat:0.3 };
 if (/salad|vegetable|sabzi/.test(name)) return { calories:120, protein:5, carbs:15, fat:5 };
 if (/rice|biryani|pulao/.test(name)) return { calories:350, protein:12, carbs:55, fat:9 };
 if (/curry|karahi|gosht|korma/.test(name)) return { calories:350, protein:20, carbs:12, fat:24 };
 if (/cake|dessert|kheer|halwa|sweet/.test(name)) return { calories:320, protein:6, carbs:48, fat:11 };
 if (/soup/.test(name)) return { calories:140, protein:10, carbs:15, fat:4 };
 return { calories:250, protein:8, carbs:30, fat:10 };
}

export function estimateFoodNutrition(input, foods = nutritionFoods) {
 const name = String(input.name || '').trim();
 const servingSize = String(input.servingSize || '').trim();
 if (!name) throw new Error('Enter a food name.');
 if (!servingSize) throw new Error('Enter a serving size.');
 const food = findNutritionFood(name, foods);
 const base = food || genericEstimate(name);
 const baseServing = food?.servingSize || servingSize;
 const ratio = servingRatio(servingSize, baseServing);
 const totals = scaleNutrition(base, Number(input.servings) * ratio);
 const adjustment = cookingAdjustment(input.details);
 const adjusted = {
  calories:round(totals.calories + adjustment.calories, 0),
  protein:round(totals.protein + adjustment.protein),
  carbs:round(totals.carbs + adjustment.carbs),
  fat:round(totals.fat + adjustment.fat),
 };
 return {
  ...adjusted,
  matchedName:food?.name || null,
  source:food ? 'Mock nutrition database' : 'Simulated AI estimate',
  isEstimated:true,
  servingSize,
  servings:Number(input.servings),
  note:food
   ? `Based on ${food.servingSize}; adjusted for your serving size and number of servings.`
   : 'No close database match. This broad estimate needs your review; ingredients and cooking details can improve a future backend estimate.',
 };
}

export function searchNutritionFoods(query, foods = nutritionFoods) {
 const text = normalize(query);
 if (!text) return [];
 return foods.filter(food => [food.name, ...(food.aliases || [])].some(value => normalize(value).includes(text))).slice(0, 6);
}
