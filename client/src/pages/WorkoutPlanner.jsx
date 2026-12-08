import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import Sidebar, { SidebarProvider } from '../components/Sidebar';
import { AlertIcon, TargetIcon, CheckIcon } from '../components/Icons';
import api from '../utils/api';
import './WorkoutPlanner.css';

const DAY_OPTIONS = [3, 4, 5];

const SPLIT_NAMES = {
  3: 'Full Body (3-Day)',
  4: 'Upper / Lower (4-Day)',
  5: 'Bro Split (5-Day)',
};

const WorkoutPlanner = () => {
  const { user } = useAuth();

  const [selectedDays, setSelectedDays] = useState(null);
  const [split, setSplit] = useState(null);
  const [coachingNotes, setCoachingNotes] = useState('');
  const [completedDays, setCompletedDays] = useState([]);
  const [expandedDay, setExpandedDay] = useState(null);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [loadingWeek, setLoadingWeek] = useState(true);
  const [markingDay, setMarkingDay] = useState(null);
  const [justCompleted, setJustCompleted] = useState(null);

  useEffect(() => {
    const loadCurrentWeek = async () => {
      try {
        const res = await api.get('/workout/current-week');
        const { log, split: savedSplit } = res.data;

        if (log) {
          setCompletedDays(log.completedDayNumbers || []);

          if (log.availableDays) {
            setSelectedDays(log.availableDays);
            if (savedSplit) {
              setSplit(savedSplit);
              setExpandedDay(savedSplit[0]?.day ?? null);
            }
            if (log.coachingNotes) {
              setCoachingNotes(log.coachingNotes);
            }
          }
        }
      } catch (err) {
        console.error('Failed to load current week:', err.response?.data?.message || err.message);
      } finally {
        setLoadingWeek(false);
      }
    };
    loadCurrentWeek();
  }, []);

  const handleGenerate = async () => {
    if (!selectedDays) {
      setError('Pick how many days you can train this week first');
      return;
    }

    setGenerating(true);
    setError('');

    try {
      const res = await api.post('/workout/generate', {
        availableDays: selectedDays,
        fitnessGoal: user?.profile?.fitnessGoal || undefined,
        lastWeekSplit: undefined,
      });

      setSplit(res.data.split);
      setCoachingNotes(res.data.coachingNotes);
      setExpandedDay(res.data.split?.[0]?.day ?? null);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to generate your split. Try again.');
    } finally {
      setGenerating(false);
    }
  };

  const handleMarkCompleted = useCallback(async (dayNumber) => {
    if (completedDays.includes(dayNumber) || markingDay) return;

    const previousCompleted = completedDays;

    setCompletedDays((prev) => [...prev, dayNumber]);
    setMarkingDay(dayNumber);
    setJustCompleted(dayNumber);

    try {
      const res = await api.post('/workout/log-day', { dayNumber });
      setCompletedDays(res.data.log.completedDayNumbers || []);
    } catch (err) {
      console.error('Failed to log day:', err.response?.data?.message || err.message);
      setCompletedDays(previousCompleted);
      setJustCompleted(null);
    } finally {
      setMarkingDay(null);
    }
  }, [completedDays, markingDay]);

  useEffect(() => {
    if (justCompleted === null) return;
    const timer = setTimeout(() => setJustCompleted(null), 900);
    return () => clearTimeout(timer);
  }, [justCompleted]);

  const toggleExpand = (dayNumber) => {
    setExpandedDay((prev) => (prev === dayNumber ? null : dayNumber));
  };

  const totalDays = split?.length || selectedDays || 0;
  const completedCount = completedDays.length;
  const progressPct = totalDays > 0 ? (completedCount / totalDays) * 100 : 0;

  return (
    <SidebarProvider>
      <div className="dashboard">
        <Sidebar />

        <div className="dashboard__body">
          <Sidebar.Topbar />

          <main className="wp-page">
            <div className="wp-header">
              <h1 className="wp-title">Workout Split</h1>
              <p className="wp-subtitle">
                {selectedDays && split
                  ? `Active: ${SPLIT_NAMES[selectedDays] || `${selectedDays}-Day Split`} — adjust day count below if your week changes`
                  : 'How many days can you train this week?'
                }
              </p>
            </div>

            {totalDays > 0 && (
              <div className="wp-progress">
                <div className="wp-progress__label-row">
                  <span className="wp-progress__label">This week's progress</span>
                  <span className="wp-progress__count tabular-nums">{completedCount} / {totalDays} days completed</span>
                </div>
                <div className="wp-progress__track">
                  <div className="wp-progress__fill" style={{ width: `${progressPct}%` }} />
                </div>
              </div>
            )}

            <div className="wp-day-grid">
              {DAY_OPTIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`wp-day-card ${selectedDays === d ? 'wp-day-card--active' : ''}`}
                  onClick={() => setSelectedDays(d)}
                  aria-pressed={selectedDays === d}
                >
                  <span className="wp-day-card__num">{d}</span>
                  <span className="wp-day-card__label">Days</span>
                </button>
              ))}
            </div>

            {error && (
              <div className="wp-error" role="alert">
                <AlertIcon size={16} /> {error}
              </div>
            )}

            <button
              className="wp-generate-btn"
              onClick={handleGenerate}
              disabled={generating || loadingWeek}
            >
              {generating
                ? <><span className="wp-spinner" aria-hidden="true" /> Building split…</>
                : split ? 'Update Split & Notes' : 'Generate Split'
              }
            </button>

            {coachingNotes && (
              <div className="wp-coach-box">
                <span className="wp-coach-box__icon" aria-hidden="true"><TargetIcon size={17} /></span>
                <p className="wp-coach-box__text">{coachingNotes}</p>
              </div>
            )}

            {split && (
              <div className="wp-days">
                {split.map((day) => {
                  const isExpanded = expandedDay === day.day;
                  const isCompleted = completedDays.includes(day.day);
                  const isMarking = markingDay === day.day;

                  return (
                    <div
                      key={day.day}
                      className={`wp-day-item ${isCompleted ? 'wp-day-item--completed' : ''}`}
                    >
                      {justCompleted === day.day && (
                        <div className="wp-burst" aria-hidden="true">
                          <span className="wp-burst__check"><CheckIcon size={18} /></span>
                        </div>
                      )}

                      <button
                        type="button"
                        className="wp-day-item__header"
                        onClick={() => toggleExpand(day.day)}
                        aria-expanded={isExpanded}
                      >
                        <div className="wp-day-item__heading">
                          <span className="wp-day-item__title">
                            Day {day.day} — {day.name}
                          </span>
                          <div className="wp-day-item__tags">
                            {day.muscleGroups?.map((m) => (
                              <span key={m} className="wp-tag">{m}</span>
                            ))}
                          </div>
                        </div>

                        <div className="wp-day-item__right">
                          {isCompleted && (
                            <span className="wp-completed-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <CheckIcon size={13} /> Done
                            </span>
                          )}
                          <span className={`wp-chevron ${isExpanded ? 'wp-chevron--open' : ''}`} aria-hidden="true">
                            ▾
                          </span>
                        </div>
                      </button>

                      <div className={`wp-day-item__body ${isExpanded ? 'wp-day-item__body--open' : ''}`}>
                        <div className="wp-day-item__body-inner">
                          <table className="wp-table">
                            <thead>
                              <tr>
                                <th>Exercise</th>
                                <th>Sets</th>
                                <th>Reps</th>
                                <th>Notes</th>
                              </tr>
                            </thead>
                            <tbody>
                              {day.exercises?.map((ex, i) => (
                                <tr key={i}>
                                  <td className="wp-table__exercise">{ex.name}</td>
                                  <td className="tabular-nums">{ex.sets}</td>
                                  <td className="tabular-nums">{ex.reps}</td>
                                  <td className="wp-table__notes">{ex.notes}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>

                          <button
                            type="button"
                            className={`wp-complete-btn ${isCompleted ? 'wp-complete-btn--done' : ''}`}
                            onClick={() => handleMarkCompleted(day.day)}
                            disabled={isCompleted || isMarking}
                            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                          >
                            {isMarking
                              ? 'Saving…'
                              : isCompleted
                                ? <><CheckIcon size={15} /> Completed</>
                                : 'Mark as Completed'
                            }
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default WorkoutPlanner;
