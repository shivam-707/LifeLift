import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar, { SidebarProvider } from '../components/Sidebar';
import {
  AlertIcon,
  CheckIcon,
  MapPinIcon,
  WalletIcon,
  TargetIcon,
  LightbulbIcon,
  MessageIcon,
  UtensilsIcon,
  FlameIcon,
  ZapIcon,
} from '../components/Icons';
import api from '../utils/api';
import './FoodAdvisor.css';

const TIME_OPTIONS = [
  { value: 'breakfast', label: 'Morning / Breakfast' },
  { value: 'pre-workout', label: 'Pre-Workout' },
  { value: 'post-workout', label: 'Post-Workout' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'snack', label: 'Evening Snack' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'late-night', label: 'Late Night' },
];

const HUNGER_OPTIONS = [
  { value: 'low', Icon: UtensilsIcon, label: 'Light', desc: 'Just a small snack' },
  { value: 'medium', Icon: FlameIcon, label: 'Moderate', desc: 'A proper meal' },
  { value: 'high', Icon: ZapIcon, label: 'Very Hungry', desc: 'Full high-volume meal' },
];

const MESS_QUALITY_OPTIONS = [
  { value: 'good', label: 'Good — eating from mess' },
  { value: 'average', label: 'Average — maybe supplement' },
  { value: 'bad', label: 'Very Oily — ordering outside' },
  { value: 'skip', label: 'Skip It — definitely ordering' },
];

const SOURCE_CLASS = {
  Self: 'badge--green',
  Mess: 'badge--green',
  Canteen: 'badge--blue',
  Blinkit: 'badge--orange',
  Dominos: 'badge--red',
  KFC: 'badge--red',
  Dhaba: 'badge--red',
  Swiggy: 'badge--red',
  Local: 'badge--red',
};

const parseRecommendation = (text) => {
  const get = (key) => {
    const match = text.match(new RegExp(`${key}:\\s*(.+)`, 'i'));
    return match ? match[1].trim() : '';
  };

  const reasonMatch = text.match(/REASON:\s*([\s\S]*?)(?=TIP:|$)/i);
  const reason = reasonMatch ? reasonMatch[1].trim() : '';

  return {
    name: get('RECOMMENDATION'),
    source: get('SOURCE'),
    cost: get('COST').replace('₹', '').trim(),
    protein: get('PROTEIN').replace(/g.*/i, '').trim(),
    reason,
    tip: get('TIP'),
  };
};

