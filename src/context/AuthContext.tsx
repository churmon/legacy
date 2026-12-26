import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Models } from 'appwrite';
import { authService, type UpdateProfileInput } from '../services/authService';
import type { UserProfile } from '@/lib/types/models';

export interface RegisterInput {
  email: string;
  password: string;
  name: string;
  surname: string;
  phone?: string;
}

interface AuthContextValue {
  user: Models.User<Models.Preferences> | null;
  profile: UserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  updateProfile: (input: UpdateProfileInput) => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<Models.User<Models.Preferences> | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSession = async (): Promise<UserProfile | null> => {
    try {
      const currentUser = await authService.getCurrentUser();
      if (!currentUser) {
        setUser(null);
        setProfile(null);
        return null;
      }

      const userProfile = await authService.getUserProfile(currentUser.$id);
      if (userProfile?.blocked) {
        await authService.logout().catch(() => {});
        setUser(null);
        setProfile(null);
        throw new Error('Your account has been blocked. Contact support.');
      }

      setUser(currentUser);
      setProfile(userProfile);
      return userProfile;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSession().catch(() => {
      // Initial silent check ignores blocked/unauthenticated errors
    });
  }, []);

  const login = async (email: string, password: string) => {
    setLoading(true);
    try {
      await authService.login(email, password);
      await loadSession();
    } catch (err) {
      setLoading(false);
      throw err;
    }
  };

  const register = async (input: RegisterInput) => {
    setLoading(true);
    try {
      const { authUser, profile: userProfile } = await authService.register(
        input.email,
        input.password,
        input.name,
        input.surname,
        input.phone
      );
      // The service only resolves after the profile row is saved. Set auth
      // state directly so registration can proceed to the protected dashboard.
      setUser(authUser);
      setProfile(userProfile);
      setLoading(false);
    } catch (err) {
      setLoading(false);
      throw err;
    }
  };

  const updateProfile = async (input: UpdateProfileInput) => {
    if (!user || !profile) throw new Error('You must be signed in to update your profile.');

    const result = await authService.updateProfile(
      user.$id,
      profile.$id,
      input,
      profile.img
    );
    setProfile(result.profile);
    setUser((currentUser) =>
      currentUser
        ? {
            ...currentUser,
            name: `${input.name.trim()} ${input.surname.trim()}`.trim(),
          }
        : currentUser
    );
    return result.oldImageDeleted;
  };

  const logout = async () => {
    await authService.logout().catch(() => {});
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, login, register, updateProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};