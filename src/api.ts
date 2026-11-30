declare global {
  interface ImportMetaEnv {
    readonly VITE_API_BASE_URL?: string;
  }

  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
}

const API_BASE = import.meta.env?.VITE_API_BASE_URL || 'http://localhost:8001';

const TOKEN_KEY = 'proinspect_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export interface ApiUser {
  id: string;
  name?: string | null;
  email?: string | null;
  role?: string | null;
  image?: string | null;
  push_token?: string | null;
  created_at?: string | null;
}

export interface ApiAuthResponse {
  user: ApiUser;
  token: string;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (typeof body.detail === 'string') {
        detail = body.detail;
      }
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(detail);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export function login(email: string, password: string): Promise<ApiAuthResponse> {
  return request<ApiAuthResponse>('/api/v1/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function register(name: string, email: string, password: string): Promise<ApiAuthResponse> {
  return request<ApiAuthResponse>('/api/v1/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

export function fetchMe(): Promise<ApiUser> {
  return request<ApiUser>('/api/v1/users/me');
}

export function updateProfile(payload: { name?: string; image?: string }): Promise<ApiUser> {
  return request<ApiUser>('/api/v1/users/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function changePassword(current_password: string, new_password: string): Promise<{ message: string }> {
  return request<{ message: string }>('/api/v1/users/me/change-password', {
    method: 'POST',
    body: JSON.stringify({ current_password, new_password }),
  });
}

// ---------------------------------------------------------------------------
// ProInspect API — mirror the backend DTOs (snake_case) so the frontend can
// map them onto its own display model in proinspectSync.ts.
// ---------------------------------------------------------------------------

export interface ApiAddress {
  first_name: string;
  last_name: string;
  unit: string;
  street: string;
  city: string;
  province: string;
  postal_code: string;
  email: string;
}

export interface ApiDates {
  possession_date?: string | null;
  move_in_inspection_date?: string | null;
  move_out_date?: string | null;
  move_out_inspection_date?: string | null;
}

export interface ApiParticipants {
  tenant_agent_move_in?: string | null;
  tenant_agent_move_out?: string | null;
}

export interface ApiRoomItemCondition {
  comment: string;
  code?: string | null;
  photos: string[];
}

export interface ApiRoomItem {
  label: string;
  move_in: ApiRoomItemCondition;
  move_out: ApiRoomItemCondition;
}

export interface ApiRoom {
  room_id: string;
  category_id?: string | null;
  name: string;
  items: ApiRoomItem[];
  move_in_completed: boolean;
  move_out_completed: boolean;
  move_in_skipped?: boolean;
  move_out_skipped?: boolean;
}

export interface ApiKeyControl {
  type: string;
  issued_start: number;
  returned_end: number;
}

export interface ApiRepairItem {
  description: string;
  completed: boolean;
}

export interface ApiDamageItem {
  description: string;
  estimated_cost: number;
  photos: string[];
}

export interface ApiDepositDeductionItem {
  reason: string;
  amount: number;
}

export interface ApiDepositDeductions {
  security_deposit: number;
  pet_deposit: number;
  items: ApiDepositDeductionItem[];
}

export interface ApiAgreements {
  tenant_move_in_agree?: boolean | null;
  tenant_move_in_disagree_reason: string;
  tenant_move_out_agree?: boolean | null;
  tenant_move_out_disagree_reason: string;
  deposit_deductions: ApiDepositDeductions;
}

export interface ApiSignatures {
  tenant_move_in?: string | null;
  landlord_move_in?: string | null;
  tenant_move_out?: string | null;
  landlord_move_out?: string | null;
  tenant_move_in_details?: ApiSignerDetails | null;
  landlord_move_in_details?: ApiSignerDetails | null;
  tenant_move_out_details?: ApiSignerDetails | null;
  landlord_move_out_details?: ApiSignerDetails | null;
}

export interface ApiSignerDetails {
  signer_name: string;
  capacity: 'tenant' | 'landlord' | 'property_manager';
  signed_at: string;
  consented: true;
}

export interface ApiReportAddendum {
  id: string;
  revision: number;
  phase: 'move_in' | 'move_out';
  description: string;
  tenant_signature: string;
  landlord_signature: string;
  tenant_details: ApiSignerDetails;
  landlord_details: ApiSignerDetails;
  created_at: string;
}

export interface ApiReportAddendumCreate {
  phase: 'move_in' | 'move_out';
  description: string;
  tenant_signature: string;
  landlord_signature: string;
  tenant_details: ApiSignerDetails;
  landlord_details: ApiSignerDetails;
}

export interface ApiPhaseSignaturePayload {
  role: 'tenant' | 'landlord';
  signature: string;
  signer_details: ApiSignerDetails;
}

export interface ApiAttachmentRef {
  url: string;
  label?: string;
  timestamp?: string | null;
}

export interface ApiAttachments {
  photos: ApiAttachmentRef[];
  videos: ApiAttachmentRef[];
  documents: ApiAttachmentRef[];
}

export type ApiInspectionType = 'move_in' | 'move_out';
export type ApiInspectionStatus = 'new' | 'draft' | 'scheduled' | 'in_progress' | 'completed' | 'signed' | 'archived';
export type ApiInspectionPhase = 'move_in' | 'move_out' | 'done';

export interface ApiInspection {
  id: string;
  property_id?: string | null;
  tenant_id?: string | null;
  landlord_id?: string | null;
  lease_id?: string | null;
  context?: {
    property: {
      property_id: string;
      address: string;
      rental_unit_address?: Record<string, unknown>;
      property_type?: string | null;
      bedrooms?: number | null;
      bathrooms?: number | null;
      kitchens?: number | null;
      parking?: number | null;
      sqft?: number | null;
      description?: string | null;
    };
    tenants: Array<{ legal_name: string }>;
    landlords: Array<{ legal_name: string }>;
    landlord_service_address?: Record<string, unknown>;
  } | null;
  schedule?: {
    scheduled_for?: string | null;
    scheduled_time?: string | null;
  } | null;
  inspection_type: ApiInspectionType;
  status: ApiInspectionStatus;
  phase: ApiInspectionPhase;
  source?: 'manual' | 'lease_workflow';
  is_condition_report?: boolean;
  resume_room_id?: string | null;
  dates: ApiDates;
  participants: ApiParticipants;
  rental_unit_address?: ApiAddress | null;
  landlord_service_address?: ApiAddress | null;
  move_in_notes: string;
  move_out_notes: string;
  rooms: ApiRoom[];
  keys_and_controls: ApiKeyControl[];
  repairs_start_of_tenancy: ApiRepairItem[];
  repairs_end_of_tenancy: ApiRepairItem[];
  damage_end_of_tenancy: ApiDamageItem[];
  agreements: ApiAgreements;
  signatures: ApiSignatures;
  addenda?: ApiReportAddendum[];
  forwarding_address: ApiAddress;
  landlord_end_of_tenancy_address: ApiAddress;
  attachments: ApiAttachments;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface ApiProperty {
  id: string;
  source_id?: string | null;
  name: string;
  address: string;
  created_at: string;
  price?: number | null;
  bedrooms?: number | null;
  kitchens?: number | null;
  bathrooms?: number | null;
  parking?: number | null;
  sqft?: number | null;
  property_type?: string | null;
  rental_status?: string | null;
  description?: string | null;
  images?: string[];
}

export interface ApiTenant {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  created_at: string;
}

export interface ApiLandlord {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  created_at: string;
}

export interface ApiLease {
  id: string;
  property_id: string;
  tenant_id: string;
  landlord_id: string;
  start_date: string;
  end_date: string;
  created_at: string;
}

export interface ApiInspectionCreatePayload {
  property_id?: string | null;
  tenant_id?: string | null;
  landlord_id?: string | null;
  lease_id?: string | null;
  inspection_type: ApiInspectionType;
  status: ApiInspectionStatus;
  phase?: ApiInspectionPhase;
  is_condition_report?: boolean;
  resume_room_id?: string | null;
  dates?: ApiDates;
  participants?: ApiParticipants;
  rental_unit_address?: ApiAddress | null;
  landlord_service_address?: ApiAddress | null;
  move_in_notes?: string;
  move_out_notes?: string;
  rooms?: ApiRoom[];
  keys_and_controls?: ApiKeyControl[];
  repairs_start_of_tenancy?: ApiRepairItem[];
  repairs_end_of_tenancy?: ApiRepairItem[];
  damage_end_of_tenancy?: ApiDamageItem[];
  agreements?: ApiAgreements;
  signatures?: ApiSignatures;
  forwarding_address?: ApiAddress;
  landlord_end_of_tenancy_address?: ApiAddress;
  attachments?: ApiAttachments;
}

export type ReportEmailScope = 'MOVE_IN' | 'FULL';

export interface EmailReportPayload {
  recipients: string[];
  scope: ReportEmailScope;
}

export function emailReport(id: string, payload: EmailReportPayload): Promise<{ message: string }> {
  return request<{ message: string }>(`/api/v1/proinspect/inspections/${id}/email`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createReportAddendum(id: string, payload: ApiReportAddendumCreate): Promise<ApiReportAddendum> {
  return request<ApiReportAddendum>(`/api/v1/proinspect/inspections/${id}/addenda`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function recordPhaseSignature(id: string, payload: ApiPhaseSignaturePayload): Promise<ApiInspection> {
  return request<ApiInspection>(`/api/v1/proinspect/inspections/${id}/phase-signatures`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function listInspections(): Promise<ApiInspection[]> {
  return request<ApiInspection[]>('/api/v1/proinspect/inspections');
}

export function listMyInspections(): Promise<ApiInspection[]> {
  return request<ApiInspection[]>('/api/v1/proinspect/inspections/mine');
}

export function createInspection(payload: ApiInspectionCreatePayload): Promise<ApiInspection> {
  return request<ApiInspection>('/api/v1/proinspect/inspections', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getInspection(id: string): Promise<ApiInspection> {
  return request<ApiInspection>(`/api/v1/proinspect/inspections/${id}`);
}

export function updateInspection(id: string, payload: Partial<ApiInspectionCreatePayload>): Promise<ApiInspection> {
  return request<ApiInspection>(`/api/v1/proinspect/inspections/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function updateInspectionStatus(id: string, status: ApiInspectionStatus): Promise<ApiInspection> {
  return request<ApiInspection>(`/api/v1/proinspect/inspections/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function deleteInspection(id: string): Promise<void> {
  return request<void>(`/api/v1/proinspect/inspections/${id}`, {
    method: 'DELETE',
  });
}

export function listProperties(): Promise<ApiProperty[]> {
  return request<ApiProperty[]>('/api/v1/proinspect/properties');
}

export function getProperty(id: string): Promise<ApiProperty> {
  return request<ApiProperty>(`/api/v1/proinspect/properties/${id}`);
}

export function geocodeAddress(address: string): Promise<{ lat: number; lng: number }> {
  return request<{ lat: number; lng: number }>(
    `/api/v1/proinspect/geocode?address=${encodeURIComponent(address)}`
  );
}

export function createProperty(payload: { name: string; address: string }): Promise<ApiProperty> {
  return request<ApiProperty>('/api/v1/proinspect/properties', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function listTenants(): Promise<ApiTenant[]> {
  return request<ApiTenant[]>('/api/v1/proinspect/tenants');
}

export function listLandlords(): Promise<ApiLandlord[]> {
  return request<ApiLandlord[]>('/api/v1/proinspect/landlords');
}

export function listLeases(): Promise<ApiLease[]> {
  return request<ApiLease[]>('/api/v1/proinspect/leases');
}
