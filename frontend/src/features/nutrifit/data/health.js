export function calculateBMI(weight, height) {
  const w = Number(weight), h = Number(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
  const value = Math.round(w / ((h / 100) ** 2) * 10) / 10;
  return { value, category: value < 18.5 ? 'Underweight' : value < 25 ? 'Healthy range' : value < 30 ? 'Overweight' : 'Obesity range' };
}
export function nutritionTotals(meals) {
  return meals.reduce((totals, meal) => ({ calories: totals.calories + Number(meal.calories), protein: totals.protein + Number(meal.protein), carbs: totals.carbs + Number(meal.carbs), fat: totals.fat + Number(meal.fat) }), { calories: 0, protein: 0, carbs: 0, fat: 0 });
}
export function sleepHours(bedtime, wakeup) {
  if (!bedtime || !wakeup) return 0;
  const [bh, bm] = bedtime.split(':').map(Number), [wh, wm] = wakeup.split(':').map(Number);
  const minutes = ((wh * 60 + wm) - (bh * 60 + bm) + 1440) % 1440;
  return Math.round(minutes / 60 * 10) / 10;
}
