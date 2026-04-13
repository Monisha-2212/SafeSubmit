import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  LayoutDashboard, 
  FileText, 
  History, 
  Bell, 
  User, 
  LogOut,
  Upload,
  Clock,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { assignmentService, submissionService, authService } from '../services/api';
import { useAuth } from '../App';
import { useNavigate } from 'react-router-dom';

export default function StudentDashboard() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedAssignment, setSelectedAssignment] = useState<any>(null);

  const [notifications, setNotifications] = useState<any[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    generateNotifications();
  }, [assignments, submissions]);

  const generateNotifications = () => {
    const now = new Date();
    const newNotifications: any[] = [];

    assignments.forEach((a: any) => {
      const deadline = new Date(a.deadline);
      const diffInHours = (deadline.getTime() - now.getTime()) / (1000 * 60 * 60);
      const isSubmitted = submissions.some((s: any) => s.assignmentId === a.id);

      if (!isSubmitted && diffInHours > 0 && diffInHours <= 48) {
        newNotifications.push({
          id: `deadline-${a.id}`,
          title: 'Upcoming Deadline',
          message: `The assignment "${a.title}" is due in ${Math.round(diffInHours)} hours. Please submit soon!`,
          type: 'warning',
          time: 'Just now'
        });
      }
    });

    // Add graded notifications
    submissions.forEach((s: any) => {
      if (s.status === 'Graded') {
        newNotifications.push({
          id: `graded-${s.id}`,
          title: 'Assignment Graded',
          message: `Your submission for "${s.assignmentTitle}" has been graded.`,
          type: 'success',
          time: 'Recently'
        });
      }
    });

    setNotifications(newNotifications);
  };

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleUpload = async () => {
    if (!selectedFile || !selectedAssignment) return;
    
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('assignmentId', selectedAssignment.id.toString());
      
      await submissionService.upload(formData);
      setSelectedAssignment(null);
      setSelectedFile(null);
      fetchData();
    } catch (err) {
      console.error(err);
      alert('Failed to upload assignment');
    } finally {
      setUploading(false);
    }
  };

  const fetchData = async () => {
    try {
      const [assignRes, subRes] = await Promise.all([
        assignmentService.getAll(),
        submissionService.getStudentSubmissions()
      ]);
      setAssignments(assignRes.data);
      setSubmissions(subRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await authService.logout();
    setUser(null);
    navigate('/');
  };

  const [viewingFeedback, setViewingFeedback] = useState<any>(null);

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Sidebar */}
      <div className="w-64 bg-white border-r border-slate-200 flex flex-col">
        <div className="p-6 flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold">S</div>
          <span className="font-bold text-xl text-slate-800">SafeSubmit</span>
        </div>
        
        <nav className="flex-1 px-4 space-y-2">
          <NavItem icon={<LayoutDashboard size={20} />} label="Overview" active={activeTab === 'overview'} onClick={() => setActiveTab('overview')} />
          <NavItem icon={<FileText size={20} />} label="Assignments" active={activeTab === 'assignments'} onClick={() => setActiveTab('assignments')} />
          <NavItem icon={<History size={20} />} label="History" active={activeTab === 'history'} onClick={() => setActiveTab('history')} />
          <NavItem icon={<Bell size={20} />} label="Notifications" active={activeTab === 'notifications'} onClick={() => setActiveTab('notifications')} />
          <NavItem icon={<User size={20} />} label="Profile" active={activeTab === 'profile'} onClick={() => setActiveTab('profile')} />
        </nav>

        <div className="p-4 border-t border-slate-100">
          <button onClick={handleLogout} className="flex items-center gap-3 w-full px-4 py-3 text-slate-600 hover:bg-red-50 hover:text-red-600 rounded-xl transition-colors">
            <LogOut size={20} />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8">
          <h2 className="text-xl font-semibold text-slate-800 capitalize">{activeTab}</h2>
          <div className="flex items-center gap-6">
            <button 
              onClick={() => setActiveTab('notifications')}
              className="relative p-2 text-slate-400 hover:text-blue-600 transition-colors"
            >
              <Bell size={20} />
              {notifications.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
              )}
            </button>
            <div className="flex items-center gap-3 pl-6 border-l border-slate-100">
              <div className="text-right">
                <p className="text-sm font-medium text-slate-900">{user?.name}</p>
                <p className="text-xs text-slate-500">{user?.email}</p>
              </div>
              <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-bold">
                {user?.name?.charAt(0)}
              </div>
            </div>
          </div>
        </header>

        <main className="p-8 overflow-y-auto">
          {activeTab === 'notifications' && (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-bold text-slate-900">Notifications</h3>
                <button onClick={() => setNotifications([])} className="text-blue-600 text-sm font-medium hover:underline">Mark all as read</button>
              </div>
              {notifications.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-2xl border border-slate-100">
                  <Bell className="mx-auto w-12 h-12 text-slate-200 mb-4" />
                  <p className="text-slate-500">No new notifications</p>
                </div>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-start gap-4">
                    <div className={`p-2 rounded-lg ${
                      n.type === 'warning' ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'
                    }`}>
                      {n.type === 'warning' ? <AlertCircle size={20} /> : <CheckCircle size={20} />}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-start mb-1">
                        <h4 className="font-bold text-slate-900">{n.title}</h4>
                        <span className="text-xs text-slate-400">{n.time}</span>
                      </div>
                      <p className="text-slate-600 text-sm">{n.message}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <ProfileTab user={user} onUpdate={fetchData} />
          )}

          {activeTab === 'overview' && (
            <div className="space-y-8">
              {notifications.some(n => n.type === 'warning') && (
                <motion.div 
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-center gap-4 text-amber-800"
                >
                  <AlertCircle className="text-amber-600" />
                  <div className="flex-1">
                    <p className="font-bold">Action Required: Upcoming Deadlines</p>
                    <p className="text-sm">You have assignments due soon. Please check the assignments tab.</p>
                  </div>
                  <button 
                    onClick={() => setActiveTab('assignments')}
                    className="px-4 py-2 bg-amber-600 text-white rounded-xl text-sm font-bold hover:bg-amber-700 transition-colors"
                  >
                    View Assignments
                  </button>
                </motion.div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <StatCard title="Total Assignments" value={assignments.length} icon={<FileText className="text-blue-600" />} color="bg-blue-50" />
                <StatCard title="Submitted" value={submissions.length} icon={<CheckCircle className="text-emerald-600" />} color="bg-emerald-50" />
                <StatCard title="Pending" value={assignments.length - submissions.length} icon={<AlertCircle className="text-amber-600" />} color="bg-amber-50" />
                <StatCard title="Deadlines" value={assignments.filter((a: any) => !submissions.some((s: any) => s.assignmentId === a.id)).length} icon={<Clock className="text-red-600" />} color="bg-red-50" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold">Upcoming Deadlines</h3>
                    <button onClick={() => setActiveTab('assignments')} className="text-blue-600 text-sm font-medium hover:underline">View All</button>
                  </div>
                  <div className="space-y-4">
                    {assignments.filter((a: any) => !submissions.some((s: any) => s.assignmentId === a.id)).length > 0 ? (
                      assignments.filter((a: any) => !submissions.some((s: any) => s.assignmentId === a.id)).slice(0, 3).map((a: any) => (
                        <div key={a.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center text-blue-600 shadow-sm">
                              <FileText size={20} />
                            </div>
                            <div>
                              <p className="font-medium text-slate-900">{a.title}</p>
                              <p className="text-sm text-slate-500">{a.courseName}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-medium text-red-600">{new Date(a.deadline).toLocaleDateString()}</p>
                            <p className="text-xs text-slate-400">Due in {Math.round((new Date(a.deadline).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))} days</p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-12 text-slate-400">
                        <CheckCircle className="w-12 h-12 mx-auto mb-3 opacity-20" />
                        <p>All caught up! No pending assignments.</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
                  <h3 className="text-lg font-semibold mb-6">Recent Activity</h3>
                  <div className="space-y-6">
                    <ActivityItem 
                      icon={<Upload className="text-blue-600" />} 
                      title="Assignment Submitted" 
                      desc="You submitted 'Database Design'" 
                      time="1h ago" 
                    />
                    <ActivityItem 
                      icon={<CheckCircle className="text-emerald-600" />} 
                      title="Grade Received" 
                      desc="Faculty graded 'Algorithm Analysis'" 
                      time="Yesterday" 
                    />
                    <ActivityItem 
                      icon={<Bell className="text-amber-600" />} 
                      title="New Assignment" 
                      desc="Faculty posted 'Cloud Computing'" 
                      time="2 days ago" 
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'assignments' && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-4 text-sm font-semibold text-slate-600">Assignment</th>
                    <th className="px-6 py-4 text-sm font-semibold text-slate-600">Course</th>
                    <th className="px-6 py-4 text-sm font-semibold text-slate-600">Deadline</th>
                    <th className="px-6 py-4 text-sm font-semibold text-slate-600">Status</th>
                    <th className="px-6 py-4 text-sm font-semibold text-slate-600">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {assignments.map((a: any) => {
                      const isSubmitted = submissions.some((s: any) => s.assignmentId === a.id);
                      const deadline = new Date(a.deadline);
                      const now = new Date();
                      const isUrgent = !isSubmitted && (deadline.getTime() - now.getTime()) / (1000 * 60 * 60) <= 48 && (deadline.getTime() - now.getTime()) > 0;
                      
                      return (
                        <tr key={a.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-slate-900">{a.title}</span>
                              {isUrgent && (
                                <span className="px-2 py-0.5 bg-red-100 text-red-600 text-[10px] font-bold rounded uppercase tracking-wider">Urgent</span>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-slate-600">{a.courseName}</td>
                          <td className={`px-6 py-4 ${isUrgent ? 'text-red-600 font-semibold' : 'text-slate-600'}`}>
                            {new Date(a.deadline).toLocaleDateString()}
                          </td>
                        <td className="px-6 py-4">
                          <span className={`px-3 py-1 rounded-full text-xs font-medium ${isSubmitted ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                            {isSubmitted ? 'Submitted' : 'Pending'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          {!isSubmitted && (
                            <button 
                              onClick={() => setSelectedAssignment(a)}
                              className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium text-sm"
                            >
                              <Upload size={16} />
                              Submit
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {selectedAssignment && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-white rounded-2xl p-8 max-w-md w-full shadow-xl"
                  >
                    <h3 className="text-xl font-bold mb-2">Submit Assignment</h3>
                    <p className="text-slate-500 mb-6">{selectedAssignment.title}</p>
                    
                    <div className="space-y-4">
                      <label className="block">
                        <div className="border-2 border-dashed border-slate-200 rounded-xl p-8 text-center cursor-pointer hover:border-blue-400 transition-colors">
                          <Upload className="mx-auto w-8 h-8 text-slate-400 mb-2" />
                          <p className="text-sm text-slate-600">
                            {selectedFile ? selectedFile.name : 'Click to upload PDF/DOCX'}
                          </p>
                          <input 
                            type="file" 
                            className="hidden" 
                            accept=".pdf,.docx,.doc"
                            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                          />
                        </div>
                      </label>
                      
                      <div className="flex gap-3">
                        <button 
                          onClick={() => {
                            setSelectedAssignment(null);
                            setSelectedFile(null);
                          }}
                          className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-medium hover:bg-slate-200"
                        >
                          Cancel
                        </button>
                        <button 
                          onClick={handleUpload}
                          disabled={!selectedFile || uploading}
                          className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                          {uploading ? (
                            <>
                              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                              Uploading...
                            </>
                          ) : 'Upload'}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-4">
              {submissions.map((s: any) => (
                <div key={s.id} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                      <FileText size={24} />
                    </div>
                    <div>
                      <h4 className="font-semibold text-slate-900">{s.assignmentTitle}</h4>
                      <p className="text-sm text-slate-500">Submitted on {new Date(s.submittedAt).toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-8">
                    <div className="text-center">
                      <p className="text-xs text-slate-400 uppercase tracking-wider font-bold">Grade</p>
                      <p className="font-bold text-slate-900">{s.marks ? `${s.marks}/100` : 'Pending'}</p>
                    </div>
                    {s.marks && (
                      <button 
                        onClick={() => setViewingFeedback(s)}
                        className="px-4 py-2 bg-slate-50 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-100"
                      >
                        View Feedback
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {viewingFeedback && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-white rounded-2xl p-8 max-w-md w-full shadow-xl"
                  >
                    <h3 className="text-xl font-bold mb-2">Feedback</h3>
                    <p className="text-slate-500 mb-4">{viewingFeedback.assignmentTitle}</p>
                    
                    <div className="bg-slate-50 p-4 rounded-xl mb-6">
                      <p className="text-xs text-slate-400 uppercase tracking-wider font-bold mb-2">Faculty Remarks</p>
                      <p className="text-slate-700 italic">"{viewingFeedback.feedback || 'No feedback provided.'}"</p>
                    </div>
                    
                    <button 
                      onClick={() => setViewingFeedback(null)}
                      className="w-full py-3 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700"
                    >
                      Close
                    </button>
                  </motion.div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function ActivityItem({ icon, title, desc, time }: any) {
  return (
    <div className="flex gap-4">
      <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="text-xs text-slate-500 mb-1">{desc}</p>
        <p className="text-[10px] text-slate-400 font-medium">{time}</p>
      </div>
    </div>
  );
}

function NavItem({ icon, label, active, onClick }: any) {
  return (
    <button 
      onClick={onClick}
      className={`flex items-center gap-3 w-full px-4 py-3 rounded-xl transition-all ${
        active 
          ? 'bg-blue-600 text-white shadow-lg shadow-blue-200' 
          : 'text-slate-600 hover:bg-slate-50'
      }`}
    >
      {icon}
      <span className="font-medium">{label}</span>
    </button>
  );
}

function StatCard({ title, value, icon, color }: any) {
  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
      <div className="flex items-center justify-between mb-4">
        <div className={`p-2 rounded-lg ${color}`}>
          {icon}
        </div>
      </div>
      <p className="text-sm text-slate-500 mb-1">{title}</p>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

function ProfileTab({ user, onUpdate }: any) {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    department: user?.department || '',
    registerNumber: user?.registerNumber || '',
    year: user?.year || '1st Year'
  });
  const [toast, setToast] = useState<string | null>(null);

  const handleUpdate = async () => {
    try {
      await authService.updateProfile(formData);
      setIsEditing(false);
      onUpdate();
      setToast("Profile updated successfully");
      setTimeout(() => setToast(null), 3000);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      {toast && (
        <div className="fixed top-4 right-4 bg-emerald-600 text-white px-6 py-3 rounded-xl shadow-lg z-50 animate-in fade-in slide-in-from-top-4">
          {toast}
        </div>
      )}
      
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="h-32 bg-blue-600"></div>
        <div className="px-8 pb-8">
          <div className="relative -mt-12 mb-6">
            <div className="w-24 h-24 bg-white rounded-2xl p-1 shadow-lg">
              <div className="w-full h-full bg-blue-100 rounded-xl flex items-center justify-center text-blue-600 text-3xl font-bold">
                {formData.name.charAt(0)}
              </div>
            </div>
          </div>

          <div className="flex justify-between items-start mb-8">
            <div>
              <h3 className="text-2xl font-bold text-slate-900">{formData.name}</h3>
              <p className="text-slate-500">{user?.email}</p>
            </div>
            {!isEditing ? (
              <button 
                onClick={() => setIsEditing(true)}
                className="px-6 py-2 bg-slate-100 text-slate-600 rounded-xl font-medium hover:bg-slate-200 transition-colors"
              >
                Edit Profile
              </button>
            ) : (
              <button 
                onClick={handleUpdate}
                className="px-6 py-2 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors"
              >
                Update Profile
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <ProfileField 
              label="Full Name" 
              value={formData.name} 
              isEditing={isEditing} 
              onChange={(v: string) => setFormData({...formData, name: v})} 
            />
            <ProfileField 
              label="Email Address" 
              value={user?.email} 
              isEditing={false} 
            />
            <ProfileField 
              label="Department" 
              value={formData.department} 
              isEditing={isEditing} 
              onChange={(v: string) => setFormData({...formData, department: v})} 
            />
            <ProfileField 
              label="Register Number" 
              value={formData.registerNumber} 
              isEditing={isEditing} 
              onChange={(v: string) => setFormData({...formData, registerNumber: v})} 
            />
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">Year</label>
              {isEditing ? (
                <select 
                  value={formData.year}
                  onChange={(e) => setFormData({...formData, year: e.target.value})}
                  className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option>1st Year</option>
                  <option>2nd Year</option>
                  <option>3rd Year</option>
                  <option>4th Year</option>
                </select>
              ) : (
                <p className="text-slate-900 font-medium py-2">{formData.year}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProfileField({ label, value, isEditing, onChange }: any) {
  return (
    <div className="space-y-1">
      <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">{label}</label>
      {isEditing ? (
        <input 
          type="text" 
          value={value} 
          onChange={(e) => onChange(e.target.value)}
          className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
        />
      ) : (
        <p className="text-slate-900 font-medium py-2">{value || 'Not set'}</p>
      )}
    </div>
  );
}
