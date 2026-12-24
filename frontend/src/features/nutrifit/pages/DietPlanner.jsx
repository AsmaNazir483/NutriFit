import { useEffect, useState } from 'react';
import { Plus, Sparkles, Pencil, Trash2, Search, Flame, Beef, Wheat, Droplets, LoaderCircle, Calculator, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { useNutriFit } from '../store';
import { mealPlanTemplate } from '../data/mockData';
import { todayISO } from '../data/dates';
import MealCategoryIcon from '../components/MealCategoryIcon';
import { nutritionTotals } from '../data/health';
import { nutritionService } from '../services/api';
import { PageHeading, Panel, StatCard, Button, Modal, Field, EmptyState, Progress } from '../components/ui';

const categories = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
const blankFood = { name:'', category:'Breakfast', servingSize:'1 medium bowl', servings:'1', details:'' };

export default function DietPlanner() {
 const { meals, setMeals } = useNutriFit();
 const [date, setDate] = useState(todayISO());
 const [query, setQuery] = useState('');
 const [foodResults, setFoodResults] = useState([]);
 const [foodSearchError, setFoodSearchError] = useState('');
 const [editing, setEditing] = useState(null);
 const [editorType, setEditorType] = useState('new');
 const [step, setStep] = useState('details');
 const [form, setForm] = useState(blankFood);
 const [estimate, setEstimate] = useState(null);
 const [calculating, setCalculating] = useState(false);
 const [calculationError, setCalculationError] = useState('');
 const [remove, setRemove] = useState(null);
 const [generator, setGenerator] = useState(false);
 const [generating, setGenerating] = useState(false);
 const [plan, setPlan] = useState(null);
 const [preferences, setPreferences] = useState({ goal:'Stay fit & healthy', diet:'Balanced', food:'', budget:'Moderate', allergies:'', activity:'Moderately active' });
 const today = meals.filter(meal => meal.date === date);
 const totals = nutritionTotals(today);

 useEffect(() => {
  let active = true;
  if (!query.trim()) { setFoodResults([]); setFoodSearchError(''); return undefined; }
  nutritionService.search(query).then(results => {
   if (active) { setFoodResults(results); setFoodSearchError(''); }
  }).catch(() => {
   if (active) { setFoodResults([]); setFoodSearchError('Food lookup is unavailable. You can still use Add meal to calculate an estimate.'); }
  });
  return () => { active = false; };
 }, [query]);

 const changeFood = event => setForm(current => ({ ...current, [event.target.name]:event.target.value }));
 const closeEditor = () => { setEditing(null); setEstimate(null); setCalculationError(''); setCalculating(false); };
 const openMeal = (meal = null, category = 'Breakfast') => {
  setCalculationError('');
  setEditorType(meal ? 'edit' : 'new');
  if (meal) {
   setForm({ name:meal.name, category:meal.category, servingSize:meal.servingSize || meal.quantity, servings:String(meal.servings || 1), details:meal.details || '' });
   setEstimate({ calories:meal.calories, protein:meal.protein, carbs:meal.carbs, fat:meal.fat, source:meal.nutritionSource || 'Existing meal estimate', note:'Review or update these estimated values before saving.', isEstimated:true });
   setStep('review');
  } else {
   setForm({ ...blankFood, category });
   setEstimate(null);
   setStep('details');
  }
  setEditing(meal?.id || 'new');
 };
 const openLibraryFood = food => {
  setEditorType('new');
  setForm({ ...blankFood, name:food.name, servingSize:food.servingSize, category:'Snacks' });
  setEstimate(null);
  setCalculationError('');
  setStep('details');
  setEditing('new');
 };
 const calculate = async event => {
  event.preventDefault();
  setCalculating(true);
  setCalculationError('');
  try {
   const result = await nutritionService.estimate(form);
   setEstimate(result);
   setStep('review');
  } catch (err) {
   console.error('Nutrition calculation failed:', err);
   setCalculationError(err.message || 'Nutrition could not be calculated right now. Nothing has been added.');
  } finally {
   setCalculating(false);
  }
 };
 const save = event => {
  event.preventDefault();
  const item = {
   ...form,
   ...estimate,
   id:editing === 'new' ? crypto.randomUUID() : editing,
   date,
   quantity:`${estimate.servings || form.servings} × ${form.servingSize}`,
   servings:Number(form.servings),
   calories:Number(estimate.calories), protein:Number(estimate.protein), carbs:Number(estimate.carbs), fat:Number(estimate.fat),
   nutritionSource:estimate.source,
  };
  setMeals(items => editing === 'new' ? [...items, item] : items.map(meal => meal.id === editing ? item : meal));
  closeEditor();
  toast.success(editing === 'new' ? 'Food added. Daily nutrition totals updated.' : 'Food updated. Daily nutrition totals updated.');
 };
 const generate = async event => {
  event.preventDefault();
  setGenerating(true);
  await new Promise(resolve => setTimeout(resolve, 900));
  const vegetarian = /Vegetarian|Vegan/.test(preferences.diet);
  const allergyText = preferences.allergies.toLowerCase();
  const base = mealPlanTemplate.map((meal, index) => ({ ...meal, id:crypto.randomUUID(), date, ...(vegetarian && index === 1 ? { name:'Lentil & vegetable rice bowl', protein:22, calories:480 } : {}), ...(vegetarian && index === 2 ? { name:'Roasted vegetables & chickpeas', protein:20, calories:510 } : {}) }));
  const adjusted = base.map((meal, index) => {
   if (allergyText && ((/dairy|milk|yogurt/.test(allergyText) && index === 3) || (/nut/.test(allergyText) && index === 3) || (/fish|salmon/.test(allergyText) && index === 2) || (/oat|gluten/.test(allergyText) && index === 0))) return { ...meal, name:index === 0 ? 'Fruit & rice breakfast bowl' : index === 2 ? 'Vegetable rice bowl' : 'Fresh fruit snack', calories:250, protein:5, carbs:45, fat:4 };
   return meal;
  });
  setPlan(adjusted);
  setGenerating(false);
 };

 return <>
  <PageHeading title="Diet planner" subtitle="Plan your meals and keep track of what you eat.">
   <input aria-label="Meal plan date" type="date" className="text-input max-w-40" value={date} onChange={event => setDate(event.target.value)}/>
   <Button variant="outline" onClick={() => { setGenerator(true); setPlan(null); }}><Sparkles/> Generate diet plan</Button>
   <Button onClick={() => openMeal()}><Plus/> Add meal</Button>
  </PageHeading>
  <div className="stats-grid">{[
   ['Daily calories', totals.calories, 'kcal', Flame, 2200, 'amber'],
   ['Protein', totals.protein, 'g', Beef, 130, ''],
   ['Carbohydrates', totals.carbs, 'g', Wheat, 275, 'amber'],
   ['Fat', totals.fat, 'g', Droplets, 75, 'violet'],
  ].map(([label, value, unit, icon, max, tone]) => <StatCard key={label} label={label} value={value} unit={unit} icon={icon} trend={`Daily target: ${max} ${unit}`} tone={tone}><Progress value={value} max={max} tone={tone}/></StatCard>)}</div>

  <div className="mb-6">
   <div className="relative max-w-md"><Search className="absolute left-3 top-3 text-muted-foreground" size={17}/><input className="text-input pl-10" aria-label="Search sample foods" placeholder="Search foods or your meals…" value={query} onChange={event => setQuery(event.target.value)}/></div>
   {query && <Panel className="mt-3" title="Food library" subtitle="Sample values per serving · calculate your total before adding">
    {foodResults.map(food => <div key={food.name} className="flex items-center justify-between gap-3 border-t py-3"><div><strong className="text-sm">{food.name}</strong><p className="mt-1 text-xs text-muted-foreground">{food.servingSize} · {food.calories} kcal · {food.protein} g protein</p></div><Button variant="secondary" size="sm" onClick={() => openLibraryFood(food)}><Plus/> Add</Button></div>)}
    {foodSearchError && <p className="form-error" role="alert">{foodSearchError}</p>}
    {!foodSearchError && foodResults.length === 0 && <EmptyState>No close food match. Check the spelling or try a more common name.</EmptyState>}
   </Panel>}
  </div>

  <div className="two-col">{categories.map(category => <Panel key={category} title={category} action={<Button variant="ghost" size="icon" title={`Add ${category.toLowerCase()}`} onClick={() => openMeal(null, category)}><Plus/></Button>}>
   {today.filter(meal => meal.category === category && meal.name.toLowerCase().includes(query.toLowerCase())).map(meal => <div className="food-item" key={meal.id}>
    <MealCategoryIcon category={meal.category}/>
    <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3>{meal.name}</h3>{meal.isEstimated && <span className="pill">Estimated</span>}</div><p>{meal.quantity} · <strong className="text-foreground">{meal.calories} kcal</strong></p><p>P {meal.protein} g <span className="mx-1">·</span> C {meal.carbs} g <span className="mx-1">·</span> F {meal.fat} g</p></div>
    <div className="flex flex-col"><Button variant="ghost" size="icon" title={`Edit ${meal.name}`} onClick={() => openMeal(meal)}><Pencil/></Button><Button variant="ghost" size="icon" title={`Delete ${meal.name}`} onClick={() => setRemove(meal)}><Trash2 className="text-muted-foreground"/></Button></div>
   </div>)}
   {!today.some(meal => meal.category === category && meal.name.toLowerCase().includes(query.toLowerCase())) && <EmptyState>No meals here yet.</EmptyState>}
  </Panel>)}</div>

  <Modal open={Boolean(editing)} onClose={closeEditor} title={editorType === 'new' ? 'Add food' : 'Edit food'} description={step === 'details' ? 'Enter the food and serving details. Nutrition is calculated automatically.' : 'Review the estimated nutrition before saving.'}>
   {step === 'details' ? <form onSubmit={calculate}>
    <div className="form-grid">
     <Field label="Food name" name="name" value={form.name} onChange={changeFood} placeholder="e.g., Chicken biryani" required full/>
     <Field label="Serving size" name="servingSize" value={form.servingSize} onChange={changeFood} placeholder="e.g., 1 medium bowl or 100 g" required full/>
     <Field label="Number of servings" name="servings" type="number" value={form.servings} onChange={changeFood} min={0.25} max={20} step={0.25} required/>
     <Field label="Meal category" name="category" value={form.category} onChange={changeFood} options={categories}/>
     <Field label="Ingredients or cooking method (optional)" name="details" type="textarea" value={form.details} onChange={changeFood} placeholder="e.g., homemade with 1 tbsp oil, chicken and potatoes" full/>
    </div>
    <p className="nutrition-note">Use a serving such as “1 medium plate”, “1 cup” or “100 g”. If the food or serving is not recognised, you will see the reason here.</p>
    {calculationError && <p className="form-error" role="alert">{calculationError}</p>}
    <div className="form-actions"><Button variant="outline" type="button" onClick={closeEditor}>Cancel</Button><Button disabled={calculating}>{calculating ? <LoaderCircle className="animate-spin"/> : <Calculator/>}{calculating ? 'Calculating…' : 'Calculate nutrition'}</Button></div>
   </form> : estimate && <form onSubmit={save}>
    <div className="nutrition-review">
     <div className="nutrition-review-heading"><div><span className="pill">{estimate.source}</span><h3>{form.name}</h3><p>{form.servings} serving{Number(form.servings) === 1 ? '' : 's'} · {form.servingSize} each · {form.category}</p></div><Sparkles size={20}/></div>
     <div className="form-grid">{[
      ['calories', 'Estimated calories (kcal)', 10000],
      ['protein', 'Estimated protein (g)', 1000],
      ['carbs', 'Estimated carbohydrates (g)', 1000],
      ['fat', 'Estimated fat (g)', 1000],
     ].map(([name, label, max]) => <Field key={name} label={label} name={name} type="number" value={estimate[name]} onChange={event => setEstimate(current => ({ ...current, [name]:event.target.value }))} min={0} max={max} step="any" required/>)}</div>
     <p className="nutrition-note">{estimate.note} Values are estimates, not exact or medically verified. Edit them if you have more reliable packaging or recipe information.</p>
    </div>
    <div className="form-actions"><Button variant="outline" type="button" onClick={() => setStep('details')}><ArrowLeft/> Food details</Button><Button type="submit"><Plus/> {editing === 'new' ? 'Confirm & add food' : 'Confirm & save changes'}</Button></div>
   </form>}
  </Modal>

  <Modal open={Boolean(remove)} onClose={() => setRemove(null)} title="Delete this meal?" description={`Remove ${remove?.name || 'this meal'} from your plan?`}><div className="form-actions"><Button variant="outline" onClick={() => setRemove(null)}>Cancel</Button><Button variant="destructive" onClick={() => { setMeals(items => items.filter(meal => meal.id !== remove?.id)); setRemove(null); toast.success('Meal deleted'); }}>Delete meal</Button></div></Modal>

  <Modal open={generator} onClose={() => setGenerator(false)} title="Your personalized meal plan" description="Simulated plan · Review ingredients for allergies before eating.">
   {plan ? <><p className="text-xs text-muted-foreground">{preferences.diet} · {preferences.goal} · {preferences.budget} budget</p>{plan.map(meal => <div className="border-b py-3" key={meal.id}><span className="pill">{meal.category}</span><h3 className="mt-2 text-sm font-semibold">{meal.name}</h3><p className="mt-1 text-xs text-muted-foreground">{meal.calories} kcal · {meal.protein} g protein</p></div>)}<div className="form-actions"><Button variant="outline" onClick={() => setPlan(null)}>Adjust preferences</Button><Button onClick={() => { setMeals(items => [...items.filter(meal => meal.date !== date), ...plan]); setGenerator(false); toast.success('Sample meal plan added'); }}>Use this plan</Button></div></> : <form onSubmit={generate}><div className="form-grid">{[
    ['goal', 'Fitness goal', ['Stay fit & healthy', 'Lose weight', 'Build muscle']],
    ['diet', 'Dietary preference', ['Balanced', 'Vegetarian', 'Vegan']],
    ['food', 'Food preferences'],
    ['budget', 'Budget', ['Low', 'Moderate', 'Flexible']],
    ['allergies', 'Allergies'],
    ['activity', 'Activity level', ['Lightly active', 'Moderately active', 'Very active']],
   ].map(([name, label, options]) => <Field key={name} name={name} label={label} value={preferences[name]} options={options} onChange={event => setPreferences(current => ({ ...current, [name]:event.target.value }))}/>)}</div><div className="form-actions"><Button variant="outline" type="button" onClick={() => setGenerator(false)}>Cancel</Button><Button disabled={generating}>{generating ? <LoaderCircle className="animate-spin"/> : <Sparkles/>}{generating ? 'Creating your plan…' : 'Generate sample plan'}</Button></div></form>}
  </Modal>
 </>;
}