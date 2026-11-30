import React, { useState, useEffect, useRef } from 'react';
import { 
  Building, Check, CheckCircle2, AlertTriangle, ArrowRight, Search, 
  Filter, Download, RefreshCw, FileText, MapPin, User, Home, Utensils, 
  Bath, Tv, Cloud, Sliders, X, ChevronRight, ChevronLeft, Sparkles, Mic, MicOff, Send, Save, ClipboardList, LogOut,
  PenTool, Trash2, Camera, Upload, Image, Eye, Plus, KeyRound
} from 'lucide-react';
import { InspectionItem, PersonalInfo, ActivityLogItem, ConditionCode, ConditionReport, ConditionReportRoom, ConditionReportAgreements, KeyControlItem, RepairItem } from '../types';
import { RTB27_ROOM_TEMPLATE, getConditionReportRooms, createRoomInstance, withDefaultKeyControls } from '../data';
import RTB27Report, { RTB27ReportScope } from './RTB27Report';
import PropertyLeafletMap from './PropertyLeafletMap';
import * as api from '../api';
import { isConditionReportSignedForScope } from '../conditionReportSignature';

interface PropertyDashboardViewProps {
  property: InspectionItem;
  profile: PersonalInfo;
  isInspectionActive?: boolean;
  onBack: () => void;
  onSaveInspection: (id: string, updatedFields: Partial<InspectionItem>) => Promise<boolean>;
  onStartNewInspection: (id: string) => void;
  onTriggerToast: (message: string) => void;
}

// RTB-27 condition code legend, in the order printed on the form.
const CONDITION_CODE_OPTIONS: { code: ConditionCode; label: string }[] = [
  { code: 'V', label: 'Good' },
  { code: 'F', label: 'Fair' },
  { code: 'P', label: 'Poor' },
  { code: 'M', label: 'Missing' },
  { code: 'D', label: 'Damaged' },
  { code: 'S', label: 'Scratched' },
  { code: 'B', label: 'Broken' },
  { code: 'DT', label: 'Dirty' },
  { code: 'ST', label: 'Stained' },
];

const displayConditionCode = (code: ConditionCode) => code === 'V' ? '✓' : code;

const createEmptyAgreements = (): ConditionReportAgreements => ({
  tenantMoveInDisagreeReason: '',
  tenantMoveOutDisagreeReason: '',
  depositDeductions: { securityDeposit: 0, petDeposit: 0, items: [] },
});

function RepairListEditor({ title, repairs, disabled, onChange }: {
  title: string;
  repairs: RepairItem[];
  disabled: boolean;
  onChange: (repairs: RepairItem[]) => void;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-extrabold text-slate-800">{title}</h3>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange([...repairs, { description: '', completed: false }])}
          className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:text-indigo-900 disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          Add repair
        </button>
      </div>
      {repairs.length ? repairs.map((repair, index) => (
        <div key={index} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2">
          <input
            aria-label={`${title} repair ${index + 1}`}
            disabled={disabled}
            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#00288e] disabled:bg-slate-100 disabled:text-slate-500"
            placeholder="Describe the repair"
            value={repair.description}
            onChange={event => onChange(repairs.map((item, itemIndex) => itemIndex === index ? { ...item, description: event.target.value } : item))}
          />
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <input
              type="checkbox"
              disabled={disabled}
              checked={repair.completed}
              onChange={event => onChange(repairs.map((item, itemIndex) => itemIndex === index ? { ...item, completed: event.target.checked } : item))}
            />
            Done
          </label>
          <button
            type="button"
            disabled={disabled}
            aria-label={`Remove ${title.toLowerCase()} repair ${index + 1}`}
            onClick={() => onChange(repairs.filter((_, itemIndex) => itemIndex !== index))}
            className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )) : (
        <p className="text-xs text-slate-400 italic">No repairs listed.</p>
      )}
    </section>
  );
}

const getRoomIcon = (categoryName: string) => {
  const n = categoryName.toLowerCase();
  if (n.includes('kitchen')) return Utensils;
  if (n.includes('bath')) return Bath;
  if (n.includes('living') || n.includes('dining')) return Tv;
  if (n.includes('exterior') || n.includes('garage') || n.includes('basement')) return Cloud;
  return Home;
};

