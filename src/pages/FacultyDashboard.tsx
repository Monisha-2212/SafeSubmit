import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Plus, 
  Users, 
  BarChart3, 
  Settings, 
  LogOut,
  FileText,
  CheckCircle,
  Clock,
  MoreVertical,
  Search
} from 'lucide-react';
import { assignmentService, submissionService, authService } from '../services/api';
import { useAuth } from '../App';
import { useNavigate } from 'react-router-dom';

export default function FacultyDashboard() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const [assignments, setAssignments] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const [gradingSubmission, setGradingSubmission] = useState<any>(null);
  const [gradeData, setGradeData] = useState({ marks: '', feedback: '' });
  const [assignmentData, setAssignmentData] = useState({ title: '', description: '', deadline: '', courseId: '1' });

  const fetchData = async () => {
    try {
      const [assignRes, subRes] = await Promise.all([
        assignmentService.getAll(),
        submissionService.getFacultySubmissions()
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

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await assignmentService.create(assignmentData);
      setActiveTab('overview');
      fetchData();
      setAssignmentData({ title: '', description: '', deadline: '', courseId: '1' });
    } catch (err) {
      console.error(err);
      alert('Failed to create assignment');
    }
  };

  const handleGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await submissionService.grade(gradingSubmission.id, {
        marks: Number(gradeData.marks),
        feedback: gradeData.feedback
      });
      setGradingSubmission(null);
      setGradeData({ marks: '', feedback: '' });
      fetchData();
    } catch (err) {
      console.error(err);
      alert('Failed to grade submission');
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Sidebar */}
      <div className="w-64 bg-white border-r border-slate-200 flex flex-col">
        <div className="p-6 flex items-center gap-2">
          <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center text-white font-bold">F</div>
          <span className="font-bold text-xl text-slate-800">SafeSubmit</span>
        </div>
        
        <nav className="flex-1 px-4 space-y-2">
          <NavItem icon={<LayoutDashboard size={20} />} label="Overview" active={activeTab === 'overview'} onClick={() => setActiveTab('overview')} />
          <NavItem icon={<Plus size={20} />} label="Create Assignment" active={activeTab === 'create'} onClick={() => setActiveTab('create')} />
          <NavItem icon={<Users size={20} />} label="Submissions" active={activeTab === 'submissions'} onClick={() => setActiveTab('submissions')} />
          <NavItem icon={<BarChart3 size={20} />} label="Analytics" active={activeTab === 'analytics'} onClick={() => setActiveTab('analytics')} />
          <NavItem icon={<Settings size={20} />} label="Settings" active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />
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
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
              <input type="text" placeholder="Search..." className="pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
            <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 font-bold">
              {user?.name?.charAt(0)}
            </div>
          </div>
        </header>

        <main className="p-8 overflow-y-auto">
          {activeTab === 'create' && (
            <div className="max-w-2xl mx-auto bg-white p-8 rounded-2xl shadow-sm border border-slate-100">
              <h3 className="text-xl font-bold mb-6">Create New Assignment</h3>
              <form className="space-y-6" onSubmit={handleCreateAssignment}>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Assignment Title</label>
                  <input 
                    type="text" 
                    required 
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none" 
                    placeholder="e.g. Final Project Report"
                    value={assignmentData.title}
                    onChange={(e) => setAssignmentData({...assignmentData, title: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Description</label>
                  <textarea 
                    required 
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none h-32" 
                    placeholder="Describe the assignment requirements..."
                    value={assignmentData.description}
                    onChange={(e) => setAssignmentData({...assignmentData, description: e.target.value})}
                  ></textarea>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Deadline</label>
                    <input 
                      type="date" 
                      required 
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                      value={assignmentData.deadline}
                      onChange={(e) => setAssignmentData({...assignmentData, deadline: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">Course</label>
                    <select 
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none"
                      value={assignmentData.courseId}
                      onChange={(e) => setAssignmentData({...assignmentData, courseId: e.target.value})}
                    >
                      <option value="1">Computer Science 101</option>
                      <option value="2">Advanced Web Dev</option>
                    </select>
                  </div>
                </div>
                <button type="submit" className="w-full py-4 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-shadow shadow-lg shadow-emerald-100">
                  Publish Assignment
                </button>
              </form>
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <StatCard title="Active Assignments" value={assignments.length} icon={<FileText className="text-emerald-600" />} color="bg-emerald-50" />
                <StatCard title="Total Submissions" value={submissions.length} icon={<CheckCircle className="text-blue-600" />} color="bg-blue-50" />
                <StatCard title="Ungraded" value={submissions.filter((s: any) => !s.marks).length} icon={<Clock className="text-amber-600" />} color="bg-amber-50" />
                <StatCard title="Late Submissions" value={submissions.filter((s: any) => new Date(s.submittedAt) > new Date(s.deadline)).length} icon={<AlertCircle className="text-red-600" />} color="bg-red-50" />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold">Recent Submissions</h3>
                    <button onClick={() => setActiveTab('submissions')} className="text-emerald-600 text-sm font-medium hover:underline">View All</button>
                  </div>
                  <div className="space-y-4">
                    {submissions.length > 0 ? (
                      submissions.slice(0, 5).map((s: any) => (
                        <div key={s.id} className="flex items-center justify-between p-4 hover:bg-slate-50 rounded-xl transition-colors">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center text-slate-600 font-bold">
                              {s.studentName?.charAt(0)}
                            </div>
                            <div>
                              <p className="font-medium text-slate-900">{s.studentName}</p>
                              <p className="text-sm text-slate-500">{s.assignmentTitle}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-6">
                            <p className="text-sm text-slate-500">{new Date(s.submittedAt).toLocaleDateString()}</p>
                            <span className={`px-3 py-1 rounded-full text-xs font-medium ${s.marks ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                              {s.marks ? 'Graded' : 'Pending'}
                            </span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-12 text-slate-400">
                        <FileText className="w-12 h-12 mx-auto mb-3 opacity-20" />
                        <p>No submissions yet</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
                  <h3 className="text-lg font-semibold mb-6">Recent Activity</h3>
                  <div className="space-y-6">
                    <ActivityItem 
                      icon={<Plus className="text-blue-600" />} 
                      title="New Assignment" 
                      desc="You created 'Web Security Quiz'" 
                      time="2h ago" 
                    />
                    <ActivityItem 
                      icon={<CheckCircle className="text-emerald-600" />} 
                      title="Grading Complete" 
                      desc="Graded 15 submissions for 'React Basics'" 
                      time="5h ago" 
                    />
                    <ActivityItem 
                      icon={<Users className="text-purple-600" />} 
                      title="New Enrollment" 
                      desc="5 students joined 'Advanced JS'" 
                      time="Yesterday" 
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'submissions' && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-4 text-sm font-semibold text-slate-600">Student</th>
                    <th className="px-6 py-4 text-sm font-semibold text-slate-600">Assignment</th>
                    <th className="px-6 py-4 text-sm font-semibold text-slate-600">Submitted At</th>
                    <th className="px-6 py-4 text-sm font-semibold text-slate-600">Grade</th>
                    <th className="px-6 py-4 text-sm font-semibold text-slate-600">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {submissions.map((s: any) => (
                    <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 font-medium text-slate-900">{s.studentName}</td>
                      <td className="px-6 py-4 text-slate-600">{s.assignmentTitle}</td>
                      <td className="px-6 py-4 text-slate-600">{new Date(s.submittedAt).toLocaleString()}</td>
                      <td className="px-6 py-4">
                        <span className={`font-bold ${s.marks ? 'text-emerald-600' : 'text-amber-600'}`}>
                          {s.marks ? `${s.marks}/100` : 'Not Graded'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <a 
                            href={s.fileUrl} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:text-blue-700 font-medium text-sm"
                          >
                            Download
                          </a>
                          <button 
                            onClick={() => {
                              setGradingSubmission(s);
                              setGradeData({ marks: s.marks?.toString() || '', feedback: s.feedback || '' });
                            }}
                            className="text-emerald-600 hover:text-emerald-700 font-medium text-sm"
                          >
                            {s.marks ? 'Edit Grade' : 'Grade Now'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {gradingSubmission && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                  <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-xl">
                    <h3 className="text-xl font-bold mb-2">Grade Submission</h3>
                    <p className="text-slate-500 mb-6">
                      Student: {gradingSubmission.studentName}<br/>
                      Assignment: {gradingSubmission.assignmentTitle}
                    </p>
                    
                    <form onSubmit={handleGrade} className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Marks (out of 100)</label>
                        <input 
                          type="number" 
                          min="0" 
                          max="100" 
                          required
                          className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none"
                          value={gradeData.marks}
                          onChange={(e) => setGradeData({...gradeData, marks: e.target.value})}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Feedback</label>
                        <textarea 
                          className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none h-24"
                          placeholder="Provide feedback to the student..."
                          value={gradeData.feedback}
                          onChange={(e) => setGradeData({...gradeData, feedback: e.target.value})}
                        ></textarea>
                      </div>
                      
                      <div className="flex gap-3 pt-2">
                        <button 
                          type="button"
                          onClick={() => setGradingSubmission(null)}
                          className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl font-medium hover:bg-slate-200"
                        >
                          Cancel
                        </button>
                        <button 
                          type="submit"
                          className="flex-1 py-3 bg-emerald-600 text-white rounded-xl font-medium hover:bg-emerald-700"
                        >
                          Save Grade
                        </button>
                      </div>
                    </form>
                  </div>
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
          ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-200' 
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

function AlertCircle({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
    </svg>
  );
}
