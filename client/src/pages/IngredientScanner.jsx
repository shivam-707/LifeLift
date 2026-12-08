import React, { useState, useEffect } from 'react';
import Sidebar, { SidebarProvider } from '../components/Sidebar';
import CamScanner from '../components/CamScanner';
import {
  CameraIcon,
  TrashIcon,
  CheckIcon,
  AlertIcon,
  HelpCircleIcon,
  LightbulbIcon,
} from '../components/Icons';
import api from '../utils/api';
import './IngredientScanner.css';

const FIELD_LABELS = [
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
  'GOOD INGREDIENTS': 'good',
  'BAD INGREDIENTS': 'bad',
  'UNKNOWN INGREDIENTS': 'unknown',
  SUMMARY: 'summary',
  'BETTER ALTERNATIVE': 'alternative',
};

const parseAnalysis = (text) => {
  const result = {
    verdict: '',
    healthScore: '',
    budgetFit: '',
    good: '',
    bad: '',
    unknown: '',
    summary: '',
    alternative: '',
  };

  const lines = text.split('\n');
  let currentKey = null;

  lines.forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) return;

    const matchedLabel = FIELD_LABELS.find((label) =>
      line.toUpperCase().startsWith(label + ':')
    );

    if (matchedLabel) {
      currentKey = FIELD_KEY_MAP[matchedLabel];
      const value = line.slice(line.indexOf(':') + 1).trim();
      result[currentKey] = value;
    } else if (currentKey) {
      result[currentKey] = result[currentKey] ? `${result[currentKey]}\n${line}` : line;
    }
  });

  return result;
};

const verdictClass = (verdict) => {
  const v = verdict.toLowerCase();
  if (v.includes('healthy')) return 'verdict--healthy';
  if (v.includes('acceptable')) return 'verdict--acceptable';
  if (v.includes('avoid')) return 'verdict--avoid';
  return 'verdict--acceptable';
};

const budgetFitClass = (fit) => {
  const f = fit.toLowerCase();
  if (f.includes('yes')) return 'fit--yes';
  if (f.includes('no')) return 'fit--no';
  return 'fit--borderline';
};

const scoreClass = (score) => {
  const n = parseInt(score, 10);
  if (isNaN(n)) return 'score--mid';
  if (n > 7) return 'score--high';
  if (n >= 4) return 'score--mid';
  return 'score--low';
};

const splitList = (text) =>
  text.split(',').map((s) => s.trim()).filter(Boolean);

