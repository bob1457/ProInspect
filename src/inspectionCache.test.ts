import assert from 'node:assert/strict';
import test from 'node:test';
import { persistInspectionCache } from './inspectionCache';
import type { InspectionItem } from './types';

class LimitedStorage {
  private readonly values = new Map<string, string>();

  constructor(private readonly maxCharacters: number) {}

  setItem(key: string, value: string): void {
    const nextSize = Array.from(this.values.entries()).reduce(
      (size, [storedKey, storedValue]) => size + (storedKey === key ? 0 : storedValue.length),
      value.length
    );
    if (nextSize > this.maxCharacters) {
      const error = new Error('Storage quota exceeded');
      error.name = 'QuotaExceededError';
      throw error;
    }
    this.values.set(key, value);
  }

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
}

test('inspection cache retries without inline media while retaining room progress', () => {
  const inlinePhoto = `data:image/jpeg;base64,${'x'.repeat(4096)}`;
  const inspection: InspectionItem = {
    id: 'inspection-1',
    propertyName: 'Test Property',
    address: '1 Test Street',
    date: 'Jul 01, 2026',
    inspectorName: 'Test Inspector',
    status: 'NEW',
    type: 'Property Inspection',
    resumeRoomId: 'J-room-2',
    photos: [inlinePhoto],
    voiceNotes: [{
      id: 'voice-1',
      audioUrl: `data:audio/webm;base64,${'x'.repeat(4096)}`,
      transcript: 'Check the entry',
      createdAt: '2026-07-01T12:00:00Z',
    }],
    roomConditions: [{
      id: 'J-room-2',
      categoryId: 'J',
      name: 'Entry',
      moveInCompleted: true,
      moveOutCompleted: false,
      items: [{
        label: 'Walls and Trim',
        moveIn: { comment: 'Scuff by the door', code: 'D', photos: [inlinePhoto] },
        moveOut: { comment: '', photos: [] },
      }],
    }],
  };
  const storage = new LimitedStorage(4096);

  const result = persistInspectionCache(storage, [inspection], '3');

  assert.equal(result, 'media-stripped');
  const cached = storage.getItem('proinspect_inspections');
  assert.ok(cached);
  assert.equal(cached.includes('data:image/'), false);
  assert.equal(cached.includes('data:audio/'), false);
  const restored = JSON.parse(cached)[0];
  assert.equal(restored.resumeRoomId, 'J-room-2');
  assert.equal(restored.roomConditions[0].items[0].moveIn.comment, 'Scuff by the door');
  assert.deepEqual(restored.roomConditions[0].items[0].moveIn.photos, []);
  assert.equal(restored.voiceNotes[0].transcript, 'Check the entry');
  assert.equal(storage.getItem('proinspect_inspections_version'), '3');
});

test('inspection cache still reports quota failure if the media-free payload does not fit', () => {
  const inlinePhoto = `data:image/jpeg;base64,${'x'.repeat(4096)}`;
  const inspection: InspectionItem = {
    id: 'inspection-1',
    propertyName: 'Test Property',
    address: '1 Test Street',
    date: 'Jul 01, 2026',
    inspectorName: 'Test Inspector',
    status: 'NEW',
    type: 'Property Inspection',
    photos: [inlinePhoto],
  };
  const storage = new LimitedStorage(1);

  assert.throws(
    () => persistInspectionCache(storage, [inspection], '3'),
    { name: 'QuotaExceededError' }
  );
});
