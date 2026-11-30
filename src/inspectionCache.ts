import type {
  ConditionReport,
  ConditionReportRoom,
  ConditionReportSignatures,
  InspectionItem,
} from './types';

const INSPECTIONS_CACHE_KEY = 'proinspect_inspections';
const INSPECTIONS_CACHE_VERSION_KEY = 'proinspect_inspections_version';

export type InspectionCacheWriteResult = 'full' | 'media-stripped';

function isQuotaExceededError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('name' in error)) return false;
  return error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED';
}

function isInlineMedia(value: string | undefined): boolean {
  return !!value && /^(data:|blob:)/i.test(value);
}

function stripInlineMedia(values: string[] | undefined): string[] | undefined {
  return values?.filter(value => !isInlineMedia(value));
}

function stripRoomMedia(rooms: ConditionReportRoom[] | undefined): ConditionReportRoom[] | undefined {
  return rooms?.map(room => ({
    ...room,
    items: room.items.map(item => ({
      ...item,
      moveIn: { ...item.moveIn, photos: stripInlineMedia(item.moveIn.photos) },
      moveOut: { ...item.moveOut, photos: stripInlineMedia(item.moveOut.photos) },
    })),
  }));
}

function stripConditionReportMedia(report: ConditionReport): ConditionReport {
  const signatures: ConditionReportSignatures = { ...report.signatures };
  const signatureKeys = [
    'tenantMoveIn',
    'landlordMoveIn',
    'tenantMoveOut',
    'landlordMoveOut',
  ] as const;
  for (const key of signatureKeys) {
    if (isInlineMedia(signatures[key])) signatures[key] = undefined;
  }

  return {
    ...report,
    rooms: stripRoomMedia(report.rooms) || [],
    damageEndOfTenancy: report.damageEndOfTenancy.map(damage => ({
      ...damage,
      photos: stripInlineMedia(damage.photos),
    })),
    signatures,
    addenda: report.addenda?.map(addendum => ({
      ...addendum,
      tenantSignature: isInlineMedia(addendum.tenantSignature) ? undefined : addendum.tenantSignature,
      landlordSignature: isInlineMedia(addendum.landlordSignature) ? undefined : addendum.landlordSignature,
    })),
  };
}

function stripInspectionMedia(inspection: InspectionItem): InspectionItem {
  return {
    ...inspection,
    photos: stripInlineMedia(inspection.photos),
    images: stripInlineMedia(inspection.images),
    voiceNotes: inspection.voiceNotes?.map(note => ({
      ...note,
      audioUrl: isInlineMedia(note.audioUrl) ? undefined : note.audioUrl,
    })),
    roomConditions: stripRoomMedia(inspection.roomConditions),
    ...(inspection.conditionReport
      ? { conditionReport: stripConditionReportMedia(inspection.conditionReport) }
      : {}),
  };
}

export function persistInspectionCache(
  storage: Pick<Storage, 'setItem'>,
  inspections: InspectionItem[],
  version: string
): InspectionCacheWriteResult {
  const write = (value: InspectionItem[]) => {
    storage.setItem(INSPECTIONS_CACHE_KEY, JSON.stringify(value));
    storage.setItem(INSPECTIONS_CACHE_VERSION_KEY, version);
  };

  try {
    write(inspections);
    return 'full';
  } catch (error) {
    if (!isQuotaExceededError(error)) throw error;
    write(inspections.map(stripInspectionMedia));
    return 'media-stripped';
  }
}
