import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyConditionReport } from './data';
import { apiInspectionToItem, itemToApiPayload, itemToApiUpdatePayload } from './proinspectSync';
import { isConditionReportSignedForScope } from './conditionReportSignature';
import type { ApiInspection } from './api';
import type { InspectionItem } from './types';

const genericInspection: InspectionItem = {
  id: 'inspection-1',
  propertyId: 'property-1',
  propertyName: 'Test Property',
  address: '1 Test Street',
  date: 'Jul 01, 2026',
  inspectorName: 'Test Inspector',
  status: 'NEW',
  type: 'Property Inspection',
  resumeRoomId: 'J-room-2',
  roomConditions: [
    {
      id: 'J-room-2',
      categoryId: 'J',
      name: 'Entry 2',
      moveInCompleted: false,
      moveOutCompleted: false,
      moveInSkipped: true,
      items: [
        {
          label: 'Walls and Trim',
          moveIn: { comment: 'Scuff by the door', code: 'D', photos: [] },
          moveOut: { comment: '', photos: [] },
        },
      ],
    },
  ],
};

function makeApiInspection(overrides: Partial<ApiInspection> = {}): ApiInspection {
  const emptyAddress = {
    first_name: '',
    last_name: '',
    unit: '',
    street: '',
    city: '',
    province: '',
    postal_code: '',
    email: '',
  };
  return {
    id: 'inspection-addresses',
    inspection_type: 'move_in',
    status: 'draft',
    phase: 'move_in',
    dates: {},
    participants: {},
    move_in_notes: '',
    move_out_notes: '',
    rooms: [],
    keys_and_controls: [],
    repairs_start_of_tenancy: [],
    repairs_end_of_tenancy: [],
    damage_end_of_tenancy: [],
    agreements: {
      tenant_move_in_disagree_reason: '',
      tenant_move_out_disagree_reason: '',
      deposit_deductions: { security_deposit: 0, pet_deposit: 0, items: [] },
    },
    signatures: {},
    forwarding_address: emptyAddress,
    landlord_end_of_tenancy_address: emptyAddress,
    attachments: { photos: [], videos: [], documents: [] },
    version: 1,
    created_at: '2026-07-01T12:00:00Z',
    updated_at: '2026-07-01T12:00:00Z',
    ...overrides,
  };
}

test('generic dashboard room checkpoints map to and from the API payload', () => {
  const payload = itemToApiPayload(genericInspection);
  assert.equal(payload.is_condition_report, false);
  assert.equal(payload.resume_room_id, 'J-room-2');
  assert.equal(payload.rooms?.[0].room_id, 'J-room-2');
  assert.equal(payload.rooms?.[0].category_id, 'J');
  assert.equal(payload.rooms?.[0].move_in_skipped, true);
  assert.equal(payload.rooms?.[0].items[0].move_in.code, 'D');
  assert.equal(payload.rooms?.[0].items[0].move_in.comment, 'Scuff by the door');

  const apiInspection: ApiInspection = {
    id: 'inspection-1',
    property_id: 'property-1',
    inspection_type: 'move_in',
    status: 'new',
    phase: 'move_in',
    source: 'lease_workflow',
    is_condition_report: false,
    resume_room_id: 'J-room-2',
    dates: {},
    participants: {},
    move_in_notes: '',
    move_out_notes: '',
    rooms: payload.rooms || [],
    keys_and_controls: [],
    repairs_start_of_tenancy: [],
    repairs_end_of_tenancy: [],
    damage_end_of_tenancy: [],
    agreements: {
      tenant_move_in_disagree_reason: '',
      tenant_move_out_disagree_reason: '',
      deposit_deductions: { security_deposit: 0, pet_deposit: 0, items: [] },
    },
    signatures: {},
    forwarding_address: {
      first_name: '',
      last_name: '',
      unit: '',
      street: '',
      city: '',
      province: '',
      postal_code: '',
      email: '',
    },
    landlord_end_of_tenancy_address: {
      first_name: '',
      last_name: '',
      unit: '',
      street: '',
      city: '',
      province: '',
      postal_code: '',
      email: '',
    },
    attachments: { photos: [], videos: [], documents: [] },
    version: 2,
    created_at: '2026-07-01T12:00:00Z',
    updated_at: '2026-07-01T12:01:00Z',
  };
  const restored = apiInspectionToItem(
    apiInspection,
    { properties: new Map(), tenants: new Map(), landlords: new Map() },
    'Test Inspector'
  );
  assert.equal(restored.conditionReport, undefined);
  assert.equal(restored.source, 'lease_workflow');
  assert.equal(restored.resumeRoomId, 'J-room-2');
  assert.equal(restored.roomConditions?.[0].id, 'J-room-2');
  assert.equal(restored.roomConditions?.[0].categoryId, 'J');
  assert.equal(restored.roomConditions?.[0].moveInSkipped, true);
  assert.equal(restored.roomConditions?.[0].items[0].moveIn.code, 'D');
  assert.equal(restored.roomConditions?.[0].items[0].moveIn.comment, 'Scuff by the door');
});

