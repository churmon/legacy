import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: string[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allowedRoles,
}) => {
  const { user, profile, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <p style={{ textAlign: 'center', marginTop: '4rem' }}>Checking session...</p>;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (profile?.blocked) {
    return <Navigate to="/login" replace state={{ blocked: true }} />;
  }

  if (allowedRoles && (!profile?.role || !allowedRoles.includes(profile.role))) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

export const GuestRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <p style={{ textAlign: 'center', marginTop: '4rem' }}>Checking session...</p>;
  }

  if (user) {
    const redirectTo =
      (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ??
      '/dashboard';
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
};