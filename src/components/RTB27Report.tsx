import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { withDefaultKeyControls } from '../data';
import { ConditionReport, ConditionReportAddress, ConditionReportRoom, ConditionReportSignerDetails, InspectionItem } from '../types';
import { isConditionReportSignedForScope } from '../conditionReportSignature';

export type RTB27ReportScope = 'MOVE_IN' | 'FULL';

interface RTB27ReportProps {
  inspection: InspectionItem;
  report: ConditionReport;
  scope: RTB27ReportScope;
}

const CATEGORY_PAGES: string[][] = [
  ['J', 'K', 'L'],
  ['M', 'N', 'O', 'P'],
  ['Q', 'R', 'S', 'T', 'U', 'V'],
];

const formatDate = (value?: string) => {
  if (!value) return '';
  const date = new Date(value.includes('T') ? value : `${value}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-CA');
};

const money = (value?: number) => value ? `$${value.toFixed(2)}` : '';
const displayCode = (code?: string) => code === 'V' ? '✓' : code || '';

function AddressCells({ address }: { address: ConditionReportAddress }) {
  return (
    <div className="rtb-address-grid">
      <div><small>site/unit #</small><span>{address.unit}</span></div>
      <div><small>street # and name</small><span>{address.street}</span></div>
      <div><small>city</small><span>{address.city}</span></div>
      <div><small>province</small><span>{address.province}</span></div>
      <div><small>postal code</small><span>{address.postalCode}</span></div>
    </div>
  );
}

function PageFrame({ page, totalPages, draft, children }: { page: number; totalPages: number; draft: boolean; children: React.ReactNode }) {
  return (
    <section className="rtb-page">
      {draft && <div className="rtb-draft-marker">UNSIGNED DRAFT — NOT A COMPLETED REPORT</div>}
      {page === 1 ? (
        <div className="rtb-cover-heading">
          <div className="rtb-bc-wordmark">BRITISH<br /><span>COLUMBIA</span></div>
          <h1>Condition Inspection Report<br /><strong>#RTB-27</strong></h1>
        </div>
      ) : (
        <div className="rtb-running-heading"><span>Residential Tenancy Branch</span><strong>#RTB-27</strong></div>
      )}
      <div className="rtb-page-content">{children}</div>
      <footer><div /><strong>Residential Tenancy Branch</strong><span>#RTB-27</span><em>Page {page} of {totalPages}</em></footer>
    </section>
  );
}

function FormSection({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return <section className={`rtb-form-section ${className}`}><h2>{title}</h2>{children}</section>;
}

function ConditionLegend() {
  return (
    <div className="rtb-condition-legend">
      <strong>Condition Codes:</strong>
      <span>✓ = Good</span><span>D = Damaged</span><span>F = Fair</span><span>S = Scratched</span>
      <span>P = Poor</span><span>B = Broken</span><span>M = Missing</span><span>DT = Dirty</span><span>ST = Stained</span>
    </div>
  );
}

function RoomRows({ room, scope }: { room: ConditionReportRoom; scope: RTB27ReportScope }) {
  return (
    <tbody className="rtb-room-group">
      {room.items.map((item, index) => (
        <tr key={`${room.id}-${item.label}`}>
          {index === 0 && <th rowSpan={room.items.length}>{room.categoryId}. {room.name}</th>}
          <td>{item.label}</td>
          <td>{room.moveInSkipped ? index === 0 ? 'Not applicable — area not present at property' : '' : item.moveIn.comment}</td>
          <td className="rtb-code">{room.moveInSkipped ? 'N/A' : displayCode(item.moveIn.code)}</td>
          <td>{scope === 'FULL' ? room.moveOutSkipped ? index === 0 ? 'Not applicable — area not present at property' : '' : item.moveOut.comment : ''}</td>
          <td className="rtb-code">{scope === 'FULL' ? room.moveOutSkipped ? 'N/A' : displayCode(item.moveOut.code) : ''}</td>
        </tr>
      ))}
    </tbody>
  );
}

function KeyControlsTable({ report, scope }: { report: ConditionReport; scope: RTB27ReportScope }) {
  const keyControls = withDefaultKeyControls(report.keysAndControls);
  return (
    <table className="rtb-key-table">
      <colgroup><col /><col /><col /><col /></colgroup>
      <thead>
        <tr>
          <th rowSpan={keyControls.length + 2}>W. Keys and Controls</th>
          <th>Type of key or control</th>
          <th># Issued at start of tenancy</th>
          <th># Returned at end of tenancy</th>
        </tr>
      </thead>
      <tbody>
        {keyControls.map((item, index) => (
          <tr key={`${item.type}-${index}`}>
            <td>{item.type}</td>
            <td>{item.issuedStart || ''}</td>
            <td>{scope === 'FULL' ? item.returnedEnd || '' : ''}</td>
          </tr>
        ))}
        <tr className="rtb-key-empty-row"><td /><td /><td /></tr>
      </tbody>
    </table>
  );
}

function ConditionPage({ page, totalPages, draft, categoryIds, rooms, scope }: {
  page: number;
  totalPages: number;
  draft: boolean;
  categoryIds: string[];
  rooms: ConditionReportRoom[];
  scope: RTB27ReportScope;
}) {
  const pageRooms = categoryIds.flatMap(categoryId => rooms.filter(room => room.categoryId === categoryId));
  return (
    <PageFrame page={page} totalPages={totalPages} draft={draft}>
      <table className="rtb-condition-table">
        <colgroup>
          <col />
          <col />
          <col />
          <col />
          <col />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th colSpan={2} rowSpan={2}><ConditionLegend /></th>
            <th colSpan={2}>Condition at Beginning of Tenancy</th>
            <th colSpan={2}>Condition at End of Tenancy</th>
          </tr>
          <tr><th>Comment</th><th>Code</th><th>Comment</th><th>Code</th></tr>
        </thead>
        {pageRooms.map(room => <RoomRows key={room.id} room={room} scope={scope} />)}
      </table>
    </PageFrame>
  );
}

function Choice({ checked, label }: { checked: boolean; label: string }) {
  return <span className="rtb-choice"><b>{checked ? '✓' : ''}</b>{label}</span>;
}

function SignatureMark({ value, details }: { value?: string; details?: ConditionReportSignerDetails }) {
  if (!value) return <span className="rtb-signature-missing">Not signed</span>;
  const capacity = details?.capacity === 'property_manager'
    ? 'Authorized property manager'
    : details?.capacity === 'landlord'
      ? 'Landlord'
      : details?.capacity === 'tenant'
        ? 'Tenant'
        : '';
  return (
    <div className="rtb-signature-mark">
      {value.startsWith('data:image/')
        ? <img src={value} alt="Electronic signature" />
        : <span className="rtb-signature-text">{value}</span>}
      {details && (
        <div className="rtb-signature-metadata">
          <strong>{details.signerName}</strong>{capacity ? ` — ${capacity}` : ''}
          <span>Signed {formatDate(details.signedAt)}{details.signedAt.includes('T') ? ` ${new Date(details.signedAt).toLocaleTimeString()}` : ''}</span>
        </div>
      )}
    </div>
  );
}

export default function RTB27Report({ inspection, report, scope }: RTB27ReportProps) {
  useEffect(() => {
    document.body.classList.add('rtb27-printing');
    return () => document.body.classList.remove('rtb27-printing');
  }, []);

  const portalTarget = typeof document === 'undefined' ? null : document.body;
  if (!portalTarget) return null;

  const landlordNames = report.landlordNames.length ? report.landlordNames : [''];
  const tenantNames = report.tenantNames.length ? report.tenantNames : [''];
  const deductions = report.agreements.depositDeductions;
  const draft = !isConditionReportSignedForScope(report, scope);
  const includedAddenda = (report.addenda || []).filter(addendum =>
    scope === 'FULL' || addendum.phase === 'move_in'
  );
  const totalPages = 7 + includedAddenda.length;

  return createPortal(
    <div id="rtb27-print-report" aria-hidden="true">
      <PageFrame page={1} totalPages={totalPages} draft={draft}>
        <FormSection title="A. Legal name of landlord(s):">
          <div className="rtb-name-lines">{landlordNames.map((name, index) => <div key={index}><small>legal name (or business name)</small><span>{name}</span></div>)}</div>
        </FormSection>
        <FormSection title="B. Landlord's address for service:"><AddressCells address={report.landlordAddress} /><div className="rtb-email">Email address for service: {report.landlordAddress.email}</div></FormSection>
        <FormSection title="C. Legal name of tenant(s):">
          <div className="rtb-name-lines">{tenantNames.map((name, index) => <div key={index}><small>first, middle and last name</small><span>{name}</span></div>)}</div>
        </FormSection>
        <FormSection title="D. Address of rental unit:"><AddressCells address={report.unitAddress} /></FormSection>
        <div className="rtb-two-column">
          <FormSection title="E. Possession date"><div className="rtb-field">{formatDate(report.dates.possessionDate)}</div></FormSection>
          <FormSection title="F. Move-in inspection date"><div className="rtb-field">{formatDate(report.dates.moveInInspectionDate)}</div></FormSection>
          <FormSection title="G. Move-out date"><div className="rtb-field">{scope === 'FULL' ? formatDate(report.dates.moveOutDate) : ''}</div></FormSection>
          <FormSection title="H. Move-out inspection date"><div className="rtb-field">{scope === 'FULL' ? formatDate(report.dates.moveOutInspectionDate) : ''}</div></FormSection>
        </div>
        <FormSection title="I. Legal name of tenant's agent (if applicable)">
          <div className="rtb-two-column rtb-agent"><div><small>on move-in</small>{report.participants.tenantAgentMoveIn}</div><div><small>on move-out</small>{scope === 'FULL' ? report.participants.tenantAgentMoveOut : ''}</div></div>
        </FormSection>
        <div className="rtb-form-notice"><strong>SEE INSTRUCTIONS FOR COMPLETING FORM ON LAST PAGE</strong><span>Rental unit: {inspection.propertyName} — {inspection.address}</span></div>
      </PageFrame>

      {CATEGORY_PAGES.map((categoryIds, index) => (
        <ConditionPage key={index} page={index + 2} totalPages={totalPages} draft={draft} categoryIds={categoryIds} rooms={report.rooms} scope={scope} />
      ))}

      <PageFrame page={5} totalPages={totalPages} draft={draft}>
        <KeyControlsTable report={report} scope={scope} />
        <FormSection title="X. Start of Tenancy">
          <h3>List repairs to be completed at the start of the tenancy:</h3>
          <div className="rtb-writing-area">{report.repairsStartOfTenancy.map((repair, index) => <p key={index}>{index + 1}. {repair.description}{repair.completed ? ' (completed)' : ''}</p>)}</div>
          {report.moveInNotes && <div className="rtb-additional-notes"><strong>Additional Move-In notes:</strong> {report.moveInNotes}</div>}
        </FormSection>
        <FormSection title="Y. Start-of-tenancy tenant statement">
          <p>I, <strong>{tenantNames.join(', ')}</strong></p>
          <Choice checked={report.agreements.tenantMoveInAgree === true} label="Agree that this report fairly represents the condition of the rental unit" />
          <Choice checked={report.agreements.tenantMoveInAgree === false} label="Do not agree for the following reasons:" />
          <div className="rtb-writing-area small">{report.agreements.tenantMoveInDisagreeReason}</div>
        </FormSection>
        <FormSection title="Z. End of Tenancy">
          <h3>List repairs to complete at the end of tenancy and damage for which the tenant is responsible:</h3>
          <div className="rtb-writing-area">
            {scope === 'FULL' && (
              <>
                <p><strong>Repairs to be completed:</strong></p>
                {(report.repairsEndOfTenancy || []).map((repair, index) => <p key={`repair-${index}`}>{index + 1}. {repair.description}{repair.completed ? ' (completed)' : ''}</p>)}
                <p><strong>Tenant-responsible damage:</strong></p>
                {report.damageEndOfTenancy.map((damage, index) => <p key={`damage-${index}`}>{index + 1}. {damage.description} {money(damage.estimatedCost)}</p>)}
              </>
            )}
          </div>
        </FormSection>
      </PageFrame>

      <PageFrame page={6} totalPages={totalPages} draft={draft}>
        <FormSection title="1. End-of-tenancy tenant statement">
          <p>I, <strong>{scope === 'FULL' ? tenantNames.join(', ') : ''}</strong></p>
          <Choice checked={scope === 'FULL' && report.agreements.tenantMoveOutAgree === true} label="Agree that this report fairly represents the condition of the rental unit" />
          <Choice checked={scope === 'FULL' && report.agreements.tenantMoveOutAgree === false} label="Do not agree for the following reasons:" />
          <div className="rtb-writing-area small">{scope === 'FULL' ? report.agreements.tenantMoveOutDisagreeReason : ''}</div>
          {scope === 'FULL' && report.moveOutNotes && <div className="rtb-additional-notes"><strong>Additional Move-Out notes:</strong> {report.moveOutNotes}</div>}
        </FormSection>
        <FormSection title="2. Deposit deductions">
          <div className="rtb-deduction-summary"><span>Security Deposit: {scope === 'FULL' ? money(deductions.securityDeposit) : ''}</span><span>Pet Damage Deposit: {scope === 'FULL' ? money(deductions.petDeposit) : ''}</span></div>
          <div className="rtb-writing-area small">{scope === 'FULL' && deductions.items.map((item, index) => <p key={index}>{item.reason}: {money(item.amount)}</p>)}</div>
        </FormSection>
        <div className="rtb-signature-grid">
          <div><small>3. Landlord's signature (on move-in)</small><SignatureMark value={report.signatures.landlordMoveIn} details={report.signatures.landlordMoveInDetails} /></div>
          <div><small>Landlord's signature (on move-out)</small>{scope === 'FULL' ? <SignatureMark value={report.signatures.landlordMoveOut} details={report.signatures.landlordMoveOutDetails} /> : null}</div>
          <div><small>4. Tenant's signature (on move-in)</small><SignatureMark value={report.signatures.tenantMoveIn} details={report.signatures.tenantMoveInDetails} /></div>
          <div><small>Tenant's signature (on move-out)</small>{scope === 'FULL' ? <SignatureMark value={report.signatures.tenantMoveOut} details={report.signatures.tenantMoveOutDetails} /> : null}</div>
        </div>
        <FormSection title="5. Tenant's forwarding address:"><AddressCells address={scope === 'FULL' ? report.forwardingAddress : { firstName: '', lastName: '', unit: '', street: '', city: '', province: '', postalCode: '', email: '' }} /><div className="rtb-email">Email address for service: {scope === 'FULL' ? report.forwardingAddress.email : ''}</div></FormSection>
        <FormSection title="6. Landlord's name and address at the end of the tenancy:">
          <div className="rtb-field">{scope === 'FULL' ? `${report.landlordEndOfTenancyAddress.firstName} ${report.landlordEndOfTenancyAddress.lastName}`.trim() : ''}</div>
          <AddressCells address={scope === 'FULL' ? report.landlordEndOfTenancyAddress : { firstName: '', lastName: '', unit: '', street: '', city: '', province: '', postalCode: '', email: '' }} />
        </FormSection>
      </PageFrame>

      <PageFrame page={7} totalPages={totalPages} draft={draft}>
        <div className="rtb-instructions">
          <h2>INSTRUCTIONS FOR COMPLETING RENTAL UNIT CONDITION REPORT</h2>
          <p>The landlord and tenant (or their representatives) should inspect the unit together and complete one report for both inspections. Record what is observed, not what is expected. If either party completes improvements, record them in a new report or an addendum signed by both parties. Any alternate form must meet Part 3 of the Residential Tenancy Regulation.</p>
          <h3>At the Start of the Tenancy</h3>
          <ul>
            <li><strong>A–D — Names and addresses:</strong> Enter each landlord's and tenant's legal name, the landlord's address for service, and the rental unit's full address, including unit and postal code where applicable.</li>
            <li><strong>E–F — Dates:</strong> Record the possession date and the date the move-in inspection takes place.</li>
            <li><strong>I — Tenant's agent:</strong> Identify the tenant's representative if the tenant is not conducting the inspection personally.</li>
            <li><strong>J–V — Condition:</strong> Walk through each listed area together. Use the comment and code columns for each item: mark good when both repair and cleanliness are good; otherwise record one repair code and any applicable dirty or stained code. Describe damage, wear, dirt, or stains in the comments. Use blank lines for unlisted items, and note disagreements in the comments.</li>
            <li><strong>W — Keys and controls:</strong> Record the type and number issued to the tenant at move-in.</li>
            <li><strong>X — Repairs:</strong> List work that remains to be completed at the start of the tenancy.</li>
            <li><strong>Y — Tenant's statement:</strong> The tenant records agreement or disagreement, describes disputed items and their view of the condition, then signs and dates the statement.</li>
            <li><strong>3–4 — Signatures:</strong> The landlord and tenant (or tenant's agent) sign and date to confirm the move-in inspection is complete.</li>
          </ul>
          <p>Give the tenant a copy of the signed move-in report as soon as possible and within 7 days of the inspection.</p>
          <h3>At the End of the Tenancy</h3>
          <ul>
            <li><strong>G–H — Dates:</strong> Record the move-out date and the date of the move-out inspection.</li>
            <li><strong>I — Tenant's agent:</strong> Identify the tenant's representative for the move-out inspection, if applicable.</li>
            <li><strong>J–V — Condition:</strong> Revisit the same items and record their end-of-tenancy condition using codes and clear comments.</li>
            <li><strong>W — Keys and controls:</strong> Record what the tenant returned.</li>
            <li><strong>Z — Repairs and damage:</strong> List agreed end-of-tenancy repairs separately from damage for which the tenant may be responsible.</li>
            <li><strong>1 — Tenant's statement:</strong> Record agreement or disagreement, identify disputed items and the tenant's view of their condition, then sign and date.</li>
            <li><strong>2 — Deposits:</strong> If the tenant authorizes deductions, list each amount and reason. An agent may agree only with the tenant's authorization.</li>
            <li><strong>3–4 — Signatures:</strong> The landlord and tenant (or tenant's agent) sign and date to confirm the move-out inspection is complete.</li>
            <li><strong>5–6 — Addresses:</strong> Record the tenant's forwarding address (including an email provided for service) and the landlord's name and current mailing address.</li>
          </ul>
          <p>Give the tenant a copy of the signed move-out report within 15 days after the later of the inspection date and the date the landlord receives the tenant's written forwarding address.</p>
          <h3>Condition codes</h3>
          <p>Use one code to describe the item's repair condition: ✓ good, D damaged, F fair, S scratched, P poor, B broken, or M missing. Add DT for dirty or ST for stained when relevant. For example, note both the damage code and DT if an item is damaged and dirty, and describe the observed condition in the comments.</p>
          <p className="rtb-information">For current legal guidance and official forms, visit www.gov.bc.ca/landlordtenant or contact the Residential Tenancy Branch.</p>
        </div>
      </PageFrame>
      {includedAddenda.map((addendum, index) => (
        <PageFrame key={addendum.id} page={index + 8} totalPages={totalPages} draft={draft}>
          <FormSection title={`Signed Addendum ${addendum.revision} — correction to ${addendum.phase === 'move_in' ? 'Move-In' : 'Move-Out'}`}>
            <p>This jointly signed addendum supplements the original RTB-27 report. The signed report itself has not been changed.</p>
            <div className="rtb-addendum-description">{addendum.description}</div>
            <div className="rtb-signature-grid">
              <div><small>Tenant</small><SignatureMark value={addendum.tenantSignature} details={addendum.tenantDetails} /></div>
              <div><small>Landlord / property manager</small><SignatureMark value={addendum.landlordSignature} details={addendum.landlordDetails} /></div>
            </div>
            <p className="rtb-addendum-created">Addendum recorded {formatDate(addendum.createdAt)}</p>
          </FormSection>
        </PageFrame>
      ))}
    </div>,
    portalTarget,
  );
}
