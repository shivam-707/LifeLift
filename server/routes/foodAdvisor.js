const express = require('express');
const protect = require('../middleware/auth');
const { generateCompletion } = require('../services/aiService');
const foodOptions = require('../data/foodOptions');

const router = express.Router();

const SYSTEM_PROMPT =
  "You are LifeLift's Food Advisor for Indian hostel students. " +
  'You know Indian college hostel food options—mess meals, canteen items, Blinkit groceries, ' +
  'and local outlets. Pick the single best meal option for the student right now. ' +
  'Be direct and practical. Format your response strictly as:\n' +
  'RECOMMENDATION: [food name]\n' +
  'SOURCE: [where to get it]\n' +
  'COST: ₹[amount]\n' +
  'PROTEIN: [g]\n' +
  'REASON: [2 lines max, practical reason]\n' +
  'TIP: [one actionable tip]';

router.post('/recommend', protect, async (req, res) => {
  try {
    const {
      hungerLevel,
      budgetRemaining,
      proteinRemaining,
      messAvailable,
      messQualityToday,
      timeOfDay,
    } = req.body;

    if (
      hungerLevel === undefined ||
      budgetRemaining === undefined ||
      proteinRemaining === undefined ||
      messAvailable === undefined ||
      messQualityToday === undefined ||
      timeOfDay === undefined
    ) {
      return res.status(400).json({
        success: false,
        message:
          'All fields are required: hungerLevel, budgetRemaining, proteinRemaining, messAvailable, messQualityToday, timeOfDay',
      });
    }

    const FREE_SOURCES = ['Self', 'Mess', 'Canteen'];
    const budget = Number(budgetRemaining);

    const filtered = foodOptions.filter((item) => {
      if (!messAvailable && item.source === 'Mess') return false;
      if (budget === 0 && !FREE_SOURCES.includes(item.source)) return false;
      if (item.estimatedCost > budget) return false;
      return true;
    });

    if (filtered.length === 0) {
      return res.status(200).json({
        success: true,
        recommendation:
          'RECOMMENDATION: 3 Boiled Eggs\n' +
          'SOURCE: Self (room)\n' +
          'COST: ₹18\n' +
          'PROTEIN: 18g\n' +
          'REASON: No catalog options fit your remaining budget. Eggs are the highest protein-per-rupee fallback.\n' +
          'TIP: Keep a tray of eggs or roasted chana in your room as backup.',
      });
    }

    const optionsList = filtered
      .map(
        (item, i) =>
          `${i + 1}. ${item.name} | Source: ${item.source} | ` +
          `Cost: ₹${item.estimatedCost} | Protein: ${item.protein}g | ` +
          `Calories: ${item.calories}kcal | Healthy: ${item.isHealthy} | ` +
          `Notes: ${item.notes}`
      )
      .join('\n');

    const profile = req.user.profile || {};

    const userMessage =
      `Student situation:\n` +
      `- Hunger level: ${hungerLevel}\n` +
      `- Budget remaining today: ₹${budget}\n` +
      `- Protein still needed: ${proteinRemaining}g\n` +
      `- Mess available: ${messAvailable}\n` +
      `- Mess quality today: ${messQualityToday}\n` +
      `- Time of day / meal: ${timeOfDay}\n` +
      (profile.fitnessGoal ? `- Fitness goal: ${profile.fitnessGoal}\n` : '') +
      (profile.gymDaysPerWeek ? `- Gym days per week: ${profile.gymDaysPerWeek}\n` : '') +
      `\nAvailable food options (${filtered.length} items after filtering):\n` +
      optionsList +
      `\n\nPick the single best option from the list above for this student right now.`;

    const recommendation = await generateCompletion(SYSTEM_PROMPT, userMessage);

    return res.status(200).json({ success: true, recommendation });
  } catch (err) {
    console.error('POST /api/food/recommend error:', err.message);
    if (err.isRateLimit) {
      return res.status(429).json({ success: false, message: err.message });
    }
    return res.status(500).json({
      success: false,
      message: 'Failed to get a food recommendation',
    });
  }
});

module.exports = router;
