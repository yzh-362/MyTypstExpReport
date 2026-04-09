import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiClient } from '../api/client';

interface User {
  id: string;
  email: string;
  displayName: string;
  studentId: string;
  role: string;
  college: string | null;
  major: string | null;
  createdAt: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  loginWithStudentInfo: (name: string, studentId: string, college?: string, major?: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateUserProfile: (data: { college?: string; major?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const token = apiClient.getToken();
      if (token) {
        try {
          const userData = await apiClient.getMe();
          setUser({
            id: userData.id,
            email: userData.email,
            displayName: userData.display_name,
            studentId: userData.student_id,
            role: userData.role,
            college: userData.college,
            major: userData.major,
            createdAt: userData.created_at,
          });
        } catch (error) {
          console.error('Failed to get user info:', error);
          apiClient.setToken(null);
        }
      }
      setLoading(false);
    };

    checkAuth();
  }, []);

  const loginWithStudentInfo = async (name: string, studentId: string, college?: string, major?: string) => {
    try {
      const response = await apiClient.login(name, studentId, college, major);
      apiClient.setToken(response.access_token);

      const userData = await apiClient.getMe();
      setUser({
        id: userData.id,
        email: userData.email,
        displayName: userData.display_name,
        studentId: userData.student_id,
        role: userData.role,
        college: userData.college,
        major: userData.major,
        createdAt: userData.created_at,
      });
    } catch (error: any) {
      console.error('Login error:', error);
      throw error;
    }
  };

  const signOut = async () => {
    try {
      await apiClient.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      apiClient.setToken(null);
      setUser(null);
    }
  };

  const updateUserProfile = async (data: { college?: string; major?: string }) => {
    try {
      const userData = await apiClient.updateUserProfile(data);
      setUser({
        id: userData.id,
        email: userData.email,
        displayName: userData.display_name,
        studentId: userData.student_id,
        role: userData.role,
        college: userData.college,
        major: userData.major,
        createdAt: userData.created_at,
      });
    } catch (error) {
      console.error('Update profile error:', error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, loginWithStudentInfo, signOut, updateUserProfile }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
