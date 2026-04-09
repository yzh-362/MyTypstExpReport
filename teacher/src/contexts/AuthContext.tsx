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
  loginWithCredentials: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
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
          if (userData.role === 'student') {
            apiClient.setToken(null);
            setUser(null);
          } else {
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
          }
        } catch (error) {
          console.error('Failed to get user info:', error);
          apiClient.setToken(null);
        }
      }
      setLoading(false);
    };

    checkAuth();
  }, []);

  const loginWithCredentials = async (email: string, password: string) => {
    try {
      const response = await apiClient.loginWithCredentials(email.trim(), password.trim());
      apiClient.setToken(response.access_token);

      const userData = await apiClient.getMe();
      if (userData.role === 'student') {
        apiClient.setToken(null);
        throw new Error('学生账号请使用学生端登录');
      }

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

  return (
    <AuthContext.Provider value={{ user, loading, loginWithCredentials, signOut }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
