const express = require('express');
const protect = require('../middleware/auth');
const { generateCompletion } = require('../services/aiService');
const FoodEntry = require('../models/FoodEntry');

const router = express.Router();
router.use(protect);

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const todayString = () => new Date().toISOString().slice(0, 10);

const resolveDateParam = (candidate) => {
  if (candidate && DATE_PATTERN.test(candidate)) return candidate;
  return todayString();
};

const MACRO_SYSTEM_PROMPT =
  'You are a nutritionist specialising in Indian foods, hostel meals, and common ' +
  'packaged products. Given a food item and quantity, return ONLY a valid JSON ' +
  'object with exactly two keys: { "calories": <number>, "protein": <number> }. ' +
  'calories = total kcal, protein = total grams of protein. ' +
  'Account for typical cooking oil in Indian dishes. ' +
  'Return ONLY the JSON object without markdown fences or extra commentary.';

router.post('/log', async (req, res) => {
  try {
    const { food, quantity, meal, date } = req.body;

    if (!food?.trim()) {
      return res.status(400).json({ success: false, message: 'food is required' });
    }
    if (!quantity?.trim()) {
      return res.status(400).json({ success: false, message: 'quantity is required' });
    }

    const userMsg = `Food: ${food.trim()}\nQuantity: ${quantity.trim()}\n\nEstimate calories and protein.`;
    const rawResponse = await generateCompletion(MACRO_SYSTEM_PROMPT, userMsg);

    let calories = 0;
    let protein = 0;
    try {
      const cleaned = rawResponse
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/, '')
        .replace(/```\s*$/, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      calories = Math.max(0, Math.round(Number(parsed.calories) || 0));
      protein = Math.max(0, Math.round(Number(parsed.protein) || 0));
    } catch {
      console.error('[food-diary] Failed to parse macro JSON:', rawResponse);
    }

    const entry = await FoodEntry.create({
      userId: req.user._id,
      date: resolveDateParam(date),
      food: food.trim(),
      quantity: quantity.trim(),
      calories,
      protein,
      meal: meal || 'other',
    });

    return res.status(201).json({ success: true, entry });
  } catch (err) {
    console.error('POST /api/food-diary/log error:', err.message);
    if (err.isRateLimit) return res.status(429).json({ success: false, message: err.message });
    return res.status(500).json({ success: false, message: 'Failed to log food entry' });
  }
});

router.get('/today', async (req, res) => {
  try {
    const date = resolveDateParam(req.query.date);
    const entries = await FoodEntry.find({ userId: req.user._id, date }).sort({ createdAt: 1 });

    const totalCalories = entries.reduce((sum, e) => sum + e.calories, 0);
    const totalProtein = entries.reduce((sum, e) => sum + e.protein, 0);

    return res.status(200).json({ success: true, date, entries, totalCalories, totalProtein });
  } catch (err) {
    console.error('GET /api/food-diary/today error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to fetch diary' });
  }
});

router.get('/:date', async (req, res) => {
  try {
    const { date } = req.params;
    if (!DATE_PATTERN.test(date)) {
      return res.status(400).json({ success: false, message: 'date must be YYYY-MM-DD' });
    }

    const entries = await FoodEntry.find({ userId: req.user._id, date }).sort({ createdAt: 1 });
    const totalCalories = entries.reduce((sum, e) => sum + e.calories, 0);
    const totalProtein = entries.reduce((sum, e) => sum + e.protein, 0);

    return res.status(200).json({ success: true, date, entries, totalCalories, totalProtein });
  } catch (err) {
    console.error('GET /api/food-diary/:date error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to fetch diary' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const entry = await FoodEntry.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!entry) return res.status(404).json({ success: false, message: 'Entry not found' });

    return res.status(200).json({ success: true, message: 'Entry deleted' });
  } catch (err) {
    console.error('DELETE /api/food-diary/:id error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to delete entry' });
  }
});

module.exports = router;
