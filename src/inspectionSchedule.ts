import type { InspectionItem } from './types';

type InspectionScheduleItem = Pick<InspectionItem, 'status'>;
type InspectionHistoryItem = Pick<InspectionItem, 'status'> & {
  conditionReport?: Pick<NonNullable<InspectionItem['conditionReport']>, 'phase'>;
};

export function isUpcomingInspection(item: InspectionScheduleItem): boolean {
  return item.status === 'NEW' || item.status === 'SCHEDULED' || item.status === 'IN_PROGRESS';
}

export function isHistoricalInspection(item: InspectionScheduleItem): boolean {
  return item.status === 'SIGNED' || item.status === 'COMPLETED';
}

export function getInspectionHistoryLabel(item: InspectionHistoryItem): string {
  if (item.status === 'SIGNED' && item.conditionReport?.phase === 'MOVE_OUT') {
    return 'Move-In signed · Move-Out pending';
  }
  return item.status === 'SIGNED' ? 'Signed' : 'Completed';
}
