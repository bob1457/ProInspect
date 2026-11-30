import { ConditionReport } from './types';

export type ConditionReportPdfScope = 'MOVE_IN' | 'FULL';

const hasSignature = (value?: string) => !!value?.trim();

export function isConditionReportSignedForScope(
  report: ConditionReport,
  scope: ConditionReportPdfScope
): boolean {
  const moveInSigned = hasSignature(report.signatures.tenantMoveIn) &&
    hasSignature(report.signatures.landlordMoveIn);
  if (scope === 'MOVE_IN') return moveInSigned;

  return report.phase === 'DONE' &&
    moveInSigned &&
    hasSignature(report.signatures.tenantMoveOut) &&
    hasSignature(report.signatures.landlordMoveOut);
}
