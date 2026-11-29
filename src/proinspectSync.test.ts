import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyConditionReport } from './data';
import { apiInspectionToItem, itemToApiPayload, itemToApiUpdatePayload } from './proinspectSync';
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
      moveInCompleted: true,
      moveOutCompleted: false,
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

test('generic dashboard room checkpoints map to and from the API payload', () => {
  const payload = itemToApiPayload(genericInspection);
  assert.equal(payload.is_condition_report, false);
  assert.equal(payload.resume_room_id, 'J-room-2');
  assert.equal(payload.rooms?.[0].room_id, 'J-room-2');
  assert.equal(payload.rooms?.[0].category_id, 'J');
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
  assert.equal(restored.roomConditions?.[0].items[0].moveIn.code, 'D');
  assert.equal(restored.roomConditions?.[0].items[0].moveIn.comment, 'Scuff by the door');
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
