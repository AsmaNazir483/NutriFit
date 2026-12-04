import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { asyncHandler } from '../middleware/http.js';

const router = Router();
const bodySchema = z.object({ message: z.string().trim().min(1, 'Type a message first.').max(2000) });

const SYSTEM_PROMPT =
  'You are the NutriFit wellness assistant. Give practical, friendly, general wellness, nutrition, sleep, hydration and exercise guidance. ' +
  'You are not a doctor: never diagnose conditions or recommend medication or doses. If the user describes pain, symptoms, or a medical condition, ' +
  'tell them to speak with a qualified healthcare professional and to seek urgent care if symptoms are severe. ' +
  'Keep answers under 150 words, use short bullet points when helpful, and end with a brief note that this is general wellness information.';

// Built-in answers (same rules the frontend demo used). Used when no AI key is set or the AI call fails.
export function ruleBasedReply(message) {
  const text = message.toLowerCase();
  if (/pain|diagnos|medicine|disease|symptom/.test(text)) return 'I can help with general wellness, but I cannot diagnose conditions or recommend medication. Please speak with a qualified healthcare professional about symptoms. Seek urgent care if symptoms are severe.';
  if (/sleep/.test(text)) return 'A consistent sleep schedule is a great starting point.\n\n• Aim for 7–9 hours of sleep each night.\n• Keep your room cool and quiet.\n• Wind down without screens for 30 minutes.\n• Avoid caffeine late in the day.\n\nTry keeping the same wake-up time this week. This is general wellness information, not medical advice.';
  if (/water|hydrat/.test(text)) return 'Try drinking water regularly throughout the day rather than all at once. A common goal is about 2.5 L, but individual needs vary with activity, climate, and health. Add a glass with meals and after exercise. Follow your clinician’s advice if you have a fluid restriction.';
  if (/workout|exercise/.test(text)) return 'Here’s a gentle beginner session:\n\n1. Warm up with 5 minutes of walking.\n2. Complete 2 sets of 10 bodyweight squats.\n3. Try 2 sets of 8 wall push-ups.\n4. Finish with 5 minutes of light stretching.\n\nRest as needed and stop if you feel pain. Check with a professional before starting if you have health concerns.';
  if (/afford|budget/.test(text)) return 'Healthy meals can be simple and affordable. Try oats with banana for breakfast, lentils and rice for lunch, and a vegetable omelet for dinner. Frozen vegetables, beans, and seasonal produce can help keep costs down. Include a protein source and adapt meals to your allergies and preferences.';
  return 'Build a balanced routine with small, consistent choices.\n\n• Fill half your plate with vegetables or fruit.\n• Include protein and whole grains at meals.\n• Move a little every day and stay hydrated.\n• Make time for restful sleep.\n\nStart with one habit you can maintain this week. This is general wellness information, not personalized medical advice.';
}

async function aiReply(message) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': config.anthropicKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: config.anthropicModel,
      max_tokens: 600,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: message }],
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`AI request failed with status ${response.status}`);
  const data = await response.json();
  const text = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
  if (!text) throw new Error('AI returned no text');
  return text;
}

// POST /api/assistant  { message } -> { reply }
router.post('/', asyncHandler(async (req, res) => {
  const { message } = bodySchema.parse(req.body);
  // Safety rule first: medical questions always get the fixed safe answer, never an AI-generated one.
  if (/pain|diagnos|medicine|disease|symptom/i.test(message) || !config.anthropicKey) {
    return res.json({ reply: ruleBasedReply(message) });
  }
  try {
    res.json({ reply: await aiReply(message) });
  } catch (err) {
    console.error('[assistant]', err.message);
    res.json({ reply: ruleBasedReply(message) });
  }
}));

export default router;
