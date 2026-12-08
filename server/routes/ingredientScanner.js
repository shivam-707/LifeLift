const express = require('express');
const protect = require('../middleware/auth');
const { generateCompletion } = require('../services/aiService');
const ScanHistory = require('../models/ScanHistory');

const router = express.Router();

const SYSTEM_PROMPT =
  "You are LifeLift's Ingredient Analyzer for Indian college students who train on a tight budget. " +
  'Analyze the given packaged food ingredient list for harmful additives, preservatives, ' +
  'artificial sweeteners, trans fats, and misleading claims. ' +
  'Format your response strictly as:\n' +
  'VERDICT: [Healthy / Acceptable / Avoid]\n' +
  'HEALTH SCORE: [1-10]\n' +
  'BUDGET FIT: [Yes / No / Borderline]\n' +
  'GOOD INGREDIENTS: [list max 3, comma separated]\n' +
  'BAD INGREDIENTS: [list max 3 with 1 line explanation each]\n' +
  'UNKNOWN INGREDIENTS: [list any unfamiliar additives with plain English explanation]\n' +
  'SUMMARY: [3 lines max, plain and practical]\n' +
  'BETTER ALTERNATIVE: [suggest a cheaper or healthier alternative commonly available in India]';

const ALL_LABELS = [
  'VERDICT',
  'HEALTH SCORE',
  'BUDGET FIT',
  'GOOD INGREDIENTS',
  'BAD INGREDIENTS',
  'UNKNOWN INGREDIENTS',
  'SUMMARY',
  'BETTER ALTERNATIVE',
];

const FIELD_KEY_MAP = {
  VERDICT: 'verdict',
  'HEALTH SCORE': 'healthScore',
  'BUDGET FIT': 'budgetFit',
  SUMMARY: 'summary',
  'BETTER ALTERNATIVE': 'betterAlternative',
};

const parseForHistory = (text) => {
  const result = {
    verdict: '',
    healthScore: '',
    budgetFit: '',
    summary: '',
    betterAlternative: '',
  };
  let currentKey = null;

  text.split('\n').forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) return;

    const matchedLabel = ALL_LABELS.find((label) =>
      line.toUpperCase().startsWith(label + ':')
    );

    if (matchedLabel) {
      currentKey = FIELD_KEY_MAP[matchedLabel] || null;
      if (currentKey) {
        result[currentKey] = line.slice(line.indexOf(':') + 1).trim();
      }
    } else if (currentKey) {
      result[currentKey] = result[currentKey] ? `${result[currentKey]}\n${line}` : line;
    }
  });

  return result;
};

router.post('/analyze', protect, async (req, res) => {
  try {
    const { ingredientList, productName, mrp, budget } = req.body;

    if (!ingredientList || !ingredientList.trim()) {
      return res.status(400).json({
        success: false,
        message: 'ingredientList is required',
      });
    }

    if (!productName || !productName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'productName is required',
      });
    }

    const profile = req.user.profile || {};

    const userMessage =
      `Product: ${productName.trim()}\n` +
      `MRP: ₹${mrp ?? 'not provided'}\n` +
      `Student's daily food budget: ₹${budget ?? profile.dailyBudget ?? 'not provided'}\n` +
      (profile.fitnessGoal ? `Student's fitness goal: ${profile.fitnessGoal}\n` : '') +
      `\nIngredient list from label:\n${ingredientList.trim()}`;

    const analysis = await generateCompletion(SYSTEM_PROMPT, userMessage);

    // Save to history best-effort so a DB write issue doesn't discard a successful scan
    try {
      const parsed = parseForHistory(analysis);

      await ScanHistory.create({
        userId: req.user._id,
        productName: productName.trim(),
        mrp: mrp ?? null,
        verdict: parsed.verdict,
        healthScore: parsed.healthScore,
        budgetFit: parsed.budgetFit,
        summary: parsed.summary,
        betterAlternative: parsed.betterAlternative,
      });
    } catch (saveErr) {
      console.error('Failed to save scan history:', saveErr.message);
    }

    return res.status(200).json({ success: true, analysis });
  } catch (err) {
    console.error('POST /api/ingredients/analyze error:', err.message);
    if (err.isRateLimit) {
      return res.status(429).json({ success: false, message: err.message });
    }
    return res.status(500).json({
      success: false,
      message: 'Failed to analyze ingredients',
    });
  }
});

router.get('/history', protect, async (req, res) => {
  try {
    const history = await ScanHistory.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(10);

    return res.status(200).json({ success: true, history });
  } catch (err) {
    console.error('GET /api/ingredients/history error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch scan history',
    });
  }
});

router.delete('/history', protect, async (req, res) => {
  try {
    const result = await ScanHistory.deleteMany({ userId: req.user._id });

    return res.status(200).json({
      success: true,
      message: 'Scan history cleared',
      deletedCount: result.deletedCount,
    });
  } catch (err) {
    console.error('DELETE /api/ingredients/history error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to clear scan history',
    });
  }
});

module.exports = router;
