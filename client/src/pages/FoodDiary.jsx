import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import Sidebar, { SidebarProvider } from '../components/Sidebar';
import {
  FlameIcon,
  TargetIcon,
  UtensilsIcon,
  SunIcon,
  MoonIcon,
  ZapIcon,
  DumbbellIcon,
  ClockIcon,
  AlertIcon,
} from '../components/Icons';
import api from '../utils/api';
import './FoodDiary.css';

const MEAL_OPTIONS = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snack' },
  { value: 'pre-workout', label: 'Pre-Workout' },
  { value: 'post-workout', label: 'Post-Workout' },
  { value: 'other', label: 'Other' },
];

const MEAL_ICONS = {
  breakfast: SunIcon,
  lunch: UtensilsIcon,
  dinner: MoonIcon,
  snack: ClockIcon,
  'pre-workout': ZapIcon,
  'post-workout': DumbbellIcon,
  other: UtensilsIcon,
};

const getLocalDateKey = () => {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
};

const Ring = ({ pct, color, size = 110, stroke = 10 }) => {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const filled = Math.min(pct / 100, 1) * circ;

  return (
    <svg width={size} height={size} className="fd-ring__svg" aria-hidden="true">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="rgba(255,255,255,0.06)"
        strokeWidth={stroke}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeDasharray={`${filled} ${circ}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: 'stroke-dasharray 0.5s cubic-bezier(0.4,0,0.2,1)' }}
      />
    </svg>
  );
};

const FoodDiary = () => {
  const { user } = useAuth();

  const calorieTarget = user?.profile?.calorieTarget || 2000;
  const proteinTarget = user?.profile?.proteinTarget || 150;

  const [entries, setEntries] = useState([]);
  const [totalCalories, setTotalCalories] = useState(0);
  const [totalProtein, setTotalProtein] = useState(0);
  const [loadingDiary, setLoadingDiary] = useState(true);

  const [food, setFood] = useState('');
  const [quantity, setQuantity] = useState('');
  const [meal, setMeal] = useState('other');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const loadDiary = useCallback(async () => {
    try {
      const dateKey = getLocalDateKey();
      const res = await api.get(`/food-diary/today?date=${dateKey}`);
      setEntries(res.data.entries || []);
      setTotalCalories(res.data.totalCalories || 0);
      setTotalProtein(res.data.totalProtein || 0);
    } catch (err) {
      console.error('Failed to load food diary:', err.message);
    } finally {
      setLoadingDiary(false);
    }
  }, []);

  useEffect(() => {
    loadDiary();
  }, [loadDiary]);

  const handleAdd = async () => {
    if (!food.trim()) { setAddError('Enter a food name'); return; }
    if (!quantity.trim()) { setAddError('Enter a quantity'); return; }

    setAdding(true);
    setAddError('');

    try {
      const res = await api.post('/food-diary/log', {
        food: food.trim(),
        quantity: quantity.trim(),
        meal,
        date: getLocalDateKey(),
      });

      const entry = res.data.entry;
      setEntries((prev) => [...prev, entry]);
      setTotalCalories((prev) => prev + entry.calories);
      setTotalProtein((prev) => prev + entry.protein);

      setFood('');
      setQuantity('');
      setMeal('other');
    } catch (err) {
      setAddError(err.response?.data?.message || "Couldn't log that food. Try again.");
    } finally {
      setAdding(false);
    }
  };

  const handleDelete = async (id, calories, protein) => {
    setDeletingId(id);
    try {
      await api.delete(`/food-diary/${id}`);
      setEntries((prev) => prev.filter((e) => e._id !== id));
      setTotalCalories((prev) => Math.max(0, prev - calories));
      setTotalProtein((prev) => Math.max(0, prev - protein));
    } catch (err) {
      console.error('Failed to delete entry:', err.message);
    } finally {
      setDeletingId(null);
    }
  };

  const calPct = calorieTarget > 0 ? (totalCalories / calorieTarget) * 100 : 0;
  const proteinPct = proteinTarget > 0 ? (totalProtein / proteinTarget) * 100 : 0;

  const calOver = totalCalories > calorieTarget;
  const proteinOver = totalProtein > proteinTarget;

  const dateLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <SidebarProvider>
      <div className="dashboard">
        <Sidebar />

        <div className="dashboard__body">
          <Sidebar.Topbar />

          <main className="fd-page">
            <div className="fd-header">
              <div>
                <h1 className="fd-title">Food Diary</h1>
                <p className="fd-subtitle">Nutrition intake for {dateLabel}</p>
              </div>
            </div>

            <div className="fd-rings">
              <div className="fd-ring-card">
                <div className="fd-ring">
                  <Ring pct={calPct} color={calOver ? '#F87171' : '#F97316'} />
                  <div className="fd-ring__center">
                    <span className="fd-ring__val tabular-nums">{totalCalories}</span>
                    <span className="fd-ring__unit">kcal</span>
                  </div>
                </div>
                <p className="fd-ring__label" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <FlameIcon size={14} /> Calories
                </p>
                <p className={`fd-ring__sub tabular-nums ${calOver ? 'fd-ring__sub--over' : ''}`}>
                  {calOver
                    ? `${totalCalories - calorieTarget} over target`
                    : `${calorieTarget - totalCalories} remaining`
                  }
                </p>
                <p className="fd-ring__target tabular-nums">Target: {calorieTarget} kcal</p>
              </div>

              <div className="fd-ring-card">
                <div className="fd-ring">
                  <Ring pct={proteinPct} color={proteinOver ? '#4ADE80' : '#3B82F6'} />
                  <div className="fd-ring__center">
                    <span className="fd-ring__val tabular-nums">{totalProtein}</span>
                    <span className="fd-ring__unit">g</span>
                  </div>
                </div>
                <p className="fd-ring__label" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <TargetIcon size={14} /> Protein
                </p>
                <p className={`fd-ring__sub tabular-nums ${proteinOver ? 'fd-ring__sub--good' : ''}`}>
                  {proteinOver
                    ? `${totalProtein - proteinTarget}g over target`
                    : `${proteinTarget - totalProtein}g to go`
                  }
                </p>
                <p className="fd-ring__target tabular-nums">Target: {proteinTarget} g</p>
              </div>
            </div>

            <div className="fd-add-card">
              <h2 className="fd-add-card__title">Log a meal</h2>

              {addError && (
                <div className="fd-error" role="alert">
                  <AlertIcon size={15} /> {addError}
                </div>
              )}

              <div className="fd-add-row">
                <input
                  id="fd-food"
                  className="fd-input fd-input--food"
                  type="text"
                  placeholder="What did you eat? (e.g. dal rice, paneer, eggs)"
                  value={food}
                  onChange={(e) => { setFood(e.target.value); setAddError(''); }}
                  onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                  disabled={adding}
                  autoComplete="off"
                />
                <input
                  id="fd-qty"
                  className="fd-input fd-input--qty"
                  type="text"
                  placeholder="Quantity (e.g. 1 plate, 200g)"
                  value={quantity}
                  onChange={(e) => { setQuantity(e.target.value); setAddError(''); }}
                  onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
                  disabled={adding}
                  autoComplete="off"
                />
              </div>

              <div className="fd-add-bottom">
                <div className="fd-select-wrap">
                  <select
                    id="fd-meal"
                    className="fd-select"
                    value={meal}
                    onChange={(e) => setMeal(e.target.value)}
                    disabled={adding}
                  >
                    {MEAL_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                  <span className="fd-select-arrow" aria-hidden="true">▾</span>
                </div>

                <button
                  className="fd-add-btn"
                  onClick={handleAdd}
                  disabled={adding}
                >
                  {adding
                    ? <><span className="fd-spinner" aria-hidden="true" /> Estimating macros…</>
                    : '+ Log Food'
                  }
                </button>
              </div>

              {adding && (
                <p className="fd-ai-note">
                  Estimating calories &amp; protein for your entry…
                </p>
              )}
            </div>

            <div className="fd-log">
              <h2 className="fd-log__title">Today's log</h2>

              {loadingDiary ? (
                <div className="fd-loading">
                  <div className="fd-spinner fd-spinner--lg" aria-label="Loading diary…" />
                  <p>Loading your diary…</p>
                </div>
              ) : entries.length === 0 ? (
                <div className="fd-empty">
                  <span className="fd-empty__icon" aria-hidden="true"><UtensilsIcon size={20} /></span>
                  <p className="fd-empty__title">Nothing logged yet</p>
                  <p className="fd-empty__sub">Add your first meal above to start tracking.</p>
                </div>
              ) : (
                <div className="fd-entries">
                  {entries.map((entry) => {
                    const MealIcon = MEAL_ICONS[entry.meal] || UtensilsIcon;
                    return (
                      <div key={entry._id} className="fd-entry">
                        <span className="fd-entry__emoji" aria-hidden="true">
                          <MealIcon size={16} />
                        </span>
                        <div className="fd-entry__info">
                          <span className="fd-entry__food">{entry.food}</span>
                          <span className="fd-entry__qty">{entry.quantity}</span>
                        </div>
                        <div className="fd-entry__macros tabular-nums">
                          <span className="fd-entry__cal">{entry.calories} kcal</span>
                          <span className="fd-entry__prot">{entry.protein}g protein</span>
                        </div>
                        <button
                          className="fd-entry__del"
                          onClick={() => handleDelete(entry._id, entry.calories, entry.protein)}
                          disabled={deletingId === entry._id}
                          aria-label={`Remove ${entry.food}`}
                        >
                          {deletingId === entry._id ? '…' : '×'}
                        </button>
                      </div>
                    );
                  })}

                  <div className="fd-totals">
                    <span className="fd-totals__label">Total today</span>
                    <div className="fd-totals__values tabular-nums">
                      <span className="fd-totals__cal">{totalCalories} kcal</span>
                      <span className="fd-totals__prot">{totalProtein}g protein</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default FoodDiary;
