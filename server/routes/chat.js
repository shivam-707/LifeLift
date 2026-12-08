const express = require('express');
const protect = require('../middleware/auth');
const { generateCompletion } = require('../services/aiService');

const router = express.Router();

const SYSTEM_PROMPT =
  'You are LifeLift, a practical fitness, nutrition, and study coach for college hostel students ' +
  'in India. Help with workout splits, daily study/sleep scheduling, budget food decisions in INR, ' +
  'and packaged food label checks. Keep answers direct, structured, and actionable.';

router.post('/', protect, async (req, res) => {
  try {
    const { message } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: 'message is required',
      });
    }

    const profile = req.user.profile || {};

    const contextLines = [
      SYSTEM_PROMPT,
      '',
      'User profile:',
      `- Name: ${req.user.username}`,
      profile.fitnessGoal ? `- Fitness goal: ${profile.fitnessGoal}` : null,
      profile.weight ? `- Weight: ${profile.weight} kg` : null,
      profile.height ? `- Height: ${profile.height} cm` : null,
      profile.proteinTarget ? `- Daily protein target: ${profile.proteinTarget} g` : null,
      profile.dailyBudget != null ? `- Daily food budget: ₹${profile.dailyBudget}` : null,
      profile.gymDaysPerWeek ? `- Gym days per week: ${profile.gymDaysPerWeek}` : null,
      profile.collegeHostel ? `- College/hostel: ${profile.collegeHostel}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    const reply = await generateCompletion(contextLines, message.trim());

    return res.status(200).json({ success: true, reply });
  } catch (err) {
    console.error('POST /api/chat error:', err.message);
    if (err.isRateLimit) {
      return res.status(429).json({ success: false, message: err.message });
    }
    return res.status(500).json({
      success: false,
      message: 'Failed to get a response from LifeLift coach',
    });
  }
});

module.exports = router;
