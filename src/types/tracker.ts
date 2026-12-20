export type VehicleType = 'سيارة' | 'دراجة نارية';

export interface Branch {
  name: string;
  sortOrder: number;
  active: boolean;
  createdAt: string;
}

export interface Driver {
  code: string;
  branch: string;
  name: string;
  vehicle: VehicleType;
  active: boolean;
  createdAt: string;
}

export interface DriverBranchHistory {
  id: number;
  driverCode: string;
  branch: string;
  validFrom: string;
  validTo: string | null;
}

export interface MonthlyBranchVisit {
  year: number;
  month: number;
  branch: string;
  visitDate: string;
  notes: string;
}

export interface DriverMonthlyNote {
  year: number;
  month: number;
  driverCode: string;
  note: string;
}

export interface DriverLeave {
  id: number;
  driverCode: string;
  startDate: string;
  endDate: string;
  note: string;
  createdAt: string;
}

export interface MonthlyReportSettings {
  year: number;
  month: number;
  recipient: string;
  preparer: string;
  observations: string;
  recommendations: string;
}

export interface DriverMovementLog {
  id: number;
  date: string; // YYYY-MM-DD
  branch: string;
  driverCode: string; // e.g. 'em-0130' or ''
  driverName: string;
  invoiceNumber: string;
  orderTime: string;
  location: string;
  exitTime: string;
  returnTime: string;
  orderStatus: string;
  sourceImageName?: string;
  createdAt: string;
}

export interface TrackerDatabase {
  version: number;
  branches: Branch[];
  drivers: Driver[];
  driverBranchHistory: DriverBranchHistory[];
  dailyOrders: Record<string, number>; // key: `${driverCode}|${orderDate}`
  monthlyBranchVisits: MonthlyBranchVisit[];
  driverMonthlyNotes: DriverMonthlyNote[];
  driverLeaves: DriverLeave[];
  monthlyReportSettings: MonthlyReportSettings[];
  driverMovementLogs: DriverMovementLog[];
  nextHistoryId: number;
  nextLeaveId: number;
  nextMovementId: number;
}

export interface ComputedDriverRow {
  code: string;
  name: string;
  vehicle: VehicleType;
  branch: string;
  visit: string | null;
  followup: string | null;
  assignedFrom: string;
  assignedTo: string;
  assignedDays: number;
  leaveDays: number;
  leaveDates: string[];
  ordersByDay: Record<string, number>;
  total: number;
  observedDays: number;
  fullTarget: number;
  target: number;
  average: number;
  remaining: number;
  achievement: number; // 0..1+
  note: string;
  status: string;
  statusTag: 'good' | 'warn' | 'low' | 'leave' | 'idle';
}

export interface ComputedBranchSummary {
  branch: string;
  driversCount: number;
  visit: string | null;
  followup: string | null;
  assignedFrom: string | null;
  assignedTo: string | null;
  leaveDays: number;
  fullTarget: number;
  target: number;
  total: number;
  average: number;
  assignedDays: number;
  observedDays: number;
  remaining: number;
  achievement: number;
  status: string;
  isGood: boolean;
  rows: ComputedDriverRow[];
}

export interface MonthlyReportData {
  year: number;
  month: number;
  monthName: string;
  start: string;
  end: string;
  days: string[];
  branches: ComputedBranchSummary[];
  drivers: ComputedDriverRow[];
  totalFullTarget: number;
  totalTarget: number;
  totalOrders: number;
  companyAverage: number;
  settings: MonthlyReportSettings;
  movementLogs: DriverMovementLog[];
}

export type TabId =
  | 'dashboard'
  | 'monthly'
  | 'daily'
  | 'movements'
  | 'branches'
  | 'drivers'
  | 'leaves'
  | 'manage_branches';
