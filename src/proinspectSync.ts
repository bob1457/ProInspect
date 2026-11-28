// Maps the ProInspect backend API model (snake_case, RTB-27-shaped) onto the
// frontend display model (InspectionItem) and back again, and provides the
// small orchestration helpers the dashboard uses to load / create / update
// inspections through the real API instead of the mock data in data.ts.

import * as api from './api';
import { InspectionItem, ConditionCode, ConditionReport, ConditionReportAddress, ConditionReportPhase } from './types';
import { getStandardRooms } from './data';

const UI_CODE_LOOKUP = ['V', 'D', 'F', 'S', 'P', 'B', 'M', 'DT', 'ST'] as const;

export function formatDate(value?: string | null): string {
  if (!value) return '';
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
}

export function toIsoDate(value?: string | null): string | undefined {
  if (!value) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return undefined;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const UI_STATUS: Record<string, InspectionItem['status']> = {
  new: 'NEW',
  draft: 'NEW',
  scheduled: 'SCHEDULED',
  in_progress: 'IN_PROGRESS',
  completed: 'COMPLETED',
  signed: 'SIGNED',
  archived: 'COMPLETED',
};

const API_STATUS: Record<InspectionItem['status'], api.ApiInspectionStatus> = {
  NEW: 'new',
  COMPLETED: 'completed',
  IN_PROGRESS: 'in_progress',
  SCHEDULED: 'scheduled',
  SIGNED: 'signed',
};

function mapStatusToUi(status: string): InspectionItem['status'] {
  return UI_STATUS[status] ?? 'SCHEDULED';
}

function mapStatusToApi(status: InspectionItem['status']): api.ApiInspectionStatus {
  return API_STATUS[status];
}

// The backend uses "G" (good, serialized as "✓" — its enum value) where the
// frontend's ConditionCode uses "V". Map both spellings onto "V" on the way in,
// and emit the backend enum value "✓" on the way out.
export function mapConditionCode(code?: string | null): ConditionCode | undefined {
  if (!code) return undefined;
  if (code === 'G' || code === '✓') return 'V';
  return (UI_CODE_LOOKUP as readonly string[]).includes(code) ? (code as ConditionCode) : undefined;
}

function reverseConditionCode(code?: ConditionCode): string | undefined {
  if (!code) return undefined;
  return code === 'V' ? '✓' : code;
}

function mapAddressToFrontend(a?: api.ApiAddress): ConditionReportAddress {
  return {
    firstName: a?.first_name || '',
    lastName: a?.last_name || '',
    unit: a?.unit || '',
    street: a?.street || '',
    city: a?.city || '',
    province: a?.province || '',
    postalCode: a?.postal_code || '',
    email: a?.email || '',
  };
}

function mapAddressToApi(a: ConditionReportAddress): api.ApiAddress {
  return {
    first_name: a.firstName,
    last_name: a.lastName,
    unit: a.unit,
    street: a.street,
    city: a.city,
    province: a.province,
    postal_code: a.postalCode,
    email: a.email,
  };
}

export interface ReferenceMaps {
  properties: Map<string, { name: string; address: string }>;
  tenants: Map<string, { full_name: string }>;
  landlords: Map<string, { full_name: string }>;
}

export async function fetchReferenceMaps(): Promise<ReferenceMaps> {
  const [properties, tenants, landlords] = await Promise.all([
    api.listProperties(),
    api.listTenants(),
    api.listLandlords(),
  ]);
  return {
    properties: new Map(properties.map(p => [p.id, { name: p.name, address: p.address }])),
    tenants: new Map(tenants.map(t => [t.id, { full_name: t.full_name }])),
    landlords: new Map(landlords.map(l => [l.id, { full_name: l.full_name }])),
  };
}

function pickInspectionDate(insp: api.ApiInspection): string {
  const d = insp.dates;
  const scheduledFor = insp.inspection_type === 'move_in' ? insp.schedule?.scheduled_for : undefined;
  const raw = insp.inspection_type === 'move_out'
    ? (d.move_out_inspection_date || d.move_out_date || d.move_in_inspection_date || d.possession_date)
    : (scheduledFor || d.move_in_inspection_date || d.possession_date || d.move_out_inspection_date || d.move_out_date);
  return formatDate(raw);
}

function mapRooms(insp: api.ApiInspection): ConditionReport['rooms'] {
  return (insp.rooms || []).map(r => ({
    id: r.room_id,
    categoryId: r.room_id,
    name: r.name,
    moveInCompleted: r.move_in_completed ?? r.items.some(it => it.move_in.code || it.move_in.comment),
    moveOutCompleted: r.move_out_completed ?? r.items.some(it => it.move_out.code || it.move_out.comment),
    items: r.items.map(it => ({
      label: it.label,
      moveIn: { comment: it.move_in.comment, code: mapConditionCode(it.move_in.code), photos: it.move_in.photos || [] },
      moveOut: { comment: it.move_out.comment, code: mapConditionCode(it.move_out.code), photos: it.move_out.photos || [] },
    })),
  }));
}

export function apiInspectionToItem(insp: api.ApiInspection, refs: ReferenceMaps, inspectorName: string): InspectionItem {
  const prop = insp.property_id ? refs.properties.get(insp.property_id) : undefined;
  const tenant = insp.tenant_id ? refs.tenants.get(insp.tenant_id) : undefined;
  const landlord = insp.landlord_id ? refs.landlords.get(insp.landlord_id) : undefined;
  const contextProperty = insp.context?.property;
  const tenantName = tenant?.full_name || insp.context?.tenants.map(party => party.legal_name).filter(Boolean).join(', ');
  const landlordName = landlord?.full_name || insp.context?.landlords.map(party => party.legal_name).filter(Boolean).join(', ');

  const isMoveOut = insp.inspection_type === 'move_out';
  // The backend `phase` field is authoritative for shared reports; fall back to
  // the legacy status/type derivation only for documents created before phase
  // existed (where the backend default also yields move_in, so a completed doc
  // with no stored phase still resolves to DONE below).
  const backendPhase: api.ApiInspectionPhase = insp.phase || (isMoveOut ? 'move_out' : 'move_in');
  const phase: ConditionReportPhase =
    backendPhase === 'done'
      ? 'DONE'
      : backendPhase === 'move_out'
      ? 'MOVE_OUT'
      : insp.status === 'completed' || insp.status === 'signed'
      ? 'DONE'
      : 'MOVE_IN';
  const rooms = mapRooms(insp);

  const report: ConditionReport = {
    phase,
    landlordNames: landlordName ? [landlordName] : [],
    landlordAddress: mapAddressToFrontend(insp.landlord_end_of_tenancy_address),
    tenantNames: tenantName ? [tenantName] : [],
    unitAddress: mapAddressToFrontend(insp.forwarding_address),
    dates: {
      possessionDate: insp.dates.possession_date || undefined,
      moveInInspectionDate: insp.dates.move_in_inspection_date || undefined,
      moveOutDate: insp.dates.move_out_date || undefined,
      moveOutInspectionDate: insp.dates.move_out_inspection_date || undefined,
    },
    participants: {
      tenantAgentMoveIn: insp.participants?.tenant_agent_move_in || undefined,
      tenantAgentMoveOut: insp.participants?.tenant_agent_move_out || undefined,
    },
    rooms,
    moveInNotes: insp.move_in_notes || '',
    moveOutNotes: insp.move_out_notes || '',
    keysAndControls: (insp.keys_and_controls || []).map(k => ({ type: k.type, issuedStart: k.issued_start, returnedEnd: k.returned_end })),
    repairsStartOfTenancy: (insp.repairs_start_of_tenancy || []).map(r => ({ description: r.description, completed: r.completed })),
    damageEndOfTenancy: (insp.damage_end_of_tenancy || []).map(d => ({ description: d.description, estimatedCost: d.estimated_cost, photos: d.photos || [] })),
    agreements: {
      tenantMoveInAgree: insp.agreements?.tenant_move_in_agree ?? undefined,
      tenantMoveInDisagreeReason: insp.agreements?.tenant_move_in_disagree_reason || '',
      tenantMoveOutAgree: insp.agreements?.tenant_move_out_agree ?? undefined,
      tenantMoveOutDisagreeReason: insp.agreements?.tenant_move_out_disagree_reason || '',
      depositDeductions: {
        securityDeposit: insp.agreements?.deposit_deductions?.security_deposit ?? 0,
        petDeposit: insp.agreements?.deposit_deductions?.pet_deposit ?? 0,
        items: (insp.agreements?.deposit_deductions?.items || []).map(i => ({ reason: i.reason, amount: i.amount })),
      },
    },
    signatures: {
      tenantMoveIn: insp.signatures?.tenant_move_in || undefined,
      landlordMoveIn: insp.signatures?.landlord_move_in || undefined,
      tenantMoveOut: insp.signatures?.tenant_move_out || undefined,
      landlordMoveOut: insp.signatures?.landlord_move_out || undefined,
    },
    forwardingAddress: mapAddressToFrontend(insp.forwarding_address),
    landlordEndOfTenancyAddress: mapAddressToFrontend(insp.landlord_end_of_tenancy_address),
  };

  const date = pickInspectionDate(insp) || formatDate(insp.created_at) || formatDate(insp.updated_at);

  return {
    id: insp.id,
    propertyName: prop?.name || contextProperty?.address || 'Unassigned Property',
    address: prop?.address || contextProperty?.address || '',
    date,
    scheduledTime: isMoveOut ? undefined : insp.schedule?.scheduled_time || undefined,
    inspectorName,
    status: mapStatusToUi(insp.status),
    type: isMoveOut ? 'Move-Out Condition Report' : 'Move-In Condition Report',
    clientName: landlordName || tenantName || undefined,
    photos: (insp.attachments?.photos || []).map(p => p.url),
    rooms: rooms.length ? rooms.map(r => ({ id: r.id, name: r.name, completed: r.moveInCompleted || r.moveOutCompleted })) : getStandardRooms(),
    progressNotes: '',
    conditionReport: report,
    propertyId: insp.property_id || undefined,
    tenantId: insp.tenant_id || undefined,
    landlordId: insp.landlord_id || undefined,
    leaseId: insp.lease_id || undefined,
    version: insp.version,
    inspectionType: insp.inspection_type,
  };
}

export async function loadInspections(inspectorName: string): Promise<InspectionItem[]> {
  const [inspections, refs] = await Promise.all([
    api.listMyInspections(),
    fetchReferenceMaps(),
  ]);
  return inspections.map(insp => apiInspectionToItem(insp, refs, inspectorName));
}

export function itemToApiPayload(item: InspectionItem): api.ApiInspectionCreatePayload {
  const isMoveOut =
    item.inspectionType === 'move_out' || (!item.inspectionType && /^move[- ]?out/i.test(item.type.trim()));
  const cr = item.conditionReport;
  const payload: api.ApiInspectionCreatePayload = {
    property_id: item.propertyId ?? null,
    tenant_id: item.tenantId ?? null,
    landlord_id: item.landlordId ?? null,
    lease_id: item.leaseId ?? null,
    inspection_type: isMoveOut ? 'move_out' : 'move_in',
    status: mapStatusToApi(item.status),
    phase: cr?.phase === 'DONE' ? 'done' : cr?.phase === 'MOVE_OUT' ? 'move_out' : 'move_in',
  };

  payload.dates = cr?.dates
    ? {
        possession_date: toIsoDate(cr.dates.possessionDate),
        move_in_inspection_date: toIsoDate(cr.dates.moveInInspectionDate),
        move_out_date: toIsoDate(cr.dates.moveOutDate),
        move_out_inspection_date: toIsoDate(cr.dates.moveOutInspectionDate),
      }
    : { move_in_inspection_date: toIsoDate(item.date) };

  if (cr) {
    payload.participants = {
      tenant_agent_move_in: cr.participants?.tenantAgentMoveIn ?? '',
      tenant_agent_move_out: cr.participants?.tenantAgentMoveOut ?? '',
    };
    payload.move_in_notes = cr.moveInNotes || '';
    payload.move_out_notes = cr.moveOutNotes || '';
    if (cr.rooms.length) {
      payload.rooms = cr.rooms.map(r => ({
        room_id: r.categoryId,
        name: r.name,
        move_in_completed: r.moveInCompleted,
        move_out_completed: r.moveOutCompleted,
        items: r.items.map(it => ({
          label: it.label,
          move_in: { comment: it.moveIn.comment, code: reverseConditionCode(it.moveIn.code) ?? null, photos: it.moveIn.photos || [] },
          move_out: { comment: it.moveOut.comment, code: reverseConditionCode(it.moveOut.code) ?? null, photos: it.moveOut.photos || [] },
        })),
      }));
    }
    payload.keys_and_controls = cr.keysAndControls.map(k => ({ type: k.type, issued_start: k.issuedStart, returned_end: k.returnedEnd }));
    payload.repairs_start_of_tenancy = cr.repairsStartOfTenancy.map(r => ({ description: r.description, completed: r.completed }));
    payload.damage_end_of_tenancy = cr.damageEndOfTenancy.map(d => ({ description: d.description, estimated_cost: d.estimatedCost, photos: d.photos || [] }));
    payload.agreements = {
      tenant_move_in_agree: cr.agreements.tenantMoveInAgree ?? null,
      tenant_move_in_disagree_reason: cr.agreements.tenantMoveInDisagreeReason,
      tenant_move_out_agree: cr.agreements.tenantMoveOutAgree ?? null,
      tenant_move_out_disagree_reason: cr.agreements.tenantMoveOutDisagreeReason,
      deposit_deductions: {
        security_deposit: cr.agreements.depositDeductions.securityDeposit,
        pet_deposit: cr.agreements.depositDeductions.petDeposit,
        items: cr.agreements.depositDeductions.items.map(i => ({ reason: i.reason, amount: i.amount })),
      },
    };
    payload.signatures = {
      tenant_move_in: cr.signatures.tenantMoveIn || null,
      landlord_move_in: cr.signatures.landlordMoveIn || null,
      tenant_move_out: cr.signatures.tenantMoveOut || null,
      landlord_move_out: cr.signatures.landlordMoveOut || null,
    };
    if (cr.unitAddress?.street) payload.forwarding_address = mapAddressToApi(cr.unitAddress);
    if (cr.landlordEndOfTenancyAddress?.street) payload.landlord_end_of_tenancy_address = mapAddressToApi(cr.landlordEndOfTenancyAddress);
  }

  return payload;
}

export async function createInspectionOnServer(item: InspectionItem): Promise<{ id: string; propertyId: string }> {
  const props = await api.listProperties();
  let propertyId = item.propertyId;
  if (!propertyId) {
    const match = props.find(p => p.name === item.propertyName);
    if (match) {
      propertyId = match.id;
    } else {
      const created = await api.createProperty({ name: item.propertyName, address: item.address || '' });
      propertyId = created.id;
    }
  }
  const created = await api.createInspection({ ...itemToApiPayload(item), property_id: propertyId });
  return { id: created.id, propertyId: created.property_id || propertyId };
}

export async function updateInspectionOnServer(item: InspectionItem): Promise<api.ApiInspection> {
  return api.updateInspection(item.id, itemToApiPayload(item));
}

export async function updateInspectionStatusOnServer(id: string, status: InspectionItem['status']): Promise<api.ApiInspection> {
  return api.updateInspectionStatus(id, mapStatusToApi(status));
}

export interface SyncResult {
  localId: string;
  id: string;
  propertyId: string;
}

export async function syncOfflineDraftsToServer(items: InspectionItem[]): Promise<SyncResult[]> {
  const results: SyncResult[] = [];
  for (const item of items) {
    if (!item.isOfflineDraft) continue;
    const result = await createInspectionOnServer(item);
    results.push({ localId: item.id, id: result.id, propertyId: result.propertyId });
  }
  return results;
}