const FoodAdvisor = () => {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    timeOfDay: '',
    hungerLevel: '',
    budgetRemaining: '',
    proteinRemaining: '',
    messAvailable: true,
    messQualityToday: 'average',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [raw, setRaw] = useState('');

  const getAutoTimeOfDay = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 11) return 'breakfast';
    if (hour >= 11 && hour < 15) return 'lunch';
    if (hour >= 15 && hour < 19) return 'snack';
    if (hour >= 19 && hour < 22) return 'dinner';
    return 'late-night';
  };

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const res = await api.get('/user/profile');
        const p = res.data.profile || {};
        setForm((prev) => ({
          ...prev,
          timeOfDay: getAutoTimeOfDay(),
          budgetRemaining: p.dailyBudget != null ? String(p.dailyBudget) : prev.budgetRemaining,
          proteinRemaining: p.proteinTarget != null ? String(p.proteinTarget) : prev.proteinRemaining,
        }));
      } catch {
        setForm((prev) => ({
          ...prev,
          timeOfDay: getAutoTimeOfDay(),
        }));
      }
    };
    loadProfile();
  }, []);

  const set = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (error) setError('');
  };

  const validate = () => {
    if (!form.timeOfDay) return 'Please select time of day';
    if (!form.hungerLevel) return 'Please select your hunger level';
    if (form.budgetRemaining === '') return 'Please enter your remaining budget';
    if (form.proteinRemaining === '') return 'Please enter protein remaining';
    return null;
  };

  const handleSubmit = async () => {
    const err = validate();
    if (err) { setError(err); return; }

    setLoading(true);
    setError('');
    setResult(null);
    setRaw('');

    try {
      const res = await api.post('/food/recommend', {
        timeOfDay: form.timeOfDay,
        hungerLevel: form.hungerLevel,
        budgetRemaining: Number(form.budgetRemaining),
        proteinRemaining: Number(form.proteinRemaining),
        messAvailable: form.messAvailable,
        messQualityToday: form.messQualityToday,
      });

      const text = res.data.recommendation;
      setRaw(text);
      setResult(parseRecommendation(text));
    } catch {
      setError("Couldn't get recommendation. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const askForAlternatives = () => {
    const prefillMessage = result
      ? `Suggest alternatives to ${result.name} within ₹${form.budgetRemaining} with at least ${form.proteinRemaining}g protein`
      : `Suggest food options within ₹${form.budgetRemaining} with at least ${form.proteinRemaining}g protein`;

    navigate('/chat', { state: { prefillMessage } });
  };

  const sourceBadgeClass = (source) => {
    const key = Object.keys(SOURCE_CLASS).find(
      (k) => source?.toLowerCase().includes(k.toLowerCase())
    );
    return SOURCE_CLASS[key] || 'badge--blue';
  };

  return (
    <SidebarProvider>
      <div className="dashboard">
        <Sidebar />

        <div className="dashboard__body">
          <Sidebar.Topbar />

          <main className="fa-page">
            <div className="fa-header">
              <h1 className="fa-title">Meal Finder</h1>
              <p className="fa-subtitle">Pick the best meal option for your remaining budget and protein target</p>
            </div>

            <div className="fa-form">
              {error && (
                <div className="fa-error" role="alert">
                  <AlertIcon size={16} /> {error}
                </div>
              )}

              <div className="fa-field">
                <label className="fa-label" htmlFor="fa-time">Time of day</label>
                <div className="fa-select-wrap">
                  <select
                    id="fa-time"
                    className="fa-select"
                    value={form.timeOfDay}
                    onChange={(e) => set('timeOfDay', e.target.value)}
                  >
                    <option value="" disabled>Select meal time…</option>
                    {TIME_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                  <span className="fa-select-arrow" aria-hidden="true">▾</span>
                </div>
              </div>

              <div className="fa-field">
                <label className="fa-label">Hunger level</label>
                <div className="fa-hunger-grid">
                  {HUNGER_OPTIONS.map(({ value, Icon, label, desc }) => (
                    <button
                      key={value}
                      type="button"
                      className={`fa-hunger-card ${form.hungerLevel === value ? 'fa-hunger-card--active' : ''}`}
                      onClick={() => set('hungerLevel', value)}
                      aria-pressed={form.hungerLevel === value}
                    >
                      <span className="fa-hunger-card__emoji"><Icon size={18} /></span>
                      <span className="fa-hunger-card__label">{label}</span>
                      <span className="fa-hunger-card__desc">{desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="fa-row">
                <div className="fa-field">
                  <label className="fa-label" htmlFor="fa-budget">Budget remaining today</label>
                  <div className="fa-input-wrap">
                    <span className="fa-unit fa-unit--prefix">₹</span>
                    <input
                      id="fa-budget"
                      type="number"
                      inputMode="numeric"
                      className="fa-input fa-input--prefixed"
                      placeholder="e.g. 150"
                      min="0"
                      value={form.budgetRemaining}
                      onChange={(e) => set('budgetRemaining', e.target.value)}
                    />
                  </div>
                </div>

                <div className="fa-field">
                  <label className="fa-label" htmlFor="fa-protein">Protein remaining</label>
                  <div className="fa-input-wrap">
                    <input
                      id="fa-protein"
                      type="number"
                      inputMode="numeric"
                      className="fa-input"
                      placeholder="e.g. 60"
                      min="0"
                      value={form.proteinRemaining}
                      onChange={(e) => set('proteinRemaining', e.target.value)}
                    />
                    <span className="fa-unit">g</span>
                  </div>
                </div>
              </div>

              <div className="fa-field">
                <label className="fa-label">Is mess open right now?</label>
                <div className="fa-toggle-row">
                  <button
                    type="button"
                    className={`fa-toggle-btn ${form.messAvailable ? 'fa-toggle-btn--active' : ''}`}
                    onClick={() => set('messAvailable', true)}
                    aria-pressed={form.messAvailable}
                    style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    <CheckIcon size={15} />
                    <span>Yes, it's open</span>
                  </button>
                  <button
                    type="button"
                    className={`fa-toggle-btn ${!form.messAvailable ? 'fa-toggle-btn--active fa-toggle-btn--no' : ''}`}
                    onClick={() => set('messAvailable', false)}
                    aria-pressed={!form.messAvailable}
                  >
                    No, it's closed
                  </button>
                </div>
              </div>

              {form.messAvailable && (
                <div className="fa-field fa-field--indent">
                  <label className="fa-label" htmlFor="fa-quality">Mess quality today</label>
                  <div className="fa-select-wrap">
                    <select
                      id="fa-quality"
                      className="fa-select"
                      value={form.messQualityToday}
                      onChange={(e) => set('messQualityToday', e.target.value)}
                    >
                      {MESS_QUALITY_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </select>
                    <span className="fa-select-arrow" aria-hidden="true">▾</span>
                  </div>
                </div>
              )}

              <button
                className="fa-submit"
                onClick={handleSubmit}
                disabled={loading}
              >
                {loading
                  ? <><span className="fa-spinner" aria-hidden="true" /> Finding best option…</>
                  : 'Find My Meal →'
                }
              </button>
            </div>

            {result && (
              <div className="fa-result" role="region" aria-label="Recommendation">
                <p className="fa-result__eyebrow">Recommended Option</p>

                <h2 className="fa-result__name">
                  {result.name || raw.split('\n')[0]}
                </h2>

                <div className="fa-result__badges">
                  {result.source && (
                    <span className={`fa-badge ${sourceBadgeClass(result.source)}`}>
                      <MapPinIcon size={13} />
                      <span>{result.source}</span>
                    </span>
                  )}
                  {result.cost && (
                    <span className="fa-badge badge--cost tabular-nums">
                      <WalletIcon size={13} />
                      <span>₹{result.cost}</span>
                    </span>
                  )}
                  {result.protein && (
                    <span className="fa-badge badge--protein tabular-nums">
                      <TargetIcon size={13} />
                      <span>{result.protein}g protein</span>
                    </span>
                  )}
                </div>

                {result.reason && (
                  <p className="fa-result__reason">{result.reason}</p>
                )}

                {result.tip && (
                  <div className="fa-result__tip">
                    <span className="fa-result__tip-icon" aria-hidden="true"><LightbulbIcon size={16} /></span>
                    <p>{result.tip}</p>
                  </div>
                )}

                {!result.name && raw && (
                  <pre className="fa-result__raw">{raw}</pre>
                )}

                <button
                  className="fa-alt-btn"
                  onClick={askForAlternatives}
                  style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                >
                  <MessageIcon size={15} />
                  <span>Ask Coach for alternatives</span>
                </button>
              </div>
            )}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default FoodAdvisor;
