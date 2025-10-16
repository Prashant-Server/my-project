import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API } from '../App';
import { toast } from 'sonner';
import { ArrowLeft, Phone, Lock } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';

const ClientLogin = () => {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sentOtp, setSentOtp] = useState('');

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await axios.post(`${API}/client/send-otp`, { phone });
      setSentOtp(response.data.otp); // For MVP - display OTP
      setOtpSent(true);
      toast.success(`OTP sent! Your OTP is: ${response.data.otp}`);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await axios.post(`${API}/client/verify-otp`, { phone, otp });
      localStorage.setItem('clientData', JSON.stringify(response.data.client));
      toast.success('Login successful!');
      navigate('/client/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container" data-testid="client-login-page">
      <div className="auth-card">
        <button
          onClick={() => navigate('/')}
          className="mb-4 text-gray-600 hover:text-gray-800 flex items-center gap-2"
          data-testid="back-button"
        >
          <ArrowLeft size={20} />
          Back
        </button>
        <h2 className="auth-title" data-testid="client-login-title">Client Login</h2>
        <p className="auth-subtitle" data-testid="client-login-subtitle">Enter your registered phone number</p>
        
        {!otpSent ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <Label htmlFor="phone">Phone Number</Label>
              <div className="relative mt-1">
                <Phone className="absolute left-3 top-3 text-gray-400" size={20} />
                <Input
                  id="phone"
                  type="tel"
                  placeholder="Enter phone number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="pl-10"
                  required
                  data-testid="phone-input"
                />
              </div>
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={loading}
              data-testid="send-otp-btn"
            >
              {loading ? 'Sending...' : 'Send OTP'}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <Label htmlFor="otp">Enter OTP</Label>
              <div className="relative mt-1">
                <Lock className="absolute left-3 top-3 text-gray-400" size={20} />
                <Input
                  id="otp"
                  type="text"
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="pl-10"
                  maxLength={6}
                  required
                  data-testid="otp-input"
                />
              </div>
              {sentOtp && (
                <p className="text-sm text-gray-600 mt-2" data-testid="otp-display">
                  Your OTP: <strong>{sentOtp}</strong>
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setOtpSent(false);
                  setOtp('');
                  setSentOtp('');
                }}
                data-testid="change-phone-btn"
              >
                Change Phone
              </Button>
              <Button
                type="submit"
                className="flex-1"
                disabled={loading}
                data-testid="verify-otp-btn"
              >
                {loading ? 'Verifying...' : 'Verify & Login'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default ClientLogin;