test('inspection addresses map from the lease snapshot and persist independently', () => {
  const item = apiInspectionToItem(
    makeApiInspection({
      property_id: 'property-1',
      context: {
        property: {
          property_id: 'property-1',
          address: '10 Test Street',
          rental_unit_address: {
            unitNumber: '4',
            streetNumber: '10',
            streetName: 'Test Street',
            city: 'Victoria',
            province: 'BC',
            postalCode: 'V8V 1A1',
          },
        },
        tenants: [],
        landlords: [],
        landlord_service_address: {
          unit: '2',
          street: '200 Service Road',
          city: 'Victoria',
          province: 'BC',
          postal_code: 'V8V 2B2',
          email: 'landlord@example.com',
        },
      },
      forwarding_address: {
        first_name: 'Tenant',
        last_name: '',
        unit: '',
        street: '20 New Address',
        city: 'Vancouver',
        province: 'BC',
        postal_code: 'V5K 1A1',
        email: '',
      },
      landlord_end_of_tenancy_address: {
        first_name: 'Landlord',
        last_name: '',
        unit: '',
        street: '300 End Street',
        city: 'Victoria',
        province: 'BC',
        postal_code: 'V8V 3C3',
        email: '',
      },
    }),
    { properties: new Map(), tenants: new Map(), landlords: new Map() },
    'Test Inspector'
  );
  const report = item.conditionReport!;
  assert.equal(report.unitAddress.unit, '4');
  assert.equal(report.unitAddress.street, '10 Test Street');
  assert.equal(report.landlordAddress.street, '200 Service Road');
  assert.equal(report.forwardingAddress.street, '20 New Address');
  assert.equal(report.landlordEndOfTenancyAddress.street, '300 End Street');

  const payload = itemToApiPayload(item);
  assert.equal(payload.rental_unit_address?.street, '10 Test Street');
  assert.equal(payload.landlord_service_address?.street, '200 Service Road');
  assert.equal(payload.forwarding_address?.street, '20 New Address');
  assert.equal(payload.landlord_end_of_tenancy_address?.street, '300 End Street');
});

test('end-of-tenancy repairs and agreement choices round-trip through the API', () => {
  const report = createEmptyConditionReport('1 Test Street');
  report.repairsEndOfTenancy = [{ description: 'Patch nail holes', completed: true }];
  report.agreements.tenantMoveInAgree = true;
  report.agreements.tenantMoveOutAgree = false;
  report.agreements.tenantMoveOutDisagreeReason = 'The condition differs from the report.';
  const item: InspectionItem = { ...genericInspection, conditionReport: report };

  const payload = itemToApiPayload(item);
  assert.deepEqual(payload.repairs_end_of_tenancy, [
    { description: 'Patch nail holes', completed: true },
  ]);
  assert.equal(payload.agreements?.tenant_move_in_agree, true);
  assert.equal(payload.agreements?.tenant_move_out_agree, false);

  const restored = apiInspectionToItem(
    makeApiInspection({
      is_condition_report: true,
      repairs_end_of_tenancy: [{ description: 'Patch nail holes', completed: true }],
      agreements: {
        tenant_move_in_agree: true,
        tenant_move_in_disagree_reason: '',
        tenant_move_out_agree: false,
        tenant_move_out_disagree_reason: 'The condition differs from the report.',
        deposit_deductions: { security_deposit: 0, pet_deposit: 0, items: [] },
      },
    }),
    { properties: new Map(), tenants: new Map(), landlords: new Map() },
    'Test Inspector'
  );
  assert.deepEqual(restored.conditionReport?.repairsEndOfTenancy, [
    { description: 'Patch nail holes', completed: true },
  ]);
  assert.equal(restored.conditionReport?.agreements.tenantMoveInAgree, true);
  assert.equal(restored.conditionReport?.agreements.tenantMoveOutAgree, false);
  assert.equal(restored.conditionReport?.agreements.tenantMoveOutDisagreeReason, 'The condition differs from the report.');
});

