import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API } from '../App';
import { toast } from 'sonner';
import { LogOut, Users, Briefcase, Plus } from 'lucide-react';
import { Button } from './ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import ClientsTab from './admin/ClientsTab';
import JobsTab from './admin/JobsTab';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [clients, setClients] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const username = localStorage.getItem('adminUsername');

  const fetchData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('adminToken');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      
      const [clientsRes, jobsRes] = await Promise.all([
        axios.get(`${API}/admin/clients`, config),
        axios.get(`${API}/admin/jobs`, config)
      ]);
      
      setClients(clientsRes.data);
      setJobs(jobsRes.data);
    } catch (error) {
      toast.error('Failed to fetch data');
      if (error.response?.status === 401) {
        handleLogout();
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUsername');
    toast.success('Logged out successfully');
    navigate('/admin/login');
  };

  const stats = {
    totalClients: clients.length,
    totalJobs: jobs.length,
    pendingJobs: jobs.filter(j => j.status === 'Pending').length,
    completedJobs: jobs.filter(j => j.status === 'Completed').length,
  };

  return (
    <div className="dashboard-container" data-testid="admin-dashboard">
      <div className="dashboard-header">
        <div>
          <h1 className="dashboard-title" data-testid="dashboard-title">Admin Dashboard</h1>
          <p className="text-gray-600" data-testid="welcome-message">Welcome, {username}!</p>
        </div>
        <Button onClick={handleLogout} variant="outline" data-testid="logout-btn">
          <LogOut className="mr-2" size={18} />
          Logout
        </Button>
      </div>

      <div className="dashboard-content">
        {/* Stats */}
        <div className="stats-grid">
          <div className="stat-card" data-testid="total-clients-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="stat-label">Total Clients</p>
                <p className="stat-value" data-testid="total-clients-count">{stats.totalClients}</p>
              </div>
              <Users size={40} className="text-purple-500 opacity-80" />
            </div>
          </div>
          <div className="stat-card" data-testid="total-jobs-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="stat-label">Total Jobs</p>
                <p className="stat-value" data-testid="total-jobs-count">{stats.totalJobs}</p>
              </div>
              <Briefcase size={40} className="text-blue-500 opacity-80" />
            </div>
          </div>
          <div className="stat-card" data-testid="pending-jobs-card">
            <div>
              <p className="stat-label">Pending Jobs</p>
              <p className="stat-value" data-testid="pending-jobs-count">{stats.pendingJobs}</p>
            </div>
          </div>
          <div className="stat-card" data-testid="completed-jobs-card">
            <div>
              <p className="stat-label">Completed Jobs</p>
              <p className="stat-value" data-testid="completed-jobs-count">{stats.completedJobs}</p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="clients" className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-6">
            <TabsTrigger value="clients" data-testid="clients-tab">Clients</TabsTrigger>
            <TabsTrigger value="jobs" data-testid="jobs-tab">Jobs</TabsTrigger>
          </TabsList>
          <TabsContent value="clients">
            <ClientsTab clients={clients} refreshData={fetchData} />
          </TabsContent>
          <TabsContent value="jobs">
            <JobsTab jobs={jobs} clients={clients} refreshData={fetchData} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminDashboard;