const formatScanDate = (isoString) => {
  const d = new Date(isoString);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

const IngredientScanner = () => {
  const [form, setForm] = useState({
    productName: '',
    mrp: '',
    budget: '',
    ingredientList: '',
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [raw, setRaw] = useState('');
  const [showCam, setShowCam] = useState(false);

  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  const set = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (error) setError('');
  };

  const handleScanResult = (text) => {
    set('ingredientList', text);
  };

  useEffect(() => {
    const loadHistory = async () => {
      try {
        const res = await api.get('/ingredients/history');
        setHistory(res.data.history || []);
      } catch (err) {
        console.error('Failed to load history:', err.response?.data?.message || err.message);
      } finally {
        setHistoryLoading(false);
      }
    };
    loadHistory();
  }, []);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const res = await api.get('/user/profile');
        const dailyBudget = res.data.profile?.dailyBudget;
        if (dailyBudget != null) {
          setForm((prev) => ({ ...prev, budget: String(dailyBudget) }));
        }
      } catch (err) {
        console.error('Failed to load profile:', err.response?.data?.message || err.message);
      }
    };
    loadProfile();
  }, []);

  const validate = () => {
    if (!form.productName.trim()) return 'Please enter the product name';
    if (!form.ingredientList.trim()) return 'Please paste the ingredients list';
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
      const res = await api.post('/ingredients/analyze', {
        productName: form.productName.trim(),
        mrp: form.mrp ? Number(form.mrp) : undefined,
        budget: form.budget ? Number(form.budget) : undefined,
        ingredientList: form.ingredientList.trim(),
      });

      const text = res.data.analysis;
      setRaw(text);
      setResult(parseAnalysis(text));
    } catch (e) {
      setError(e.response?.data?.message || 'Analysis failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleHistoryClick = (scan) => {
    setForm((prev) => ({ ...prev, productName: scan.productName }));
    setError('');

    setResult({
      verdict: scan.verdict || '',
      healthScore: scan.healthScore || '',
      budgetFit: scan.budgetFit || '',
      good: '',
      bad: '',
      unknown: '',
      summary: scan.summary || '',
      alternative: scan.betterAlternative || '',
    });
    setRaw('');
  };

  const handleClearHistory = async () => {
    try {
      await api.delete('/ingredients/history');
      setHistory([]);
    } catch (err) {
      console.error('Failed to clear history:', err.response?.data?.message || err.message);
    }
  };

  const scoreNum = result ? parseInt(result.healthScore, 10) : null;
  const scorePct = !isNaN(scoreNum) && scoreNum !== null
    ? Math.max(0, Math.min(100, (scoreNum / 10) * 100))
    : 0;

  return (
    <>
      <SidebarProvider>
        <div className="dashboard">
          <Sidebar />

          <div className="dashboard__body">
            <Sidebar.Topbar />

            <main className="is-page">
              <div className="is-header">
                <h1 className="is-title">Label Scanner</h1>
                <p className="is-subtitle">Check packaged food ingredients for additives, nutrition, and price value</p>
              </div>

              <div className="is-form">
                {error && (
                  <div className="is-error" role="alert">
                    <AlertIcon size={16} /> {error}
                  </div>
                )}

                <div className="is-field">
                  <label className="is-label" htmlFor="is-product">Product name</label>
                  <input
                    id="is-product"
                    type="text"
                    className="is-text-input"
                    placeholder="e.g. Yoga Bar Oats & Honey"
                    value={form.productName}
                    onChange={(e) => set('productName', e.target.value)}
                  />
                </div>

                <div className="is-row">
                  <div className="is-field">
                    <label className="is-label" htmlFor="is-mrp">MRP</label>
                    <div className="is-input-wrap">
                      <span className="is-unit is-unit--prefix">₹</span>
                      <input
                        id="is-mrp"
                        type="number"
                        inputMode="numeric"
                        className="is-input is-input--prefixed"
                        placeholder="e.g. 40"
                        min="0"
                        value={form.mrp}
                        onChange={(e) => set('mrp', e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="is-field">
                    <label className="is-label" htmlFor="is-budget">Your budget for this</label>
                    <div className="is-input-wrap">
                      <span className="is-unit is-unit--prefix">₹</span>
                      <input
                        id="is-budget"
                        type="number"
                        inputMode="numeric"
                        className="is-input is-input--prefixed"
                        placeholder="e.g. 50"
                        min="0"
                        value={form.budget}
                        onChange={(e) => set('budget', e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div className="is-field">
                  <div className="is-label-row">
                    <label className="is-label" htmlFor="is-ingredients">Ingredients list</label>
                    <button
                      type="button"
                      className="is-cam-btn"
                      onClick={() => setShowCam(true)}
                      aria-label="Scan ingredients with camera"
                      title="Scan with camera"
                    >
                      <CameraIcon size={14} />
                      <span>Scan Label</span>
                    </button>
                  </div>
                  <textarea
                    id="is-ingredients"
                    className="is-textarea"
                    placeholder="Paste the ingredients list here, or use Scan Label for OCR…"
                    rows={6}
                    value={form.ingredientList}
                    onChange={(e) => set('ingredientList', e.target.value)}
                  />
                </div>

                <button className="is-submit" onClick={handleSubmit} disabled={loading}>
                  {loading
                    ? <><span className="is-spinner" aria-hidden="true" /> Analyzing…</>
                    : 'Analyze Ingredients'
                  }
                </button>
              </div>

              <div className="is-history">
                <div className="is-history__header">
                  <p className="is-history__title">Recent Scans</p>
                  {history.length > 0 && (
                    <button
                      className="is-history__clear"
                      onClick={handleClearHistory}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                    >
                      <TrashIcon size={13} />
                      <span>Clear History</span>
                    </button>
                  )}
                </div>

                {historyLoading ? (
                  <p className="is-history__loading">Loading history…</p>
                ) : history.length === 0 ? (
                  <p className="is-history__empty">No scans yet. Check your first product above.</p>
                ) : (
                  <div className="is-history__scroll">
                    {history.map((scan) => (
                      <button
                        key={scan._id}
                        className="is-history-card"
                        onClick={() => handleHistoryClick(scan)}
                      >
                        <p className="is-history-card__name">{scan.productName}</p>
                        {scan.verdict && (
                          <span className={`is-history-card__verdict ${verdictClass(scan.verdict)}`}>
                            {scan.verdict}
                          </span>
                        )}
                        <div className="is-history-card__meta tabular-nums">
                          {scan.healthScore && (
                            <span className="is-history-card__score">{scan.healthScore}/10</span>
                          )}
                          <span className="is-history-card__date">{formatScanDate(scan.createdAt)}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {result && (
                <div className="is-result" role="region" aria-label="Analysis result">
                  <h2 className="is-result__title">{form.productName}</h2>

                  <div className="is-result__badges">
                    {result.verdict && (
                      <span className={`is-verdict ${verdictClass(result.verdict)}`}>
                        {result.verdict}
                      </span>
                    )}
                    {result.budgetFit && (
                      <span className={`is-fit ${budgetFitClass(result.budgetFit)}`}>
                        Budget Fit: {result.budgetFit}
                      </span>
                    )}
                  </div>

                  {result.healthScore && (
                    <div className="is-score">
                      <div className="is-score__label-row">
                        <span className="is-score__label">Health Score</span>
                        <span className={`is-score__value tabular-nums ${scoreClass(result.healthScore)}`}>
                          {result.healthScore}/10
                        </span>
                      </div>
                      <div className="is-score__track">
                        <div
                          className={`is-score__fill ${scoreClass(result.healthScore)}`}
                          style={{ width: `${scorePct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="is-cols">
                    <div className="is-col is-col--good">
                      <p className="is-col__heading" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <CheckIcon size={14} /> Good Ingredients
                      </p>
                      {result.good
                        ? <ul className="is-col__list">
                            {splitList(result.good).map((item, i) => <li key={i}>{item}</li>)}
                          </ul>
                        : <p className="is-col__empty">None highlighted</p>
                      }
                    </div>

                    <div className="is-col is-col--bad">
                      <p className="is-col__heading" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <AlertIcon size={14} /> Watch Out
                      </p>
                      {result.bad
                        ? <ul className="is-col__list">
                            {splitList(result.bad).map((item, i) => <li key={i}>{item}</li>)}
                          </ul>
                        : <p className="is-col__empty">None flagged</p>
                      }
                    </div>

                    <div className="is-col is-col--unknown">
                      <p className="is-col__heading" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <HelpCircleIcon size={14} /> Unfamiliar
                      </p>
                      {result.unknown
                        ? <ul className="is-col__list">
                            {splitList(result.unknown).map((item, i) => <li key={i}>{item}</li>)}
                          </ul>
                        : <p className="is-col__empty">All recognized</p>
                      }
                    </div>
                  </div>

                  {result.summary && (
                    <div className="is-summary">
                      <p className="is-summary__heading">Summary</p>
                      <p className="is-summary__text">{result.summary}</p>
                    </div>
                  )}

                  {result.alternative && (
                    <div className="is-alt-tip">
                      <span className="is-alt-tip__icon" aria-hidden="true"><LightbulbIcon size={16} /></span>
                      <div>
                        <p className="is-alt-tip__label">Better Alternative</p>
                        <p className="is-alt-tip__text">{result.alternative}</p>
                      </div>
                    </div>
                  )}

                  {!result.verdict && raw && (
                    <pre className="is-result__raw">{raw}</pre>
                  )}
                </div>
              )}
            </main>
          </div>
        </div>
      </SidebarProvider>

      {showCam && (
        <CamScanner
          onResult={handleScanResult}
          onClose={() => setShowCam(false)}
        />
      )}
    </>
  );
};

export default IngredientScanner;
