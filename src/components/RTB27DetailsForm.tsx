import React, { useRef } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { ConditionReport, ConditionReportAddress, ConditionReportPhase } from '../types';

interface RTB27DetailsFormProps {
  report: ConditionReport;
  phase: ConditionReportPhase;
  onChange: (report: ConditionReport) => void;
}

const inputClass = 'w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#00288e] disabled:bg-slate-100 disabled:text-slate-500';
const labelClass = 'space-y-1 text-[10px] font-bold text-slate-500 uppercase tracking-wide';

function AddressEditor({ title, value, disabled, onChange }: {
  title: string;
  value: ConditionReportAddress;
  disabled: boolean;
  onChange: (address: ConditionReportAddress) => void;
}) {
  const field = (key: keyof ConditionReportAddress, label: string) => (
    <label className={labelClass}>
      <span>{label}</span>
      <input disabled={disabled} className={inputClass} value={value[key]} onChange={event => onChange({ ...value, [key]: event.target.value })} />
    </label>
  );
  return (
    <div className="space-y-2">
      <h6 className="text-[11px] font-black text-slate-700">{title}</h6>
      <div className="grid grid-cols-2 gap-2">
        {field('firstName', 'First / business name')}
        {field('lastName', 'Last name')}
        {field('unit', 'Unit')}
        {field('street', 'Street')}
        {field('city', 'City')}
        {field('province', 'Province')}
        {field('postalCode', 'Postal code')}
        {field('email', 'Email for service')}
      </div>
    </div>
  );
}

