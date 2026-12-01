import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getInspectionHistoryLabel,
  isHistoricalInspection,
  isUpcomingInspection,
} from './inspectionSchedule';
import type { InspectionItem } from './types';

test('upcoming schedule excludes signed Move-In and completed reports', () => {
  assert.equal(isUpcomingInspection({ status: 'NEW' }), true);
  assert.equal(isUpcomingInspection({ status: 'SCHEDULED' }), true);
  assert.equal(isUpcomingInspection({ status: 'IN_PROGRESS' }), true);
  assert.equal(isUpcomingInspection({ status: 'SIGNED' }), false);
  assert.equal(isUpcomingInspection({ status: 'COMPLETED' }), false);
});

test('history includes signed and completed reports with a phase-aware Move-In label', () => {
  assert.equal(isHistoricalInspection({ status: 'SIGNED' }), true);
  assert.equal(isHistoricalInspection({ status: 'COMPLETED' }), true);
  assert.equal(isHistoricalInspection({ status: 'SCHEDULED' }), false);

  assert.equal(
    getInspectionHistoryLabel({
      status: 'SIGNED',
      conditionReport: { phase: 'MOVE_OUT' },
    }),
    'Move-In signed · Move-Out pending',
  );
  assert.equal(
    getInspectionHistoryLabel({ status: 'COMPLETED' }),
    'Completed',
  );
});

test('signed Move-In report maps to the history status that exposes its PDF scope', async () => {
  const { apiInspectionToItem } = await import('./proinspectSync');
  const { isConditionReportSignedForScope } = await import('./conditionReportSignature');
  const signatures = {
    tenant_move_in: 'tenant-signature',
    landlord_move_in: 'landlord-signature',
  };
  const inspection: Parameters<typeof apiInspectionToItem>[0] = {
    id: 'signed-move-in',
    inspection_type: 'move_in',
    status: 'signed',
    phase: 'move_out',
    signatures,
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
    version: 1,
    created_at: '2026-11-30T12:00:00Z',
    updated_at: '2026-11-30T12:00:00Z',
  };
  const refs = {
    properties: new Map(),
    tenants: new Map(),
    landlords: new Map(),
  };

  const item: InspectionItem = apiInspectionToItem(inspection, refs, 'Inspector');
  assert.equal(item.status, 'SIGNED');
  assert.equal(isHistoricalInspection(item), true);
  assert.equal(item.conditionReport?.phase, 'MOVE_OUT');
  assert.equal(
    isConditionReportSignedForScope(item.conditionReport!, 'MOVE_IN'),
    true,
  );
});
