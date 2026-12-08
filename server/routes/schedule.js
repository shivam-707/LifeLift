const express = require('express');
const protect = require('../middleware/auth');
const { generateCompletion } = require('../services/aiService');
const DailySchedule = require('../models/DailySchedule');

const router = express.Router();

const SYSTEM_PROMPT =
  "You are LifeLift's Schedule Optimizer for a hostel college student " +
  'balancing gym, studies, and sleep for muscle recovery. Given their ' +
  'college hours, gym duration, available study hours, wake time and ' +
  'sleep target, create a realistic daily timetable for ONE typical day. ' +
  'CRITICAL RULES: ' +
  '1) Sleep MUST be scheduled at NIGHT — starting at the target bedtime ' +
  '   (which can range from 9:00 PM to 3:00 AM, spanning past midnight). ' +
  '   The schedule runs continuously from wake-up time through the day, ending with sleep starting at the target bedtime. ' +
  '2) If preferredGymTime is "Night", schedule gym in the 7 PM–10 PM range, NOT overlapping with sleep. ' +
  '3) Include at least one "misc" block for leisure/hobbies/personal time. ' +
  '4) Prioritize 7-8 hours sleep for recovery, avoid gym/college overlaps, and split study into focused blocks. ' +
  'Format response as a JSON array of time blocks, each with: ' +
  "{ time: 'H:MM AM/PM - H:MM AM/PM', activity: string, " +
  "type: 'college'/'gym'/'study'/'sleep'/'meal'/'free'/'misc', " +
  "tip: 'short practical tip for this block' } " +
  'Return ONLY a valid JSON array, no other text.';

router.post('/generate', protect, async (req, res) => {
  try {
    const {
      collegeHours,
      gymDuration,
      gymStartTime,
      studyHoursAvailable,
      miscHoursAvailable,
      gymDaysThisWeek,
      wakeUpTime,
      sleepTime,
      sleepTarget,
      preferredGymTime,
    } = req.body;

    if (
      !collegeHours ||
      gymDuration === undefined ||
      studyHoursAvailable === undefined ||
      gymDaysThisWeek === undefined ||
      !wakeUpTime ||
      sleepTarget === undefined ||
      !preferredGymTime
    ) {
      return res.status(400).json({
        success: false,
        message:
          'All fields are required: collegeHours, gymDuration, studyHoursAvailable, ' +
          'gymDaysThisWeek, wakeUpTime, sleepTarget, preferredGymTime',
      });
    }

    const userMessage =
      `Student's daily details:\n` +
      `- College hours: ${collegeHours}\n` +
      `- Gym duration: ${gymDuration} minutes\n` +
      (gymStartTime ? `- Exact gym start time: ${gymStartTime}\n` : '') +
      `- Preferred gym time slot: ${preferredGymTime}\n` +
      `- Study hours available: ${studyHoursAvailable}\n` +
      `- Misc/personal time available: ${miscHoursAvailable || 1} hours\n` +
      `- Gym days this week: ${gymDaysThisWeek}\n` +
      `- Wake up time: ${wakeUpTime}\n` +
      (sleepTime ? `- Target bedtime: ${sleepTime}\n` : '') +
      `- Sleep target: ${sleepTarget} hours\n\n` +
      `IMPORTANT: Place sleep starting at the bedtime specified (or after 10 PM if not given), running through the night.\n` +
      `Include at least one 'misc' block for hobbies/leisure/personal time (${miscHoursAvailable || 1}h available).\n` +
      `Generate the optimized daily schedule as a JSON array.`;

    const rawResponse = await generateCompletion(SYSTEM_PROMPT, userMessage);

    let schedule;
    try {
      const cleaned = rawResponse
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/, '')
        .replace(/```\s*$/, '')
        .trim();

      schedule = JSON.parse(cleaned);

      if (!Array.isArray(schedule)) {
        throw new Error('Parsed response is not an array');
      }
    } catch (parseErr) {
      console.error('Failed to parse schedule JSON:', parseErr.message);
      return res.status(500).json({
        success: false,
        message: 'Failed to generate a valid schedule. Please try again.',
      });
    }

    return res.status(200).json({ success: true, schedule });
  } catch (err) {
    console.error('POST /api/schedule/generate error:', err.message);
    if (err.isRateLimit) {
      return res.status(429).json({ success: false, message: err.message });
    }
    return res.status(500).json({
      success: false,
      message: 'Failed to generate schedule',
    });
  }
});

router.post('/save', protect, async (req, res) => {
  try {
    const userId = req.user._id;
    const { date, form, schedule, isManual } = req.body;

    if (!date) {
      return res.status(400).json({ success: false, message: 'Date is required' });
    }
    if (!schedule || !Array.isArray(schedule)) {
      return res.status(400).json({ success: false, message: 'Schedule array is required' });
    }

    const savedSchedule = await DailySchedule.findOneAndUpdate(
      { userId, date },
      {
        $set: {
          isManual: !!isManual,
          form: form || {},
          schedule,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      }
    );

    return res.status(200).json({ success: true, schedule: savedSchedule });
  } catch (err) {
    console.error('POST /api/schedule/save error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to save schedule to database' });
  }
});

router.get('/day/:date', protect, async (req, res) => {
  try {
    const userId = req.user._id;
    const { date } = req.params;

    if (!date) {
      return res.status(400).json({ success: false, message: 'Date parameter is required' });
    }

    const savedSchedule = await DailySchedule.findOne({ userId, date });

    return res.status(200).json({ success: true, schedule: savedSchedule });
  } catch (err) {
    console.error('GET /api/schedule/day/:date error:', err.message);
    return res.status(500).json({ success: false, message: 'Failed to fetch saved schedule' });
  }
});

module.exports = router;
