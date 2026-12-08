import React, { useState, useEffect } from 'react';
import { DumbbellIcon, MoonIcon, TargetIcon, FlameIcon } from './Icons';
import api from '../utils/api';
import './StreakBadges.css';

const getStreakTier = (streak) => {
  if (streak >= 6) return 3;
  if (streak >= 3) return 2;
  if (streak >= 1) return 1;
  return 0;
};

const StreakBadges = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadStreaks = async () => {
      try {
        const res = await api.get('/streaks/overview');
        setData(res.data);
      } catch (err) {
        console.error('Failed to load streaks:', err.response?.data?.message || err.message);
        setError("Couldn't load streaks");
      } finally {
        setLoading(false);
      }
    };
    loadStreaks();
  }, []);

  const gymStreak = data?.gymStreak ?? 0;
  const sleepStreak = data?.sleepStreak ?? 0;
  const proteinStreak = data?.proteinStreak ?? 0;
  const longestGymStreak = data?.longestGymStreak ?? 0;
  const longestSleepStreak = data?.longestSleepStreak ?? 0;

  const gymTier = getStreakTier(gymStreak);
  const sleepTier = getStreakTier(sleepStreak);
  const proteinTier = getStreakTier(proteinStreak);

  if (loading) {
    return (
      <div className="sb-row">
        <div className="sb-badge sb-badge--soon">
          <span className="sb-badge__icon"><DumbbellIcon size={17} /></span>
          <div className="sb-badge__body">
            <p className="sb-badge__label">Gym Streak</p>
            <span className="sb-badge__soon-tag">Loading…</span>
          </div>
        </div>
        <div className="sb-badge sb-badge--soon">
          <span className="sb-badge__icon"><MoonIcon size={17} /></span>
          <div className="sb-badge__body">
            <p className="sb-badge__label">Sleep Streak</p>
            <span className="sb-badge__soon-tag">Loading…</span>
          </div>
        </div>
        <div className="sb-badge sb-badge--soon">
          <span className="sb-badge__icon"><TargetIcon size={17} /></span>
          <div className="sb-badge__body">
            <p className="sb-badge__label">Protein Streak</p>
            <span className="sb-badge__soon-tag">Loading…</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="sb-row">
      {error && <p className="sb-badge__label">{error}</p>}

      <div
        className={`sb-badge sb-tooltip ${gymStreak > 0 ? 'sb-badge--active sb-badge--glow' : ''}`}
        data-tooltip={`Best: ${longestGymStreak} weeks`}
      >
        <span className="sb-badge__icon"><DumbbellIcon size={17} /></span>
        <div className="sb-badge__body">
          <p className="sb-badge__label">Gym Streak</p>
          <p className="sb-badge__value tabular-nums">
            {gymStreak} <span className="sb-badge__unit">weeks</span>{' '}
            <span className={`sb-tier-icon sb-flame--tier${gymTier}`}>
              <FlameIcon size={14} />
            </span>
          </p>
        </div>
      </div>

      <div
        className={`sb-badge sb-tooltip ${sleepStreak > 0 ? 'sb-badge--active sb-badge--glow' : ''}`}
        data-tooltip={`Best: ${longestSleepStreak} days`}
      >
        <span className="sb-badge__icon"><MoonIcon size={17} /></span>
        <div className="sb-badge__body">
          <p className="sb-badge__label">Sleep Streak</p>
          <p className="sb-badge__value tabular-nums">
            {sleepStreak} <span className="sb-badge__unit">days</span>{' '}
            <span className={`sb-tier-icon sb-moon--tier${sleepTier}`}>
              <MoonIcon size={14} />
            </span>
          </p>
        </div>
      </div>

      <div
        className={`sb-badge sb-tooltip ${proteinStreak > 0 ? 'sb-badge--active sb-badge--glow' : ''}`}
        data-tooltip="Hit your daily protein target to build a streak"
      >
        <span className="sb-badge__icon"><TargetIcon size={17} /></span>
        <div className="sb-badge__body">
          <p className="sb-badge__label">Protein Streak</p>
          <p className="sb-badge__value tabular-nums">
            {proteinStreak} <span className="sb-badge__unit">days</span>{' '}
            <span className={`sb-tier-icon sb-flame--tier${proteinTier}`}>
              <FlameIcon size={14} />
            </span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default StreakBadges;
