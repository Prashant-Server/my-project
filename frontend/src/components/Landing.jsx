import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, User } from 'lucide-react';

const Landing = () => {
  const navigate = useNavigate();

  return (
    <div className="landing-container" data-testid="landing-page">
      <div className="landing-content">
        <h1 className="landing-title" data-testid="landing-title">Work Status Dashboard</h1>
        <p className="landing-subtitle" data-testid="landing-subtitle">
          Manage client jobs and track work progress efficiently
        </p>
        <div className="role-buttons">
          <button
            className="role-button"
            onClick={() => navigate('/admin/login')}
            data-testid="admin-login-btn"
          >
            <Shield className="inline-block mr-2" size={24} />
            Admin Login
          </button>
          <button
            className="role-button"
            onClick={() => navigate('/client/login')}
            data-testid="client-login-btn"
          >
            <User className="inline-block mr-2" size={24} />
            Client Login
          </button>
        </div>
      </div>
    </div>
  );
};

export default Landing;
