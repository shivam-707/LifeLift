const express = require('express');
const protect = require('../middleware/auth');
const User = require('../models/User');
const WorkoutLog = require('../models/WorkoutLog');
const SleepLog = require('../models/SleepLog');
const ScanHistory = require('../models/ScanHistory');
const FoodEntry = require('../models/FoodEntry');

const router = express.Router();

const subtractDaysUTC = (dateStr, days) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - days);
  return dt.toISOString().slice(0, 10);
};

const calculateProteinStreak = async (userId, proteinTarget) => {
  if (!proteinTarget || proteinTarget <= 0) return 0;

  const entries = await FoodEntry.aggregate([
    { $match: { userId } },
    {
      $group: {
        _id: '$date',
        totalProtein: { $sum: '$protein' },
      },
    },
    { $sort: { _id: -1 } },
  ]);

  if (entries.length === 0) return 0;

  const todayStr = new Date().toISOString().slice(0, 10);
  const yesterdayStr = subtractDaysUTC(todayStr, 1);

  const mostRecentDate = entries[0]._id;
  if (mostRecentDate !== todayStr && mostRecentDate !== yesterdayStr) {
    return 0;
  }

  let streak = 0;
  let expectedDate = mostRecentDate;

  for (const dayEntry of entries) {
    if (dayEntry._id !== expectedDate) break;

    if (dayEntry.totalProtein >= proteinTarget) {
      streak += 1;
      expectedDate = subtractDaysUTC(dayEntry._id, 1);
    } else {
      break;
    }
  }

  return streak;
};

const calculateGymStreak = async (userId) => {
  const logs = await WorkoutLog.find({ userId })
    .sort({ weekStartDate: -1 })
    .lean();

  let streak = 0;
  for (const log of logs) {
    if (!log.availableDays) continue;
    const threshold = log.availableDays * 0.8;
    if (log.daysCompleted >= threshold) {
      streak += 1;
    } else {
      break;
    }
  }

  return streak;
};

const calculateSleepStreak = async (userId) => {
  const logs = await SleepLog.find({ userId })
    .sort({ date: -1 })
    .lean();

  let streak = 0;
  for (const log of logs) {
    const target = log.sleepTarget ?? 7;
    if (log.hoursSlept >= target) {
      streak += 1;
    } else {
      break;
    }
  }

  return streak;
};

router.get('/overview', protect, async (req, res) => {
  try {
    const userId = req.user._id;
    const proteinTarget = req.user.profile?.proteinTarget || 0;

    const [gymStreak, sleepStreak, proteinStreak] = await Promise.all([
      calculateGymStreak(userId),
      calculateSleepStreak(userId),
      calculateProteinStreak(userId, proteinTarget),
    ]);

    const newLongestGym = Math.max(req.user.longestGymStreak ?? 0, gymStreak);
    const newLongestSleep = Math.max(req.user.longestSleepStreak ?? 0, sleepStreak);

    await User.findByIdAndUpdate(userId, {
      longestGymStreak: newLongestGym,
      longestSleepStreak: newLongestSleep,
      'streaks.protein': proteinStreak,
      'streaks.gym': gymStreak,
      'streaks.sleep': sleepStreak,
    });

    return res.status(200).json({
      success: true,
      gymStreak,
      sleepStreak,
      proteinStreak,
      longestGymStreak: newLongestGym,
      longestSleepStreak: newLongestSleep,
    });
  } catch (err) {
    console.error('GET /api/streaks/overview error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to calculate streaks',
    });
  }
});

const startOfCurrentMonthUTC = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
};

const toDateKeyUTC = (d) => new Date(d).toISOString().slice(0, 10);

router.get('/stats', protect, async (req, res) => {
  try {
    const userId = req.user._id;
    const monthStart = startOfCurrentMonthUTC();

    const [
      workoutLogs,
      scansThisMonthCount,
      sleepLogsThisMonth,
      allSleepLogsForActivity,
      foodEntryDates,
    ] = await Promise.all([
      WorkoutLog.find({ userId }).select('daysCompleted createdAt').lean(),
      ScanHistory.countDocuments({ userId, createdAt: { $gte: monthStart } }),
      SleepLog.find({ userId, date: { $gte: monthStart } }).select('hoursSlept').lean(),
      SleepLog.find({ userId }).select('createdAt').lean(),
      FoodEntry.distinct('date', { userId }),
    ]);

    const totalWorkoutsCompleted = workoutLogs.reduce(
      (sum, log) => sum + (log.daysCompleted || 0),
      0
    );

    const averageSleepThisMonth = sleepLogsThisMonth.length
      ? Math.round(
          (sleepLogsThisMonth.reduce((sum, log) => sum + log.hoursSlept, 0) /
            sleepLogsThisMonth.length) *
            10
        ) / 10
      : 0;

    const activeDateKeys = new Set(foodEntryDates);
    workoutLogs.forEach((log) => activeDateKeys.add(toDateKeyUTC(log.createdAt)));
    allSleepLogsForActivity.forEach((log) => activeDateKeys.add(toDateKeyUTC(log.createdAt)));

    return res.status(200).json({
      success: true,
      totalWorkoutsCompleted,
      totalScansThisMonth: scansThisMonthCount,
      averageSleepThisMonth,
      daysActiveOnApp: activeDateKeys.size,
    });
  } catch (err) {
    console.error('GET /api/streaks/stats error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to calculate progress stats',
    });
  }
});

module.exports = router;
