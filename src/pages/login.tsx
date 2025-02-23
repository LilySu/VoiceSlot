// src/pages/login.tsx
import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Loader2 } from 'lucide-react';

export default function LoginPage() {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const { login, isLoading } = useAuth();

  const colors = {
    primary: '#7C4DFF',    // Lighter Purple (primary)
    secondary: '#5C3EC2',  // Medium Purple (secondary)
  };

  const handlePhoneNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '');
    if (value.length <= 10) {
      setPhoneNumber(value);
    }
  };

  const handlePinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 6);
    setPin(value);
  };

  const formatPhoneNumber = (value: string) => {
    if (value.length === 0) return '';
    if (value.length <= 3) return value;
    if (value.length <= 6) return `(${value.slice(0, 3)}) ${value.slice(3)}`;
    return `(${value.slice(0, 3)}) ${value.slice(3, 6)}-${value.slice(6)}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (phoneNumber.length !== 10) {
      setError('Please enter a valid phone number');
      return;
    }
    
    if (pin.length !== 6) {
      setError('PIN must be 6 digits');
      return;
    }

    try {
      await login(phoneNumber, pin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4" 
         style={{ background: `linear-gradient(135deg, ${colors.primary}10, ${colors.secondary}10)` }}>
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-2">
          <CardTitle className="text-2xl text-center" style={{ color: colors.primary }}>
            Trainer Login
          </CardTitle>
          <CardDescription className="text-center">
            Enter your phone number and PIN
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Input
                type="tel"
                placeholder="(718) 775-7391"
                value={formatPhoneNumber(phoneNumber)}
                onChange={handlePhoneNumberChange}
                className="text-center text-lg h-12"
                style={{ 
                  caretColor: colors.primary,
                  borderColor: colors.primary + '40'
                }}
                disabled={isLoading}
                required
                inputMode="numeric"
              />
            </div>
            <div className="space-y-2">
              <Input
                type="password"
                placeholder="6-digit PIN"
                value={pin}
                onChange={handlePinChange}
                className="text-center text-lg h-12"
                style={{ 
                  caretColor: colors.primary,
                  borderColor: colors.primary + '40'
                }}
                disabled={isLoading}
                required
                inputMode="numeric"
                maxLength={6}
              />
            </div>
            {error && (
              <div className="text-red-500 text-sm text-center bg-red-50 p-3 rounded-lg">
                {error}
              </div>
            )}
            <Button 
              type="submit" 
              className="w-full h-12 text-base transition-all"
              style={{ 
                backgroundColor: colors.primary,
                opacity: isLoading ? 0.7 : 1
              }}
              disabled={isLoading}
            >
              {isLoading ? (
                <div className="flex items-center justify-center">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Logging in...
                </div>
              ) : (
                'Login'
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}