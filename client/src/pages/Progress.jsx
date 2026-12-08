import React, { useState, useEffect } from 'react';
import Sidebar, { SidebarProvider } from '../components/Sidebar';
import StreakBadges from '../components/StreakBadges';
import {
  DumbbellIcon,
  ScanIcon,
  MoonIcon,
  FlameIcon,
  AlertIcon,
} from '../components/Icons';
import api from '../utils/api';
import './Progress.css';

const formatWeekRange = (weekStartDate) => {
  const start = new Date(weekStartDate);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);

  const fmt = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${fmt(start)} - ${fmt(end)}`;
};

const STAT_DEFS = [
  { key: 'totalWorkoutsCompleted', Icon: DumbbellIcon, label: 'Total Workouts', unit: '' },
  { key: 'totalScansThisMonth', Icon: ScanIcon, label: 'Scans This Month', unit: '' },
  { key: 'averageSleepThisMonth', Icon: MoonIcon, label: 'Avg Sleep This Month', unit: 'h' },
  { key: 'daysActiveOnApp', Icon: FlameIcon, label: 'Days Active', unit: '' },
];

const Progress = () => {
  const [stats, setStats] = useState(null);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const [statsRes, historyRes] = await Promise.all([
          api.get('/streaks/stats'),
          api.get('/workout/history'),
        ]);
        setStats(statsRes.data);
        setHistory(historyRes.data.logs || []);
      } catch (err) {
        console.error('Failed to load progress data:', err.response?.data?.message || err.message);
        setError("Couldn't load your progress. Try refreshing.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <SidebarProvider>
      <div className="dashboard">
        <Sidebar />

        <div className="dashboard__body">
          <Sidebar.Topbar />

          <main className="pg-page">
            <div className="pg-header">
              <h1 className="pg-title">Progress</h1>
              <p className="pg-subtitle">Training frequency, sleep consistency, and active streaks</p>
            </div>

            <div className="pg-section">
              <StreakBadges />
            </div>

            {error && (
              <div className="pg-error" role="alert">
                <AlertIcon size={16} /> {error}
              </div>
            )}

            <div className="pg-stats-grid">
              {STAT_DEFS.map(({ key, Icon, label, unit }) => (
                <div key={key} className="pg-stat-card">
                  <span className="pg-stat-card__icon"><Icon size={20} /></span>
                  <p className="pg-stat-card__value tabular-nums">
                    {loading ? '–' : (stats?.[key] ?? 0)}{!loading && unit}
                  </p>
                  <p className="pg-stat-card__label">{label}</p>
                </div>
              ))}
            </div>

            <div className="pg-section">
              <h2 className="pg-section-title">Weekly Workout Consistency</h2>

              {loading ? (
                <p className="pg-loading">Loading…</p>
              ) : history && history.length > 0 ? (
                <div className="pg-chart">
                  {history.map((log) => {
                    const pct = log.availableDays > 0
                      ? Math.min(100, Math.round((log.daysCompleted / log.availableDays) * 100))
                      : 0;
                    const barClass =
                      pct >= 80 ? 'pg-bar-fill--high' :
                      pct >= 50 ? 'pg-bar-fill--mid' :
                                  'pg-bar-fill--low';

                    return (
                      <div key={log._id} className="pg-bar-row">
                        <span className="pg-bar-row__label">{formatWeekRange(log.weekStartDate)}</span>
                        <div className="pg-bar-track">
                          <div
                            className={`pg-bar-fill ${barClass}`}
                            style={{ width: `${pct}%` }}
                          />
                          <span className="pg-bar-row__count tabular-nums">
                            {log.daysCompleted}/{log.availableDays} days
                          </span>
                        </div>
                        <span className="pg-bar-row__pct tabular-nums">{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="pg-empty">No workout history yet — generate a split to start tracking.</p>
              )}
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default Progress;
