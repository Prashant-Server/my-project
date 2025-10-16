import React, { useState } from 'react';
import axios from 'axios';
import { API } from '../../App';
import { toast } from 'sonner';
import { Plus, Edit, Trash2, Upload, X, Image as ImageIcon } from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '../ui/dialog';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Textarea } from '../ui/textarea';

const JobsTab = ({ jobs, clients, refreshData }) => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingJob, setEditingJob] = useState(null);
  const [formData, setFormData] = useState({
    client_id: '',
    description: '',
    status: 'Pending'
  });
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);

  const resetForm = () => {
    setFormData({ client_id: '', description: '', status: 'Pending' });
    setImages([]);
    setEditingJob(null);
  };

  const handleOpenDialog = (job = null) => {
    if (job) {
      setEditingJob(job);
      setFormData({
        client_id: job.client_id,
        description: job.description,
        status: job.status
      });
      setImages(job.images || []);
    } else {
      resetForm();
    }
    setIsDialogOpen(true);
  };

  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files);
    files.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImages(prev => [...prev, reader.result]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const token = localStorage.getItem('adminToken');
      const config = { headers: { Authorization: `Bearer ${token}` } };

      if (editingJob) {
        const updateData = {
          description: formData.description,
          status: formData.status,
          images: images
        };
        await axios.put(`${API}/admin/jobs/${editingJob.id}`, updateData, config);
        toast.success('Job updated successfully');
      } else {
        const jobData = {
          client_id: formData.client_id,
          description: formData.description
        };
        const response = await axios.post(`${API}/admin/jobs`, jobData, config);
        
        // If images were uploaded, update the job with images
        if (images.length > 0) {
          await axios.put(`${API}/admin/jobs/${response.data.id}`, { images: images }, config);
        }
        toast.success('Job created successfully');
      }

      setIsDialogOpen(false);
      resetForm();
      refreshData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Operation failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (jobId) => {
    if (!window.confirm('Are you sure you want to delete this job?')) return;

    try {
      const token = localStorage.getItem('adminToken');
      const config = { headers: { Authorization: `Bearer ${token}` } };
      await axios.delete(`${API}/admin/jobs/${jobId}`, config);
      toast.success('Job deleted successfully');
      refreshData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Delete failed');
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
    <div data-testid="jobs-tab">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold" data-testid="jobs-heading">Manage Jobs</h2>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => handleOpenDialog()} data-testid="add-job-btn">
              <Plus className="mr-2" size={18} />
              Add Job
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle data-testid="job-dialog-title">
                {editingJob ? 'Edit Job' : 'Create New Job'}
              </DialogTitle>
              <DialogDescription>
                {editingJob ? 'Update job details and status' : 'Assign a new job to a client'}
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              {!editingJob && (
                <div>
                  <Label htmlFor="client">Select Client</Label>
                  <Select
                    value={formData.client_id}
                    onValueChange={(value) => setFormData({ ...formData, client_id: value })}
                    required
                  >
                    <SelectTrigger data-testid="client-select">
                      <SelectValue placeholder="Choose a client" />
                    </SelectTrigger>
                    <SelectContent>
                      {clients.map((client) => (
                        <SelectItem key={client.id} value={client.id} data-testid={`client-option-${client.id}`}>
                          {client.name} - {client.phone}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <Label htmlFor="description">Job Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={4}
                  required
                  data-testid="job-description-input"
                />
              </div>
              {editingJob && (
                <div>
                  <Label htmlFor="status">Job Status</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => setFormData({ ...formData, status: value })}
                  >
                    <SelectTrigger data-testid="status-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Pending" data-testid="status-pending">Pending</SelectItem>
                      <SelectItem value="In Progress" data-testid="status-in-progress">In Progress</SelectItem>
                      <SelectItem value="Completed" data-testid="status-completed">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div>
                <Label htmlFor="images">Job Images (Optional)</Label>
                <div className="mt-2">
                  <label
                    htmlFor="image-upload"
                    className="flex items-center justify-center w-full h-24 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-purple-400 transition-colors"
                    data-testid="image-upload-area"
                  >
                    <div className="text-center">
                      <Upload className="mx-auto mb-2 text-gray-400" size={24} />
                      <p className="text-sm text-gray-600">Click to upload images</p>
                    </div>
                  </label>
                  <input
                    id="image-upload"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageUpload}
                    className="hidden"
                    data-testid="image-upload-input"
                  />
                </div>
                {images.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 mt-3">
                    {images.map((img, index) => (
                      <div key={index} className="relative group" data-testid={`uploaded-image-${index}`}>
                        <img
                          src={img}
                          alt={`Upload ${index + 1}`}
                          className="w-full h-24 object-cover rounded-lg border-2 border-gray-200"
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(index)}
                          className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                          data-testid={`remove-image-${index}`}
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsDialogOpen(false);
                    resetForm();
                  }}
                  data-testid="cancel-job-btn"
                >
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={loading} data-testid="submit-job-btn">
                  {loading ? 'Saving...' : editingJob ? 'Update Job' : 'Create Job'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {jobs.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <div className="text-center py-12" data-testid="no-jobs">
              <p className="text-gray-600">No jobs yet. Create your first job!</p>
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
                    <CardTitle data-testid={`job-client-${index}`}>{job.client_name}</CardTitle>
                    <CardDescription data-testid={`job-phone-${index}`}>{job.client_phone}</CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`status-badge ${getStatusClass(job.status)}`} data-testid={`job-status-${index}`}>
                      {job.status}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleOpenDialog(job)}
                      data-testid={`edit-job-${index}`}
                    >
                      <Edit size={16} />
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleDelete(job.id)}
                      data-testid={`delete-job-${index}`}
                    >
                      <Trash2 size={16} />
                    </Button>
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
                      <p className="text-sm font-semibold text-gray-700 mb-2">Images: ({job.images.length})</p>
                      <div className="flex gap-2 overflow-x-auto">
                        {job.images.map((img, imgIndex) => (
                          <img
                            key={imgIndex}
                            src={img}
                            alt={`Job ${index + 1} - ${imgIndex + 1}`}
                            className="h-20 w-20 object-cover rounded-lg border-2 border-gray-200"
                            data-testid={`job-image-${index}-${imgIndex}`}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="flex justify-between text-sm text-gray-500 pt-2 border-t">
                    <span data-testid={`job-created-${index}`}>Created: {new Date(job.created_at).toLocaleDateString()}</span>
                    <span data-testid={`job-updated-${index}`}>Updated: {new Date(job.updated_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default JobsTab;
