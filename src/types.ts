export type UserRole = 'admin' | 'approver' | 'employee';
export type UserStatus = 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: UserRole;
  status: UserStatus;
  totalVacationDays: number;
  usedVacationDays: number;
  carriedOverDays?: number;
  generatedDays?: number;
  serviceDays?: number;
  createdAt: string;
}

export type VacationType = 'annual' | 'family_event' | 'reward' | 'sick';
export type AppliedTime = 'full' | 'morning' | 'afternoon';
export type VacationStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface VacationRequest {
  id: string;
  userId: string;
  userName: string;
  startDate: string;
  endDate: string;
  type: VacationType;
  appliedTime: AppliedTime;
  status: VacationStatus;
  reason: string;
  sharer?: string;
  cancellationReason?: string;
  createdAt: string;
  calendarEventId?: string;
}

export interface SystemSettings {
  updatedAt: string;
  updatedBy: string;
}