test('signer identity, consent, time, and addenda round-trip through the API', () => {
  const report = createEmptyConditionReport('1 Test Street');
  report.phase = 'DONE';
  report.signatures = {
    tenantMoveIn: 'data:image/png;base64,tenant-in',
    landlordMoveIn: 'data:image/png;base64,landlord-in',
    tenantMoveOut: 'data:image/png;base64,tenant-out',
    landlordMoveOut: 'data:image/png;base64,landlord-out',
    tenantMoveInDetails: {
      signerName: 'Jordan Tenant',
      capacity: 'tenant',
      signedAt: '2026-07-01T10:00:00Z',
      consented: true,
    },
    landlordMoveInDetails: {
      signerName: 'Morgan Manager',
      capacity: 'property_manager',
      signedAt: '2026-07-01T10:01:00Z',
      consented: true,
    },
  };
  const item: InspectionItem = { ...genericInspection, conditionReport: report };
  const payload = itemToApiPayload(item);

  assert.equal(payload.signatures?.landlord_move_in_details?.capacity, 'property_manager');
  assert.equal(payload.signatures?.tenant_move_in_details?.consented, true);

  const restored = apiInspectionToItem(
    makeApiInspection({
      is_condition_report: true,
      phase: 'done',
      signatures: payload.signatures!,
      addenda: [{
        id: 'addendum-1',
        revision: 1,
        phase: 'move_in',
        description: 'Clarify an existing mark.',
        tenant_signature: 'data:image/png;base64,tenant-addendum',
        landlord_signature: 'data:image/png;base64,landlord-addendum',
        tenant_details: {
          signer_name: 'Jordan Tenant',
          capacity: 'tenant',
          signed_at: '2026-11-02T10:00:00Z',
          consented: true,
        },
        landlord_details: {
          signer_name: 'Morgan Manager',
          capacity: 'property_manager',
          signed_at: '2026-11-02T10:01:00Z',
          consented: true,
        },
        created_at: '2026-11-02T10:01:00Z',
      }],
    }),
    { properties: new Map(), tenants: new Map(), landlords: new Map() },
    'Test Inspector'
  );
  assert.equal(restored.conditionReport?.signatures.landlordMoveInDetails?.signerName, 'Morgan Manager');
  assert.equal(restored.conditionReport?.signatures.landlordMoveInDetails?.capacity, 'property_manager');
  assert.equal(restored.conditionReport?.addenda?.[0].description, 'Clarify an existing mark.');
  assert.equal(restored.conditionReport?.addenda?.[0].tenantDetails.consented, true);
});

test('PDF scope requires the same report to have signatures for every included phase', () => {
  const report = createEmptyConditionReport('1 Test Street');
  report.signatures.tenantMoveIn = 'tenant move-in';
  report.signatures.landlordMoveIn = 'landlord move-in';
  report.phase = 'MOVE_OUT';
  assert.equal(isConditionReportSignedForScope(report, 'MOVE_IN'), true);
  assert.equal(isConditionReportSignedForScope(report, 'FULL'), false);

  report.signatures.tenantMoveOut = 'tenant move-out';
  report.signatures.landlordMoveOut = 'landlord move-out';
  assert.equal(isConditionReportSignedForScope(report, 'FULL'), false);
  report.phase = 'DONE';
  assert.equal(isConditionReportSignedForScope(report, 'FULL'), true);
});

test('workflow inspection updates omit backend-protected fields', () => {
  const payload = itemToApiUpdatePayload({
    ...genericInspection,
    source: 'lease_workflow',
    conditionReport: createEmptyConditionReport('1 Test Street'),
  });
  assert.equal(payload.inspection_type, undefined);
  assert.equal(payload.status, undefined);
  assert.equal(payload.phase, undefined);
  assert.equal(payload.signatures, undefined);
  assert.equal(payload.property_id, undefined);
  assert.equal(payload.is_condition_report, undefined);
  assert.ok((payload.rooms?.length ?? 0) > 0);
});
