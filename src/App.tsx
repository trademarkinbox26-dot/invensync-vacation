import React, { useState, useEffect, useMemo } from 'react';
import { 
  auth, 
  db, 
  googleProvider, 
  OperationType, 
  handleFirestoreError 
} from './lib/firebase';
import { 
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  linkWithPopup,
  signOut, 
  onAuthStateChanged, 
  GoogleAuthProvider,
  sendPasswordResetEmail,
  User
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  getDocs,
  setDoc, 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc,
  orderBy,
  limit
} from 'firebase/firestore';
import { 
  Calendar, 
  LogOut, 
  User as UserIcon, 
  CheckCircle, 
  XCircle, 
  Clock, 
  ChevronRight,
  ChevronLeft,
  LayoutDashboard,
  CalendarDays,
  Settings as SettingsIcon,
  AlertCircle,
  Shield,
  Send,
  ChevronDown,
  Save,
  Info,
  RefreshCw,
  Users,
  UserCheck,
  FileText,
  Trash2,
  Key,
  Edit2
} from 'lucide-react';
import { 
  format, 
  addDays, 
  differenceInDays, 
  parseISO, 
  isAfter, 
  isBefore, 
  startOfDay,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths
} from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import CalendarView from 'react-calendar';
import 'react-calendar/dist/Calendar.css';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  Cell
} from 'recharts';
import { 
  UserProfile, 
  VacationRequest, 
  VacationType, 
  VacationStatus, 
  AppliedTime, 
  SystemSettings, 
  UserRole, 
  UserStatus 
} from './types';

const vacationTypeLabels: Record<VacationType, string> = {
  annual: '유급휴가(연차)',
  family_event: '경조휴가(결혼, 출산, 장례 등)',
  reward: '포상휴가',
  sick: '병가'
};

const COMPANY_CALENDAR_ID = 'fb4b573d1f4fe46a990da3aaff017a3f9491ca9210e3d73b428c742fca2c321f@group.calendar.google.com';
const COMPANY_CALENDAR_EMBED_URL = 'https://calendar.google.com/calendar/embed?src=fb4b573d1f4fe46a990da3aaff017a3f9491ca9210e3d73b428c742fca2c321f%40group.calendar.google.com&ctz=Asia%2FSeoul';

// --- Components ---

const Button = ({ 
  children, 
  onClick, 
  variant = 'primary', 
  className = '', 
  disabled = false,
  type = 'button'
}: { 
  children: React.ReactNode, 
  onClick?: () => void, 
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline',
  className?: string,
  disabled?: boolean,
  type?: 'button' | 'submit' | 'reset'
}) => {
  const variants = {
    primary: 'bg-blue-600 text-white hover:bg-blue-700',
    secondary: 'bg-gray-100 text-gray-900 hover:bg-gray-200',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    ghost: 'bg-transparent text-gray-600 hover:bg-gray-100',
    outline: 'bg-transparent border border-gray-300 text-gray-700 hover:bg-gray-50'
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`px-4 py-2 rounded-lg font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
};

const Card = ({ children, className = '' }: { children: React.ReactNode, className?: string }) => (
  <div className={`bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden ${className}`}>
    {children}
  </div>
);

const Badge = ({ status }: { status: VacationStatus }) => {
  const styles = {
    pending: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    approved: 'bg-green-100 text-green-700 border-green-200',
    rejected: 'bg-red-100 text-red-700 border-red-200',
    cancelled: 'bg-gray-100 text-gray-700 border-gray-200'
  };

  const statusLabels = {
    pending: '대기 중',
    approved: '승인됨',
    rejected: '반려됨',
    cancelled: '취소됨'
  };

  return (
    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[status]}`}>
      {statusLabels[status]}
    </span>
  );
};

