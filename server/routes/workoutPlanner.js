const express = require('express');
const protect = require('../middleware/auth');
const { generateCompletion } = require('../services/aiService');
const workoutSplits = require('../data/workoutSplits');
const WorkoutLog = require('../models/WorkoutLog');

const router = express.Router();

const getWeekStartDate = () => {
  const now = new Date();
  const day = now.getUTCDay();
  const diffToMonday = day === 0 ? 6 : day - 1;

  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  monday.setUTCDate(monday.getUTCDate() - diffToMonday);
  monday.setUTCHours(0, 0, 0, 0);

  return monday;
};

const SYSTEM_PROMPT =
  "You are LifeLift's Workout Coach for college students with limited and " +
  'variable gym time. Given the base workout split and the student\'s fitness ' +
  'goal, provide brief personalized coaching notes for the week. Be ' +
  'direct and practical. Mention how to adjust if they miss a day, and ' +
  'one key form reminder for the week. Keep it under 5 lines.';

router.post('/generate', protect, async (req, res) => {
  try {
    const { availableDays, fitnessGoal, lastWeekSplit } = req.body;

    if (!availableDays) {
      return res.status(400).json({
        success: false,
        message: 'availableDays is required',
      });
    }

    const days = Number(availableDays);
    const baseSplit = workoutSplits[days];

    if (!baseSplit) {
      return res.status(400).json({
        success: false,
        message: `No workout split available for ${availableDays} days. Choose 3, 4, or 5.`,
      });
    }

    const userMessage =
      `Available gym days this week: ${days}\n` +
      `Fitness goal: ${fitnessGoal || 'not specified'}\n` +
      `Last week's split/days: ${lastWeekSplit || 'not provided'}\n\n` +
      `Base workout split (JSON):\n${JSON.stringify(baseSplit, null, 2)}\n\n` +
      `Give this student short, practical coaching notes for the week ahead.`;

    const coachingNotes = await generateCompletion(SYSTEM_PROMPT, userMessage);

    const weekStartDate = getWeekStartDate();
    await WorkoutLog.findOneAndUpdate(
      { userId: req.user._id, weekStartDate },
      {
        $set: {
          availableDays: days,
          splitUsed: `${days}-day`,
          coachingNotes,
        },
        $setOnInsert: { daysCompleted: 0, completedDayNumbers: [] },
      },
      { upsert: true, new: true }
    );

    return res.status(200).json({
      success: true,
      split: baseSplit,
      coachingNotes,
    });
  } catch (err) {
    console.error('POST /api/workout/generate error:', err.message);
    if (err.isRateLimit) {
      return res.status(429).json({ success: false, message: err.message });
    }
    return res.status(500).json({
      success: false,
      message: 'Failed to generate workout plan',
    });
  }
});

router.get('/current-week', protect, async (req, res) => {
  try {
    const weekStartDate = getWeekStartDate();

    let log = await WorkoutLog.findOne({
      userId: req.user._id,
      weekStartDate,
    });

    if (!log) {
      const previousLog = await WorkoutLog.findOne({ userId: req.user._id })
        .sort({ weekStartDate: -1 })
        .lean();

      log = await WorkoutLog.create({
        userId: req.user._id,
        weekStartDate,
        availableDays: previousLog?.availableDays || null,
        splitUsed: previousLog?.splitUsed || '',
        coachingNotes: '',
        daysCompleted: 0,
        completedDayNumbers: [],
      });
    }

    const split = log.availableDays ? workoutSplits[log.availableDays] || null : null;

    return res.status(200).json({ success: true, log, split });
  } catch (err) {
    console.error('GET /api/workout/current-week error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch current week log',
    });
  }
});

router.post('/log-day', protect, async (req, res) => {
  try {
    const { dayNumber } = req.body;

    if (dayNumber === undefined || dayNumber === null) {
      return res.status(400).json({
        success: false,
        message: 'dayNumber is required',
      });
    }

    const num = Number(dayNumber);
    if (!Number.isInteger(num) || num < 1) {
      return res.status(400).json({
        success: false,
        message: 'dayNumber must be a positive integer',
      });
    }

    const weekStartDate = getWeekStartDate();

    let log = await WorkoutLog.findOne({
      userId: req.user._id,
      weekStartDate,
    });

    if (!log) {
      const previousLog = await WorkoutLog.findOne({ userId: req.user._id })
        .sort({ weekStartDate: -1 })
        .lean();

      log = await WorkoutLog.create({
        userId: req.user._id,
        weekStartDate,
        availableDays: previousLog?.availableDays || null,
        splitUsed: previousLog?.splitUsed || '',
        coachingNotes: '',
        daysCompleted: 0,
        completedDayNumbers: [],
      });
    }

    if (!log.completedDayNumbers.includes(num)) {
      log.completedDayNumbers.push(num);
      log.daysCompleted = log.completedDayNumbers.length;
      await log.save();
    }

    return res.status(200).json({ success: true, log });
  } catch (err) {
    console.error('POST /api/workout/log-day error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to log workout day',
    });
  }
});

router.get('/history', protect, async (req, res) => {
  try {
    const logs = await WorkoutLog.find({ userId: req.user._id })
      .sort({ weekStartDate: -1 })
      .limit(4)
      .lean();

    return res.status(200).json({ success: true, logs });
  } catch (err) {
    console.error('GET /api/workout/history error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch workout history',
    });
  }
});

module.exports = router;