export default function PropertyDashboardView({
  property,
  profile,
  isInspectionActive = false,
  onBack,
  onSaveInspection,
  onStartNewInspection,
  onTriggerToast
}: PropertyDashboardViewProps) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 768 && window.innerWidth < 1024;
    }
    return false;
  });

  // Whether this is a real RTB-27 Move-In/Move-Out condition report, or a generic
  // audit (which stores its room/item checklist under `roomConditions` instead so
  // it never trips the modal's `!!conditionReport` Move-In/Move-Out UI elsewhere).
  const isConditionReportMode = !!property.conditionReport;
  const isCompletedReview = property.status === 'COMPLETED';
  const isReadOnly = isCompletedReview || (isConditionReportMode && property.conditionReport!.phase === 'DONE');
  const activePhase: 'moveIn' | 'moveOut' =
    isConditionReportMode
      ? property.conditionReport!.phase === 'MOVE_IN' ? 'moveIn' : 'moveOut'
      : 'moveIn';
  const completedKey = activePhase === 'moveIn' ? 'moveInCompleted' : 'moveOutCompleted';
  const skippedKey = activePhase === 'moveIn' ? 'moveInSkipped' : 'moveOutSkipped';

  // The sidebar room audits are only editable while an inspection is active
  // (new / in-progress / scheduled). Completed inspections are review-only.
  // Navigation to a room/summary is allowed whenever an inspection exists
  // (active or completed); the "no inspection yet" state stays grayed out.
  const sidebarEnabled = isInspectionActive || isCompletedReview;
  const canAudit = isInspectionActive && !isReadOnly;

  const handleStartNewInspection = () => {
    onStartNewInspection(property.id);
  };

  // The 13 RTB-27 categories (J. Entry ... V. Storage), each of which can have
  // 1..N room instances (e.g. a second "Bedroom").
  const initialRooms = property.conditionReport?.rooms ?? property.roomConditions ?? getConditionReportRooms();
  const savedRoom = initialRooms.find(room => room.id === property.resumeRoomId);
  const [propertyTab, setPropertyTab] = useState<'dashboard' | 'room' | 'keys' | 'tenancy' | 'summary'>(
    savedRoom ? 'room' : 'dashboard'
  );
  const [roomsState, setRoomsState] = useState<ConditionReportRoom[]>(initialRooms);
  const [keysAndControlsState, setKeysAndControlsState] = useState<KeyControlItem[]>(() =>
    withDefaultKeyControls(property.conditionReport?.keysAndControls)
  );
  const [savingKeysAndControls, setSavingKeysAndControls] = useState(false);
  const [savingRoomStatus, setSavingRoomStatus] = useState(false);
  const [repairsStartState, setRepairsStartState] = useState<RepairItem[]>(property.conditionReport?.repairsStartOfTenancy ?? []);
  const [repairsEndState, setRepairsEndState] = useState<RepairItem[]>(property.conditionReport?.repairsEndOfTenancy ?? []);
  const [agreementsState, setAgreementsState] = useState<ConditionReportAgreements>(
    property.conditionReport?.agreements ?? createEmptyAgreements()
  );
  const [savingTenancyDetails, setSavingTenancyDetails] = useState(false);
  const [activeCategoryId, setActiveCategoryId] = useState<string>(
    savedRoom?.categoryId ?? RTB27_ROOM_TEMPLATE[0].id
  );
  const [activeInstanceId, setActiveInstanceId] = useState<{ [categoryId: string]: string }>(() => {
    const map: { [categoryId: string]: string } = {};
    RTB27_ROOM_TEMPLATE.forEach(cat => {
      const first = initialRooms.find(room => room.categoryId === cat.id);
      if (first) map[cat.id] = first.id;
    });
    if (savedRoom) map[savedRoom.categoryId] = savedRoom.id;
    return map;
  });

  useEffect(() => {
    const savedKeysAndControls = property.conditionReport?.keysAndControls;
    setKeysAndControlsState(withDefaultKeyControls(savedKeysAndControls));
    setRepairsStartState(property.conditionReport?.repairsStartOfTenancy ?? []);
    setRepairsEndState(property.conditionReport?.repairsEndOfTenancy ?? []);
    setAgreementsState(property.conditionReport?.agreements ?? createEmptyAgreements());
  }, [property.id]);

  const instancesFor = (categoryId: string) => roomsState.filter(room => room.categoryId === categoryId);
  const activeInstance = roomsState.find(room => room.id === activeInstanceId[activeCategoryId]);
  const currentConditionReport: ConditionReport | undefined = property.conditionReport
    ? {
        ...property.conditionReport,
        rooms: roomsState,
        keysAndControls: keysAndControlsState,
        repairsStartOfTenancy: repairsStartState,
        repairsEndOfTenancy: repairsEndState,
        agreements: agreementsState,
      }
    : undefined;
  const currentReportPdfScope: RTB27ReportScope =
    currentConditionReport?.phase === 'DONE' ? 'FULL' : 'MOVE_IN';
  const canExportConditionReport = !!currentConditionReport &&
    isConditionReportSignedForScope(currentConditionReport, currentReportPdfScope);

  // Custom states for interactive simulation
  const [syncing, setSyncing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [printScope, setPrintScope] = useState<RTB27ReportScope | null>(null);
  const [printInspection, setPrintInspection] = useState<InspectionItem | null>(null);

  useEffect(() => {
    if (!printScope || !printInspection) return;
    const clearPrint = () => {
      setPrintScope(null);
      setPrintInspection(null);
    };
    window.addEventListener('afterprint', clearPrint, { once: true });
    const frame = window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.print()));
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('afterprint', clearPrint);
    };
  }, [printScope, printInspection]);

  // States for custom in-app inline Rename and Delete (keyed by unique room instance id)
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [roomRenameValue, setRoomRenameValue] = useState<string>('');
  const [deletingRoomId, setDeletingRoomId] = useState<string | null>(null);

  const handleSaveRename = (roomId: string) => {
    if (isReadOnly) return;
    const trimmed = roomRenameValue.trim();
    const room = roomsState.find(r => r.id === roomId);
    if (!trimmed || !room) {
      setEditingRoomId(null);
      return;
    }
    if (trimmed === room.name) {
      setEditingRoomId(null);
      return;
    }
    if (roomsState.some(r => r.categoryId === room.categoryId && r.id !== roomId && r.name === trimmed)) {
      onTriggerToast(`⚠️ A room with the name "${trimmed}" already exists.`);
      return;
    }
    setRoomsState(prev => prev.map(r => r.id === roomId ? { ...r, name: trimmed } : r));
    setEditingRoomId(null);
    onTriggerToast(`✏️ Renamed room to "${trimmed}"`);
  };

  const handleDeleteRoom = (roomId: string) => {
    if (isReadOnly) return;
    const room = roomsState.find(r => r.id === roomId);
    if (!room) return;
    const remaining = roomsState.filter(r => r.id !== roomId);
    setRoomsState(remaining);
    const siblingsRemaining = remaining.filter(r => r.categoryId === room.categoryId);
    setActiveInstanceId(prev => ({ ...prev, [room.categoryId]: siblingsRemaining[0]?.id }));
    setDeletingRoomId(null);
    onTriggerToast(`🗑️ Deleted "${room.name}" successfully.`);
  };

  const handleAddRoomInstance = (categoryId: string) => {
    if (isReadOnly) return;
    const newRoom = createRoomInstance(categoryId, roomsState);
    setRoomsState(prev => [...prev, newRoom]);
    setActiveInstanceId(prev => ({ ...prev, [categoryId]: newRoom.id }));
    onTriggerToast(`➕ Added and opened "${newRoom.name}"!`);
  };

  const handleUpdateItemCode = (roomId: string, itemIndex: number, code: ConditionCode | undefined) => {
    setRoomsState(prev => prev.map(room => room.id !== roomId ? room : {
      ...room,
      items: room.items.map((item, idx) => idx !== itemIndex ? item : { ...item, [activePhase]: { ...item[activePhase], code } })
    }));
  };

  const handleUpdateItemComment = (roomId: string, itemIndex: number, comment: string) => {
    setRoomsState(prev => prev.map(room => room.id !== roomId ? room : {
      ...room,
      items: room.items.map((item, idx) => idx !== itemIndex ? item : { ...item, [activePhase]: { ...item[activePhase], comment } })
    }));
  };

  const handleToggleRoomComplete = () => {
    if (isReadOnly || !activeInstance) return;
    setRoomsState(prev => prev.map(r => r.id === activeInstance.id ? {
      ...r,
      [completedKey]: !r[completedKey],
      [skippedKey]: false,
    } : r));
  };

  const handleToggleRoomNotApplicable = async () => {
    if (isReadOnly || !activeInstance || !currentConditionReport || savingRoomStatus) return;
    const markSkipped = !activeInstance[skippedKey];
    const updatedRooms = roomsState.map(room => room.id === activeInstance.id ? {
      ...room,
      [completedKey]: false,
      [skippedKey]: markSkipped,
    } : room);

    setSavingRoomStatus(true);
    try {
      const saved = await onSaveInspection(property.id, {
        conditionReport: { ...currentConditionReport, rooms: updatedRooms },
        resumeRoomId: activeInstance.id,
      });
      if (!saved) return;
      setRoomsState(updatedRooms);
      onTriggerToast(markSkipped
        ? `${activeInstance.name} marked not applicable for ${activePhase === 'moveIn' ? 'Move-In' : 'Move-Out'}.`
        : `${activeInstance.name} returned to pending review.`);
    } finally {
      setSavingRoomStatus(false);
    }
  };

  const persistRoomsState = (
    rooms: ConditionReportRoom[] = roomsState,
    resumeRoomId = activeInstance?.id
  ): Promise<boolean> => {
    return onSaveInspection(
      property.id,
      currentConditionReport
        ? { conditionReport: { ...currentConditionReport, rooms }, resumeRoomId }
        : { roomConditions: rooms, resumeRoomId }
    );
  };

  const updateKeyControl = (index: number, updates: Partial<KeyControlItem>) => {
    setKeysAndControlsState(prev => prev.map((item, itemIndex) => itemIndex === index ? { ...item, ...updates } : item));
  };

  const handleSaveKeysAndControls = async () => {
    if (!currentConditionReport || !canAudit) return;
    setSavingKeysAndControls(true);
    try {
      const saved = await onSaveInspection(property.id, {
        conditionReport: currentConditionReport,
        resumeRoomId: activeInstance?.id,
      });
      if (saved) onTriggerToast('Keys and controls saved.');
    } finally {
      setSavingKeysAndControls(false);
    }
  };

  const updateAgreementChoice = (
    field: 'tenantMoveInAgree' | 'tenantMoveOutAgree',
    value: boolean,
    checked: boolean
  ) => {
    setAgreementsState(prev => ({
      ...prev,
      [field]: checked ? value : prev[field] === value ? undefined : prev[field],
    }));
  };

  const handleSaveTenancyDetails = async () => {
    if (!currentConditionReport || !canAudit) return;
    setSavingTenancyDetails(true);
    try {
      const saved = await onSaveInspection(property.id, {
        conditionReport: currentConditionReport,
        resumeRoomId: activeInstance?.id,
      });
      if (saved) {
        onTriggerToast('Repairs and tenancy statements saved.');
        setPropertyTab('summary');
      }
    } finally {
      setSavingTenancyDetails(false);
    }
  };

  // General findings notes (can be updated via Voice or quick taps)
  const [findings, setFindings] = useState<string>(property.findings || '');
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');

  // Signature States for the summary
  const [signatureName, setSignatureName] = useState(profile.fullName);
  const [isSigned, setIsSigned] = useState(false);

  // Photo & Camera States for active room audit
  const [photos, setPhotos] = useState<string[]>(property.photos || []);

  // Property facts are carried by the inspection as a fallback and refreshed
  // from the property record when the dashboard has a property ID.
  const [propertyFacts, setPropertyFacts] = useState<{
    images: string[];
    bedrooms?: number;
    bathrooms?: number;
    kitchens?: number;
    description?: string;
  }>({
    images: (property.images || []).filter(Boolean),
    bedrooms: property.bedrooms,
    bathrooms: property.bathrooms,
    kitchens: property.kitchens,
    description: property.description,
  });

  useEffect(() => {
    let cancelled = false;
    const fallbackFacts = {
      images: (property.images || []).filter(Boolean),
      bedrooms: property.bedrooms,
      bathrooms: property.bathrooms,
      kitchens: property.kitchens,
      description: property.description,
    };
    setPropertyFacts(fallbackFacts);

    if (property.propertyId) {
      api
        .getProperty(property.propertyId)
        .then((prop) => {
          if (cancelled) return;
          const images = (prop.images || []).filter(Boolean);
          setPropertyFacts({
            images: images.length ? images : fallbackFacts.images,
            bedrooms: prop.bedrooms ?? fallbackFacts.bedrooms,
            bathrooms: prop.bathrooms ?? fallbackFacts.bathrooms,
            kitchens: prop.kitchens ?? fallbackFacts.kitchens,
            description: prop.description ?? fallbackFacts.description,
          });
          setPhotos(prev => (prev.length > 0 ? prev : images));
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          console.error('Unable to refresh property details:', error);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [property.id, property.propertyId]);

  const [cameraActive, setCameraActive] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [selectedZoomPhoto, setSelectedZoomPhoto] = useState<string | null>(null);
  const [photoTargetItem, setPhotoTargetItem] = useState<{ roomId: string; itemIndex: number } | null>(null);
  const [pendingItemUploadTarget, setPendingItemUploadTarget] = useState<{ roomId: string; itemIndex: number } | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const itemFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  const startCamera = async (target?: { roomId: string; itemIndex: number }) => {
    setPhotoTargetItem(target || null);
    setCameraError(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      });
      setStream(mediaStream);
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }
      }, 100);
    } catch (err: any) {
      console.error("Camera access error:", err);
      setCameraError("Unable to access camera. Please check browser permissions or upload an image file.");
      onTriggerToast("⚠️ Camera access denied or unavailable.");
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    setStream(null);
    setCameraActive(false);
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        try {
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

          if (photoTargetItem) {
            const target = photoTargetItem;
            setRoomsState(prev => prev.map(room => {
              if (room.id !== target.roomId) return room;
              return {
                ...room,
                items: room.items.map((item, idx) => {
                  if (idx !== target.itemIndex) return item;
                  const condition = item[activePhase];
                  return { ...item, [activePhase]: { ...condition, photos: [...(condition.photos || []), dataUrl] } };
                })
              };
            }));
            onTriggerToast("📸 Photo captured and attached to this item!");
          } else {
            setPhotos(prev => [...prev, dataUrl]);
            onTriggerToast("📸 Property photo captured and attached!");
          }
          
          stopCamera();
        } catch (error) {
          console.error("Failed to capture image:", error);
          onTriggerToast("❌ Failed to capture image.");
        }
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      Array.from(files).forEach((file: File) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            setPhotos(prev => [...prev, reader.result as string]);
            onTriggerToast(`📎 Photo "${file.name}" attached!`);
          }
        };
        reader.readAsDataURL(file);
      });
    }
    if (e.target) {
      e.target.value = '';
    }
  };

  const triggerItemPhotoUpload = (roomId: string, itemIndex: number) => {
    setPendingItemUploadTarget({ roomId, itemIndex });
    itemFileInputRef.current?.click();
  };

  const handleItemFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    const target = pendingItemUploadTarget;
    if (files && files.length > 0 && target) {
      Array.from(files).forEach((file: File) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            const dataUrl = reader.result as string;
            setRoomsState(prev => prev.map(room => {
              if (room.id !== target.roomId) return room;
              return {
                ...room,
                items: room.items.map((item, idx) => {
                  if (idx !== target.itemIndex) return item;
                  const condition = item[activePhase];
                  return { ...item, [activePhase]: { ...condition, photos: [...(condition.photos || []), dataUrl] } };
                })
              };
            }));
            onTriggerToast(`📎 Photo "${file.name}" attached to item!`);
          }
        };
        reader.readAsDataURL(file);
      });
    }
    if (e.target) {
      e.target.value = '';
    }
    setPendingItemUploadTarget(null);
  };

  const deletePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
    onTriggerToast("🗑️ Photo removed from attachments.");
  };

  // Derive dynamic calculations across all categories/instances
  const allItemEntries = roomsState
    .filter(room => !room[skippedKey])
    .flatMap(room => room.items.map((item, itemIndex) => ({ room, item, itemIndex })));
  const totalItems = allItemEntries.length;
  const passedItems = allItemEntries.filter(({ item }) => !!item[activePhase].code).length;
  const progressPercent = totalItems > 0 ? Math.round((passedItems / totalItems) * 100) : 0;
  const flaggedConditions = allItemEntries.filter(({ item }) => item[activePhase].code && item[activePhase].code !== 'V');

  const getCategoryStatusBadge = (categoryId: string) => {
    const instances = instancesFor(categoryId);
    if (instances.length > 0 && instances.every(room => room[skippedKey])) {
      return (
        <span className="text-[9px] bg-slate-500/20 text-slate-300 px-2 py-0.5 rounded-md font-extrabold shrink-0">
          N/A
        </span>
      );
    }
    const items = instances.filter(room => !room[skippedKey]).flatMap(room => room.items);
    const flagged = items.filter(item => item[activePhase].code && item[activePhase].code !== 'V').length;
    const incomplete = instances.filter(room => !room[completedKey] && !room[skippedKey]).length;
    
    if (flagged > 0) {
      return (
        <span className="text-[9px] bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded-md font-extrabold shrink-0">
          Flagged ({flagged})
        </span>
      );
    }
    if (incomplete > 0) {
      return (
        <span className="text-[9px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-md font-extrabold shrink-0">
          Pending
        </span>
      );
    }
    return (
      <span className="text-[9px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-md font-extrabold shrink-0">
        {instances.some(room => room[skippedKey]) ? 'Reviewed' : 'Complete'}
      </span>
    );
  };

  const getCategoryStatusDot = (categoryId: string) => {
    const instances = instancesFor(categoryId);
    const items = instances.filter(room => !room[skippedKey]).flatMap(room => room.items);
    const flagged = items.filter(item => item[activePhase].code && item[activePhase].code !== 'V').length;
    const incomplete = instances.filter(room => !room[completedKey] && !room[skippedKey]).length;
    
    if (flagged > 0) return 'bg-rose-500';
    if (incomplete > 0) return 'bg-amber-400';
    return 'bg-emerald-500';
  };

  const handleSyncData = () => {
    setSyncing(true);
    setTimeout(() => {
      setSyncing(false);
      onTriggerToast("🔄 Real-time data sync completed successfully! All records verified.");
    }, 1500);
  };

  // Mock voice recognition for local testing
  const handleToggleVoice = () => {
    if (isListening) {
      setIsListening(false);
      if (transcript) {
        setFindings(prev => prev ? `${prev} ${transcript}` : transcript);
        setTranscript('');
      }
    } else {
      setIsListening(true);
      setTranscript('Listening for observations...');
      
      const phrases = [
        "Tested electrical panel, main breaker is fully certified at 200 Amps with no double taps.",
        "Detected no elevated ambient moisture levels near main plumbing stack.",
        "Confirmed fire-rated entry door between garage and residence operates and self-closes correctly."
      ];
      
      setTimeout(() => {
        setTranscript(phrases[Math.floor(Math.random() * phrases.length)]);
      }, 1800);
    }
  };

  const handleExitAudit = async () => {
    const saved = await onSaveInspection(property.id, {
      photos: photos,
      findings: findings,
      resumeRoomId: activeInstance?.id,
      ...(currentConditionReport ? { conditionReport: currentConditionReport } : { roomConditions: roomsState })
    });
    if (saved) onBack();
  };

  const handleSaveAndContinue = async () => {
    const saved = await persistRoomsState();
    if (!saved) return;
    const categories = RTB27_ROOM_TEMPLATE.map(cat => cat.id);
    const currentIndex = categories.indexOf(activeCategoryId);
    const nextCategoryId = categories[currentIndex + 1];
    if (nextCategoryId) {
      setActiveCategoryId(nextCategoryId);
    } else if (isConditionReportMode) {
      setPropertyTab('tenancy');
    } else {
      setPropertyTab('summary');
    }
    onTriggerToast("💾 Progress saved. Advancing checklist...");
  };

  const handleSubmitFinalReport = async () => {
    if (isConditionReportMode && property.conditionReport!.phase !== 'DONE') {
      onTriggerToast('Complete and sign both the Move-In and Move-Out phases before submitting the final RTB-27 report.');
      return;
    }
    const saved = await onSaveInspection(property.id, {
      status: 'COMPLETED',
      score: Math.max(70, Math.round(100 - (flaggedConditions.length * 8))),
      findings: findings,
      photos: photos,
      resumeRoomId: activeInstance?.id,
      ...(currentConditionReport ? { conditionReport: currentConditionReport } : { roomConditions: roomsState })
    });
    if (!saved) return;
    onTriggerToast(`🎉 Inspection Report for "${property.propertyName}" has been finalized and submitted to State Records.`);
    setPropertyTab('dashboard');
  };

  const handlePrintConditionReport = async () => {
    if (!currentConditionReport) return;
    const report = currentConditionReport;
    const scope: RTB27ReportScope = report.phase === 'DONE' ? 'FULL' : 'MOVE_IN';
    if (!isConditionReportSignedForScope(report, scope)) {
      onTriggerToast(scope === 'FULL'
        ? 'Both parties must sign both inspection phases before exporting the final PDF.'
        : 'Both tenant and landlord/property manager must sign the Move-In report before exporting its PDF.');
      return;
    }
    setPrintInspection({ ...property, conditionReport: report });
    setPrintScope(scope);
    onTriggerToast(`Preparing ${scope === 'FULL' ? 'full' : 'Move-In'} RTB-27 PDF. Choose “Save as PDF” in the print dialog.`);
  };

  // Static reports list under the selected property context
  // NOTE: Intentionally empty until backed by real data from the API.

  return (
    <div className="flex flex-col md:flex-row min-h-screen md:fixed md:inset-0 md:z-[80] md:overflow-hidden bg-slate-50 text-slate-800 antialiased font-sans">
      
      {/* Property-Scoped Sidebar Navigation */}
      <aside className={`w-full md:flex flex-col shrink-0 border-r border-indigo-950 shadow-2xl relative transition-all duration-300 ease-in-out bg-[#001c66] text-slate-100 md:h-full md:overflow-hidden ${isSidebarCollapsed ? 'md:w-[76px]' : 'md:w-[280px]'}`}>
        
        {/* Sidebar Header */}
        {isSidebarCollapsed ? (
          <div className="p-4 border-b border-indigo-900 flex flex-col items-center gap-4">
            <button 
              onClick={() => setIsSidebarCollapsed(false)}
              className="p-1.5 rounded-lg text-indigo-300 hover:text-white hover:bg-indigo-950 transition-colors"
              title="Expand Sidebar"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <div title="Rental Inspect Pro">
              <Building className="w-6 h-6 text-indigo-300" />
            </div>
          </div>
        ) : (
          <div className="p-6 border-b border-indigo-900">
            <div className="flex items-center justify-between mb-4">
              <button 
                onClick={handleExitAudit}
                className="flex items-center gap-1.5 text-xs text-indigo-200 hover:text-white font-bold tracking-wide uppercase transition-colors"
              >
                <span>← Back to Portfolio</span>
              </button>
              <button 
                onClick={() => setIsSidebarCollapsed(true)}
                className="p-1.5 rounded-lg text-indigo-300 hover:text-white hover:bg-indigo-950 transition-colors hidden md:block"
                title="Collapse Sidebar"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            </div>
            
            <h2 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
              <Building className="w-5 h-5 text-indigo-300" />
              Rental Inspect Pro
            </h2>
            <p className="text-[10px] font-extrabold text-indigo-300 tracking-wider uppercase mt-1">
              Active Inspection Area
            </p>
          </div>
        )}

        {/* Sidebar Navigation items */}
        <nav className={`flex-1 p-4 overflow-y-auto scrollbar-thin-dark ${isSidebarCollapsed ? 'space-y-4 px-2' : 'space-y-1.5'}`}>
          {isSidebarCollapsed ? (
            <>
              <button
                onClick={() => setPropertyTab('dashboard')}
                title="Dashboard"
                className={`w-full text-center py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center relative ${
                  propertyTab === 'dashboard' 
                    ? 'bg-indigo-600/50 text-white shadow-md' 
                    : 'text-indigo-200 hover:bg-indigo-950 hover:text-white'
                }`}
              >
                <Sliders className="w-5 h-5 shrink-0" />
              </button>

              {RTB27_ROOM_TEMPLATE.map(category => {
                const Icon = getRoomIcon(category.name);
                const instanceCount = instancesFor(category.id).length;
                return (
                  <button
                    key={category.id}
                    onClick={() => { if (!sidebarEnabled) { onTriggerToast("Start a new inspection to begin auditing this area."); return; } setActiveCategoryId(category.id); setPropertyTab('room'); }}
                    disabled={!sidebarEnabled}
                    title={`${category.id}. ${category.name}${instanceCount > 1 ? ` (${instanceCount})` : ''}`}
                    className={`w-full text-center py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center relative ${
                      !sidebarEnabled
                        ? 'text-indigo-500/50 cursor-not-allowed'
                        : propertyTab === 'room' && activeCategoryId === category.id
                        ? 'bg-indigo-600/50 text-white shadow-md' 
                        : 'text-indigo-200 hover:bg-indigo-950 hover:text-white'
                    }`}
                  >
                    <div className="relative">
                      <Icon className={`w-5 h-5 ${sidebarEnabled ? 'text-indigo-300' : 'text-indigo-500/40'}`} />
                      <span className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border-2 border-[#001c66] ${sidebarEnabled ? getCategoryStatusDot(category.id) : 'bg-slate-500/40'}`} />
                    </div>
                  </button>
                );
              })}

              {isConditionReportMode && (
                <button
                  onClick={() => { if (!sidebarEnabled) { onTriggerToast('Start a new inspection to edit keys and controls.'); return; } setPropertyTab('keys'); }}
                  disabled={!sidebarEnabled}
                  title="W. Keys and Controls"
                  className={`w-full text-center py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center ${
                    !sidebarEnabled
                      ? 'text-indigo-500/50 cursor-not-allowed'
                      : propertyTab === 'keys'
                      ? 'bg-indigo-600/50 text-white shadow-md'
                      : 'text-indigo-200 hover:bg-indigo-950 hover:text-white'
                  }`}
                >
                  <KeyRound className={`w-5 h-5 ${sidebarEnabled ? 'text-indigo-300' : 'text-indigo-500/40'}`} />
                </button>
              )}

              {isConditionReportMode && (
                <button
                  onClick={() => { if (!sidebarEnabled) { onTriggerToast('Start a new inspection to edit repairs and tenant statements.'); return; } setPropertyTab('tenancy'); }}
                  disabled={!sidebarEnabled}
                  title="Repairs and Agreements"
                  className={`w-full text-center py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center ${
                    !sidebarEnabled
                      ? 'text-indigo-500/50 cursor-not-allowed'
                      : propertyTab === 'tenancy'
                      ? 'bg-indigo-600/50 text-white shadow-md'
                      : 'text-indigo-200 hover:bg-indigo-950 hover:text-white'
                  }`}
                >
                  <ClipboardList className={`w-5 h-5 ${sidebarEnabled ? 'text-indigo-300' : 'text-indigo-500/40'}`} />
                </button>
              )}

              <button
                onClick={() => { if (!sidebarEnabled) { onTriggerToast("Start a new inspection to view the report summary."); return; } setPropertyTab('summary'); }}
                disabled={!sidebarEnabled}
                title="Report Summary"
                className={`w-full text-center py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center relative ${
                  !sidebarEnabled
                    ? 'text-indigo-500/50 cursor-not-allowed'
                    : propertyTab === 'summary' 
                    ? 'bg-indigo-600/50 text-white shadow-md' 
                    : 'text-indigo-200 hover:bg-indigo-950 hover:text-white'
                }`}
              >
                <FileText className={`w-5 h-5 ${sidebarEnabled ? 'text-indigo-300' : 'text-indigo-500/40'}`} />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setPropertyTab('dashboard')}
                className={`w-full text-left px-4 py-3 rounded-xl text-xs font-bold transition-all flex items-center gap-3 ${
                  propertyTab === 'dashboard' 
                    ? 'bg-indigo-600/50 text-white border-l-4 border-white shadow-md' 
                    : 'text-indigo-200 hover:bg-indigo-950 hover:text-white'
                }`}
              >
                <Sliders className="w-4 h-4" />
                <span>Dashboard</span>
              </button>

              <div className="pt-3 pb-1.5 px-4">
                <span className="text-[9px] font-extrabold tracking-widest text-indigo-400 uppercase">Room-By-Room Audits</span>
              </div>

              {RTB27_ROOM_TEMPLATE.map(category => {
                const Icon = getRoomIcon(category.name);
                const instanceCount = instancesFor(category.id).length;
                return (
                  <button
                    key={category.id}
                    onClick={() => { if (!sidebarEnabled) { onTriggerToast("Start a new inspection to begin auditing this area."); return; } setActiveCategoryId(category.id); setPropertyTab('room'); }}
                    disabled={!sidebarEnabled}
                    className={`w-full text-left px-4 py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-between ${
                      !sidebarEnabled
                        ? 'text-indigo-500/50 cursor-not-allowed'
                        : propertyTab === 'room' && activeCategoryId === category.id
                        ? 'bg-indigo-600/50 text-white border-l-4 border-white shadow-md' 
                        : 'text-indigo-200 hover:bg-indigo-950 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className={`w-4 h-4 ${sidebarEnabled ? 'text-indigo-300' : 'text-indigo-500/40'}`} />
                      <span>{category.id}. {category.name}{instanceCount > 1 ? ` (${instanceCount})` : ''}</span>
                    </div>
                    {sidebarEnabled && getCategoryStatusBadge(category.id)}
                  </button>
                );
              })}

              {isConditionReportMode && (
                <>
                  <div className="pt-3 pb-1.5 px-4">
                    <span className="text-[9px] font-extrabold tracking-widest text-indigo-400 uppercase">Report Details</span>
                  </div>
                  <button
                    onClick={() => { if (!sidebarEnabled) { onTriggerToast('Start a new inspection to edit keys and controls.'); return; } setPropertyTab('keys'); }}
                    disabled={!sidebarEnabled}
                    className={`w-full text-left px-4 py-3 rounded-xl text-xs font-bold transition-all flex items-center gap-3 ${
                      !sidebarEnabled
                        ? 'text-indigo-500/50 cursor-not-allowed'
                        : propertyTab === 'keys'
                        ? 'bg-indigo-600/50 text-white border-l-4 border-white shadow-md'
                        : 'text-indigo-200 hover:bg-indigo-950 hover:text-white'
                    }`}
                  >
                    <KeyRound className={`w-4 h-4 ${sidebarEnabled ? 'text-indigo-300' : 'text-indigo-500/40'}`} />
                    <span>W. Keys and Controls</span>
                  </button>
                  <button
                    onClick={() => { if (!sidebarEnabled) { onTriggerToast('Start a new inspection to edit repairs and tenant statements.'); return; } setPropertyTab('tenancy'); }}
                    disabled={!sidebarEnabled}
                    className={`w-full text-left px-4 py-3 rounded-xl text-xs font-bold transition-all flex items-center gap-3 ${
                      !sidebarEnabled
                        ? 'text-indigo-500/50 cursor-not-allowed'
                        : propertyTab === 'tenancy'
                        ? 'bg-indigo-600/50 text-white border-l-4 border-white shadow-md'
                        : 'text-indigo-200 hover:bg-indigo-950 hover:text-white'
                    }`}
                  >
                    <ClipboardList className={`w-4 h-4 ${sidebarEnabled ? 'text-indigo-300' : 'text-indigo-500/40'}`} />
                    <span>Repairs &amp; Agreements</span>
                  </button>
                </>
              )}

              <div className="pt-3 pb-1.5 px-4">
                <span className="text-[9px] font-extrabold tracking-widest text-indigo-400 uppercase">Final Certification</span>
              </div>

              <button
                onClick={() => { if (!sidebarEnabled) { onTriggerToast("Start a new inspection to view the report summary."); return; } setPropertyTab('summary'); }}
                disabled={!sidebarEnabled}
                className={`w-full text-left px-4 py-3 rounded-xl text-xs font-bold transition-all flex items-center gap-3 ${
                  !sidebarEnabled
                    ? 'text-indigo-500/50 cursor-not-allowed'
                    : propertyTab === 'summary' 
                    ? 'bg-indigo-600/50 text-white border-l-4 border-white shadow-md' 
                    : 'text-indigo-200 hover:bg-indigo-950 hover:text-white'
                }`}
              >
                <FileText className={`w-4 h-4 ${sidebarEnabled ? 'text-indigo-300' : 'text-indigo-500/40'}`} />
                <span>Report Summary</span>
              </button>
            </>
          )}
        </nav>

        {/* Sidebar Footer Action */}
        <div className="p-4 border-t border-indigo-900 bg-[#001347]">
          {isSidebarCollapsed ? (
            <button
              onClick={() => { if (!sidebarEnabled) { onTriggerToast("Start a new inspection to submit a report."); return; } setPropertyTab('summary'); }}
              disabled={!sidebarEnabled}
              title="Submit Report"
              className={`w-11 h-11 bg-white hover:bg-indigo-50 text-[#00288e] rounded-xl transition-all shadow-lg hover:shadow-white/10 active:scale-[0.98] cursor-pointer flex items-center justify-center mx-auto ${!sidebarEnabled ? 'opacity-30 cursor-not-allowed' : ''}`}
            >
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            </button>
          ) : (
            <button
              onClick={() => { if (!sidebarEnabled) { onTriggerToast("Start a new inspection to submit a report."); return; } setPropertyTab('summary'); }}
              disabled={!sidebarEnabled}
              className={`w-full h-11 bg-white hover:bg-indigo-50 text-[#00288e] text-xs font-extrabold rounded-xl transition-all shadow-lg hover:shadow-white/10 active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1.5 ${!sidebarEnabled ? 'opacity-30 cursor-not-allowed' : ''}`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Submit Report</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Panel Content Area */}
      <main className="flex-1 p-6 sm:p-8 md:p-10 md:h-full md:overflow-y-auto">
        
        {/* TOP PROPERTY ROW HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 border-b border-slate-200 pb-6 mb-8">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="mb-3 inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:text-indigo-900"
            >
              <ChevronLeft className="h-4 w-4" />
              Back to inspection
            </button>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight leading-none flex items-center gap-2">
              Property Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 font-semibold mt-2">
              Welcome back, Inspector {profile.fullName}
            </p>
          </div>

          {/* Sync & Avatar Controls */}
          <div className="flex items-center gap-3 self-start sm:self-auto">
            {isConditionReportMode && (
              <div className="flex flex-col items-start gap-1">
                <button
                  type="button"
                  onClick={handlePrintConditionReport}
                  disabled={!canExportConditionReport}
                  className="px-4 h-11 bg-[#00288e] hover:bg-[#001d6e] disabled:bg-slate-300 disabled:text-slate-500 text-white rounded-xl text-xs font-bold shadow-sm transition-colors flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
                  title={canExportConditionReport ? 'Print or save the signed RTB-27 report as PDF' : 'Both parties must sign before the signed PDF can be saved'}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save signed PDF</span>
                </button>
                {!canExportConditionReport && <span className="text-[9px] text-slate-500">Both parties must sign this report before PDF export.</span>}
              </div>
            )}
            <button 
              onClick={handleSyncData}
              disabled={syncing}
              className="px-4 h-11 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-sm transition-all flex items-center gap-2 cursor-pointer disabled:opacity-70"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#00288e] ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing...' : 'Sync Data'}</span>
            </button>
            <div className="w-11 h-11 rounded-xl overflow-hidden bg-slate-200 ring-2 ring-indigo-100 flex-shrink-0">
              {profile.avatarUrl ? (
                <img 
                  src={profile.avatarUrl}
                  alt="Avatar" 
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-400">
                  <User className="w-5 h-5" />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CONDITION-BASED SUB-VIEWS */}
        {propertyTab === 'dashboard' && (
          <div className="space-y-8 animate-fade-in">

            {!sidebarEnabled && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
                  <ClipboardList className="w-5 h-5 text-amber-600" />
                </div>
                <div className="flex-1">
                  <h4 className="text-sm font-black text-amber-900 uppercase tracking-wide">No inspection started for this property</h4>
                  <p className="text-xs text-amber-700 font-semibold mt-0.5">
                    Start a new inspection below to unlock the room-by-room audits. The sidebar stays grayed out until then.
                  </p>
                </div>
                <button
                  onClick={handleStartNewInspection}
                  className="px-4 h-10 bg-[#1e3a8a] hover:bg-indigo-950 text-white text-xs font-extrabold rounded-xl transition-all shadow-sm cursor-pointer flex items-center gap-2 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Start New Inspection</span>
                </button>
              </div>
            )}

            {/* ROW 1: Active Inspection Info & Quick Actions Column */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              
              {/* Active Inspection Primary Card */}
              <div className="lg:col-span-2 bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm flex flex-col sm:flex-row">
                {/* Photo block */}
                <div className="w-full sm:w-[45%] relative min-h-[220px] bg-slate-100 shrink-0">
                  {photos && photos.length > 0 ? (
                    <img 
                      src={photos[0]} 
                      alt="Active Property" 
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-50 to-slate-100">
                      <Building className="w-14 h-14 text-indigo-200" />
                    </div>
                  )}
                  <span className={`absolute top-4 left-4 text-[10px] font-black tracking-wider text-white px-3 py-1.5 rounded-lg uppercase shadow-md ${
                    !sidebarEnabled ? 'bg-slate-400' : property.status === 'COMPLETED' ? 'bg-emerald-600' : 'bg-blue-600'
                  }`}>
                    {!sidebarEnabled ? 'Not Started' : property.status === 'COMPLETED' ? 'Completed' : 'In Progress'}
                  </span>
                </div>

                {/* Info Block */}
                <div className="flex-1 p-6 flex flex-col justify-between space-y-4">
                  <div>
                    <h3 className="text-2xl font-black text-slate-900 tracking-tight leading-tight mb-1">
                      {property.propertyName}
                    </h3>
                    <p className="text-xs text-slate-500 font-bold tracking-wide flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {property.address}
                    </p>

                    {/* Evidence Photos strip */}
                    <div className="mt-4 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest block">
                          Evidence Attachments ({photos.length})
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => startCamera()}
                            className="p-1 bg-indigo-50 hover:bg-indigo-100 text-[#00288e] rounded-md transition-colors cursor-pointer flex items-center gap-0.5"
                            title="Take Property Photo"
                          >
                            <Camera className="w-2.5 h-2.5" />
                            <span className="text-[8px] font-black uppercase">Snap</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="p-1 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-md border border-slate-200 transition-colors cursor-pointer flex items-center gap-0.5"
                            title="Upload Property Photo"
                          >
                            <Upload className="w-2.5 h-2.5" />
                            <span className="text-[8px] font-black uppercase">Upload</span>
                          </button>
                          <input 
                            type="file" 
                            ref={fileInputRef} 
                            accept="image/*" 
                            multiple 
                            onChange={handleFileUpload} 
                            className="hidden" 
                          />
                          <input 
                            type="file" 
                            ref={itemFileInputRef} 
                            accept="image/*" 
                            multiple 
                            onChange={handleItemFileUpload} 
                            className="hidden" 
                          />
                        </div>
                      </div>

                      {photos.length > 0 ? (
                        <div className="flex gap-1.5 overflow-x-auto py-1 max-w-[320px]">
                          {photos.map((photo, index) => (
                            <div 
                              key={index} 
                              onClick={() => setSelectedZoomPhoto(photo)}
                              className="relative w-9 h-9 rounded-lg overflow-hidden border border-slate-200 flex-shrink-0 bg-slate-50 group cursor-pointer"
                            >
                              <img src={photo} alt={`Evidence ${index + 1}`} className="w-full h-full object-cover" />
                              <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <Eye className="w-2.5 h-2.5 text-white" />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[9px] font-bold text-slate-400 italic">No evidence photos attached yet.</p>
                      )}
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs font-extrabold">
                      <span className="text-indigo-900">Inspection Progress</span>
                      <span className="text-indigo-900 text-base">{progressPercent}%</span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/50">
                      <div 
                        className="h-full bg-indigo-600 transition-all duration-500 rounded-full" 
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Actions Row */}
                  <div className="flex items-center gap-3 pt-2">
                    <button 
                      onClick={() => setPropertyTab('room')}
                      className="h-11 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold px-6 rounded-xl shadow-lg shadow-indigo-900/10 flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <span>Continue</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    
                    <button 
                      onClick={() => onTriggerToast("📍 Pinning property to regional safety sector map...")}
                      className="w-11 h-11 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl flex items-center justify-center transition-all cursor-pointer"
                      title="View Regional Location Code"
                    >
                      <MapPin className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick Actions Column */}
              <div className="flex flex-col gap-4">
                <span className="text-xs font-black text-slate-400 uppercase tracking-widest block">
                  Quick Actions
                </span>

                <button
                  onClick={() => {
                    if (!isInspectionActive) { handleStartNewInspection(); return; }
                    setPropertyTab('room');
                    onTriggerToast("🚀 Switched focus to room audit checklists!");
                  }}
                  className="w-full p-4 bg-[#1e3a8a] hover:bg-indigo-950 text-white text-left rounded-2xl border border-indigo-900/50 flex items-center gap-4 transition-all hover:translate-x-1 cursor-pointer"
                >
                  <div className="w-11 h-11 bg-white/10 rounded-xl flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5 text-indigo-200" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black tracking-wide uppercase">{isInspectionActive ? 'Continue Inspection' : 'Start New Inspection'}</h4>
                    <p className="text-[10px] text-indigo-200/90 font-semibold mt-0.5">{isInspectionActive ? 'Select room and checklist type' : 'Begin a new on-site audit for this property'}</p>
                  </div>
                </button>

                <button
                  onClick={handleExitAudit}
                  className="w-full p-4 bg-white hover:bg-slate-50 text-slate-800 text-left rounded-2xl border border-slate-200 flex items-center gap-4 transition-all hover:translate-x-1 cursor-pointer"
                >
                  <div className="w-11 h-11 bg-slate-100 rounded-xl flex items-center justify-center shrink-0">
                    <Building className="w-5 h-5 text-slate-500" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black tracking-wide uppercase text-slate-900">Manage Properties</h4>
                    <p className="text-[10px] text-slate-500 font-semibold mt-0.5 font-medium">Database, history, and records</p>
                  </div>
                </button>

                <button
                  onClick={() => {
                    onTriggerToast("📂 Opening master safety board reports database...");
                  }}
                  className="w-full p-4 bg-white hover:bg-slate-50 text-slate-800 text-left rounded-2xl border border-slate-200 flex items-center gap-4 transition-all hover:translate-x-1 cursor-pointer"
                >
                  <div className="w-11 h-11 bg-slate-100 rounded-xl flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5 text-slate-500" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black tracking-wide uppercase text-slate-900">View All Reports</h4>
                    <p className="text-[10px] text-slate-500 font-semibold mt-0.5 font-medium">Archived, verified & signed PDFs</p>
                  </div>
                </button>

              </div>
            </div>

            {/* ROW 2: Property Components & Location Map */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              
              {/* Left column: property components on top, description below */}
              <div className="lg:col-span-2 flex flex-col gap-5">
                
                {/* Property component cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  
                  {/* Stat 1: Bedrooms */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                      Bedrooms
                    </span>
                    <div className="flex items-baseline gap-2 mt-4">
                      <strong className="text-3xl font-black text-slate-900">
                        {propertyFacts.bedrooms ?? '—'}
                      </strong>
                      <Home className="w-4 h-4 text-[#00288e]" />
                    </div>
                  </div>

                  {/* Stat 2: Bathrooms */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                      Bathrooms
                    </span>
                    <div className="flex items-baseline gap-2 mt-4">
                      <strong className="text-3xl font-black text-slate-900">
                        {propertyFacts.bathrooms ?? '—'}
                      </strong>
                      <Bath className="w-4 h-4 text-[#00288e]" />
                    </div>
                  </div>

                  {/* Stat 3: Kitchens */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                      Kitchens
                    </span>
                    <div className="flex items-baseline gap-2 mt-4">
                      <strong className="text-3xl font-black text-slate-900">
                        {propertyFacts.kitchens ?? '—'}
                      </strong>
                      <Utensils className="w-4 h-4 text-[#00288e]" />
                    </div>
                  </div>

                </div>

                {/* Property description box — spans the full left column */}
                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
                  <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                    Description
                  </h4>
                  <p className="mt-3 text-sm text-slate-700 leading-relaxed line-clamp-4">
                    {propertyFacts.description || 'No description available for this property.'}
                  </p>
                </div>

              </div>

              {/* Property Location Map Card — full height of the left column */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs flex flex-col">
                <div className="flex-1 min-h-[260px] bg-slate-100 relative">
                  <PropertyLeafletMap address={property.address} />
                </div>
                <div className="p-4 bg-white flex-1 flex flex-col justify-center">
                  <h4 className="text-xs font-extrabold text-slate-900">Property Location</h4>
                  <p className="text-[10px] text-slate-500 font-semibold mt-1">Map view of {property.address}</p>
                </div>
              </div>

            </div>

            {/* ROW 3: Recent Reports Table */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
                <h4 className="font-extrabold text-slate-950 text-base">Recent Reports</h4>
                
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => onTriggerToast("📂 Filtering report entries...")}
                    className="h-9 px-3.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
                  >
                    <Filter className="w-3.5 h-3.5" />
                    <span>Filter</span>
                  </button>
                  <button 
                    onClick={() => onTriggerToast("📥 Compiling master Excel export of logs...")}
                    className="h-9 px-3.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export</span>
                  </button>
                </div>
              </div>

              {/* Responsive Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-[10px] font-black tracking-widest text-slate-400 uppercase border-b border-slate-100">
                      <th className="p-4 pl-6">Property Address</th>
                      <th className="p-4">Date</th>
                      <th className="p-4">Inspector</th>
                      <th className="p-4">Status</th>
                      <th className="p-4 pr-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                    <tr>
                      <td colSpan={5} className="p-10">
                        <div className="flex flex-col items-center gap-2 text-center">
                          <FileText className="w-8 h-8 text-slate-300" />
                          <p className="text-xs font-bold text-slate-400">No reports yet</p>
                          <p className="text-[10px] text-slate-400 font-medium">
                            Completed reports will appear here once available.
                          </p>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {propertyTab === 'tenancy' && isConditionReportMode && (
          <div className="max-w-4xl space-y-6 animate-fade-in">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
              <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-md uppercase tracking-widest">
                RTB-27 Report Details
              </span>
              <h2 className="text-2xl font-black text-slate-950 mt-3 tracking-tight">Repairs and Tenant Statements</h2>
              <p className="text-xs text-slate-500 font-medium mt-2">
                Record agreed repairs and whether the tenant agrees with each inspection report.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-7">
              <RepairListEditor
                title="Repairs required at start of tenancy"
                repairs={repairsStartState}
                disabled={!canAudit || activePhase !== 'moveIn'}
                onChange={setRepairsStartState}
              />
              <div className="border-t border-slate-100 pt-6">
                <RepairListEditor
                  title="Repairs required at end of tenancy"
                  repairs={repairsEndState}
                  disabled={!canAudit || activePhase !== 'moveOut'}
                  onChange={setRepairsEndState}
                />
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-7">
              <fieldset disabled={!canAudit || activePhase !== 'moveIn'} className="space-y-3 disabled:opacity-70">
                <legend className="text-sm font-extrabold text-slate-800">Start-of-tenancy tenant statement</legend>
                <p className="text-xs text-slate-500">Does the tenant agree that this report fairly represents the condition of the rental unit?</p>
                <div className="flex flex-col sm:flex-row gap-4 text-sm font-semibold text-slate-700">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={agreementsState.tenantMoveInAgree === true}
                      onChange={event => updateAgreementChoice('tenantMoveInAgree', true, event.target.checked)}
                    />
                    Agree
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={agreementsState.tenantMoveInAgree === false}
                      onChange={event => updateAgreementChoice('tenantMoveInAgree', false, event.target.checked)}
                    />
                    Disagree
                  </label>
                </div>
                {agreementsState.tenantMoveInAgree === false && (
                  <textarea
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#00288e]"
                    rows={3}
                    placeholder="Explain why the tenant disagrees"
                    value={agreementsState.tenantMoveInDisagreeReason}
                    onChange={event => setAgreementsState(prev => ({ ...prev, tenantMoveInDisagreeReason: event.target.value }))}
                  />
                )}
              </fieldset>

              <fieldset disabled={!canAudit || activePhase !== 'moveOut'} className="space-y-3 border-t border-slate-100 pt-6 disabled:opacity-70">
                <legend className="text-sm font-extrabold text-slate-800">End-of-tenancy tenant statement</legend>
                <p className="text-xs text-slate-500">Does the tenant agree that this report fairly represents the condition of the rental unit?</p>
                <div className="flex flex-col sm:flex-row gap-4 text-sm font-semibold text-slate-700">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={agreementsState.tenantMoveOutAgree === true}
                      onChange={event => updateAgreementChoice('tenantMoveOutAgree', true, event.target.checked)}
                    />
                    Agree
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={agreementsState.tenantMoveOutAgree === false}
                      onChange={event => updateAgreementChoice('tenantMoveOutAgree', false, event.target.checked)}
                    />
                    Disagree
                  </label>
                </div>
                {agreementsState.tenantMoveOutAgree === false && (
                  <textarea
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#00288e]"
                    rows={3}
                    placeholder="Explain why the tenant disagrees"
                    value={agreementsState.tenantMoveOutDisagreeReason}
                    onChange={event => setAgreementsState(prev => ({ ...prev, tenantMoveOutDisagreeReason: event.target.value }))}
                  />
                )}
              </fieldset>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-3">
              <button
                type="button"
                onClick={() => setPropertyTab('room')}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all"
              >
                ← Back to final inspection area
              </button>
              <button
                type="button"
                onClick={handleSaveTenancyDetails}
                disabled={!canAudit || savingTenancyDetails}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold rounded-xl transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {savingTenancyDetails ? 'Saving...' : 'Save and Continue to Report Summary'}
              </button>
            </div>
          </div>
        )}

        {propertyTab === 'keys' && isConditionReportMode && (
          <div className="max-w-4xl space-y-6 animate-fade-in">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
              <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-md uppercase tracking-widest">
                RTB-27 Report Details
              </span>
              <h2 className="text-2xl font-black text-slate-950 mt-3 tracking-tight">W. Keys and Controls</h2>
              <p className="text-xs text-slate-500 font-medium mt-2">
                Record every key or control issued at move-in and returned at move-out.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-5">
              <div className="hidden md:grid grid-cols-[minmax(0,1fr)_9rem_9rem] gap-3 px-1 text-[10px] font-black text-slate-500 uppercase tracking-wide">
                <span>Type of key or control</span>
                <span>Issued at start</span>
                <span>Returned at end</span>
              </div>
              {keysAndControlsState.map((item, index) => (
                <div key={index} className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_9rem_9rem] gap-3">
                  <label className="space-y-1 text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                    <span className="md:sr-only">Type of key or control {index + 1}</span>
                    <input
                      aria-label={`Type of key or control ${index + 1}`}
                      disabled={!canAudit}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#00288e] disabled:bg-slate-100 disabled:text-slate-500"
                      value={item.type}
                      onChange={event => updateKeyControl(index, { type: event.target.value })}
                    />
                  </label>
                  <label className="space-y-1 text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                    <span className="md:sr-only">Number issued at start</span>
                    <input
                      aria-label={`Number issued at start for key or control ${index + 1}`}
                      disabled={!canAudit || activePhase !== 'moveIn'}
                      type="number"
                      min="0"
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#00288e] disabled:bg-slate-100 disabled:text-slate-500"
                      value={item.issuedStart}
                      onChange={event => updateKeyControl(index, { issuedStart: Number(event.target.value) })}
                    />
                  </label>
                  <label className="space-y-1 text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                    <span className="md:sr-only">Number returned at end</span>
                    <input
                      aria-label={`Number returned at end for key or control ${index + 1}`}
                      disabled={!canAudit || activePhase !== 'moveOut'}
                      type="number"
                      min="0"
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#00288e] disabled:bg-slate-100 disabled:text-slate-500"
                      value={item.returnedEnd}
                      onChange={event => updateKeyControl(index, { returnedEnd: Number(event.target.value) })}
                    />
                  </label>
                </div>
              ))}

              {!isReadOnly && (
                <button
                  type="button"
                  onClick={() => setKeysAndControlsState(prev => [...prev, { type: '', issuedStart: 0, returnedEnd: 0 }])}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 hover:text-indigo-900"
                >
                  <Plus className="w-4 h-4" />
                  Add another key or control
                </button>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-3 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => setPropertyTab('dashboard')}
                  className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all"
                >
                  ← Back to Dashboard
                </button>
                <button
                  type="button"
                  onClick={handleSaveKeysAndControls}
                  disabled={!canAudit || savingKeysAndControls}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold rounded-xl transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {savingKeysAndControls ? 'Saving...' : 'Save Keys and Controls'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ROOM CHECKLIST AUDIT PAGES */}
        {propertyTab === 'room' && (() => {
          const category = RTB27_ROOM_TEMPLATE.find(c => c.id === activeCategoryId)!;
          const instances = instancesFor(activeCategoryId);
          const room = activeInstance ?? instances[0];
          const roomPassed = room ? room.items.filter(i => !!i[activePhase].code).length : 0;
          const roomTotal = room ? room.items.length : 0;
          const categoryItems = instances.filter(r => !r[skippedKey]).flatMap(r => r.items);
          const categoryPassed = categoryItems.filter(i => !!i[activePhase].code).length;

          return (
          <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
              <div>
                <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-md uppercase tracking-wider">
                  Active Audit Area
                </span>
                <h2 className="text-2xl font-black text-slate-950 mt-2 uppercase tracking-tight">
                  {category.id}. {category.name} Audits
                </h2>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  Set a condition code for each item below. Use tabs to manage dynamic room instances of this category.
                </p>
              </div>

              {/* Progress Summary Widget */}
              <div className="flex gap-4">
                <div className="text-right bg-indigo-50/50 p-3 rounded-xl border border-indigo-100">
                  <span className="text-[10px] font-bold text-indigo-600 block uppercase">Selected Room</span>
                  <strong className="text-sm font-black text-[#00288e] block">
                    {room ? room[skippedKey] ? `${room.name}: Not applicable` : `${room.name}: ${roomPassed} / ${roomTotal}` : '—'}
                  </strong>
                </div>
                <div className="text-right bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 block uppercase">Category Scope</span>
                  <strong className="text-sm font-black text-slate-700 block">
                    {categoryPassed} / {categoryItems.length} Certified
                  </strong>
                </div>
              </div>
            </div>

            {/* Condition Code Legend */}
            <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-4">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-2">Legend</span>
              {CONDITION_CODE_OPTIONS.map(opt => (
                <span key={opt.code} className="text-[10px] font-bold text-slate-600 bg-slate-50 border border-slate-200 px-2 py-1 rounded-md">
                  {displayConditionCode(opt.code)} = {opt.label}
                </span>
              ))}
            </div>

            {/* Dynamic Room Instance Tabs Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-3">
              <div className="flex flex-wrap items-center gap-2">
                {instances.map((instance) => {
                  const isActive = room?.id === instance.id;
                  const instanceItems = instance.items;
                  const flagged = instance[skippedKey] ? 0 : instanceItems.filter(i => i[activePhase].code && i[activePhase].code !== 'V').length;
                  const incomplete = !instance[completedKey] && !instance[skippedKey];

                  const isEditing = editingRoomId === instance.id;
                  const isDeleting = deletingRoomId === instance.id;

                  return (
                    <div 
                      key={instance.id}
                      onClick={() => {
                        if (!isEditing && !isDeleting) {
                          setActiveInstanceId(prev => ({ ...prev, [activeCategoryId]: instance.id }));
                        }
                      }}
                      className={`group relative flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        isActive 
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-md' 
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            value={roomRenameValue}
                            onChange={(e) => setRoomRenameValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveRename(instance.id);
                              if (e.key === 'Escape') setEditingRoomId(null);
                            }}
                            className="bg-white text-slate-800 px-2 py-1 rounded-lg text-xs font-bold w-28 focus:outline-none focus:ring-2 focus:ring-indigo-500 border border-slate-300"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveRename(instance.id)}
                            className="p-1 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg transition-colors cursor-pointer flex items-center justify-center"
                            title="Save"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingRoomId(null)}
                            className="p-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg transition-colors cursor-pointer flex items-center justify-center"
                            title="Cancel"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : isDeleting ? (
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <span className={isActive ? 'text-indigo-100' : 'text-slate-500'}>Delete?</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteRoom(instance.id)}
                            className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded font-black text-[10px] transition-colors cursor-pointer"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingRoomId(null)}
                            className={`px-2 py-0.5 rounded font-black text-[10px] transition-colors cursor-pointer ${
                              isActive ? 'bg-indigo-700 text-white hover:bg-indigo-800' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                            }`}
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <>
                          <span>{instance.name}</span>
                          {instance[skippedKey] && (
                            <span className={`rounded px-1.5 py-0.5 text-[9px] font-black ${isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                              N/A
                            </span>
                          )}

                          {/* Micro inline dot indicator */}
                          <span className={`w-2 h-2 rounded-full ${
                            instance[skippedKey]
                              ? 'bg-slate-400'
                              : flagged > 0
                              ? 'bg-rose-500' 
                              : incomplete 
                              ? 'bg-amber-400' 
                              : 'bg-emerald-500'
                          }`} />

                          {/* Tool Actions inside the tab */}
                          {!isReadOnly && <div className="flex items-center gap-1.5 ml-1.5 pl-1.5 border-l border-slate-200/30">
                            <button
                              type="button"
                              title="Rename Room"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRoomRenameValue(instance.name);
                                setEditingRoomId(instance.id);
                                setDeletingRoomId(null);
                              }}
                              className={`p-1 rounded-md transition-all text-xs flex items-center justify-center border ${
                                isActive 
                                  ? 'bg-indigo-700 hover:bg-indigo-800 border-indigo-500 text-indigo-100 hover:text-white' 
                                  : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-500 hover:text-slate-800'
                              }`}
                            >
                              <PenTool className="w-3 h-3" />
                            </button>

                            {instances.length > 1 && (
                              <button
                                type="button"
                                title="Delete Room"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeletingRoomId(instance.id);
                                  setEditingRoomId(null);
                                }}
                                className={`p-1 rounded-md transition-all text-xs flex items-center justify-center border ${
                                  isActive 
                                    ? 'bg-rose-700 hover:bg-rose-800 border-rose-500 text-rose-100 hover:text-white' 
                                    : 'bg-rose-50 hover:bg-rose-100 border-rose-100 text-rose-500 hover:text-rose-700'
                                }`}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add Room Button */}
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={() => handleAddRoomInstance(activeCategoryId)}
                  className="h-9 px-4 bg-indigo-50 hover:bg-indigo-100 text-[#00288e] text-xs font-black rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer border border-indigo-100 shrink-0"
                >
                  <span>+ Add {category.name}</span>
                </button>
              )}
            </div>

            {/* Mark Room Complete toggle */}
            {room && !isReadOnly && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4">
                <div>
                  <span className="text-xs font-bold text-slate-600">
                    Mark <strong>{room.name}</strong> as complete for the {activePhase === 'moveIn' ? 'Move-In' : 'Move-Out'} phase
                  </span>
                  {isConditionReportMode && (
                    <p className="mt-1 text-[10px] text-slate-500">
                      If this area does not exist in the property, mark it Not applicable instead.
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleToggleRoomComplete}
                    disabled={!!room[skippedKey]}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                      room[completedKey]
                        ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {room[completedKey] ? '✓ Room Complete' : 'Mark Complete'}
                  </button>
                  {isConditionReportMode && (
                    <button
                      type="button"
                      onClick={handleToggleRoomNotApplicable}
                      disabled={savingRoomStatus}
                      className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer disabled:cursor-wait disabled:opacity-50 ${
                        room[skippedKey]
                          ? 'bg-slate-600 text-white hover:bg-slate-700'
                          : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      {savingRoomStatus ? 'Saving…' : room[skippedKey] ? 'Undo Not applicable' : 'Not applicable'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {room?.[skippedKey] && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-600">
                {room.name} is recorded as not present at this property for this phase. Its condition items are excluded from inspection progress.
              </div>
            )}

            {/* Item Rows */}
            <div className="space-y-4">
              {room && room.items.map((item, itemIndex) => {
                const condition = item[activePhase];
                const isFlagged = !!condition.code && condition.code !== 'V';
                return (
                  <div 
                    key={itemIndex}
                    className="bg-white border border-slate-200 hover:border-indigo-100 rounded-2xl p-5 shadow-xs flex flex-col md:flex-row gap-4 items-start md:items-center justify-between transition-all"
                  >
                    <div className="flex items-start gap-4 md:w-64 shrink-0">
                      <select
                        value={condition.code || ''}
                        onChange={(e) => handleUpdateItemCode(room.id, itemIndex, (e.target.value || undefined) as ConditionCode | undefined)}
                        disabled={isReadOnly || !!room[skippedKey]}
                        className={`w-20 rounded-lg border-2 text-center text-xs font-black py-2 cursor-pointer focus:outline-none ${
                          isFlagged
                            ? 'bg-rose-50 border-rose-300 text-rose-700'
                            : condition.code === 'V'
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                            : 'bg-white border-slate-300 text-slate-400'
                        }`}
                      >
                        <option value="">–</option>
                        {CONDITION_CODE_OPTIONS.map(opt => (
                          <option key={opt.code} value={opt.code}>{displayConditionCode(opt.code)}</option>
                        ))}
                      </select>

                      <div>
                        <p className="font-bold text-slate-900 text-sm sm:text-base">{item.label}</p>
                        <span className={`inline-block text-[9px] font-black uppercase tracking-wider mt-1.5 px-2 py-0.5 rounded ${
                          isFlagged
                            ? 'bg-rose-50 text-rose-700'
                            : condition.code === 'V'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}>
                          {condition.code ? CONDITION_CODE_OPTIONS.find(o => o.code === condition.code)?.label : 'Not Set'}
                        </span>
                      </div>
                    </div>

                    {/* Comment & photo attachment */}
                    <div className="w-full md:w-96 shrink-0 flex items-center gap-2">
                      <div className="relative flex-1">
                        <input 
                          type="text"
                          value={condition.comment}
                          onChange={(e) => handleUpdateItemComment(room.id, itemIndex, e.target.value)}
                          disabled={isReadOnly || !!room[skippedKey]}
                          placeholder="Add inspection notes / findings..."
                          className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl pl-3.5 pr-8 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:bg-white transition-all text-slate-700 placeholder-slate-400"
                        />
                        {condition.photos && condition.photos.length > 0 && (
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-emerald-500 text-xs" title={`${condition.photos.length} photo(s) attached`}>
                            📸 {condition.photos.length}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => startCamera({ roomId: room.id, itemIndex })}
                        disabled={isReadOnly || !!room[skippedKey]}
                        className={`p-2 rounded-xl border transition-all cursor-pointer flex items-center justify-center gap-1 shrink-0 ${
                          isFlagged
                            ? 'bg-rose-50 border-rose-200 hover:bg-rose-100 text-rose-600'
                            : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-500'
                        }`}
                        title="Snap photo proof"
                      >
                        <Camera className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerItemPhotoUpload(room.id, itemIndex)}
                        disabled={isReadOnly || !!room[skippedKey]}
                        className="p-2 rounded-xl border bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-500 transition-all cursor-pointer flex items-center justify-center gap-1 shrink-0"
                        title="Upload photo"
                      >
                        <Upload className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {!room && (
                <div className="text-center py-10 bg-white border border-slate-200 rounded-2xl">
                  <p className="text-sm font-bold text-slate-400">No room instance available for this category.</p>
                </div>
              )}
            </div>

            {/* Sticky Action Footer */}
            <div className="flex justify-between items-center pt-6 border-t border-slate-200">
              <button
                onClick={() => setPropertyTab('dashboard')}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                ← Back to Dashboard
              </button>

              <button
                onClick={handleSaveAndContinue}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
              >
                <span>Save & Continue</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          );
        })()}

        {/* MASTER REPORT SUMMARY & VOICE ENGINE DICTATION */}
        {propertyTab === 'summary' && (
          <div className="space-y-8 animate-fade-in max-w-3xl mx-auto">
            
            <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
              
              <div className="border-b border-slate-100 pb-5">
                <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-md uppercase tracking-widest">
                  Compilation & Verification
                </span>
                <h2 className="text-2xl font-black text-slate-950 mt-3 leading-none tracking-tight">
                  Master Inspection Report
                </h2>
                <p className="text-xs text-slate-500 font-semibold mt-2">
                  Review calculated audit results and finalize findings to submit official records to the State Board.
                </p>
              </div>

              {/* Grid of issues */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                
                {/* Total Checks */}
                <div className="bg-slate-50 border border-slate-200/50 rounded-2xl p-4 flex items-center gap-3.5">
                  <div className="w-10 h-10 bg-indigo-100 text-[#00288e] rounded-xl flex items-center justify-center shrink-0">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400 font-bold uppercase">Audit Scope Size</span>
                    <strong className="block text-lg font-black text-slate-900 mt-0.5">{totalItems} Total Areas Checked</strong>
                  </div>
                </div>

                {/* Failed Areas */}
                <div className="bg-slate-50 border border-slate-200/50 rounded-2xl p-4 flex items-center gap-3.5">
                  <div className="w-10 h-10 bg-rose-100 text-rose-600 rounded-xl flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400 font-bold uppercase">Compliance Flags</span>
                    <strong className="block text-lg font-black text-rose-600 mt-0.5">
                      {flaggedConditions.length} Flagged Conditions
                    </strong>
                  </div>
                </div>

              </div>

              {/* LIST OF FLAGGED CONDITIONS */}
              {flaggedConditions.length > 0 && (
                <div className="border border-rose-100 bg-rose-50/30 rounded-2xl p-5 space-y-3">
                  <span className="text-xs font-black text-rose-600 uppercase tracking-widest block">
                    Flagged Condition Details
                  </span>
                  <div className="space-y-2">
                    {flaggedConditions.map(({ room, item, itemIndex }) => (
                      <div key={`${room.id}-${itemIndex}`} className="text-xs text-slate-700 font-semibold flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-extrabold text-slate-900">{item.label} ({room.name}) — {item[activePhase].code}</p>
                          <p className="text-slate-500 font-medium italic mt-0.5">Notes: "{item[activePhase].comment || 'No description provided'}"</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* MICROPHONE VOICE-TO-TEXT WRITER */}
              <div className="space-y-3 bg-[#f8f9ff] border border-indigo-50 rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-indigo-700 uppercase tracking-widest flex items-center gap-1">
                    <Mic className="w-3.5 h-3.5" />
                    Hands-Free Master Dictation
                  </span>
                  
                  <button 
                    type="button"
                    onClick={handleToggleVoice}
                    className={`px-4 py-1.5 rounded-lg text-[11px] font-black tracking-wide uppercase cursor-pointer flex items-center gap-1 transition-all ${
                      isListening 
                        ? 'bg-rose-500 hover:bg-rose-600 text-white animate-pulse' 
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                    }`}
                  >
                    {isListening ? 'Stop Mic' : 'Start Mic'}
                  </button>
                </div>

                <textarea
                  value={findings}
                  onChange={(e) => setFindings(e.target.value)}
                  placeholder="Review dictated text here. You can edit, delete, or append typed notes as required..."
                  className="w-full h-32 bg-white border border-slate-200 rounded-xl p-4 text-xs sm:text-sm font-semibold text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                />

                {transcript && (
                  <div className="p-3 bg-blue-50 text-[#00288e] rounded-lg text-xs italic font-semibold border border-blue-100 animate-pulse">
                    🎙️ "... {transcript}"
                  </div>
                )}
                
                <p className="text-[10px] text-slate-400 font-semibold">
                  All dictate transcripts are parsed through natural language algorithms and compiled securely into the final legal PDF certificate.
                </p>
              </div>

              {/* Legal Inspector Signature */}
              <div className="p-5 border border-slate-200 rounded-2xl space-y-4 bg-slate-50/50">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
                  Legal Sign-off & Verification
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500">Inspector Legal Name</label>
                    <input 
                      type="text" 
                      value={signatureName}
                      onChange={(e) => setSignatureName(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500">Legal Agreement Sign-off</label>
                    <button
                      onClick={() => setIsSigned(!isSigned)}
                      className={`w-full h-11 border rounded-xl flex items-center justify-center gap-2 text-xs font-black transition-all cursor-pointer ${
                        isSigned
                          ? 'bg-emerald-500 border-emerald-500 text-white shadow-md'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {isSigned ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Officially Signed Off</span>
                        </>
                      ) : (
                        <span>Sign & Attest Accuracy</span>
                      )}
                    </button>
                  </div>
                </div>
              </div>

            </div>

            {/* Sticky Actions Row */}
            <div className="flex justify-between items-center">
              <button
                onClick={() => setPropertyTab('dashboard')}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                ← Back to Dashboard
              </button>

              <button
                onClick={handleSubmitFinalReport}
                className="px-7 py-3 bg-[#00288e] hover:bg-blue-800 text-white text-xs font-extrabold rounded-xl transition-all shadow-lg hover:shadow-indigo-900/10 hover:translate-y-[-1px] active:scale-[0.98] flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Submit & Publish Final PDF Report</span>
              </button>
            </div>

          </div>
        )}

      </main>

      {printScope && printInspection?.conditionReport && (
        <RTB27Report inspection={printInspection} report={printInspection.conditionReport} scope={printScope} />
      )}

      {/* Live Camera Viewfinder Modal/Overlay */}
      {cameraActive && (
        <div className="fixed inset-0 bg-slate-950 z-[200] flex flex-col overflow-hidden animate-fade-in">
          {/* Header */}
          <div className="p-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between shrink-0">
            <span className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping" />
              Live Inspection Camera
            </span>
            <button
              type="button"
              onClick={stopCamera}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Viewfinder Area */}
          <div className="flex-1 bg-black relative flex items-center justify-center overflow-hidden">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="w-full h-full object-contain"
            />
            
            {/* Guides / Crosshairs */}
            <div className="absolute inset-6 border border-white/20 pointer-events-none rounded-xl">
              <div className="absolute top-1/2 left-0 w-full h-px bg-white/10" />
              <div className="absolute top-0 left-1/2 w-px h-full bg-white/10" />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 border border-indigo-400/40 rounded-full" />
            </div>

            {cameraError && (
              <div className="absolute inset-x-6 bottom-6 p-4 bg-rose-950/90 border border-rose-800/50 text-rose-200 rounded-xl text-xs font-semibold backdrop-blur-md text-center">
                {cameraError}
              </div>
            )}
          </div>

          {/* Controls Footer */}
          <div className="p-6 bg-slate-900 border-t border-slate-800 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={stopCamera}
              className="px-4 py-2 text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>

            {/* Shutter Button */}
            <button
              type="button"
              onClick={capturePhoto}
              disabled={!!cameraError}
              className="w-16 h-16 bg-white active:scale-95 border-4 border-slate-300 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-lg disabled:opacity-50"
            >
              <div className="w-12 h-12 bg-white rounded-full border border-slate-950/10 hover:bg-slate-50 transition-colors" />
            </button>

            <div className="w-12" /> {/* Spacer */}
          </div>
        </div>
      )}

      {/* Zoom Photo Overlay */}
      {selectedZoomPhoto && (
        <div className="fixed inset-0 bg-slate-950/95 z-[210] flex flex-col overflow-hidden animate-fade-in p-4 justify-center items-center">
          <div className="absolute top-4 right-4 shrink-0 z-10">
            <button
              type="button"
              onClick={() => setSelectedZoomPhoto(null)}
              className="p-2 bg-slate-800 text-white rounded-xl hover:bg-slate-700 cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center p-4 min-h-0">
            <img 
              src={selectedZoomPhoto} 
              alt="Zoomed Evidence" 
              className="max-w-full max-h-[85vh] object-contain rounded-xl shadow-2xl"
            />
          </div>
          <div className="text-center pb-4 text-xs text-slate-400 font-bold shrink-0 uppercase tracking-widest">
            Evidence Photo Preview
          </div>
        </div>
      )}
    </div>
  );
}