const VacationUsageChart = ({ users }: { users: UserProfile[] }) => {
  const data = users.map(user => ({
    name: user.displayName,
    used: user.usedVacationDays || 0,
    remaining: Math.max(0, (user.totalVacationDays || 0) - (user.usedVacationDays || 0)),
    total: user.totalVacationDays || 0
  }));

  return (
    <div className="h-[350px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 20, right: 30, left: 0, bottom: 0 }}
          layout="vertical"
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f3f4f6" />
          <XAxis type="number" hide />
          <YAxis 
            dataKey="name" 
            type="category" 
            axisLine={false} 
            tickLine={false} 
            width={100}
            tick={{ fill: '#4b5563', fontSize: 12, fontWeight: 500 }}
          />
          <Tooltip 
            cursor={{ fill: '#f9fafb' }}
            contentStyle={{ 
              backgroundColor: '#fff', 
              borderRadius: '12px', 
              border: '1px solid #f3f4f6', 
              boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' 
            }}
          />
          <Legend verticalAlign="top" align="right" iconType="circle" wrapperStyle={{ paddingBottom: '20px' }} />
          <Bar dataKey="used" name="사용 일수" stackId="a" fill="#3b82f6" radius={[0, 0, 0, 0]} barSize={24} />
          <Bar dataKey="remaining" name="잔여 일수" stackId="a" fill="#e5e7eb" radius={[0, 4, 4, 0]} barSize={24} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

const CompanyCalendar = ({ requests, users }: { requests: VacationRequest[], users: UserProfile[] }) => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const today = startOfDay(new Date());
  
  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart);
  const endDate = endOfWeek(monthEnd);

  const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });

  const approvedRequests = requests.filter(r => r.status === 'approved');

  return (
    <Card className="p-8 border-2 border-gray-100 shadow-xl rounded-3xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 mb-1">전사 휴가 캘린더</h2>
          <p className="text-gray-500 text-sm mb-2">공휴일 및 직원들의 휴가 일정을 확인하세요.</p>
          <a 
            href={COMPANY_CALENDAR_EMBED_URL} 
            target="_blank" 
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700 transition-colors"
          >
            <Calendar size={12} />
            구글 캘린더에서 크게 보기
          </a>
        </div>
        <div className="flex items-center gap-6 bg-gray-50 px-4 py-2 rounded-2xl border border-gray-100">
          <button 
            onClick={prevMonth} 
            className="p-2 hover:bg-white hover:shadow-sm rounded-xl transition-all text-gray-600"
          >
            <ChevronLeft size={20} />
          </button>
          <h3 className="text-xl font-bold text-slate-900 min-w-[140px] text-center tracking-tight">
            {format(currentMonth, 'yyyy년 M월')}
          </h3>
          <button 
            onClick={nextMonth} 
            className="p-2 hover:bg-white hover:shadow-sm rounded-xl transition-all text-gray-600"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="grid grid-cols-7 gap-px bg-gray-200 border border-gray-200 rounded-3xl overflow-hidden shadow-sm min-w-[700px]">
          {['일', '월', '화', '수', '목', '금', '토'].map((day, i) => (
            <div 
              key={day} 
              className={`bg-gray-50 py-4 text-center text-sm font-bold border-b border-gray-200 ${
                i === 0 ? 'text-red-500' : i === 6 ? 'text-blue-500' : 'text-gray-500'
              }`}
            >
              {day}
            </div>
          ))}
          {calendarDays.map((day, i) => {
            const isCurrentMonth = isSameMonth(day, monthStart);
            const isToday = isSameDay(day, today);
            const dayRequests = approvedRequests.filter(req => {
              const start = startOfDay(parseISO(req.startDate));
              const end = startOfDay(parseISO(req.endDate));
              const current = startOfDay(day);
              return current >= start && current <= end;
            });

            return (
              <div 
                key={day.toString()} 
                className={`bg-white min-h-[140px] p-3 border-t border-gray-100 transition-colors hover:bg-slate-50/50 ${
                  !isCurrentMonth ? 'bg-gray-50/50' : ''
                } ${isToday ? 'ring-2 ring-blue-500 ring-inset z-10' : ''}`}
              >
                <div className="flex justify-center mb-3">
                  <div className={`
                    w-8 h-8 flex items-center justify-center rounded-full text-sm font-bold
                    ${!isCurrentMonth ? 'text-gray-300' : (i % 7 === 0 ? 'text-red-500' : i % 7 === 6 ? 'text-blue-500' : 'text-gray-700')}
                    ${isToday ? 'bg-blue-600 text-white shadow-md shadow-blue-200' : ''}
                  `}>
                    {format(day, 'd')}
                  </div>
                </div>
                <div className="space-y-1.5">
                  {dayRequests.map(req => (
                    <div 
                      key={req.id} 
                      className={`
                        text-[10px] px-2 py-1 rounded-lg font-bold truncate text-center
                        ${req.appliedTime === 'full' ? 'bg-orange-50 text-orange-700' : 'bg-blue-50 text-blue-700'}
                      `}
                      title={`${req.userName}: ${vacationTypeLabels[req.type]} (${req.appliedTime === 'full' ? '종일' : req.appliedTime === 'morning' ? '오전반차' : '오후반차'})`}
                    >
                      {req.userName}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-12 pt-12 border-t border-gray-100">
        <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
          <Calendar size={20} className="text-blue-600" />
          공식 구글 캘린더 (실시간 연동)
        </h3>
        <div className="rounded-3xl overflow-hidden border-2 border-gray-100 shadow-lg bg-white h-[600px]">
          <iframe 
            src={COMPANY_CALENDAR_EMBED_URL} 
            style={{ border: 0 }} 
            width="100%" 
            height="100%" 
            frameBorder="0" 
            scrolling="no"
            title="Google Calendar"
          ></iframe>
        </div>
      </div>
    </Card>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [requests, setRequests] = useState<VacationRequest[]>([]);
  const [allRequests, setAllRequests] = useState<VacationRequest[]>([]); // For admin
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]); // For admin
  const [loading, setLoading] = useState(true);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'request' | 'my-requests' | 'admin' | 'settings' | 'company-calendar'>('request');
  const [accessToken, setAccessToken] = useState<string | null>(() => sessionStorage.getItem('google_access_token'));
  const [systemSettings, setSystemSettings] = useState<SystemSettings | null>(null);
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);
  const [settingsSubTab, setSettingsSubTab] = useState<'approvals' | 'users'>('approvals');
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isConnectingCalendar, setIsConnectingCalendar] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');

  useEffect(() => {
    if (accessToken) {
      sessionStorage.setItem('google_access_token', accessToken);
    } else {
      sessionStorage.removeItem('google_access_token');
    }
  }, [accessToken]);

  // Automatically calculate used vacation days based on actual approved requests
  const calculatedAllUsers = useMemo(() => {
    return allUsers.map(u => {
      const userReqs = allRequests.filter(req => req.userId === u.uid && req.status === 'approved');
      const usedDays = userReqs.reduce((total, req) => {
        let days = differenceInDays(parseISO(req.endDate), parseISO(req.startDate)) + 1;
        if (req.appliedTime === 'morning' || req.appliedTime === 'afternoon') {
          days = 0.5;
        }
        return total + days;
      }, 0);
      return { ...u, usedVacationDays: usedDays };
    });
  }, [allUsers, allRequests]);

  const calculatedProfile = useMemo(() => {
    if (!profile) return null;
    const userReqs = requests.filter(req => req.status === 'approved');
    const usedDays = userReqs.reduce((total, req) => {
      let days = differenceInDays(parseISO(req.endDate), parseISO(req.startDate)) + 1;
      if (req.appliedTime === 'morning' || req.appliedTime === 'afternoon') {
        days = 0.5;
      }
      return total + days;
    }, 0);
    return { ...profile, usedVacationDays: usedDays };
  }, [profile, requests]);

  // Form State
  const [formData, setFormData] = useState({
    startDate: format(new Date(), 'yyyy-MM-dd'),
    endDate: format(addDays(new Date(), 1), 'yyyy-MM-dd'),
    type: 'annual' as VacationType,
    appliedTime: 'full' as AppliedTime,
    reason: '',
    sharer: ''
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        await fetchProfile(currentUser.uid);
      } else {
        setProfile(null);
        setRequests([]);
        setAllRequests([]);
      }
      setIsAuthReady(true);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Real-time profile updates
  useEffect(() => {
    if (!user) return;
    const docRef = doc(db, 'users', user.uid);
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        setProfile(docSnap.data() as UserProfile);
      }
    }, (error) => {
      // Only handle error if user is still logged in
      if (auth.currentUser) {
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
      }
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const settingsRef = doc(db, 'settings', 'global');
    const unsubscribe = onSnapshot(settingsRef, (docSnap) => {
      if (docSnap.exists()) {
        setSystemSettings(docSnap.data() as SystemSettings);
      } else {
        // Initialize default settings if they don't exist
        const defaultSettings: SystemSettings = {
          updatedAt: new Date().toISOString(),
          updatedBy: 'system'
        };
        setDoc(settingsRef, defaultSettings).catch(err => console.error("Error initializing settings:", err));
        setSystemSettings(defaultSettings);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'settings/global');
    });
    return () => unsubscribe();
  }, [user]);

  const fetchProfile = async (uid: string) => {
    const docRef = doc(db, 'users', uid);
    let docSnap;
    
    try {
      docSnap = await getDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      return;
    }
      
    const isBootstrapAdmin = auth.currentUser?.email === 'yd.kim@invensync.kr';

    if (docSnap.exists()) {
      const existingProfile = docSnap.data() as UserProfile;
      
      let needsUpdate = false;
      const updates: any = {};
      
      // Ensure bootstrap admin name is "마스터 관리자"
      if (isBootstrapAdmin && existingProfile.displayName !== '마스터 관리자') {
        updates.displayName = '마스터 관리자';
        needsUpdate = true;
      }
      
      // Ensure required fields exist for older documents
      if (!existingProfile.status) {
        updates.status = isBootstrapAdmin ? 'approved' : 'pending';
        needsUpdate = true;
      }
      if (!existingProfile.role) {
        updates.role = isBootstrapAdmin ? 'admin' : 'employee';
        needsUpdate = true;
      }
      if (!existingProfile.uid) {
        updates.uid = uid;
        needsUpdate = true;
      }
      if (!existingProfile.email) {
        updates.email = auth.currentUser?.email || '';
        needsUpdate = true;
      }

      if (needsUpdate) {
        const updatedProfile = { ...existingProfile, ...updates };
        try {
          await updateDoc(docRef, updates);
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
        }
        setProfile(updatedProfile);
      } else {
        setProfile(existingProfile);
      }
    } else {
      // Create profile for new user
      const newProfile: UserProfile = {
        uid,
        email: auth.currentUser?.email || '',
        displayName: isBootstrapAdmin ? '마스터 관리자' : (auth.currentUser?.displayName || displayName || 'Employee'),
        photoURL: auth.currentUser?.photoURL || '',
        role: isBootstrapAdmin ? 'admin' : 'employee',
        status: isBootstrapAdmin ? 'approved' : 'pending',
        totalVacationDays: 0, // Default to 0, admin sets manually
        usedVacationDays: 0,
        createdAt: new Date().toISOString()
      };
      try {
        await setDoc(docRef, newProfile);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
      }
      setProfile(newProfile);
    }
  };

  useEffect(() => {
    if (!user || !profile) return;

    // User's own requests
    let unsubscribe = () => {};
    if (profile.status === 'approved') {
      const q = query(
        collection(db, 'vacationRequests'), 
        where('userId', '==', user.uid),
        orderBy('createdAt', 'desc')
      );
      
      unsubscribe = onSnapshot(q, (snapshot) => {
        const reqs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as VacationRequest));
        setRequests(reqs);
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'vacationRequests');
      });
    }

    // All requests (for admin and company calendar)
    let unsubscribeAdmin = () => {};
    if (profile.status === 'approved') {
      const qAdmin = query(
        collection(db, 'vacationRequests'),
        orderBy('createdAt', 'desc')
      );
      unsubscribeAdmin = onSnapshot(qAdmin, (snapshot) => {
        const reqs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as VacationRequest));
        setAllRequests(reqs);
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'vacationRequests');
      });
    }

    // All users (for admin and company calendar)
    let unsubscribeUsers = () => {};
    if (profile.status === 'approved') {
      const qUsers = query(collection(db, 'users'));
      unsubscribeUsers = onSnapshot(qUsers, (snapshot) => {
        const users = snapshot.docs.map(doc => doc.data() as UserProfile);
        setAllUsers(users);
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'users');
      });
    }

    return () => {
      unsubscribe();
      unsubscribeAdmin();
      unsubscribeUsers();
    };
  }, [user, profile]);

  useEffect(() => {
    if (user && accessToken) {
      // Admins sync all approved requests, regular users sync only their own
      const targetRequests = profile?.role === 'admin' ? allRequests : requests;
      
      if (targetRequests.length > 0) {
        const unsyncedApproved = targetRequests.filter(r => r.status === 'approved' && !r.calendarEventId);
        unsyncedApproved.forEach(req => {
          addToGoogleCalendar(req, accessToken);
        });
      }
    }
  }, [user, accessToken, requests, allRequests, profile]);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      if (authMode === 'signup') {
        const userCred = await createUserWithEmailAndPassword(auth, email, password);
        const isBootstrapAdmin = email === 'yd.kim@invensync.kr';
        const newProfile: UserProfile = {
          uid: userCred.user.uid,
          email: email,
          displayName: isBootstrapAdmin ? '마스터 관리자' : displayName,
          photoURL: '',
          role: isBootstrapAdmin ? 'admin' : 'employee',
          status: isBootstrapAdmin ? 'approved' : 'pending',
          totalVacationDays: 0,
          usedVacationDays: 0,
          createdAt: new Date().toISOString()
        };
        await setDoc(doc(db, 'users', userCred.user.uid), newProfile);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (error: any) {
      console.error('Auth failed:', error);
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
        setLoginError('이메일 또는 비밀번호가 올바르지 않습니다.');
      } else if (error.code === 'auth/email-already-in-use') {
        setLoginError('이미 가입된 이메일입니다.');
      } else if (error.code === 'auth/weak-password') {
        setLoginError('비밀번호는 6자리 이상이어야 합니다.');
      } else {
        setLoginError('인증 중 오류가 발생했습니다: ' + error.message);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleConnectCalendar = async () => {
    if (!auth.currentUser || isConnectingCalendar) return;
    setIsConnectingCalendar(true);
    try {
      const result = await linkWithPopup(auth.currentUser, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential) {
        setAccessToken(credential.accessToken || null);
      }
    } catch (error: any) {
      console.error('Calendar connect failed:', error);
      if (error.code === 'auth/credential-already-in-use') {
         alert('이 구글 계정은 이미 다른 사용자와 연결되어 있습니다. 다른 구글 계정을 사용하시거나, 해당 계정으로 로그인해 주세요.');
      } else if (error.code === 'auth/cancelled-popup-request') {
         // Ignore this one as it's usually a duplicate request
         console.log('Popup request was cancelled by a newer request.');
      } else if (error.code === 'auth/popup-closed-by-user') {
         alert('구글 로그인 창이 닫혔습니다. 다시 시도해 주세요.');
      } else {
         alert('캘린더 연동 중 오류가 발생했습니다: ' + (error.message || '알 수 없는 오류'));
      }
    } finally {
      setIsConnectingCalendar(false);
    }
  };

  const handleLogout = () => signOut(auth);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;

    const isHalfDay = formData.appliedTime === 'morning' || formData.appliedTime === 'afternoon';
    const effectiveEndDate = isHalfDay ? formData.startDate : formData.endDate;
    
    const days = differenceInDays(parseISO(effectiveEndDate), parseISO(formData.startDate)) + 1;
    if (days <= 0) {
      setFormError('종료일은 시작일 이후여야 합니다.');
      return;
    }

    setFormError(null);
    try {
      const newRequest: Omit<VacationRequest, 'id'> = {
        userId: user.uid,
        userName: profile.displayName,
        startDate: formData.startDate,
        endDate: effectiveEndDate,
        type: formData.type,
        appliedTime: formData.appliedTime,
        status: 'pending',
        reason: formData.reason,
        sharer: formData.sharer,
        createdAt: new Date().toISOString()
      };

      await addDoc(collection(db, 'vacationRequests'), newRequest);
      setFormData({
        startDate: format(new Date(), 'yyyy-MM-dd'),
        endDate: format(addDays(new Date(), 1), 'yyyy-MM-dd'),
        type: 'annual',
        appliedTime: 'full',
        reason: '',
        sharer: ''
      });
      setActiveTab('my-requests');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'vacationRequests');
    }
  };

  const handleCancelRequest = async (requestId: string) => {
    try {
      const reqRef = doc(db, 'vacationRequests', requestId);
      const reqSnap = await getDoc(reqRef);
      if (!reqSnap.exists()) return;

      const requestData = reqSnap.data() as VacationRequest;
      const previousStatus = requestData.status;

      await updateDoc(reqRef, { status: 'cancelled' });

      // If the request was previously approved, we need to restore the used vacation days
      if (previousStatus === 'approved') {
        const userRef = doc(db, 'users', requestData.userId);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const userData = userSnap.data() as UserProfile;
          let days = differenceInDays(parseISO(requestData.endDate), parseISO(requestData.startDate)) + 1;
          
          if (requestData.appliedTime === 'morning' || requestData.appliedTime === 'afternoon') {
            days = 0.5;
          }
          
          await updateDoc(userRef, { 
            usedVacationDays: Math.max(0, (userData.usedVacationDays || 0) - days)
          });
        }

        if (accessToken) {
          await removeFromGoogleCalendar(requestData, accessToken);
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `vacationRequests/${requestId}`);
    }
  };

  const handleDeleteRequest = async (requestId: string) => {
    if (profile?.role !== 'admin') return;
    try {
      const reqRef = doc(db, 'vacationRequests', requestId);
      const reqSnap = await getDoc(reqRef);
      
      if (reqSnap.exists()) {
        const requestData = reqSnap.data() as VacationRequest;
        
        // If deleting an approved request, restore the used vacation days
        if (requestData.status === 'approved') {
          const userRef = doc(db, 'users', requestData.userId);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            const userData = userSnap.data() as UserProfile;
            let days = differenceInDays(parseISO(requestData.endDate), parseISO(requestData.startDate)) + 1;
            
            if (requestData.appliedTime === 'morning' || requestData.appliedTime === 'afternoon') {
              days = 0.5;
            }
            
            await updateDoc(userRef, { 
              usedVacationDays: Math.max(0, (userData.usedVacationDays || 0) - days)
            });
          }

          if (accessToken) {
            await removeFromGoogleCalendar(requestData, accessToken);
          }
        }
      }
      
      await deleteDoc(reqRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `vacationRequests/${requestId}`);
    }
  };

  const handleUpdateStatus = async (requestId: string, status: VacationStatus) => {
    if (profile?.role !== 'admin' && profile?.role !== 'approver') return;

    try {
      const reqRef = doc(db, 'vacationRequests', requestId);
      const reqSnap = await getDoc(reqRef);
      if (!reqSnap.exists()) return;
      
      const requestData = reqSnap.data() as VacationRequest;
      const previousStatus = requestData.status;
      await updateDoc(reqRef, { status });

      // Update user's used days if status changes to/from approved
      if (status === 'approved' && previousStatus !== 'approved') {
        const userRef = doc(db, 'users', requestData.userId);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const userData = userSnap.data() as UserProfile;
          let days = differenceInDays(parseISO(requestData.endDate), parseISO(requestData.startDate)) + 1;
          
          if (requestData.appliedTime === 'morning' || requestData.appliedTime === 'afternoon') {
            days = 0.5;
          }
          
          await updateDoc(userRef, { 
            usedVacationDays: (userData.usedVacationDays || 0) + days 
          });

          if (accessToken) {
            await addToGoogleCalendar(requestData, accessToken);
          }
        }
      } else if ((status === 'cancelled' || status === 'rejected') && previousStatus === 'approved') {
        const userRef = doc(db, 'users', requestData.userId);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const userData = userSnap.data() as UserProfile;
          let days = differenceInDays(parseISO(requestData.endDate), parseISO(requestData.startDate)) + 1;
          
          if (requestData.appliedTime === 'morning' || requestData.appliedTime === 'afternoon') {
            days = 0.5;
          }
          
          await updateDoc(userRef, { 
            usedVacationDays: Math.max(0, (userData.usedVacationDays || 0) - days)
          });
        }

        if (accessToken) {
          await removeFromGoogleCalendar(requestData, accessToken);
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `vacationRequests/${requestId}`);
    }
  };

  const handleUpdateUserStatus = async (uid: string, status: UserStatus, totalVacationDays?: number) => {
    if (profile?.role !== 'admin') return;
    try {
      const updateData: any = { status };
      if (totalVacationDays !== undefined) {
        updateData.totalVacationDays = totalVacationDays;
        updateData.carriedOverDays = 0;
        updateData.generatedDays = totalVacationDays;
        updateData.serviceDays = 0;
      }
      await updateDoc(doc(db, 'users', uid), updateData);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const handleUpdateUserRole = async (uid: string, role: UserRole) => {
    if (profile?.role !== 'admin') return;
    try {
      await updateDoc(doc(db, 'users', uid), { role });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const handleUpdateUserInfo = async (uid: string, data: Partial<UserProfile>) => {
    if (profile?.role !== 'admin') return;
    try {
      await updateDoc(doc(db, 'users', uid), data);
      setEditingUser(null);
      alert('사용자 정보가 성공적으로 업데이트되었습니다.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const handleResetPassword = async (email: string) => {
    if (profile?.role !== 'admin') return;
    try {
      await sendPasswordResetEmail(auth, email);
      alert(`${email} 주소로 비밀번호 재설정 이메일을 보냈습니다.`);
    } catch (error: any) {
      if (error.code === 'auth/user-not-found') {
        alert('해당 이메일을 가진 사용자를 찾을 수 없습니다.');
      } else {
        console.error('Password reset error:', error);
        alert('비밀번호 재설정 이메일 전송 중 오류가 발생했습니다.');
      }
    }
  };

  const handleUpdateSettings = async () => {
    if (profile?.role !== 'admin' || !user) return;
    
    setIsUpdatingSettings(true);
    try {
      const settingsRef = doc(db, 'settings', 'global');
      const updatedSettings: SystemSettings = {
        updatedAt: new Date().toISOString(),
        updatedBy: profile.displayName || user.email || 'Admin'
      };
      await setDoc(settingsRef, updatedSettings);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/global');
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  const addToGoogleCalendar = async (request: VacationRequest, token: string) => {
    try {
      const typeLabel = vacationTypeLabels[request.type];
      const event = {
        summary: `[휴가] ${request.userName} (${typeLabel})`,
        description: request.reason || '인벤싱크 플랫폼을 통해 승인된 휴가 신청입니다.',
        start: {
          date: request.startDate,
        },
        end: {
          date: format(addDays(parseISO(request.endDate), 1), 'yyyy-MM-dd'), // End date is exclusive in Google Calendar
        },
      };

      const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(COMPANY_CALENDAR_ID)}/events`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(event)
      });

      if (response.ok) {
        const data = await response.json();
        await updateDoc(doc(db, 'vacationRequests', request.id), {
          calendarEventId: data.id
        });
        console.log('Added to Google Calendar');
      } else {
        console.error('Failed to add to Google Calendar:', await response.text());
      }
    } catch (error) {
      console.error('Google Calendar Error:', error);
    }
  };

  const removeFromGoogleCalendar = async (request: VacationRequest, token: string) => {
    if (!request.calendarEventId) return;
    
    try {
      const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(COMPANY_CALENDAR_ID)}/events/${request.calendarEventId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok || response.status === 404) {
        await updateDoc(doc(db, 'vacationRequests', request.id), {
          calendarEventId: null
        });
        console.log('Removed from Google Calendar');
      } else {
        console.error('Failed to remove from Google Calendar:', await response.text());
      }
    } catch (error) {
      console.error('Google Calendar Error:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <div className="text-center mb-8">
            <div className="bg-blue-600 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-200">
              <Calendar className="text-white w-8 h-8" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Invensync</h1>
            <p className="text-gray-600">휴가 관리 플랫폼</p>
          </div>
          
          <Card className="p-8">
            <h2 className="text-xl font-semibold mb-6 text-center">
              {authMode === 'login' ? '로그인' : '회원가입'}
            </h2>
            
            {loginError && (
              <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-xl flex items-start gap-3">
                <AlertCircle className="text-red-500 shrink-0 mt-0.5" size={18} />
                <p className="text-sm text-red-700 font-medium">{loginError}</p>
              </div>
            )}

            <form onSubmit={handleEmailAuth} className="space-y-4">
              {authMode === 'signup' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">이름</label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                    placeholder="홍길동"
                  />
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">이메일</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                  placeholder="name@company.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">비밀번호</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                  placeholder="••••••••"
                />
              </div>

              <Button 
                type="submit"
                disabled={isLoggingIn}
                className="w-full py-3 mt-2"
              >
                {isLoggingIn ? (
                  <RefreshCw className="animate-spin" size={20} />
                ) : null}
                {isLoggingIn ? '처리 중...' : (authMode === 'login' ? '로그인' : '가입하기')}
              </Button>
            </form>

            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => {
                  setAuthMode(authMode === 'login' ? 'signup' : 'login');
                  setLoginError(null);
                }}
                className="text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                {authMode === 'login' ? '계정이 없으신가요? 회원가입' : '이미 계정이 있으신가요? 로그인'}
              </button>
            </div>
          </Card>
        </motion.div>
      </div>
    );
  }

  if (profile?.status === 'pending') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md text-center"
        >
          <div className="bg-yellow-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
            <Clock className="text-yellow-600 w-10 h-10" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3">승인 대기 중</h2>
          <p className="text-gray-600 mb-8">
            계정이 생성되었습니다. 관리자의 승인이 완료되면 서비스를 이용하실 수 있습니다. 잠시만 기다려 주세요.
          </p>
          <Button onClick={handleLogout} variant="outline" className="w-full">
            로그아웃
          </Button>
        </motion.div>
      </div>
    );
  }

  if (profile?.status === 'rejected') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md text-center"
        >
          <div className="bg-red-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
            <XCircle className="text-red-600 w-10 h-10" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3">가입 거절됨</h2>
          <p className="text-gray-600 mb-8">
            죄송합니다. 가입 신청이 거절되었습니다. 자세한 내용은 관리자에게 문의해 주세요.
          </p>
          <Button onClick={handleLogout} variant="outline" className="w-full">
            로그아웃
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans text-gray-900">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-4 md:px-6 py-6 md:py-8">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <h1 className="text-2xl md:text-4xl font-extrabold text-slate-900 tracking-tight mb-2">인벤싱크 휴가관리 플랫폼</h1>
            <p className="text-gray-500 text-sm md:text-lg">스마트한 휴가 관리 시스템</p>
          </div>
          <div className="flex items-center justify-between md:justify-end gap-4 text-sm w-full md:w-auto">
            <div className="flex items-center gap-3">
              {calculatedProfile?.photoURL ? (
                <img src={calculatedProfile.photoURL} alt="" className="w-10 h-10 rounded-full border-2 border-emerald-100 shadow-sm" />
              ) : (
                <div className="w-10 h-10 rounded-full border-2 border-emerald-100 shadow-sm bg-emerald-50 flex items-center justify-center text-emerald-600 font-bold">
                  {calculatedProfile?.displayName?.charAt(0) || 'U'}
                </div>
              )}
              <div className="flex flex-col">
                <span className="text-gray-700 font-medium text-xs md:text-sm">
                  <span className="font-bold text-slate-900">{calculatedProfile?.displayName}</span>님 환영합니다
                </span>
                <div className="flex items-center gap-2">
                  {calculatedProfile?.role === 'admin' && (
                    <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider">Administrator</span>
                  )}
                  {accessToken ? (
                    <span className="text-[10px] text-blue-600 font-bold uppercase tracking-wider flex items-center gap-1">
                      <CheckCircle size={10} /> Calendar Connected
                    </span>
                  ) : (
                    <button 
                      onClick={handleConnectCalendar}
                      disabled={isConnectingCalendar}
                      className="text-[10px] text-gray-400 font-bold uppercase tracking-wider hover:text-blue-600 transition-colors flex items-center gap-1 disabled:opacity-50"
                    >
                      {isConnectingCalendar ? (
                        <div className="w-2 h-2 border border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                      ) : (
                        <AlertCircle size={10} />
                      )}
                      {isConnectingCalendar ? 'Connecting...' : 'Connect Calendar'}
                    </button>
                  )}
                </div>
              </div>
            </div>
            <button 
              onClick={handleLogout}
              className="flex items-center gap-2 border border-gray-200 px-3 md:px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors font-medium text-gray-700 ml-auto md:ml-4 text-xs md:text-sm whitespace-nowrap"
            >
              <LogOut size={16} />
              로그아웃
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-6 space-y-8">
        {/* Navigation Tabs */}
        <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
          <button 
            onClick={() => setActiveTab('request')}
            className={`flex-1 min-w-max flex items-center justify-center gap-3 py-4 px-6 rounded-xl transition-all duration-200 font-bold text-lg shadow-sm border ${
              activeTab === 'request' 
                ? 'bg-white border-gray-200 text-slate-900 shadow-md' 
                : 'bg-gray-100 border-transparent text-gray-500 hover:bg-gray-200'
            }`}
          >
            <Calendar size={24} className={activeTab === 'request' ? 'text-slate-900' : 'text-gray-400'} />
            휴가 신청
          </button>
          <button 
            onClick={() => setActiveTab('my-requests')}
            className={`flex-1 min-w-max flex items-center justify-center gap-3 py-4 px-6 rounded-xl transition-all duration-200 font-bold text-lg shadow-sm border ${
              activeTab === 'my-requests' 
                ? 'bg-white border-gray-200 text-slate-900 shadow-md' 
                : 'bg-gray-100 border-transparent text-gray-500 hover:bg-gray-200'
            }`}
          >
            <UserIcon size={24} className={activeTab === 'my-requests' ? 'text-slate-900' : 'text-gray-400'} />
            내 휴가 조회
          </button>
          <button 
            onClick={() => setActiveTab('company-calendar')}
            className={`flex-1 min-w-max flex items-center justify-center gap-3 py-4 px-6 rounded-xl transition-all duration-200 font-bold text-lg shadow-sm border ${
              activeTab === 'company-calendar' 
                ? 'bg-white border-gray-200 text-slate-900 shadow-md' 
                : 'bg-gray-100 border-transparent text-gray-500 hover:bg-gray-200'
            }`}
          >
            <CalendarDays size={24} className={activeTab === 'company-calendar' ? 'text-slate-900' : 'text-gray-400'} />
            전사 캘린더
          </button>
        </div>

        {/* Secondary Navigation */}
        {(profile?.role === 'admin' || profile?.role === 'approver') && (
          <div className="flex items-center justify-start md:justify-center gap-8 md:gap-12 text-gray-500 font-medium text-sm overflow-x-auto pb-2 scrollbar-hide">
            <button 
              onClick={() => setActiveTab('admin')}
              className={`flex items-center gap-2 whitespace-nowrap hover:text-slate-900 transition-colors ${activeTab === 'admin' ? 'text-slate-900' : ''}`}
            >
              <Shield size={18} />
              휴가 승인 관리
            </button>
            {profile?.role === 'admin' && (
              <button 
                onClick={() => setActiveTab('settings')}
                className={`flex items-center gap-2 whitespace-nowrap hover:text-slate-900 transition-colors ${activeTab === 'settings' ? 'text-slate-900' : ''}`}
              >
                <SettingsIcon size={18} />
                시스템 설정
              </button>
            )}
          </div>
        )}

        <AnimatePresence mode="wait">
          {activeTab === 'request' && (
            <motion.div
              key="request"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <Card className="p-8 max-w-2xl mx-auto border-2 border-gray-100 shadow-xl rounded-3xl">
                <div className="mb-8">
                  <h2 className="text-2xl font-bold text-slate-900 mb-2">휴가 신청서</h2>
                  <p className="text-gray-500">휴가 일정을 등록하면 관리자에게 승인 요청이 전송됩니다.</p>
                </div>

                <form onSubmit={handleSubmitRequest} className="space-y-6">
                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-slate-900">이름</label>
                    <input 
                      type="text" 
                      value={profile?.displayName || ''} 
                      disabled 
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-500 font-medium cursor-not-allowed"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-slate-900">이메일</label>
                    <input 
                      type="text" 
                      value={profile?.email || ''} 
                      disabled 
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-500 font-medium cursor-not-allowed"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-slate-900">휴가 유형</label>
                    <div className="relative">
                      <select 
                        value={formData.type}
                        onChange={(e) => setFormData({ ...formData, type: e.target.value as VacationType })}
                        className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 appearance-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all font-medium"
                      >
                        <option value="annual">유급휴가(연차)</option>
                        <option value="family_event">경조휴가(결혼, 출산, 장례 등)</option>
                        <option value="reward">포상휴가</option>
                        <option value="sick">병가</option>
                      </select>
                      <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={20} />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-slate-900">적용 시간</label>
                    <div className="relative">
                      <select 
                        value={formData.appliedTime}
                        onChange={(e) => setFormData({ ...formData, appliedTime: e.target.value as AppliedTime })}
                        className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 appearance-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all font-medium"
                      >
                        <option value="full">종일</option>
                        <option value="morning">오전반차</option>
                        <option value="afternoon">오후반차</option>
                      </select>
                      <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={20} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="block text-sm font-bold text-slate-900">시작일</label>
                      <input 
                        type="date" 
                        value={formData.startDate}
                        onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                        className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all font-medium"
                      />
                    </div>
                    <div className={`space-y-2 ${formData.appliedTime !== 'full' ? 'opacity-50 pointer-events-none' : ''}`}>
                      <label className="block text-sm font-bold text-slate-900">종료일</label>
                      <input 
                        type="date" 
                        value={formData.appliedTime !== 'full' ? formData.startDate : formData.endDate}
                        onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                        disabled={formData.appliedTime !== 'full'}
                        className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all font-medium disabled:bg-gray-50"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-slate-900">휴가 계획 공유자 (선택)</label>
                    <input 
                      type="text" 
                      placeholder="업무 인수자 또는 참조자를 입력해주세요. (예: 홍길동)"
                      value={formData.sharer || ''}
                      onChange={(e) => setFormData({ ...formData, sharer: e.target.value })}
                      className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all font-medium"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-slate-900">사유</label>
                    <textarea 
                      placeholder="휴가 사유를 입력해주세요."
                      value={formData.reason}
                      onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                      className="w-full bg-white border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all font-medium h-24 resize-none"
                    />
                  </div>

                  {formError && (
                    <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm flex items-center gap-2 border border-red-100">
                      <AlertCircle size={18} />
                      {formError}
                    </div>
                  )}

                  <button 
                    type="submit"
                    className="w-full bg-emerald-600 text-white py-4 rounded-xl font-bold text-lg hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 flex items-center justify-center gap-3"
                  >
                    <Send size={20} />
                    휴가 신청하기
                  </button>
                </form>
              </Card>
            </motion.div>
          )}

          {activeTab === 'company-calendar' && (
            <motion.div
              key="company-calendar"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              <CompanyCalendar requests={allRequests} users={allUsers} />
            </motion.div>
          )}

          {activeTab === 'my-requests' && (
            <motion.div
              key="my-requests"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="p-6 border-2 border-emerald-100 bg-emerald-50/50 shadow-sm rounded-3xl">
                  <div className="text-emerald-600 font-bold mb-2">총 연차</div>
                  <div className="text-3xl font-extrabold text-slate-900">{calculatedProfile?.totalVacationDays || 0}일</div>
                </Card>
                <Card className="p-6 border-2 border-blue-100 bg-blue-50/50 shadow-sm rounded-3xl">
                  <div className="text-blue-600 font-bold mb-2">사용 연차</div>
                  <div className="text-3xl font-extrabold text-slate-900">{calculatedProfile?.usedVacationDays || 0}일</div>
                </Card>
                <Card className="p-6 border-2 border-purple-100 bg-purple-50/50 shadow-sm rounded-3xl">
                  <div className="text-purple-600 font-bold mb-2">잔여 연차</div>
                  <div className="text-3xl font-extrabold text-slate-900">{Math.max(0, (calculatedProfile?.totalVacationDays || 0) - (calculatedProfile?.usedVacationDays || 0))}일</div>
                </Card>
              </div>

              <Card className="p-6 border-2 border-gray-100 shadow-lg rounded-3xl">
                <h2 className="text-xl font-bold text-slate-900 mb-6">내 휴가 신청 내역</h2>
                <div className="overflow-x-auto pb-2">
                  <table className="w-full text-left border-collapse min-w-[800px]">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-100">
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">날짜</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">종류</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">기간</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">상태</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">캘린더</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">작업</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {requests.map((req) => (
                        <tr key={req.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4">
                            <div className="text-sm font-bold text-slate-900">
                              {format(parseISO(req.startDate), 'M월 d일')} - {format(parseISO(req.endDate), 'M월 d일')}
                            </div>
                            <div className="text-xs text-gray-400">{format(parseISO(req.startDate), 'yyyy년')}</div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm text-gray-700 font-medium">
                              {vacationTypeLabels[req.type]}
                              <span className="text-xs text-gray-400 ml-2">
                                ({req.appliedTime === 'full' ? '종일' : req.appliedTime === 'morning' ? '오전' : '오후'})
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-sm text-gray-700 font-medium">
                              {req.appliedTime === 'full' 
                                ? `${differenceInDays(parseISO(req.endDate), parseISO(req.startDate)) + 1}일`
                                : '0.5일'}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <Badge status={req.status} />
                          </td>
                          <td className="px-6 py-4">
                            {req.calendarEventId ? (
                              <span className="text-xs text-blue-600 font-bold flex items-center gap-1">
                                <CheckCircle size={12} /> 연동됨
                              </span>
                            ) : req.status === 'approved' ? (
                              <button 
                                onClick={() => accessToken ? addToGoogleCalendar(req, accessToken) : handleConnectCalendar()}
                                disabled={isConnectingCalendar}
                                className="text-xs text-gray-400 hover:text-blue-600 font-bold flex items-center gap-1 transition-colors disabled:opacity-50"
                              >
                                {isConnectingCalendar ? (
                                  <div className="w-3 h-3 border border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                                ) : (
                                  <AlertCircle size={12} />
                                )}
                                {isConnectingCalendar ? '연동 중...' : '연동하기'}
                              </button>
                            ) : (
                              <span className="text-xs text-gray-300">-</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-right">
                            {(req.status === 'pending' || req.status === 'approved') && (
                              <button 
                                onClick={() => handleCancelRequest(req.id)}
                                className="text-xs font-bold text-red-500 hover:text-red-700 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors border border-red-100"
                              >
                                취소
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {requests.length === 0 && (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center text-gray-400 italic">
                            신청 내역이 없습니다.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </motion.div>
          )}

          {activeTab === 'admin' && (profile?.role === 'admin' || profile?.role === 'approver') && (
            <motion.div
              key="admin"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <Card className="p-8 border-2 border-gray-100 shadow-lg rounded-3xl">
                <h2 className="text-2xl font-bold text-slate-900 mb-8">직원 휴가 사용 현황</h2>
                <VacationUsageChart users={calculatedAllUsers.filter(u => u.status === 'approved')} />
              </Card>

              <Card className="p-6 border-2 border-gray-100 shadow-lg rounded-3xl">
                <h2 className="text-xl font-bold text-slate-900 mb-6">전체 휴가 신청 관리</h2>
                <div className="overflow-x-auto pb-2">
                  <table className="w-full text-left border-collapse min-w-[800px]">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-100">
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">신청자</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">날짜</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">종류</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">상태</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">사유</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">작업</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {allRequests.map((req) => {
                        const userProfile = calculatedAllUsers.find(u => u.uid === req.userId);
                        return (
                          <tr key={req.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-4">
                              <div className="text-sm font-bold text-slate-900">{req.userName}</div>
                              <div className="text-xs text-gray-400">{userProfile?.email}</div>
                              <div className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider mt-0.5">
                                {userProfile?.role === 'admin' ? '관리자' : userProfile?.role === 'approver' ? '결재자' : '직원'}
                              </div>
                            </td>
                            <td className="px-6 py-4">
                            <div className="text-sm text-gray-700 font-medium">
                              {format(parseISO(req.startDate), 'M/d')} - {format(parseISO(req.endDate), 'M/d')}
                              <span className="text-xs text-gray-400 ml-2">
                                ({req.appliedTime === 'full' 
                                  ? `${differenceInDays(parseISO(req.endDate), parseISO(req.startDate)) + 1}일`
                                  : '0.5일'})
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm text-gray-700 font-medium">
                              {vacationTypeLabels[req.type]}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <Badge status={req.status} />
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm text-gray-600 max-w-xs truncate" title={req.reason}>
                              {req.reason || '-'}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {req.status === 'pending' && (
                                <>
                                  <button 
                                    onClick={() => handleUpdateStatus(req.id, 'approved')}
                                    className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                    title="승인"
                                  >
                                    <CheckCircle size={20} />
                                  </button>
                                  <button 
                                    onClick={() => handleUpdateStatus(req.id, 'rejected')}
                                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                    title="반려"
                                  >
                                    <XCircle size={20} />
                                  </button>
                                </>
                              )}
                              {req.status === 'approved' && (
                                <button 
                                  onClick={() => handleUpdateStatus(req.id, 'cancelled')}
                                  className="text-xs font-bold text-gray-400 hover:text-red-500 transition-colors"
                                >
                                  승인 취소
                                </button>
                              )}
                              {profile?.role === 'admin' && (
                                <button 
                                  onClick={() => handleDeleteRequest(req.id)}
                                  className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors ml-2"
                                  title="기록 삭제"
                                >
                                  <Trash2 size={20} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ); })}
                    </tbody>
                  </table>
                </div>
              </Card>
            </motion.div>
          )}

          {activeTab === 'settings' && profile?.role === 'admin' && (
            <motion.div
              key="settings"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <Card className="p-8 border-2 border-gray-100 shadow-lg rounded-3xl">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-emerald-100 text-emerald-600 rounded-2xl">
                      <SettingsIcon size={24} />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-slate-900">시스템 설정</h2>
                      <p className="text-sm text-gray-500">플랫폼 전역의 사용자를 관리합니다.</p>
                    </div>
                  </div>
                  <div className="flex bg-gray-100 p-1 rounded-xl">
                    <button 
                      onClick={() => setSettingsSubTab('approvals')}
                      className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${settingsSubTab === 'approvals' ? 'bg-white text-slate-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                      가입 승인
                    </button>
                    <button 
                      onClick={() => setSettingsSubTab('users')}
                      className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${settingsSubTab === 'users' ? 'bg-white text-slate-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                      임직원 현황
                    </button>
                  </div>
                </div>

                {settingsSubTab === 'approvals' && (
                  <div className="space-y-6">
                    <div className="overflow-x-auto pb-2">
                      <table className="w-full text-left min-w-[600px]">
                        <thead>
                          <tr className="border-b border-gray-100">
                            <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">사용자</th>
                            <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">이메일</th>
                            <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">가입일</th>
                            <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-32">초기 연차</th>
                            <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">작업</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {allUsers.filter(u => u.status === 'pending').map(u => (
                            <tr key={u.uid} className="hover:bg-gray-50/50 transition-colors">
                              <td className="px-4 py-4">
                                <div className="flex items-center gap-3">
                                  {u.photoURL ? (
                                    <img src={u.photoURL} alt="" className="w-8 h-8 rounded-full border border-gray-100" />
                                  ) : (
                                    <div className="w-8 h-8 rounded-full border border-gray-100 bg-gray-50 flex items-center justify-center text-gray-400 text-[10px] font-bold">
                                      {u.displayName?.charAt(0) || 'U'}
                                    </div>
                                  )}
                                  <span className="text-sm font-bold text-slate-900">{u.displayName}</span>
                                </div>
                              </td>
                              <td className="px-4 py-4 text-sm text-gray-500">{u.email}</td>
                              <td className="px-4 py-4 text-sm text-gray-400">{format(parseISO(u.createdAt), 'yyyy-MM-dd')}</td>
                              <td className="px-4 py-4">
                                <input 
                                  type="number" 
                                  min="0"
                                  defaultValue={0}
                                  id={`vacation-${u.uid}`}
                                  className="w-20 px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold outline-none focus:ring-1 focus:ring-emerald-500"
                                />
                              </td>
                              <td className="px-4 py-4 text-right">
                                <div className="flex justify-end gap-2">
                                  <button 
                                    onClick={() => {
                                      const input = document.getElementById(`vacation-${u.uid}`) as HTMLInputElement;
                                      const days = parseInt(input.value) || 0;
                                      handleUpdateUserStatus(u.uid, 'approved', days);
                                    }}
                                    className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                    title="승인"
                                  >
                                    <UserCheck size={18} />
                                  </button>
                                  <button 
                                    onClick={() => handleUpdateUserStatus(u.uid, 'rejected')}
                                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                    title="거절"
                                  >
                                    <XCircle size={18} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                          {allUsers.filter(u => u.status === 'pending').length === 0 && (
                            <tr>
                              <td colSpan={4} className="px-4 py-12 text-center text-gray-400 italic">
                                승인 대기 중인 사용자가 없습니다.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {settingsSubTab === 'users' && (
                  <div className="space-y-6">
                    <div className="overflow-x-auto pb-2">
                      <table className="w-full text-left min-w-[600px]">
                        <thead>
                          <tr className="border-b border-gray-100">
                            <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">사용자</th>
                            <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">역할</th>
                            <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">잔여 / 총 연차</th>
                            <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">작업</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {calculatedAllUsers.filter(u => u.status === 'approved').map(u => (
                            <tr key={u.uid} className="hover:bg-gray-50/50 transition-colors">
                              <td className="px-4 py-4">
                                <div className="flex items-center gap-3">
                                  {u.photoURL ? (
                                    <img src={u.photoURL} alt="" className="w-8 h-8 rounded-full border border-gray-100" />
                                  ) : (
                                    <div className="w-8 h-8 rounded-full border border-gray-100 bg-gray-50 flex items-center justify-center text-gray-400 text-[10px] font-bold">
                                      {u.displayName?.charAt(0) || 'U'}
                                    </div>
                                  )}
                                  <div>
                                    <div className="text-sm font-bold text-slate-900">{u.displayName}</div>
                                    <div className="text-[10px] text-gray-400">{u.email}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-4">
                                <select 
                                  value={u.role}
                                  onChange={(e) => handleUpdateUserRole(u.uid, e.target.value as UserRole)}
                                  className="text-xs font-bold bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 outline-none focus:ring-1 focus:ring-emerald-500"
                                >
                                  <option value="employee">직원</option>
                                  <option value="approver">결재자</option>
                                  <option value="admin">관리자</option>
                                </select>
                              </td>
                              <td className="px-4 py-4">
                                <span className="text-sm font-bold text-emerald-600">{u.totalVacationDays - u.usedVacationDays}</span>
                                <span className="text-xs text-gray-400"> / {u.totalVacationDays}일</span>
                              </td>
                              <td className="px-4 py-4 text-right">
                                <button 
                                  onClick={() => setEditingUser(u)}
                                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-xl transition-all flex items-center gap-1.5 ml-auto"
                                  title="정보 수정"
                                >
                                  <Edit2 size={16} />
                                  <span className="text-xs font-bold">수정</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </Card>

              {editingUser && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl"
                  >
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="text-xl font-bold text-slate-900">임직원 정보 수정</h3>
                      <button onClick={() => setEditingUser(null)} className="text-gray-400 hover:text-gray-600">
                        <XCircle size={24} />
                      </button>
                    </div>
                    
                    <div className="space-y-6">
                      <div>
                        <label className="block text-sm font-bold text-gray-700 mb-1">이름</label>
                        <input 
                          type="text" 
                          value={editingUser.displayName || ''}
                          onChange={(e) => setEditingUser({ ...editingUser, displayName: e.target.value })}
                          className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium"
                        />
                      </div>
                      
                      <div className="space-y-4">
                        <div className="grid grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-gray-500 mb-1">전년도 이월</label>
                            <input 
                              type="number" 
                              value={editingUser.carriedOverDays || 0}
                              onChange={(e) => setEditingUser({ ...editingUser, carriedOverDays: parseInt(e.target.value) || 0 })}
                              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-gray-500 mb-1">당해년도 발생</label>
                            <input 
                              type="number" 
                              value={editingUser.generatedDays || 0}
                              onChange={(e) => setEditingUser({ ...editingUser, generatedDays: parseInt(e.target.value) || 0 })}
                              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-gray-500 mb-1">근속 휴가</label>
                            <input 
                              type="number" 
                              value={editingUser.serviceDays || 0}
                              onChange={(e) => setEditingUser({ ...editingUser, serviceDays: parseInt(e.target.value) || 0 })}
                              className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 transition-all font-medium text-sm"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-sm font-bold text-gray-700 mb-1">총 연차 일수 (자동 합계)</label>
                          <div className="w-full px-4 py-3 bg-blue-50 border border-blue-100 rounded-xl font-bold text-blue-700 flex justify-between items-center">
                            <span>{(editingUser.carriedOverDays || 0) + (editingUser.generatedDays || 0) + (editingUser.serviceDays || 0)} 일</span>
                            <span className="text-[10px] text-blue-400 font-normal">이월 + 발생 + 근속</span>
                          </div>
                          <a 
                            href="https://www.nodong.kr/AnnuaVacationCal" 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline"
                          >
                            <Info size={12} />
                            당해년도 발생 및 근속 휴가 자동 계산기
                          </a>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-gray-100">
                        <label className="block text-sm font-bold text-gray-700 mb-3">계정 보안</label>
                        <button
                          onClick={() => handleResetPassword(editingUser.email)}
                          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-orange-50 text-orange-600 rounded-xl text-sm font-bold hover:bg-orange-100 transition-all"
                        >
                          <Key size={18} />
                          비밀번호 재설정 이메일 발송
                        </button>
                        <p className="mt-2 text-[11px] text-gray-400 text-center">
                          사용자의 이메일로 비밀번호 변경 링크가 전송됩니다.
                        </p>
                      </div>

                      <div className="flex gap-3 mt-8">
                        <Button onClick={() => setEditingUser(null)} variant="outline" className="flex-1">취소</Button>
                        <Button 
                          onClick={() => {
                            const total = (editingUser.carriedOverDays || 0) + (editingUser.generatedDays || 0) + (editingUser.serviceDays || 0);
                            handleUpdateUserInfo(editingUser.uid, { 
                              displayName: editingUser.displayName, 
                              totalVacationDays: total,
                              carriedOverDays: editingUser.carriedOverDays || 0,
                              generatedDays: editingUser.generatedDays || 0,
                              serviceDays: editingUser.serviceDays || 0
                            });
                          }} 
                          className="flex-1"
                        >
                          저장하기
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="bg-white border-t border-gray-200 py-8 px-6 text-center text-gray-400 text-sm">
        <p>© 2026 Invensync. All rights reserved.</p>
      </footer>
    </div>
  );
}
