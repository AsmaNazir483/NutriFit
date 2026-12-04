import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { asyncHandler } from '../middleware/http.js';
import { query } from '../db.js';

const router = Router();
const bodySchema = z.object({
  message: z.string().trim().min(1, 'Type a message first.').max(2000),
  // earlier messages of this chat, so the assistant remembers the conversation
  history: z.array(z.object({
    role: z.enum(['user', 'assistant']),
    text: z.string().max(4000),
  })).max(20).optional().default([]),
});

const SYSTEM_PROMPT =
  'You are the NutriFit wellness assistant. Give practical, friendly, general wellness, nutrition, sleep, hydration and exercise guidance. ' +
  'You are not a doctor: never diagnose conditions or recommend medication or doses. If the user describes pain, symptoms, or a medical condition, ' +
  'tell them to speak with a qualified healthcare professional and to seek urgent care if symptoms are severe. ' +
  'Keep answers under 180 words, use short bullet points when helpful, and end with a brief note that this is general wellness information.';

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

// Short description of the user's profile so answers are personal (name, goal, diet...).
async function profileContext(userId) {
  try {
    const { rows } = await query(
      'SELECT name, age, gender, height, weight, target_weight, goal, activity, diet, concerns FROM profiles WHERE user_id = $1',
      [userId],
    );
    const p = rows[0];
    if (!p) return '';
    return ` The user's profile: name ${p.name || 'unknown'}, age ${p.age}, ${p.gender}, ${p.height} cm, ${p.weight} kg (target ${p.target_weight} kg), goal "${p.goal}", activity "${p.activity}", diet "${p.diet}"${p.concerns ? `, notes "${p.concerns}"` : ''}. Use it to personalise advice and call them by first name sometimes. Reply in the same language the user writes in (English, Urdu or Roman Urdu).`;
  } catch (err) {
    console.error('[assistant] profile lookup failed:', err.message);
    return '';
  }
}

// Free option: Google Gemini API (key from https://aistudio.google.com/apikey).
async function geminiReply(message, history, context) {
  const model = encodeURIComponent(config.geminiModel);
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': config.geminiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT + context }] },
      contents: [
        ...history.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.text }] })),
        { role: 'user', parts: [{ text: message }] },
      ],
      generationConfig: { maxOutputTokens: 800, temperature: 0.7 },
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`Gemini request failed with status ${response.status}`);
  const data = await response.json();
  const text = (data.candidates?.[0]?.content?.parts || []).map(part => part.text || '').join('').trim();
  if (!text) throw new Error('Gemini returned no text');
  return text;
}

async function aiReply(message, history, context) {
  if (config.geminiKey) return geminiReply(message, history, context);
  return claudeReply(message, history, context);
}

async function claudeReply(message, history, context) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': config.anthropicKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: config.anthropicModel,
      max_tokens: 700,
      system: SYSTEM_PROMPT + context,
      messages: [...history.map(m => ({ role: m.role, content: m.text })), { role: 'user', content: message }],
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
  const { message, history } = bodySchema.parse(req.body);
  // Safety rule first: medical questions always get the fixed safe answer, never an AI-generated one.
  const debug = process.env.ASSISTANT_DEBUG === 'true';
  if (/pain|diagnos|medicine|disease|symptom/i.test(message)) {
    return res.json({ reply: ruleBasedReply(message) });
  }
  if (!(config.geminiKey || config.anthropicKey)) {
    const note = debug ? '\n\n[debug] No AI key found: GEMINI_API_KEY is empty on the server.' : '';
    return res.json({ reply: ruleBasedReply(message) + note });
  }
  try {
    // the API needs the conversation to start with a user message and alternate roles
    const clean = [];
    for (const m of history) {
      if (clean.length === 0 && m.role !== 'user') continue;
      if (clean.length && clean.at(-1).role === m.role) clean.pop();
      clean.push(m);
    }
    if (clean.at(-1)?.role === 'user') clean.pop();
    res.json({ reply: await aiReply(message, clean, await profileContext(req.userId)) });
  } catch (err) {
    console.error('[assistant]', err.message);
    const note = debug ? `\n\n[debug] AI call failed: ${err.message}` : '';
    res.json({ reply: ruleBasedReply(message) + note });
  }
}));

export default router;
