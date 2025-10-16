import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API } from '../App';
import { toast } from 'sonner';
import { LogOut, Briefcase, Clock, CheckCircle, AlertCircle, Image as ImageIcon } from 'lucide-react';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';

const ClientDashboard = () => {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const clientData = JSON.parse(localStorage.getItem('clientData') || '{}');

  const fetchJobs = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API}/client/jobs/${clientData.phone}`);
      setJobs(response.data);
    } catch (error) {
      toast.error('Failed to fetch jobs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
    // Auto-refresh every 10 seconds
    const interval = setInterval(fetchJobs, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('clientData');
    toast.success('Logged out successfully');
    navigate('/client/login');
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'Pending':
        return <Clock className="text-yellow-600" size={20} />;
      case 'In Progress':
        return <AlertCircle className="text-blue-600" size={20} />;
      case 'Completed':
        return <CheckCircle className="text-green-600" size={20} />;
      default:
        return null;
    }
  };

  const getStatusClass = (status) => {
    switch (status) {
      case 'Pending':
        return 'status-pending';
      case 'In Progress':
        return 'status-in-progress';
      case 'Completed':
        return 'status-completed';
      default:
        return '';
    }
  };

  return (
    <div className="dashboard-container" data-testid="client-dashboard">
      <div className="dashboard-header">
        <div>
          <h1 className="dashboard-title" data-testid="client-name">Welcome, {clientData.name}!</h1>
          <p className="text-gray-600" data-testid="client-phone">{clientData.phone}</p>
        </div>
        <Button onClick={handleLogout} variant="outline" data-testid="logout-btn">
          <LogOut className="mr-2" size={18} />
          Logout
        </Button>
      </div>

      <div className="dashboard-content">
        <div className="mb-6">
          <h2 className="text-2xl font-bold mb-2" data-testid="jobs-title">Your Jobs</h2>
          <p className="text-gray-600" data-testid="jobs-subtitle">Track the status of your work orders</p>
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-12">
            <div className="spinner"></div>
          </div>
        ) : jobs.length === 0 ? (
          <Card>
            <CardContent className="pt-6">
              <div className="text-center py-12" data-testid="no-jobs">
                <Briefcase className="mx-auto mb-4 text-gray-400" size={48} />
                <p className="text-gray-600">No jobs assigned yet</p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {jobs.map((job, index) => (
              <Card key={job.id} className="hover:shadow-lg transition-shadow" data-testid={`job-card-${index}`}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <CardTitle className="flex items-center gap-2" data-testid={`job-title-${index}`}>
                        <Briefcase size={20} />
                        Job #{index + 1}
                      </CardTitle>
                      <CardDescription data-testid={`job-date-${index}`}>
                        Created: {new Date(job.created_at).toLocaleDateString()}
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      {getStatusIcon(job.status)}
                      <span className={`status-badge ${getStatusClass(job.status)}`} data-testid={`job-status-${index}`}>
                        {job.status}
                      </span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div>
                      <p className="text-sm font-semibold text-gray-700 mb-1">Description:</p>
                      <p className="text-gray-600" data-testid={`job-description-${index}`}>{job.description}</p>
                    </div>
                    {job.images && job.images.length > 0 && (
                      <div>
                        <p className="text-sm font-semibold text-gray-700 mb-2">Job Images:</p>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                          {job.images.map((img, imgIndex) => (
                            <Dialog key={imgIndex}>
                              <DialogTrigger asChild>
                                <div className="cursor-pointer relative group" data-testid={`job-image-${index}-${imgIndex}`}>
                                  <img
                                    src={img}
                                    alt={`Job ${index + 1} - ${imgIndex + 1}`}
                                    className="w-full h-32 object-cover rounded-lg border-2 border-gray-200 group-hover:border-purple-400 transition-colors"
                                  />
                                  <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-opacity rounded-lg flex items-center justify-center">
                                    <ImageIcon className="text-white opacity-0 group-hover:opacity-100 transition-opacity" size={24} />
                                  </div>
                                </div>
                              </DialogTrigger>
                              <DialogContent className="max-w-3xl">
                                <DialogHeader>
                                  <DialogTitle>Job Image {imgIndex + 1}</DialogTitle>
                                </DialogHeader>
                                <img src={img} alt={`Full view ${imgIndex + 1}`} className="w-full h-auto rounded-lg" />
                              </DialogContent>
                            </Dialog>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="text-sm text-gray-500" data-testid={`job-updated-${index}`}>
                      Last updated: {new Date(job.updated_at).toLocaleString()}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClientDashboard;
