/**
 * Global authentication state and actions for LifeLift.
 */

import React, { createContext, useContext, useEffect, useReducer, useCallback } from 'react';
import { authAPI } from '../utils/api';

const AuthContext = createContext(null);

const initialState = {
  user:    null,
  token:   localStorage.getItem('lifelift_token') || null,
  loading: true,
  error:   null,
};

const authReducer = (state, action) => {
  switch (action.type) {
    case 'AUTH_SUCCESS':
      return {
        ...state,
        user:    action.payload.user,
        token:   action.payload.token,
        loading: false,
        error:   null,
      };
    case 'AUTH_ERROR':
      return {
        ...state,
        user:    null,
        token:   null,
        loading: false,
        error:   action.payload,
      };
    case 'LOGOUT':
      return {
        ...state,
        user:    null,
        token:   null,
        loading: false,
        error:   null,
      };
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    case 'CLEAR_ERROR':
      return { ...state, error: null };
    default:
      return state;
  }
};

// ── Provider component ────────────────────────────────────────────────────────
export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  useEffect(() => {
    const verifyToken = async () => {
      const storedToken = localStorage.getItem('lifelift_token');

      if (!storedToken) {
        dispatch({ type: 'AUTH_ERROR', payload: null });
        return;
      }

      try {
        const res = await authAPI.getMe();
        dispatch({
          type: 'AUTH_SUCCESS',
          payload: { user: res.data.user, token: storedToken },
        });
      } catch {
        localStorage.removeItem('lifelift_token');
        localStorage.removeItem('lifelift_user');
        dispatch({ type: 'AUTH_ERROR', payload: null });
      }
    };

    verifyToken();
  }, []);

  const register = useCallback(async ({ username, email, password }) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    dispatch({ type: 'CLEAR_ERROR' });

    try {
      const res = await authAPI.register({ username, email, password });
      const { token, user } = res.data;

      localStorage.setItem('lifelift_token', token);
      localStorage.setItem('lifelift_user', JSON.stringify(user));

      dispatch({ type: 'AUTH_SUCCESS', payload: { user, token } });
      return { success: true };
    } catch (err) {
      const message = err.response?.data?.message || 'Registration failed';
      dispatch({ type: 'AUTH_ERROR', payload: message });
      return { success: false, message };
    }
  }, []);

  const login = useCallback(async ({ email, password }) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    dispatch({ type: 'CLEAR_ERROR' });

    try {
      const res = await authAPI.login({ email, password });
      const { token, user } = res.data;

      localStorage.setItem('lifelift_token', token);
      localStorage.setItem('lifelift_user', JSON.stringify(user));

      dispatch({ type: 'AUTH_SUCCESS', payload: { user, token } });
      return { success: true };
    } catch (err) {
      const message = err.response?.data?.message || 'Login failed';
      dispatch({ type: 'AUTH_ERROR', payload: message });
      return { success: false, message };
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('lifelift_token');
    localStorage.removeItem('lifelift_user');
    dispatch({ type: 'LOGOUT' });
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await authAPI.getMe();
      dispatch({
        type: 'AUTH_SUCCESS',
        payload: { user: res.data.user, token: localStorage.getItem('lifelift_token') },
      });
    } catch {
      // Leave existing auth state intact if refresh fails
    }
  }, []);

  // ── Clear error ───────────────────────────────────────────────────────────
  const clearError = useCallback(() => {
    dispatch({ type: 'CLEAR_ERROR' });
  }, []);

  const value = {
    user:        state.user,
    token:       state.token,
    loading:     state.loading,
    error:       state.error,
    isAuth:      !!state.user,
    register,
    login,
    logout,
    refreshUser,
    clearError,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// ── Custom hook for consuming the context ─────────────────────────────────────
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return context;
};

export default AuthContext;
