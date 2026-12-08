import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Sidebar, { SidebarProvider } from '../components/Sidebar';
import SleepTracker from '../components/SleepTracker';
import StreakBadges from '../components/StreakBadges';
import {
  FlameIcon,
  DumbbellIcon,
  WalletIcon,
  MoonIcon,
  UtensilsIcon,
  BookIcon,
  MessageIcon,
  TargetIcon,
} from '../components/Icons';
import api from '../utils/api';
import './Dashboard.css';

const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

const getLocalDateKey = () => {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
};

const getIsGymDay = (gymDaysPerWeek) => {
  if (!gymDaysPerWeek) return null;
  if (gymDaysPerWeek >= 5) return true;
  return new Date().getDay() % 2 === 0;
};

const QUICK_ACTIONS = [
  { Icon: DumbbellIcon, title: 'Workout', desc: 'View your training split', to: '/workout-planner' },
  { Icon: UtensilsIcon, title: 'Meal Finder', desc: 'Decide what to eat right now', to: '/food-advisor' },
  { Icon: BookIcon, title: 'Schedule', desc: 'Block your focus sessions', to: '/schedule' },
  { Icon: MessageIcon, title: 'Coach', desc: 'Ask about training or meals', to: '/chat' },
];

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [userProfile, setUserProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [foodDiary, setFoodDiary] = useState({ totalCalories: 0, totalProtein: 0 });
  const [workoutLog, setWorkoutLog] = useState({ daysCompleted: 0, availableDays: 0 });

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const dateKey = getLocalDateKey();
        const [profileRes, diaryRes, workoutRes] = await Promise.all([
          api.get('/user/profile'),
          api.get(`/food-diary/today?date=${dateKey}`).catch(() => ({
            data: { totalCalories: 0, totalProtein: 0 },
          })),
          api.get('/workout/current-week').catch(() => ({ data: { log: null } })),
        ]);

        setUserProfile(profileRes.data.profile);
        setFoodDiary({
          totalCalories: diaryRes.data.totalCalories || 0,
          totalProtein: diaryRes.data.totalProtein || 0,
        });

        if (workoutRes.data?.log) {
          setWorkoutLog({
            daysCompleted: workoutRes.data.log.daysCompleted || 0,
            availableDays: workoutRes.data.log.availableDays || 0,
          });
        }
      } catch (err) {
        console.error('Failed to fetch dashboard data:', err.response?.data?.message || err.message);
      } finally {
        setProfileLoading(false);
      }
    };
    fetchDashboardData();
  }, []);

  if (profileLoading) {
    return (
      <div className="dashboard dashboard--loading">
        <div className="spinner-overlay">
          <div className="spinner" aria-label="Loading dashboard…" />
          <p className="spinner-text">Loading dashboard…</p>
        </div>
      </div>
    );
  }

  const isGymDay = getIsGymDay(userProfile?.gymDaysPerWeek);

  return (
    <SidebarProvider>
      <div className="dashboard">
        <Sidebar />

        <div className="dashboard__body">
          <Sidebar.Topbar />

          <main className="dashboard__main">
            <div className="welcome">
              <p className="welcome__greeting">{getGreeting()},</p>
              <h1 className="welcome__name">{user?.username}</h1>

              <div className="today-card">
                <div className="today-card__header">
                  <span className="today-card__label">Today's snapshot</span>
                  {isGymDay !== null && (
                    <span className={`today-card__badge ${isGymDay ? 'today-card__badge--gym' : 'today-card__badge--rest'}`}>
                      {isGymDay ? <DumbbellIcon size={14} /> : <MoonIcon size={14} />}
                      <span>{isGymDay ? 'Training Day' : 'Rest Day'}</span>
                    </span>
                  )}
                </div>

                <div className="today-card__stats">
                  <div className="today-stat today-stat--progress">
                    <div className="today-stat__top">
                      <span className="today-stat__icon"><FlameIcon size={17} /></span>
                      <div>
                        <p className="today-stat__label">Calories</p>
                        <p className="today-stat__value">
                          {foodDiary.totalCalories}{' '}
                          <span className="today-stat__unit">/ {userProfile?.calorieTarget || 2000} kcal</span>
                        </p>
                      </div>
                    </div>
                    {userProfile?.calorieTarget > 0 && (
                      <div className="today-stat__progress-bar">
                        <div
                          className="today-stat__progress-fill today-stat__progress-fill--orange"
                          style={{ width: `${Math.min(100, (foodDiary.totalCalories / userProfile.calorieTarget) * 100)}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="today-stat today-stat--progress">
                    <div className="today-stat__top">
                      <span className="today-stat__icon"><TargetIcon size={17} /></span>
                      <div>
                        <p className="today-stat__label">Protein</p>
                        <p className="today-stat__value">
                          {foodDiary.totalProtein}{' '}
                          <span className="today-stat__unit">/ {userProfile?.proteinTarget || 150} g</span>
                        </p>
                      </div>
                    </div>
                    {userProfile?.proteinTarget > 0 && (
                      <div className="today-stat__progress-bar">
                        <div
                          className="today-stat__progress-fill today-stat__progress-fill--blue"
                          style={{ width: `${Math.min(100, (foodDiary.totalProtein / userProfile.proteinTarget) * 100)}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="today-stat">
                    <span className="today-stat__icon"><WalletIcon size={17} /></span>
                    <div>
                      <p className="today-stat__label">Daily budget</p>
                      <p className="today-stat__value">
                        {userProfile?.dailyBudget != null
                          ? <><span className="today-stat__unit">₹</span>{userProfile.dailyBudget}</>
                          : <span className="today-stat__empty">Not set</span>
                        }
                      </p>
                    </div>
                  </div>

                  <div className="today-stat">
                    <span className="today-stat__icon"><DumbbellIcon size={17} /></span>
                    <div>
                      <p className="today-stat__label">Workout split</p>
                      <p className="today-stat__value">
                        {workoutLog.availableDays > 0 ? (
                          <>
                            {workoutLog.daysCompleted}{' '}
                            <span className="today-stat__unit">/ {workoutLog.availableDays} days</span>
                          </>
                        ) : (
                          <span className="today-stat__empty">Not started</span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ marginBottom: '28px' }}>
                <SleepTracker />
              </div>

              <div style={{ marginBottom: '28px' }}>
                <StreakBadges />
              </div>

              <div className="welcome__cards">
                {QUICK_ACTIONS.map(({ Icon, title, desc, to }) => (
                  <div
                    key={title}
                    className="quick-card"
                    onClick={() => navigate(to)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && navigate(to)}
                  >
                    <span className="quick-card__icon"><Icon size={18} /></span>
                    <div>
                      <p className="quick-card__title">{title}</p>
                      <p className="quick-card__desc">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default Dashboard;
