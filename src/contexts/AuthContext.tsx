// src/contexts/AuthContext.tsx
import React, { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { supabase } from '../lib/supabase';

interface User {
  id: string;
  fullName: string;
  phoneNumber: string;
  workLocations: string[];
  specialties: string[];
}

interface AuthContextType {
  user: User | null;
  login: (phoneNumber: string, pin: string) => Promise<void>;
  logout: () => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
  // In your AuthProvider's checkSession function, update the saved user data:
  const checkSession = async () => {
    try {
      // Try to get saved user data
      const savedUser = localStorage.getItem('trainerUser');
      if (savedUser) {
        const userData = JSON.parse(savedUser);
        
        // Verify with Supabase that the user is still valid
        const { data, error } = await supabase
          .from('owners')
          .select('*')
          .eq('owner_id', '3b5a4868-d7d0-4c50-b10c-c6779289dd9f')  // Use the specific owner_id
          .eq('is_active', true)
          .single();
  
        if (error || !data) {
          localStorage.removeItem('trainerUser');
          setUser(null);
          if (router.pathname !== '/login') {
            router.push('/login');
          }
        } else {
          setUser({
            id: '3b5a4868-d7d0-4c50-b10c-c6779289dd9f',  // Use the specific owner_id
            fullName: data.full_name,
            phoneNumber: data.phone_number,
            workLocations: data.work_locations,
            specialties: data.specialties
          });
        }
      } else if (router.pathname !== '/login') {
        router.push('/login');
      }
    } catch (error) {
      console.error('Session check error:', error);
      localStorage.removeItem('trainerUser');
      setUser(null);
      if (router.pathname !== '/login') {
        router.push('/login');
      }
    } finally {
      setIsLoading(false);
    }
  };

    checkSession();
  }, [router]);

  const login = async (phoneNumber: string, pin: string) => {
    try {
      setIsLoading(true);
      
      const { data, error } = await supabase
        .rpc('authenticate_user', {
          p_phone_number: phoneNumber,
          p_pin: pin
        });

      if (error) throw error;

      if (!data || data.length === 0) {
        throw new Error('Invalid credentials');
      }

      const authenticatedUser = data[0];

      if (authenticatedUser.user_type !== 'owner') {
        throw new Error('Access denied. Only trainers can log in.');
      }

      // Get full user details
      const { data: userData, error: userError } = await supabase
        .from('owners')
        .select('*')
        .eq('owner_id', authenticatedUser.user_id)
        .single();

      if (userError) throw userError;

      const user = {
        id: userData.owner_id,
        fullName: userData.full_name,
        phoneNumber: userData.phone_number,
        workLocations: userData.work_locations,
        specialties: userData.specialties
      };

      // Save session
      localStorage.setItem('trainerUser', JSON.stringify(user));
      setUser(user);

      router.push('/dashboard');
    } catch (error) {
      console.error('Login error:', error);
      throw new Error('Invalid phone number or PIN');
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    localStorage.removeItem('trainerUser');
    setUser(null);
    router.push('/login');
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading }}>
      {!isLoading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}