export default function RTB27DetailsForm({ report, phase, onChange }: RTB27DetailsFormProps) {
  const startDisabled = phase !== 'MOVE_IN';
  const endDisabled = phase !== 'MOVE_OUT';
  const repairsEndOfTenancy = report.repairsEndOfTenancy || [];
  const latestReport = useRef(report);
  latestReport.current = report;
  const update = <K extends keyof ConditionReport>(key: K, value: ConditionReport[K]) => {
    const nextReport = { ...latestReport.current, [key]: value };
    latestReport.current = nextReport;
    onChange(nextReport);
  };
  const updateDates = (key: keyof ConditionReport['dates'], value: string) => update('dates', { ...report.dates, [key]: value || undefined });
  const readPhotos = (damageIndex: number, files: FileList | null) => {
    if (!files?.length) return;
    Promise.all(Array.from(files).map(file => new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    }))).then(images => {
      update('damageEndOfTenancy', latestReport.current.damageEndOfTenancy.map((damage, index) => index === damageIndex ? { ...damage, photos: [...(damage.photos || []), ...images] } : damage));
    });
  };

  return (
    <details className="group bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
      <summary className="cursor-pointer list-none px-4 py-3 flex items-center justify-between text-xs font-black text-[#00288e] uppercase tracking-wider">
        RTB-27 Form Details
        <span className="text-slate-400 normal-case tracking-normal font-semibold group-open:hidden">Expand</span>
        <span className="text-slate-400 normal-case tracking-normal font-semibold hidden group-open:inline">Collapse</span>
      </summary>
      <div className="border-t border-slate-100 p-4 space-y-5 max-h-[55vh] overflow-y-auto scrollbar-thin">
        <fieldset disabled={startDisabled} className="space-y-4 disabled:opacity-80">
          <legend className="text-[10px] font-black text-indigo-700 uppercase tracking-widest mb-2">Start of Tenancy</legend>
          <label className={labelClass}>
            <span>Legal landlord name(s), comma separated</span>
            <input className={inputClass} value={report.landlordNames.join(', ')} onChange={event => update('landlordNames', event.target.value.split(',').map(name => name.trim()))} onBlur={() => update('landlordNames', report.landlordNames.filter(Boolean))} />
          </label>
          <label className={labelClass}>
            <span>Legal tenant name(s), comma separated</span>
            <input className={inputClass} value={report.tenantNames.join(', ')} onChange={event => update('tenantNames', event.target.value.split(',').map(name => name.trim()))} onBlur={() => update('tenantNames', report.tenantNames.filter(Boolean))} />
          </label>
          <AddressEditor title="Landlord address for service" value={report.landlordAddress} disabled={startDisabled} onChange={value => update('landlordAddress', value)} />
          <AddressEditor title="Rental unit address" value={report.unitAddress} disabled={startDisabled} onChange={value => update('unitAddress', value)} />
          <div className="grid grid-cols-2 gap-2">
            <label className={labelClass}><span>Possession date</span><input type="date" className={inputClass} value={report.dates.possessionDate || ''} onChange={event => updateDates('possessionDate', event.target.value)} /></label>
            <label className={labelClass}><span>Tenant agent on move-in</span><input className={inputClass} value={report.participants.tenantAgentMoveIn || ''} onChange={event => update('participants', { ...report.participants, tenantAgentMoveIn: event.target.value })} /></label>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between"><h6 className="text-[11px] font-black text-slate-700">Repairs required at start</h6><button type="button" onClick={() => update('repairsStartOfTenancy', [...report.repairsStartOfTenancy, { description: '', completed: false }])} className="p-1 text-indigo-700"><Plus className="w-4 h-4" /></button></div>
            {report.repairsStartOfTenancy.map((repair, index) => (
              <div key={index} className="flex items-center gap-2">
                <input className={inputClass} placeholder="Repair description" value={repair.description} onChange={event => update('repairsStartOfTenancy', report.repairsStartOfTenancy.map((item, itemIndex) => itemIndex === index ? { ...item, description: event.target.value } : item))} />
                <label className="text-[10px] font-semibold text-slate-500 flex items-center gap-1"><input type="checkbox" checked={repair.completed} onChange={event => update('repairsStartOfTenancy', report.repairsStartOfTenancy.map((item, itemIndex) => itemIndex === index ? { ...item, completed: event.target.checked } : item))} />Done</label>
                <button type="button" onClick={() => update('repairsStartOfTenancy', report.repairsStartOfTenancy.filter((_, itemIndex) => itemIndex !== index))} className="p-1 text-rose-500"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <h6 className="text-[11px] font-black text-slate-700">Tenant agreement at move-in</h6>
            <div className="flex gap-4 text-xs font-semibold text-slate-600">
              <label><input type="radio" name="move-in-agree" checked={report.agreements.tenantMoveInAgree === true} onChange={() => update('agreements', { ...report.agreements, tenantMoveInAgree: true })} /> Agree</label>
              <label><input type="radio" name="move-in-agree" checked={report.agreements.tenantMoveInAgree === false} onChange={() => update('agreements', { ...report.agreements, tenantMoveInAgree: false })} /> Disagree</label>
            </div>
            {report.agreements.tenantMoveInAgree === false && <textarea className={inputClass} rows={2} placeholder="Reasons for disagreement" value={report.agreements.tenantMoveInDisagreeReason} onChange={event => update('agreements', { ...report.agreements, tenantMoveInDisagreeReason: event.target.value })} />}
          </div>
        </fieldset>

        <div className="space-y-2 border-y border-slate-100 py-4">
          <h6 className="text-[11px] font-black text-slate-700">Keys and controls</h6>
          {report.keysAndControls.map((item, index) => (
            <div key={index} className="grid grid-cols-[1fr_70px_70px] gap-2">
              <input disabled={phase === 'DONE'} className={inputClass} value={item.type} onChange={event => update('keysAndControls', report.keysAndControls.map((key, keyIndex) => keyIndex === index ? { ...key, type: event.target.value } : key))} />
              <label className={labelClass}><span>Issued</span><input disabled={startDisabled} type="number" min="0" className={inputClass} value={item.issuedStart} onChange={event => update('keysAndControls', report.keysAndControls.map((key, keyIndex) => keyIndex === index ? { ...key, issuedStart: Number(event.target.value) } : key))} /></label>
              <label className={labelClass}><span>Returned</span><input disabled={endDisabled} type="number" min="0" className={inputClass} value={item.returnedEnd} onChange={event => update('keysAndControls', report.keysAndControls.map((key, keyIndex) => keyIndex === index ? { ...key, returnedEnd: Number(event.target.value) } : key))} /></label>
            </div>
          ))}
          {phase !== 'DONE' && <button type="button" onClick={() => update('keysAndControls', [...report.keysAndControls, { type: '', issuedStart: 0, returnedEnd: 0 }])} className="text-[10px] font-bold text-indigo-700 flex items-center gap-1"><Plus className="w-3 h-3" /> Add key/control</button>}
        </div>

        <fieldset disabled={endDisabled} className="space-y-4 disabled:opacity-80">
          <legend className="text-[10px] font-black text-amber-700 uppercase tracking-widest mb-2">End of Tenancy</legend>
          <label className={labelClass}><span>Tenant agent on move-out</span><input className={inputClass} value={report.participants.tenantAgentMoveOut || ''} onChange={event => update('participants', { ...report.participants, tenantAgentMoveOut: event.target.value })} /></label>
          <div className="space-y-2">
            <div className="flex items-center justify-between"><h6 className="text-[11px] font-black text-slate-700">Repairs required at end</h6><button type="button" onClick={() => update('repairsEndOfTenancy', [...repairsEndOfTenancy, { description: '', completed: false }])} className="p-1 text-indigo-700"><Plus className="w-4 h-4" /></button></div>
            {repairsEndOfTenancy.map((repair, index) => (
              <div key={index} className="flex items-center gap-2">
                <input className={inputClass} placeholder="Repair description" value={repair.description} onChange={event => update('repairsEndOfTenancy', repairsEndOfTenancy.map((item, itemIndex) => itemIndex === index ? { ...item, description: event.target.value } : item))} />
                <label className="text-[10px] font-semibold text-slate-500 flex items-center gap-1"><input type="checkbox" checked={repair.completed} onChange={event => update('repairsEndOfTenancy', repairsEndOfTenancy.map((item, itemIndex) => itemIndex === index ? { ...item, completed: event.target.checked } : item))} />Done</label>
                <button type="button" onClick={() => update('repairsEndOfTenancy', repairsEndOfTenancy.filter((_, itemIndex) => itemIndex !== index))} className="p-1 text-rose-500"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between"><h6 className="text-[11px] font-black text-slate-700">Tenant-responsible damage</h6><button type="button" onClick={() => update('damageEndOfTenancy', [...report.damageEndOfTenancy, { description: '', estimatedCost: 0, photos: [] }])} className="p-1 text-indigo-700"><Plus className="w-4 h-4" /></button></div>
            {report.damageEndOfTenancy.map((damage, index) => (
              <div key={index} className="p-2 border border-slate-200 rounded-xl space-y-2">
                <div className="grid grid-cols-[1fr_90px_auto] gap-2"><input className={inputClass} placeholder="Damage description" value={damage.description} onChange={event => update('damageEndOfTenancy', report.damageEndOfTenancy.map((item, itemIndex) => itemIndex === index ? { ...item, description: event.target.value } : item))} /><input className={inputClass} type="number" min="0" step="0.01" placeholder="Cost" value={damage.estimatedCost} onChange={event => update('damageEndOfTenancy', report.damageEndOfTenancy.map((item, itemIndex) => itemIndex === index ? { ...item, estimatedCost: Number(event.target.value) } : item))} /><button type="button" onClick={() => update('damageEndOfTenancy', report.damageEndOfTenancy.filter((_, itemIndex) => itemIndex !== index))} className="p-1 text-rose-500"><Trash2 className="w-4 h-4" /></button></div>
                <label className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 cursor-pointer"><Upload className="w-3 h-3" /> Add evidence photos<input type="file" accept="image/*" multiple className="hidden" onChange={event => readPhotos(index, event.target.files)} /></label>
                {!!damage.photos?.length && <span className="text-[10px] text-slate-500">{damage.photos.length} photo(s) attached</span>}
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <h6 className="text-[11px] font-black text-slate-700">Tenant agreement at move-out</h6>
            <div className="flex gap-4 text-xs font-semibold text-slate-600"><label><input type="radio" name="move-out-agree" checked={report.agreements.tenantMoveOutAgree === true} onChange={() => update('agreements', { ...report.agreements, tenantMoveOutAgree: true })} /> Agree</label><label><input type="radio" name="move-out-agree" checked={report.agreements.tenantMoveOutAgree === false} onChange={() => update('agreements', { ...report.agreements, tenantMoveOutAgree: false })} /> Disagree</label></div>
            {report.agreements.tenantMoveOutAgree === false && <textarea className={inputClass} rows={2} placeholder="Reasons for disagreement" value={report.agreements.tenantMoveOutDisagreeReason} onChange={event => update('agreements', { ...report.agreements, tenantMoveOutDisagreeReason: event.target.value })} />}
          </div>
          <div className="space-y-2">
            <h6 className="text-[11px] font-black text-slate-700">Deposit deductions</h6>
            <div className="grid grid-cols-2 gap-2"><label className={labelClass}><span>Security deposit</span><input type="number" min="0" step="0.01" className={inputClass} value={report.agreements.depositDeductions.securityDeposit} onChange={event => update('agreements', { ...report.agreements, depositDeductions: { ...report.agreements.depositDeductions, securityDeposit: Number(event.target.value) } })} /></label><label className={labelClass}><span>Pet damage deposit</span><input type="number" min="0" step="0.01" className={inputClass} value={report.agreements.depositDeductions.petDeposit} onChange={event => update('agreements', { ...report.agreements, depositDeductions: { ...report.agreements.depositDeductions, petDeposit: Number(event.target.value) } })} /></label></div>
            {report.agreements.depositDeductions.items.map((item, index) => <div key={index} className="grid grid-cols-[1fr_90px_auto] gap-2"><input className={inputClass} placeholder="Deduction reason" value={item.reason} onChange={event => update('agreements', { ...report.agreements, depositDeductions: { ...report.agreements.depositDeductions, items: report.agreements.depositDeductions.items.map((deduction, itemIndex) => itemIndex === index ? { ...deduction, reason: event.target.value } : deduction) } })} /><input type="number" min="0" step="0.01" className={inputClass} value={item.amount} onChange={event => update('agreements', { ...report.agreements, depositDeductions: { ...report.agreements.depositDeductions, items: report.agreements.depositDeductions.items.map((deduction, itemIndex) => itemIndex === index ? { ...deduction, amount: Number(event.target.value) } : deduction) } })} /><button type="button" onClick={() => update('agreements', { ...report.agreements, depositDeductions: { ...report.agreements.depositDeductions, items: report.agreements.depositDeductions.items.filter((_, itemIndex) => itemIndex !== index) } })} className="p-1 text-rose-500"><Trash2 className="w-4 h-4" /></button></div>)}
            <button type="button" onClick={() => update('agreements', { ...report.agreements, depositDeductions: { ...report.agreements.depositDeductions, items: [...report.agreements.depositDeductions.items, { reason: '', amount: 0 }] } })} className="text-[10px] font-bold text-indigo-700 flex items-center gap-1"><Plus className="w-3 h-3" /> Add deduction</button>
          </div>
          <AddressEditor title="Tenant forwarding address" value={report.forwardingAddress} disabled={endDisabled} onChange={value => update('forwardingAddress', value)} />
          <AddressEditor title="Landlord address at end of tenancy" value={report.landlordEndOfTenancyAddress} disabled={endDisabled} onChange={value => update('landlordEndOfTenancyAddress', value)} />
        </fieldset>
      </div>
    </details>
  );
}
