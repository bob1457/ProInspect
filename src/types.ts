export interface PersonalInfo {
  fullName: string;
  email: string;
  phone: string;
  timezone: string;
  avatarUrl: string;
}

export interface CredentialItem {
  id: string;
  type: string;
  licenseId: string;
  expiryDate: string;
  status: 'ACTIVE' | 'EXPIRING SOON' | 'EXPIRED';
}

export interface SubTask {
  id: string;
  title: string;
  completed: boolean;
}

export interface InspectedRoom {
  id: string;
  name: string;
  completed: boolean;
}

export interface VoiceNote {
  id: string;
  audioUrl?: string; // Data URL or Object URL of recorded audio
  transcript: string;
  createdAt: string;
  duration?: number; // duration in seconds
}

// --- RTB-27 Condition Inspection Report data model ---
// Mirrors the BC Residential Tenancy Branch "Condition Inspection Report" (RTB-27),
// which is used twice per tenancy (move-in, then move-out) on the SAME report.

export type ConditionCode = 'V' | 'D' | 'F' | 'S' | 'P' | 'B' | 'M' | 'DT' | 'ST';

export interface RoomItemCondition {
  comment: string;
  code?: ConditionCode;
  photos?: string[];
}

export interface RoomItem {
  label: string;
  moveIn: RoomItemCondition;
  moveOut: RoomItemCondition;
}

export interface ConditionReportRoom {
  id: string; // unique per instance, e.g. "P" or "P-1699999999999" for a 2nd Bedroom
  categoryId: string; // one of the 13 fixed RTB-27 category ids (e.g. "P" for Bedroom), shared across instances of the same category
  name: string;
  items: RoomItem[];
  moveInCompleted: boolean;
  moveOutCompleted: boolean;
  moveInSkipped?: boolean;
  moveOutSkipped?: boolean;
}

export interface KeyControlItem {
  type: string;
  issuedStart: number;
  returnedEnd: number;
}

export interface RepairItem {
  description: string;
  completed: boolean;
}

export interface DamageItem {
  description: string;
  estimatedCost: number;
  photos?: string[];
}

export interface DepositDeductionItem {
  reason: string;
  amount: number;
}

export interface DepositDeductions {
  securityDeposit: number;
  petDeposit: number;
  items: DepositDeductionItem[];
}

export interface ConditionReportAgreements {
  tenantMoveInAgree?: boolean;
  tenantMoveInDisagreeReason: string;
  tenantMoveOutAgree?: boolean;
  tenantMoveOutDisagreeReason: string;
  depositDeductions: DepositDeductions;
}

export interface ConditionReportSignatures {
  tenantMoveIn?: string;
  landlordMoveIn?: string;
  tenantMoveOut?: string;
  landlordMoveOut?: string;
  tenantMoveInDetails?: ConditionReportSignerDetails;
  landlordMoveInDetails?: ConditionReportSignerDetails;
  tenantMoveOutDetails?: ConditionReportSignerDetails;
  landlordMoveOutDetails?: ConditionReportSignerDetails;
}

export interface ConditionReportSignerDetails {
  signerName: string;
  capacity: 'tenant' | 'landlord' | 'property_manager';
  signedAt: string;
  consented: true;
}

export interface ConditionReportAddendum {
  id: string;
  revision: number;
  phase: 'move_in' | 'move_out';
  description: string;
  tenantSignature?: string;
  landlordSignature?: string;
  tenantDetails: ConditionReportSignerDetails;
  landlordDetails: ConditionReportSignerDetails;
  createdAt: string;
}

export interface ConditionReportAddress {
  firstName: string;
  lastName: string;
  unit: string;
  street: string;
  city: string;
  province: string;
  postalCode: string;
  email: string;
}

export interface ConditionReportDates {
  possessionDate?: string;
  moveInInspectionDate?: string;
  moveOutDate?: string;
  moveOutInspectionDate?: string;
}

export interface ConditionReportParticipants {
  tenantAgentMoveIn?: string;
  tenantAgentMoveOut?: string;
}

// Which of the two inspection passes this report is currently on.
export type ConditionReportPhase = 'MOVE_IN' | 'MOVE_OUT' | 'DONE';

export interface ConditionReport {
  phase: ConditionReportPhase;
  landlordNames: string[];
  landlordAddress: ConditionReportAddress;
  tenantNames: string[];
  unitAddress: ConditionReportAddress;
  dates: ConditionReportDates;
  participants: ConditionReportParticipants;
  rooms: ConditionReportRoom[];
  // Additional-notes text captured during each phase, kept separate so Move-In notes
  // survive once the Move-Out walkthrough starts overwriting the shared textarea.
  moveInNotes: string;
  moveOutNotes: string;
  keysAndControls: KeyControlItem[];
  repairsStartOfTenancy: RepairItem[];
  repairsEndOfTenancy: RepairItem[];
  damageEndOfTenancy: DamageItem[];
  agreements: ConditionReportAgreements;
  signatures: ConditionReportSignatures;
  addenda?: ConditionReportAddendum[];
  forwardingAddress: ConditionReportAddress;
  landlordEndOfTenancyAddress: ConditionReportAddress;
}

export interface InspectionItem {
  id: string;
  propertyName: string;
  address: string;
  date: string;
  scheduledTime?: string;
  inspectorName: string;
  status: 'COMPLETED' | 'IN_PROGRESS' | 'SCHEDULED' | 'NEW' | 'SIGNED';
  score?: number;
  type: string;
  clientName?: string;
  findings?: string;
  photos?: string[];
  subtasks?: SubTask[];
  voiceNotes?: VoiceNote[];
  isOfflineDraft?: boolean;
  rooms?: InspectedRoom[];
  progressNotes?: string;
  conditionReport?: ConditionReport;
  // RTB-27 style room/item condition checklist for generic (non-condition-report)
  // inspections. Kept separate from `conditionReport` so plain audits never trip
  // the Move-In/Move-Out phase/signing UI that keys off `!!conditionReport`.
  roomConditions?: ConditionReportRoom[];
  // Backend linkage fields (populated when an inspection is synced to the API).
  propertyId?: string;
  tenantId?: string;
  landlordId?: string;
  leaseId?: string;
  source?: 'manual' | 'lease_workflow';
  version?: number;
  inspectionType?: 'move_in' | 'move_out';
  resumeRoomId?: string;
  // Property-level facts synced from the backend `properties` collection.
  images?: string[];
  bedrooms?: number;
  bathrooms?: number;
  kitchens?: number;
  price?: number;
  sqft?: number;
  description?: string;
}

export interface OnboardingState {
  profileCompleted: boolean;
  brandingConfigured: boolean;
  propertyImported: boolean;
  testInspectionPerformed: boolean;
  brandColor: string;
  brandLogo: string | null;
}

export interface FAQItem {
  question: string;
  answer: string;
}

export interface Message {
  sender: 'user' | 'support';
  text: string;
  timestamp: string;
}

export interface ActivityLogItem {
  id: string;
  type: 'inspection_created' | 'inspection_completed' | 'credential_added' | 'profile_updated' | 'system_alert' | 'offline_sync';
  category: 'activity' | 'notification';
  title: string;
  description: string;
  timestamp: string; // user-friendly relative string, e.g. "Just now"
  date: string; // ISO date or simple string
  isRead: boolean;
  metadata?: string;
  status?: 'Completed' | 'In-Progress' | 'Flagged';
}

export interface QuickNote {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  category: 'Urgent' | 'Observation' | 'Reminder' | 'Draft';
  color: string;
  isPinned?: boolean;
}

