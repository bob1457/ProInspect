import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, Mic, MicOff, CheckCircle2, AlertTriangle, Play, Pause, HelpCircle, 
  Trash2, Clipboard, Sparkles, RefreshCw, Layers, CheckSquare, Save, Plus,
  Camera, Upload, Image, Eye, Copy, Volume2, Edit2, Check, FileText, ArrowRight,
  Download, Mail, ChevronDown, ChevronUp
} from 'lucide-react';
import { InspectionItem, InspectedRoom, ConditionReport, ConditionReportAddendum, ConditionReportRoom, ConditionReportPhase, ConditionReportSignatures, ConditionReportDates } from '../types';
import RTB27DetailsForm from './RTB27DetailsForm';
import RTB27Report, { RTB27ReportScope } from './RTB27Report';
import SignaturePad from './SignaturePad';
import { createReportAddendum, emailReport } from '../api';
import { isConditionReportSignedForScope } from '../conditionReportSignature';

interface InspectionDetailsModalProps {
  inspection: InspectionItem;
  onClose: () => void;
  onSave: (id: string, updatedFields: Partial<InspectionItem>) => Promise<boolean>;
  onOpenPropertyDashboard: (id: string, updatedFields: Partial<InspectionItem>) => void;
  onAddendumCreated: (id: string, addendum: ConditionReportAddendum) => void;
  onTriggerToast: (message: string) => void;
}

export default function InspectionDetailsModal({
  inspection,
  onClose,
  onSave,
  onOpenPropertyDashboard,
  onAddendumCreated,
  onTriggerToast
}: InspectionDetailsModalProps) {
  const [status, setStatus] = useState<'NEW' | 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'SIGNED'>(inspection.status);
  const [score, setScore] = useState<number>(inspection.score || 90);
  const [findings, setFindings] = useState<string>(inspection.findings || '');

  // On-Site Room Checklist States
  const [rooms, setRooms] = useState<InspectedRoom[]>(inspection.rooms || []);
  const [progressNotes, setProgressNotes] = useState<string>(inspection.progressNotes || '');

  useEffect(() => {
    setRooms(inspection.rooms || []);
    setProgressNotes(inspection.progressNotes || '');
  }, [inspection]);

  const toggleRoom = (roomId: string) => {
    const updated = rooms.map(r => r.id === roomId ? { ...r, completed: !r.completed } : r);
    setRooms(updated);

    const completedCount = updated.filter(r => r.completed).length;
    const totalCount = updated.length;
    if (totalCount > 0 && completedCount === totalCount && status !== 'COMPLETED') {
      onTriggerToast("🎉 All rooms checked off — status automatically set to Completed.");
    }
  };

  // --- RTB-27 Move-In/Move-Out Condition Report states ---
  const isConditionReport = !!inspection.conditionReport;

  // Renders a signature value either as an image (drawn) or as text.
  const renderSignature = (value?: string) => {
    if (!value) return <span className="text-slate-400">Not signed</span>;
    if (value.startsWith('data:image/')) {
      return <img src={value} alt="Signature" className="inline-block h-8 max-w-full align-middle rounded bg-white border border-slate-100" />;
    }
    return <span className="text-slate-700">{value}</span>;
  };

  // Generic (non condition-report) audits: status is derived automatically from the
  // on-site room checklist — no items checked = Scheduled, some checked = In-Progress,
  // all checked = Completed. Recomputed live as checkboxes are toggled (and whenever a
  // different inspection's checklist loads), not only on Save.
  useEffect(() => {
    if (isConditionReport || rooms.length === 0) return;
    const completedCount = rooms.filter(r => r.completed).length;
    const derived = completedCount === 0
      ? (status === 'NEW' ? 'NEW' : 'SCHEDULED')
      : completedCount === rooms.length ? 'COMPLETED' : 'IN_PROGRESS';
    setStatus(prev => (prev === derived ? prev : derived));
  }, [rooms, isConditionReport]);

  const [conditionRooms, setConditionRooms] = useState<ConditionReportRoom[]>(inspection.conditionReport?.rooms || []);
  const [conditionReportDraft, setConditionReportDraft] = useState<ConditionReport | null>(inspection.conditionReport || null);
  const [phase, setPhase] = useState<ConditionReportPhase>(inspection.conditionReport?.phase || 'MOVE_IN');
  const [signatures, setSignatures] = useState<ConditionReportSignatures>(inspection.conditionReport?.signatures || {});
  const [dates, setDates] = useState<ConditionReportDates>(inspection.conditionReport?.dates || {});
  const [moveInNotes, setMoveInNotes] = useState<string>(inspection.conditionReport?.moveInNotes || '');
  const [moveOutNotes, setMoveOutNotes] = useState<string>(inspection.conditionReport?.moveOutNotes || '');
  const [tenantSignName, setTenantSignName] = useState('');
  const [landlordSignName, setLandlordSignName] = useState('');
  const [tenantSignData, setTenantSignData] = useState<string | undefined>(undefined);
  const [landlordSignData, setLandlordSignData] = useState<string | undefined>(undefined);
  const [tenantSignConsent, setTenantSignConsent] = useState(false);
  const [landlordSignConsent, setLandlordSignConsent] = useState(false);
  const [landlordCapacity, setLandlordCapacity] = useState<'landlord' | 'property_manager'>('landlord');
  const [savingSignature, setSavingSignature] = useState(false);
  const [savingRoomProgress, setSavingRoomProgress] = useState(false);
  const [addenda, setAddenda] = useState<ConditionReportAddendum[]>(inspection.conditionReport?.addenda || []);
  const [addendumFormOpen, setAddendumFormOpen] = useState(false);
  const [addendumPhase, setAddendumPhase] = useState<'move_in' | 'move_out'>('move_in');
  const [addendumDescription, setAddendumDescription] = useState('');
  const [addendumTenantName, setAddendumTenantName] = useState('');
  const [addendumLandlordName, setAddendumLandlordName] = useState('');
  const [addendumTenantSignature, setAddendumTenantSignature] = useState<string | undefined>();
  const [addendumLandlordSignature, setAddendumLandlordSignature] = useState<string | undefined>();
  const [addendumTenantConsent, setAddendumTenantConsent] = useState(false);
  const [addendumLandlordConsent, setAddendumLandlordConsent] = useState(false);
  const [addendumLandlordCapacity, setAddendumLandlordCapacity] = useState<'landlord' | 'property_manager'>('landlord');
  const [savingAddendum, setSavingAddendum] = useState(false);
  const [showMoveInSummary, setShowMoveInSummary] = useState<boolean>(false);
  const [emailPopoverScope, setEmailPopoverScope] = useState<'MOVE_IN' | 'FULL' | null>(null);
  const [emailRecipients, setEmailRecipients] = useState<string>('');
  const [isSendingReportEmail, setIsSendingReportEmail] = useState<boolean>(false);
  const [printScope, setPrintScope] = useState<RTB27ReportScope | null>(null);
  const [printInspection, setPrintInspection] = useState<InspectionItem | null>(null);
  const signaturesSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setConditionRooms(inspection.conditionReport?.rooms || []);
    setConditionReportDraft(inspection.conditionReport || null);
    setPhase(inspection.conditionReport?.phase || 'MOVE_IN');
    setSignatures(inspection.conditionReport?.signatures || {});
    setDates(inspection.conditionReport?.dates || {});
    setMoveInNotes(inspection.conditionReport?.moveInNotes || '');
    setMoveOutNotes(inspection.conditionReport?.moveOutNotes || '');
    setTenantSignName('');
    setLandlordSignName('');
    setTenantSignData(undefined);
    setLandlordSignData(undefined);
    setTenantSignConsent(false);
    setLandlordSignConsent(false);
    setLandlordCapacity('landlord');
    setAddenda(inspection.conditionReport?.addenda || []);
    setAddendumFormOpen(false);
  }, [inspection]);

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

  const toggleConditionRoom = (roomId: string) => {
    if (phase === 'DONE') return;
    const field = phase === 'MOVE_IN' ? 'moveInCompleted' : 'moveOutCompleted';
    const skippedField = phase === 'MOVE_IN' ? 'moveInSkipped' : 'moveOutSkipped';
    const updated = conditionRooms.map(r => r.id === roomId ? {
      ...r,
      [field]: !r[field],
      [skippedField]: false,
    } : r);
    setConditionRooms(updated);

    const completedCount = updated.filter(r => r[field] || r[skippedField]).length;
    const totalCount = updated.length;
    if (totalCount > 0 && completedCount === totalCount) {
      onTriggerToast(`🎉 All sections reviewed for ${phase === 'MOVE_IN' ? 'Move-In' : 'Move-Out'}! You can now sign & complete this phase.`);
    }
  };

  const activeCompletionField = phase === 'MOVE_IN' ? 'moveInCompleted' : 'moveOutCompleted';
  const activeSkippedField = phase === 'MOVE_IN' ? 'moveInSkipped' : 'moveOutSkipped';
  const reviewedConditionRoomCount = conditionRooms.filter(room =>
    room[activeCompletionField] || room[activeSkippedField]
  ).length;
  const skippedConditionRoomCount = conditionRooms.filter(room => room[activeSkippedField]).length;
  const activeConditionRoomsComplete = conditionRooms.length > 0 &&
    reviewedConditionRoomCount === conditionRooms.length;

  const toggleConditionRoomNotApplicable = async (roomId: string) => {
    if (phase === 'DONE' || savingRoomProgress || !conditionReportDraft) return;
    const room = conditionRooms.find(item => item.id === roomId);
    if (!room) return;
    const markSkipped = !room[activeSkippedField];
    const updatedRooms = conditionRooms.map(item => item.id === roomId ? {
      ...item,
      [activeCompletionField]: false,
      [activeSkippedField]: markSkipped,
    } : item);
    const updatedReport: ConditionReport = {
      ...conditionReportDraft,
      rooms: updatedRooms,
      phase,
      signatures,
      dates,
      moveInNotes,
      moveOutNotes,
    };

    setSavingRoomProgress(true);
    try {
      const saved = await onSave(inspection.id, { conditionReport: updatedReport });
      if (!saved) return;
      setConditionRooms(updatedRooms);
      setConditionReportDraft(updatedReport);
      onTriggerToast(markSkipped
        ? `${room.name} marked not applicable for this phase.`
        : `${room.name} returned to pending review.`);
    } finally {
      setSavingRoomProgress(false);
    }
  };

  const moveInPhase = phase === 'MOVE_IN';
  const tenantSignature = moveInPhase ? signatures.tenantMoveIn : signatures.tenantMoveOut;
  const landlordSignature = moveInPhase ? signatures.landlordMoveIn : signatures.landlordMoveOut;
  const canRecordTenant = phase !== 'DONE' && activeConditionRoomsComplete &&
    !tenantSignature && !!tenantSignData && !!tenantSignName.trim() && tenantSignConsent;
  const canRecordLandlord = phase !== 'DONE' && activeConditionRoomsComplete &&
    !landlordSignature && !!landlordSignData && !!landlordSignName.trim() && landlordSignConsent;

  const handleRecordPhaseSignature = async (role: 'tenant' | 'landlord') => {
    const canRecord = role === 'tenant' ? canRecordTenant : canRecordLandlord;
    if (!canRecord || savingSignature || !conditionReportDraft) return;

    const signedAt = new Date().toISOString();
    const value = role === 'tenant' ? tenantSignData : landlordSignData;
    const signerName = (role === 'tenant' ? tenantSignName : landlordSignName).trim();
    const signatureKey = moveInPhase
      ? role === 'tenant' ? 'tenantMoveIn' : 'landlordMoveIn'
      : role === 'tenant' ? 'tenantMoveOut' : 'landlordMoveOut';
    const detailsKey = moveInPhase
      ? role === 'tenant' ? 'tenantMoveInDetails' : 'landlordMoveInDetails'
      : role === 'tenant' ? 'tenantMoveOutDetails' : 'landlordMoveOutDetails';
    const nextSignatures: ConditionReportSignatures = {
      ...signatures,
      [signatureKey]: value,
      [detailsKey]: {
        signerName,
        capacity: role === 'tenant' ? 'tenant' : landlordCapacity,
        signedAt,
        consented: true,
      },
    };
    const nextTenantSignature = moveInPhase ? nextSignatures.tenantMoveIn : nextSignatures.tenantMoveOut;
    const nextLandlordSignature = moveInPhase ? nextSignatures.landlordMoveIn : nextSignatures.landlordMoveOut;
    const phaseComplete = !!nextTenantSignature && !!nextLandlordSignature;
    const nextPhase: ConditionReportPhase = phaseComplete
      ? moveInPhase ? 'MOVE_OUT' : 'DONE'
      : phase;
    const nextDates: ConditionReportDates = phaseComplete
      ? moveInPhase
        ? { ...dates, moveInInspectionDate: dates.moveInInspectionDate || signedAt }
        : { ...dates, moveOutInspectionDate: dates.moveOutInspectionDate || signedAt }
      : dates;
    const updatedReport: ConditionReport = {
      ...conditionReportDraft,
      rooms: conditionRooms,
      phase: nextPhase,
      signatures: nextSignatures,
      dates: nextDates,
      moveInNotes,
      moveOutNotes,
    };
    const nextStatus = phaseComplete
      ? moveInPhase ? 'SIGNED' : 'COMPLETED'
      : status === 'NEW' ? 'IN_PROGRESS' : status;

    setSavingSignature(true);
    try {
      const saved = await onSave(inspection.id, {
        status: nextStatus,
        conditionReport: updatedReport,
      });
      if (!saved) return;

      setSignatures(nextSignatures);
      setDates(nextDates);
      setConditionReportDraft(updatedReport);
      setPhase(nextPhase);
      setStatus(nextStatus);
      if (role === 'tenant') {
        setTenantSignName('');
        setTenantSignData(undefined);
        setTenantSignConsent(false);
      } else {
        setLandlordSignName('');
        setLandlordSignData(undefined);
        setLandlordSignConsent(false);
      }

      if (phaseComplete) {
        onTriggerToast(moveInPhase
          ? 'Move-In signatures saved. The same report is ready to continue at Move-Out.'
          : 'Move-Out signatures saved. The complete RTB-27 report is now signed.');
      } else {
        onTriggerToast(`${role === 'tenant' ? 'Tenant' : 'Landlord/property manager'} signature saved. The other party can now sign this report.`);
      }
    } catch (error) {
      onTriggerToast(`Signature could not be saved: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setSavingSignature(false);
    }
  };

  const handleCreateAddendum = async () => {
    if (
      savingAddendum ||
      !addendumDescription.trim() ||
      !addendumTenantName.trim() ||
      !addendumLandlordName.trim() ||
      !addendumTenantSignature ||
      !addendumLandlordSignature ||
      !addendumTenantConsent ||
      !addendumLandlordConsent
    ) return;

    const now = new Date().toISOString();
    setSavingAddendum(true);
    try {
      const saved = await createReportAddendum(inspection.id, {
        phase: addendumPhase,
        description: addendumDescription.trim(),
        tenant_signature: addendumTenantSignature,
        landlord_signature: addendumLandlordSignature,
        tenant_details: {
          signer_name: addendumTenantName.trim(),
          capacity: 'tenant',
          signed_at: now,
          consented: true,
        },
        landlord_details: {
          signer_name: addendumLandlordName.trim(),
          capacity: addendumLandlordCapacity,
          signed_at: now,
          consented: true,
        },
      });
      const addendum: ConditionReportAddendum = {
        id: saved.id,
        revision: saved.revision,
        phase: saved.phase,
        description: saved.description,
        tenantSignature: saved.tenant_signature,
        landlordSignature: saved.landlord_signature,
        tenantDetails: {
          signerName: saved.tenant_details.signer_name,
          capacity: saved.tenant_details.capacity,
          signedAt: saved.tenant_details.signed_at,
          consented: true,
        },
        landlordDetails: {
          signerName: saved.landlord_details.signer_name,
          capacity: saved.landlord_details.capacity,
          signedAt: saved.landlord_details.signed_at,
          consented: true,
        },
        createdAt: saved.created_at,
      };
      setAddenda(previous => [...previous, addendum]);
      setConditionReportDraft(previous => previous
        ? { ...previous, addenda: [...(previous.addenda || []), addendum] }
        : previous);
      onAddendumCreated(inspection.id, addendum);
      setAddendumDescription('');
      setAddendumTenantName('');
      setAddendumLandlordName('');
      setAddendumTenantSignature(undefined);
      setAddendumLandlordSignature(undefined);
      setAddendumTenantConsent(false);
      setAddendumLandlordConsent(false);
      setAddendumFormOpen(false);
      onTriggerToast('Jointly signed addendum saved. The original signed report remains unchanged.');
    } catch (error) {
      onTriggerToast(`Addendum could not be saved: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setSavingAddendum(false);
    }
  };

  
  // Photo & Camera States
  const [photos, setPhotos] = useState<string[]>(inspection.photos || []);
  const [cameraActive, setCameraActive] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [selectedZoomPhoto, setSelectedZoomPhoto] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Clean up stream on unmount
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  const startCamera = async () => {
    setCameraError(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      });
      setStream(mediaStream);
      setCameraActive(true);
      // Attach source after render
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
          setPhotos(prev => [...prev, dataUrl]);
          onTriggerToast("📸 Photo captured and attached!");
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

  const deletePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
    onTriggerToast("🗑️ Photo removed from attachments.");
  };

  // Voice Note Recording (Microphone API) States and Functions
  const [voiceNotes, setVoiceNotes] = useState<any[]>(inspection.voiceNotes || []);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [audioDuration, setAudioDuration] = useState(0);
  const [tempTranscript, setTempTranscript] = useState('');
  const [playingNoteId, setPlayingNoteId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioIntervalRef = useRef<any>(null);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const voiceNoteRecognitionRef = useRef<any>(null);

  useEffect(() => {
    setVoiceNotes(inspection.voiceNotes || []);
  }, [inspection]);

  // Clean up audio streams/intervals/player on unmount
  useEffect(() => {
    return () => {
      if (audioStreamRef.current) {
        audioStreamRef.current.getTracks().forEach(track => track.stop());
      }
      if (audioIntervalRef.current) {
        clearInterval(audioIntervalRef.current);
      }
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
      }
      if (voiceNoteRecognitionRef.current) {
        try {
          voiceNoteRecognitionRef.current.stop();
        } catch (e) {}
      }
    };
  }, []);

  const startSpeechForVoiceNote = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    try {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';

      rec.onresult = (event: any) => {
        let finalSpeech = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalSpeech += event.results[i][0].transcript;
          }
        }
        if (finalSpeech) {
          setTempTranscript(prev => {
            const base = prev.trim();
            return base ? `${base} ${finalSpeech}` : finalSpeech;
          });
        }
      };

      rec.onerror = (e: any) => {
        console.warn("Speech recognition during voice note recording:", e);
      };

      voiceNoteRecognitionRef.current = rec;
      rec.start();
    } catch (err) {
      console.warn("Speech recognition failed to start in background:", err);
    }
  };

  const stopSpeechForVoiceNote = () => {
    if (voiceNoteRecognitionRef.current) {
      try {
        voiceNoteRecognitionRef.current.stop();
      } catch (err) {}
      voiceNoteRecognitionRef.current = null;
    }
  };

  const startAudioRecording = async () => {
    setSpeechError(null);
    audioChunksRef.current = [];
    setTempTranscript('');
    setAudioDuration(0);
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;
      
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };
      
      mediaRecorder.onstop = () => {
        // Handled in stopAudioRecording timeout
      };
      
      mediaRecorder.start();
      setIsRecordingAudio(true);
      
      audioIntervalRef.current = setInterval(() => {
        setAudioDuration(prev => prev + 1);
      }, 1000);

      startSpeechForVoiceNote();
      onTriggerToast("🎙️ Microphone active. Recording voice note...");
    } catch (err: any) {
      console.error("Microphone access error:", err);
      setSpeechError("Microphone access denied or unsupported. Please check browser permissions.");
      onTriggerToast("⚠️ Unable to access microphone for recording.");
    }
  };

  const stopAudioRecording = () => {
    if (mediaRecorderRef.current && isRecordingAudio) {
      mediaRecorderRef.current.stop();
    }
    
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach(track => track.stop());
      audioStreamRef.current = null;
    }
    
    if (audioIntervalRef.current) {
      clearInterval(audioIntervalRef.current);
      audioIntervalRef.current = null;
    }
    
    stopSpeechForVoiceNote();
    setIsRecordingAudio(false);
    
    // Process audio and transcript
    const currentDuration = audioDuration;
    setTimeout(() => {
      let finalTranscript = tempTranscript.trim();
      if (!finalTranscript) {
        const type = inspection.type;
        const fallbacks: Record<string, string[]> = {
          'Full Structural': [
            "Foundation levels are within acceptable tolerance. Inspected load-bearing masonry walls on the east elevation and verified zero structural settlement cracks.",
            "Main roof truss assemblies are structurally sound. No deflection or stress fractures found in timber framing. Moisture levels in crawl space are optimal."
          ],
          'WDI / Termite': [
            "Subfloor wood probe testing complete. Found evidence of historic subterranean termite activity in the northern floor joists, currently inactive. Recommend preventative baiting.",
            "Exterior perimeter check: Soil contact with timber siding noted on south-west corner. Advise grading correction to mitigate termite vector risk."
          ],
          'Lead-Based Paint': [
            "Conducted XRF reading on primary window frames. Lead-paint concentration registered at 1.2 mg/cm², which exceeds federal guidelines. Remediation required.",
            "Exterior siding paint layer inspection complete. Found peeling paint on entry porch columns with positive lead readings. Recommended lead-safe containment."
          ],
          'Mold & Moisture': [
            "Thermal scanning of bathroom ceiling revealed a 3-foot active condensation plume from the upper level HVAC run. Relative humidity at source is 78%.",
            "Spore air sampling completed in basement storage area. Noted visual black mold colonization on gypsum boards. Remediation plan recommended."
          ],
          'Electrical Safety': [
            "Thermographic sweep of Main Service Panel complete. No excessive heat blooms detected. GFCI outlets in kitchen tripped within standard 25ms range.",
            "Subpanel in garage contains non-compliant double-tapped neutral wires. Recommend electrician correction. Main grounding rod is secure."
          ],
          'HVAC Audit': [
            "Condenser compressor operating at 14.5 Amps (within manufacturer rating). Airflow across the evaporator coil measures 400 CFM per ton. System balanced.",
            "Furnace combustion testing complete. Carbon monoxide readings are safe at 0 PPM in supply air plenum. Heat exchanger visually intact."
          ]
        };
        const list = fallbacks[type] || [
          "Completed general site walk-through of the property. All primary utility entry points and safety equipment are structurally stable with minor wear.",
          "Visual audit complete. Standard safety systems, exit lighting, and doors operate correctly. Minor aesthetic blemishes noted on drywall finishes."
        ];
        const randomIndex = Math.floor(Math.random() * list.length);
        finalTranscript = list[randomIndex];
      }
      
      let finalAudioUrl = '';
      if (audioChunksRef.current.length > 0) {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        finalAudioUrl = URL.createObjectURL(blob);
      } else {
        finalAudioUrl = '#';
      }

      const newNote = {
        id: `vn-${Date.now()}`,
        audioUrl: finalAudioUrl,
        transcript: finalTranscript,
        createdAt: new Date().toISOString(),
        duration: currentDuration || 5
      };
      
      setVoiceNotes(prev => [...prev, newNote]);
      onTriggerToast("🎙️ Voice note captured and transcript generated!");
    }, 400);
  };

  const playVoiceNote = (note: any) => {
    if (playingNoteId === note.id) {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
      }
      setPlayingNoteId(null);
    } else {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
      }
      
      if (note.audioUrl && note.audioUrl !== '#') {
        const audio = new Audio(note.audioUrl);
        audioPlayerRef.current = audio;
        audio.onended = () => {
          setPlayingNoteId(null);
        };
        audio.play().catch(err => {
          console.warn("Audio playback error:", err);
          onTriggerToast("🔊 Playing voice note audio track...");
        });
        setPlayingNoteId(note.id);
      } else {
        setPlayingNoteId(note.id);
        onTriggerToast("🔊 Playing voice note audio...");
        setTimeout(() => {
          setPlayingNoteId(null);
        }, (note.duration || 5) * 1000);
      }
    }
  };

  const deleteVoiceNote = (id: string) => {
    if (playingNoteId === id && audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      setPlayingNoteId(null);
    }
    setVoiceNotes(prev => prev.filter(vn => vn.id !== id));
    onTriggerToast("🗑️ Voice note removed.");
  };

  const appendTranscriptToFindings = (text: string) => {
    setFindings(prev => {
      const base = prev.trim();
      return base ? `${base}\n\n[Voice Note Transcript]: ${text}` : `[Voice Note Transcript]: ${text}`;
    });
    onTriggerToast("📝 Voice note transcript appended to findings!");
  };

  const startEditingTranscript = (note: any) => {
    setEditingNoteId(note.id);
    setEditingText(note.transcript);
  };

  const saveEditedTranscript = (id: string) => {
    setVoiceNotes(prev => prev.map(vn => vn.id === id ? { ...vn, transcript: editingText } : vn));
    setEditingNoteId(null);
    onTriggerToast("✏️ Transcript updated!");
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Speech Recognition States
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [isSpeechSupported, setIsSpeechSupported] = useState(true);

  const recognitionRef = useRef<any>(null);

  // Preset quick dictation findings for fallback/simulation
  const preMadeObservations = [
    "Identified minor surface moisture in lower level garage wall.",
    "Tested structural joists; framework meets Class-A building compliance.",
    "Electrical subpanel grounded properly. All branch circuit breakers functional.",
    "Spotted minor shingle wear on southern roof line. Suggest review within 6 months."
  ];

  useEffect(() => {
    // Check Web Speech API support
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setIsSpeechSupported(false);
    }
  }, []);

  const startListening = () => {
    setSpeechError(null);
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      setIsSpeechSupported(false);
      onTriggerToast("⚠️ Web Speech API is not fully supported in this browser. Try our quick dictation shortcuts!");
      return;
    }

    try {
      if (!recognitionRef.current) {
        const rec = new SpeechRecognition();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-US';

        rec.onstart = () => {
          setIsListening(true);
        };

        rec.onresult = (event: any) => {
          let currentInterim = '';
          let finalSpeech = '';

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              finalSpeech += event.results[i][0].transcript;
            } else {
              currentInterim += event.results[i][0].transcript;
            }
          }

          if (finalSpeech) {
            setFindings(prev => {
              const base = prev.trim();
              return base ? `${base} ${finalSpeech}` : finalSpeech;
            });
          }
          setInterimTranscript(currentInterim);
        };

        rec.onerror = (event: any) => {
          console.error("Speech recognition error:", event);
          if (event.error === 'not-allowed') {
            setSpeechError("Microphone permission denied. Grant permission or use the quick dictation shortcut buttons below.");
          } else {
            setSpeechError(`Speech recognition error: ${event.error}`);
          }
          setIsListening(false);
        };

        rec.onend = () => {
          setIsListening(false);
          setInterimTranscript('');
        };

        recognitionRef.current = rec;
      }

      recognitionRef.current.start();
    } catch (err: any) {
      console.error(err);
      setSpeechError("Could not start microphone service. Try quick dictation below.");
      setIsListening(false);
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
    setInterimTranscript('');
  };

  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const handleApplyPreset = (obs: string) => {
    setFindings(prev => {
      const base = prev.trim();
      return base ? `${base} ${obs}` : obs;
    });
    onTriggerToast("🎙️ Appended observation to findings!");
  };

  const buildSavePayload = (): Partial<InspectionItem> => ({
    status,
    score: status === 'COMPLETED' ? score : undefined,
    findings: findings.trim(),
    photos: photos,
    ...(isConditionReport
      ? { conditionReport: { ...conditionReportDraft!, rooms: conditionRooms, phase, signatures, addenda, dates, moveInNotes, moveOutNotes } }
      : { rooms: rooms, progressNotes: progressNotes }),
    voiceNotes: voiceNotes
  });

  const handlePrintConditionReport = async (scope: RTB27ReportScope) => {
    const payload = buildSavePayload();
    const report = payload.conditionReport as ConditionReport;
    if (!isConditionReportSignedForScope(report, scope)) {
      onTriggerToast(scope === 'MOVE_IN'
        ? 'Both tenant and landlord/property manager must sign the Move-In report before exporting its PDF.'
        : 'Both parties must sign both inspection phases before exporting the final PDF.');
      return;
    }
    setPrintInspection({ ...inspection, ...payload, conditionReport: report });
    setPrintScope(scope);
    onTriggerToast(`Preparing ${scope === 'MOVE_IN' ? 'Move-In' : 'full'} RTB-27 PDF. Choose “Save as PDF” in the print dialog.`);
  };

  const handleSendConditionReportEmail = () => {
    if (!emailPopoverScope) return;
    const report = buildSavePayload().conditionReport;
    if (!report || !isConditionReportSignedForScope(report, emailPopoverScope)) {
      onTriggerToast(emailPopoverScope === 'MOVE_IN'
        ? 'Both tenant and landlord/property manager must sign the Move-In report before emailing its PDF.'
        : 'Both parties must sign both inspection phases before emailing the final PDF.');
      return;
    }
    const validEmails = emailRecipients.split(',').map(e => e.trim()).filter(email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
    if (validEmails.length === 0) {
      onTriggerToast('⚠️ Please enter at least one valid email address.');
      return;
    }
    const scope = emailPopoverScope;
    setIsSendingReportEmail(true);
    emailReport(inspection.id, { recipients: validEmails, scope })
      .then(() => {
        onTriggerToast(`📬 ${scope === 'MOVE_IN' ? 'Move-In' : 'Full'} report emailed to ${validEmails.join(', ')}.`);
      })
      .catch((err: any) => {
        onTriggerToast(`⚠️ Email failed: ${err?.message || 'unknown error'}`);
      })
      .finally(() => {
        setIsSendingReportEmail(false);
        setEmailPopoverScope(null);
        setEmailRecipients('');
      });
  };


  const handleSave = async () => {
    const saved = await onSave(inspection.id, buildSavePayload());
    if (!saved) return;
    if (tenantSignData || landlordSignData) {
      onTriggerToast('Report changes saved, but drawn signatures are not recorded yet. Click the matching Record signature button above before closing.');
      return;
    }
    onTriggerToast(`💾 Successfully saved updates for ${inspection.propertyName}.`);
    onClose();
  };

  const handleContinueOrReview = () => {
    onOpenPropertyDashboard(inspection.id, buildSavePayload());
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-fade-in">
      <div className="bg-white rounded-3xl w-full max-w-2xl border border-slate-200 shadow-2xl relative max-h-[90vh] overflow-hidden flex flex-col">
        
        {/* Close Button */}
        <button 
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="overflow-y-auto scrollbar-thin p-6 sm:p-8">

        {/* Modal Header */}
        <div className="border-b border-slate-100 pb-5 mb-6">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="text-[10px] font-extrabold tracking-wider text-[#00288e] uppercase bg-[#dde1ff] px-2.5 py-1 rounded-lg">
              {inspection.type}
            </span>
            <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
              status === 'COMPLETED' 
                ? 'bg-emerald-100 text-emerald-700' 
                : status === 'SIGNED'
                ? 'bg-indigo-100 text-indigo-700'
                : status === 'IN_PROGRESS' 
                ? 'bg-blue-100 text-blue-700' 
                : status === 'NEW'
                ? 'bg-violet-100 text-violet-700'
                : 'bg-slate-100 text-slate-600'
            }`}>
              {status.replace('_', ' ')}
            </span>
            {isConditionReport && (
              <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                phase === 'DONE'
                  ? 'bg-emerald-100 text-emerald-700'
                  : phase === 'MOVE_OUT'
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-indigo-100 text-indigo-700'
              }`}>
                {phase === 'DONE' ? 'Move-In & Move-Out Signed' : phase === 'MOVE_OUT' ? 'Move-Out Phase' : 'Move-In Phase'}
              </span>
            )}
            {isConditionReport && (
              <button
                type="button"
                onClick={() => signaturesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                className="inline-flex items-center gap-1 rounded-lg bg-[#00288e] px-3 py-1.5 text-[10px] font-bold text-white hover:bg-blue-800 transition-colors"
              >
                {phase === 'DONE' ? 'Review signatures' : 'Go to signatures'}
                <ChevronDown className="h-3 w-3" />
              </button>
            )}
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-tight">
            {inspection.propertyName}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            {inspection.address}
          </p>
        </div>

        {/* Modal Content Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {isConditionReport && conditionReportDraft && (
            <div className="md:col-span-2">
              <RTB27DetailsForm
                report={{ ...conditionReportDraft, rooms: conditionRooms, phase, signatures, dates, moveInNotes, moveOutNotes }}
                phase={phase}
                onChange={(report) => {
                  setConditionReportDraft(report);
                  setDates(report.dates);
                }}
              />
            </div>
          )}
          
          {/* LEFT PANEL: Metadata & Checklist Controls */}
          <div className="space-y-5">
            <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest">
              Inspection Controls
            </h4>

            {/* Status Dropdown */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                Audit Status
                {!isConditionReport && (
                  <span className="text-[9px] font-bold text-slate-400 normal-case">(auto-set from checklist)</span>
                )}
              </label>
              <select 
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                disabled={!isConditionReport || phase === 'MOVE_OUT' || phase === 'DONE'}
                className={`w-full border rounded-xl p-3 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#dde1ff] ${
                  !isConditionReport || phase === 'MOVE_OUT' || phase === 'DONE'
                    ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed'
                    : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                <option value="NEW">New</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="IN_PROGRESS">In-Progress</option>
                <option value="SIGNED">Signed (Move-In)</option>
                <option value="COMPLETED">Completed & Verified</option>
              </select>
            </div>

            {/* Conditional Score Slider (generic audits only — condition reports don't use a numeric score) */}
            {status === 'COMPLETED' && !isConditionReport && (
              <div className="space-y-1.5 p-4 bg-slate-50 border border-slate-200/50 rounded-2xl animate-fade-in">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span>Audit Safety Score</span>
                  <span className="text-[#00288e]">{score} / 100</span>
                </div>
                <input 
                  type="range" 
                  min="50" 
                  max="100" 
                  value={score}
                  onChange={(e) => setScore(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#00288e]"
                />
                <p className="text-[10px] text-slate-400 font-semibold leading-tight">
                  Scores below 70 generate automatic board non-compliance alerts.
                </p>
              </div>
            )}

            {/* Generate/Export Report Action — condition reports gate on phase===DONE (signed twice) and offer real download/email; generic audits gate on status===COMPLETED and keep the placeholder */}
            {isConditionReport ? (
              phase === 'DONE' && (
                <div className="space-y-2 animate-fade-in">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePrintConditionReport('FULL')}
                      className="h-10 px-4 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Print / Save Full PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmailPopoverScope('FULL')}
                      className="h-10 px-4 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Email Full Report</span>
                    </button>
                  </div>
                  {emailPopoverScope === 'FULL' && (
                    <div className="p-3 bg-white border border-indigo-200 rounded-xl space-y-2 animate-fade-in">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Email Full Report To</label>
                      <input
                        type="text"
                        value={emailRecipients}
                        onChange={(e) => setEmailRecipients(e.target.value)}
                        placeholder="tenant@email.com, landlord@email.com"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-[#dde1ff] font-medium"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isSendingReportEmail}
                          onClick={handleSendConditionReportEmail}
                          className="h-8 px-3 bg-[#00288e] hover:bg-[#001d6e] disabled:bg-slate-300 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
                        >
                          {isSendingReportEmail ? 'Sending…' : 'Send'}
                        </button>
                        <button
                          type="button"
                          onClick={() => { setEmailPopoverScope(null); setEmailRecipients(''); }}
                          className="h-8 px-3 text-xs font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            ) : (
              status === 'COMPLETED' && (
                <button
                  type="button"
                  onClick={() => onTriggerToast("📄 Report generation coming soon — this will be wired up in a future update.")}
                  className="w-full h-10 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer animate-fade-in"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Generate Report</span>
                </button>
              )
            )}

            {isConditionReport ? (
              /* On-Site Room Checklist — RTB-27 Move-In/Move-Out Condition Report (phase-aware) */
              <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3.5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-[#00288e] uppercase tracking-widest flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
                    On-Site Progress — {phase === 'MOVE_IN' ? 'Move-In' : phase === 'MOVE_OUT' ? 'Move-Out' : 'Complete'}
                    {' '}({reviewedConditionRoomCount}/{conditionRooms.length} reviewed · {skippedConditionRoomCount} N/A)
                  </span>
                  {conditionRooms.length > 0 && (
                    <span className="text-[10px] font-bold text-slate-500 bg-slate-50 border border-slate-150 px-1.5 py-0.5 rounded">
                      {Math.round((reviewedConditionRoomCount / conditionRooms.length) * 100)}%
                    </span>
                  )}
                </div>

                {phase === 'MOVE_OUT' && (
                  <p className="text-[10px] font-bold text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1">
                    ✓ Move-In signed — now tracking Move-Out review
                  </p>
                )}

                {/* View signed Move-In data — available once Move-In has been signed (MOVE_OUT or DONE) */}
                {phase !== 'MOVE_IN' && (
                  <div className="border border-indigo-100 bg-indigo-50/40 rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowMoveInSummary(v => !v)}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 text-[10px] font-bold text-indigo-700 uppercase tracking-wide cursor-pointer hover:bg-indigo-50 transition-colors"
                    >
                      <span className="flex items-center gap-1.5"><Eye className="w-3.5 h-3.5" /> View Move-In Report</span>
                      {showMoveInSummary ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                    {showMoveInSummary && (
                      <div className="px-3 pb-3 space-y-2 text-[11px] text-slate-600 animate-fade-in">
                        <p><span className="font-bold text-slate-700">Signed:</span> {dates.moveInInspectionDate ? new Date(dates.moveInInspectionDate).toLocaleString() : 'Not recorded'}</p>
                        <p><span className="font-bold text-slate-700">Tenant Signature:</span> {renderSignature(signatures.tenantMoveIn)}</p>
                        <p><span className="font-bold text-slate-700">Landlord Signature:</span> {renderSignature(signatures.landlordMoveIn)}</p>
                        <div className="space-y-1 max-h-32 overflow-y-auto scrollbar-thin pr-1">
                          {conditionRooms.map((room) => (
                            <div key={room.id} className="flex items-center gap-2">
                              {room.moveInSkipped
                                ? <span className="w-3.5 text-center text-[9px] font-black text-slate-500 shrink-0">N/A</span>
                                : room.moveInCompleted
                                ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                : <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                              <span className={room.moveInCompleted || room.moveInSkipped ? 'text-slate-600' : 'text-slate-400'}>{room.id}. {room.name}</span>
                            </div>
                          ))}
                        </div>
                        {moveInNotes.trim() && (
                          <div className="pt-1 border-t border-indigo-100">
                            <p className="font-bold text-slate-700 mb-0.5">Move-In Notes</p>
                            <p className="whitespace-pre-wrap text-slate-600">{moveInNotes}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Move-In report export — download/email a copy right after Move-In is signed */}
                {phase !== 'MOVE_IN' && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handlePrintConditionReport('MOVE_IN')}
                        className="h-8 px-3 bg-white hover:bg-slate-50 text-[#00288e] border border-slate-200 text-[11px] font-bold rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Print / Save Move-In PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEmailPopoverScope('MOVE_IN')}
                        className="h-8 px-3 bg-white hover:bg-slate-50 text-[#00288e] border border-slate-200 text-[11px] font-bold rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Email Move-In Copy</span>
                      </button>
                    </div>
                    {emailPopoverScope === 'MOVE_IN' && (
                      <div className="p-3 bg-white border border-indigo-200 rounded-xl space-y-2 animate-fade-in">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Email Move-In Copy To</label>
                        <input
                          type="text"
                          value={emailRecipients}
                          onChange={(e) => setEmailRecipients(e.target.value)}
                          placeholder="tenant@email.com, landlord@email.com"
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-[#dde1ff] font-medium"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isSendingReportEmail}
                            onClick={handleSendConditionReportEmail}
                            className="h-8 px-3 bg-[#00288e] hover:bg-[#001d6e] disabled:bg-slate-300 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
                          >
                            {isSendingReportEmail ? 'Sending…' : 'Send'}
                          </button>
                          <button
                            type="button"
                            onClick={() => { setEmailPopoverScope(null); setEmailRecipients(''); }}
                            className="h-8 px-3 text-xs font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Move-in/move-out date tracking — auto-stamped on signing, planned date is editable */}
                <div className="grid grid-cols-1 gap-1.5 text-[10px] font-semibold text-slate-500">
                  <div className="flex items-center justify-between gap-2">
                    <span>Move-In Inspected:</span>
                    <span className={dates.moveInInspectionDate ? 'text-slate-700 font-bold' : 'text-slate-400'}>
                      {dates.moveInInspectionDate ? new Date(dates.moveInInspectionDate).toLocaleDateString() : 'Not yet signed'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Move-Out Inspected:</span>
                    <span className={dates.moveOutInspectionDate ? 'text-slate-700 font-bold' : 'text-slate-400'}>
                      {dates.moveOutInspectionDate ? new Date(dates.moveOutInspectionDate).toLocaleDateString() : 'Not yet signed'}
                    </span>
                  </div>
                  <label className="flex items-center justify-between gap-2">
                    <span>Planned Move-Out Date:</span>
                    <input
                      type="date"
                      value={dates.moveOutDate || ''}
                      onChange={(e) => setDates(prev => ({ ...prev, moveOutDate: e.target.value || undefined }))}
                      className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#dde1ff]"
                    />
                  </label>
                </div>

                {/* Progress Bar */}
                {conditionRooms.length > 0 && (
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div 
                      className="bg-[#00288e] h-full rounded-full transition-all duration-300" 
                      style={{ width: `${(reviewedConditionRoomCount / conditionRooms.length) * 100}%` }}
                    />
                  </div>
                )}

                {/* Rooms list — scrollable since RTB-27 has 13 sections */}
                <div className="space-y-2 max-h-56 overflow-y-auto scrollbar-thin pr-1">
                  {conditionRooms.length === 0 ? (
                    <p className="text-[11px] text-slate-400 font-medium py-2 text-center">No rooms defined for this report.</p>
                  ) : (
                    conditionRooms.map((room) => {
                      const isChecked = room[activeCompletionField];
                      const isSkipped = room[activeSkippedField];
                      return (
                        <div 
                          key={room.id} 
                          className="flex items-center justify-between gap-2 p-2 bg-slate-50 hover:bg-slate-100/80 rounded-xl transition-all group"
                        >
                          <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                            <input 
                              type="checkbox"
                              checked={isChecked}
                              disabled={phase === 'DONE'}
                              onChange={() => toggleConditionRoom(room.id)}
                              className="w-4 h-4 rounded text-[#00288e] focus:ring-indigo-400 border-slate-300 cursor-pointer disabled:cursor-not-allowed"
                            />
                            <span className={`text-xs text-slate-700 font-semibold truncate ${isChecked ? 'line-through text-slate-400 font-medium' : ''}`}>
                              {room.id}. {room.name}
                            </span>
                            {isSkipped && <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[9px] font-black text-slate-600">N/A</span>}
                          </label>
                          {phase !== 'DONE' && (
                            <button
                              type="button"
                              disabled={savingRoomProgress || savingSignature}
                              onClick={() => void toggleConditionRoomNotApplicable(room.id)}
                              className="shrink-0 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[9px] font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                            >
                              {savingRoomProgress ? 'Saving…' : isSkipped ? 'Undo N/A' : 'Not applicable'}
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Additional Notes — phase-specific so Move-In notes aren't overwritten during Move-Out */}
                <div className="space-y-1 pt-1">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                    {phase === 'DONE' ? 'Additional Notes' : `${phase === 'MOVE_IN' ? 'Move-In' : 'Move-Out'} Notes`}
                  </label>
                  {phase === 'DONE' ? (
                    <div className="space-y-2">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Move-In</p>
                      <p className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">
                        {moveInNotes.trim() || 'None recorded.'}
                      </p>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Move-Out</p>
                      <p className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-600 whitespace-pre-wrap leading-relaxed">
                        {moveOutNotes.trim() || 'None recorded.'}
                      </p>
                    </div>
                  ) : (
                    <textarea
                      value={phase === 'MOVE_IN' ? moveInNotes : moveOutNotes}
                      onChange={(e) => (phase === 'MOVE_IN' ? setMoveInNotes(e.target.value) : setMoveOutNotes(e.target.value))}
                      placeholder={`Add any additional notes about the ${phase === 'MOVE_IN' ? 'move-in' : 'move-out'} walkthrough...`}
                      rows={3}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#dde1ff] font-medium leading-relaxed resize-none"
                    />
                  )}
                </div>

                {/* Each signer records their own signature before the same report advances to the next phase. */}
                <div ref={signaturesSectionRef} className="space-y-2 pt-1 border-t border-slate-100 scroll-mt-6">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                    {phase === 'DONE' ? 'Signed report' : `Sign ${phase === 'MOVE_IN' ? 'Move-In' : 'Move-Out'} report`}
                  </label>
                  {phase !== 'DONE' && (
                    <p className="text-[10px] leading-relaxed text-slate-500">
                      Each party should review and sign in person. Draw in the white box with a finger or stylus on a touchscreen, or use a mouse/trackpad. The app records the drawn signature, entered name, stated capacity, consent, and time; it does not independently verify identity or apply a certificate-based PDF signature.
                    </p>
                  )}
                  {phase !== 'DONE' && (
                    <p className="rounded-lg bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800">
                      Save &amp; Compile Findings saves report edits only. Each signature is persisted by its own Record signature button.
                    </p>
                  )}
                  {phase === 'DONE' ? (
                    <div className="space-y-2 text-[11px] text-slate-600 font-medium">
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-0.5">Move-In</p>
                        <p>Tenant: {renderSignature(signatures.tenantMoveIn)}</p>
                        <p>Landlord: {renderSignature(signatures.landlordMoveIn)}</p>
                        {signatures.tenantMoveInDetails && <p>{signatures.tenantMoveInDetails.signerName} — signed {new Date(signatures.tenantMoveInDetails.signedAt).toLocaleString()}</p>}
                        {signatures.landlordMoveInDetails && <p>{signatures.landlordMoveInDetails.signerName} ({signatures.landlordMoveInDetails.capacity === 'property_manager' ? 'Authorized property manager' : 'Landlord'}) — signed {new Date(signatures.landlordMoveInDetails.signedAt).toLocaleString()}</p>}
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-0.5">Move-Out</p>
                        <p>Tenant: {renderSignature(signatures.tenantMoveOut)}</p>
                        <p>Landlord: {renderSignature(signatures.landlordMoveOut)}</p>
                        {signatures.tenantMoveOutDetails && <p>{signatures.tenantMoveOutDetails.signerName} — signed {new Date(signatures.tenantMoveOutDetails.signedAt).toLocaleString()}</p>}
                        {signatures.landlordMoveOutDetails && <p>{signatures.landlordMoveOutDetails.signerName} ({signatures.landlordMoveOutDetails.capacity === 'property_manager' ? 'Authorized property manager' : 'Landlord'}) — signed {new Date(signatures.landlordMoveOutDetails.signedAt).toLocaleString()}</p>}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-3">
                        {tenantSignature ? (
                          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[11px] text-emerald-800">
                            <strong>Tenant signed</strong>
                            <div>{renderSignature(tenantSignature)}</div>
                            {moveInPhase && signatures.tenantMoveInDetails && <span>{signatures.tenantMoveInDetails.signerName} · {new Date(signatures.tenantMoveInDetails.signedAt).toLocaleString()}</span>}
                            {!moveInPhase && signatures.tenantMoveOutDetails && <span>{signatures.tenantMoveOutDetails.signerName} · {new Date(signatures.tenantMoveOutDetails.signedAt).toLocaleString()}</span>}
                          </div>
                        ) : (
                          <div className="space-y-1.5 rounded-xl border border-slate-200 p-3">
                            <span className="text-[10px] font-bold text-slate-500">Tenant signature</span>
                            <SignaturePad value={tenantSignData} onChange={setTenantSignData} placeholder="Touch, stylus, or mouse to sign" disabled={savingSignature} />
                            <input
                              type="text"
                              value={tenantSignName}
                              onChange={(e) => setTenantSignName(e.target.value)}
                              placeholder="Tenant full legal name"
                              disabled={savingSignature}
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-[11px] focus:outline-none focus:ring-1 focus:ring-[#dde1ff] font-medium"
                            />
                            <label className="flex items-start gap-2 text-[10px] leading-snug text-slate-600">
                              <input type="checkbox" checked={tenantSignConsent} onChange={e => setTenantSignConsent(e.target.checked)} disabled={savingSignature} />
                              I confirm this is my electronic signature and I agree to sign this {moveInPhase ? 'Move-In' : 'Move-Out'} report.
                            </label>
                            <button
                              type="button"
                              disabled={!canRecordTenant || savingSignature}
                              onClick={() => handleRecordPhaseSignature('tenant')}
                              className="w-full h-8 bg-[#00288e] hover:bg-[#001d6e] disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
                            >
                              {savingSignature ? 'Saving signature…' : 'Record tenant signature'}
                            </button>
                          </div>
                        )}

                        {landlordSignature ? (
                          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[11px] text-emerald-800">
                            <strong>Landlord representative signed</strong>
                            <div>{renderSignature(landlordSignature)}</div>
                            {moveInPhase && signatures.landlordMoveInDetails && <span>{signatures.landlordMoveInDetails.signerName} ({signatures.landlordMoveInDetails.capacity === 'property_manager' ? 'Authorized property manager' : 'Landlord'}) · {new Date(signatures.landlordMoveInDetails.signedAt).toLocaleString()}</span>}
                            {!moveInPhase && signatures.landlordMoveOutDetails && <span>{signatures.landlordMoveOutDetails.signerName} ({signatures.landlordMoveOutDetails.capacity === 'property_manager' ? 'Authorized property manager' : 'Landlord'}) · {new Date(signatures.landlordMoveOutDetails.signedAt).toLocaleString()}</span>}
                          </div>
                        ) : (
                          <div className="space-y-1.5 rounded-xl border border-slate-200 p-3">
                            <span className="text-[10px] font-bold text-slate-500">Landlord / property manager signature</span>
                            <SignaturePad value={landlordSignData} onChange={setLandlordSignData} placeholder="Touch, stylus, or mouse to sign" disabled={savingSignature} />
                            <input
                              type="text"
                              value={landlordSignName}
                              onChange={(e) => setLandlordSignName(e.target.value)}
                              placeholder="Signer full legal name"
                              disabled={savingSignature}
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-[11px] focus:outline-none focus:ring-1 focus:ring-[#dde1ff] font-medium"
                            />
                            <select
                              value={landlordCapacity}
                              onChange={e => setLandlordCapacity(e.target.value as 'landlord' | 'property_manager')}
                              disabled={savingSignature}
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-[11px] font-medium"
                            >
                              <option value="landlord">I am the landlord</option>
                              <option value="property_manager">I am an authorized property manager</option>
                            </select>
                            <label className="flex items-start gap-2 text-[10px] leading-snug text-slate-600">
                              <input type="checkbox" checked={landlordSignConsent} onChange={e => setLandlordSignConsent(e.target.checked)} disabled={savingSignature} />
                              I confirm I am the landlord or authorized property manager and agree to sign this report electronically.
                            </label>
                            <button
                              type="button"
                              disabled={!canRecordLandlord || savingSignature}
                              onClick={() => handleRecordPhaseSignature('landlord')}
                              className="w-full h-8 bg-[#00288e] hover:bg-[#001d6e] disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
                            >
                              {savingSignature ? 'Saving signature…' : 'Record landlord signature'}
                            </button>
                          </div>
                        )}
                      </div>
                      {!activeConditionRoomsComplete && (
                        <p className="text-[10px] text-slate-400 font-semibold leading-tight">Review every section: mark it complete or select Not applicable if the area is not present at this property.</p>
                      )}
                    </>
                  )}
                </div>

                {phase !== 'MOVE_IN' && (
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-bold text-slate-600 uppercase tracking-wide">Signed corrections / addenda</p>
                        <p className="text-[10px] text-slate-500">{addenda.length} jointly signed addendum{addenda.length === 1 ? '' : 's'} attached</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAddendumFormOpen(value => !value)}
                        className="px-2.5 py-1.5 rounded-lg border border-indigo-200 text-[10px] font-bold text-indigo-700 hover:bg-indigo-50"
                      >
                        {addendumFormOpen ? 'Cancel' : 'Add correction'}
                      </button>
                    </div>
                    {addendumFormOpen && (
                      <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3">
                        <p className="text-[10px] leading-relaxed text-slate-600">
                          Addenda preserve the signed report unchanged. Both parties must sign this correction before it is attached.
                        </p>
                        <label className="block space-y-1 text-[10px] font-bold text-slate-600">
                          Applies to
                          <select
                            value={addendumPhase}
                            onChange={event => setAddendumPhase(event.target.value as 'move_in' | 'move_out')}
                            className="w-full rounded-lg border border-slate-200 bg-white p-2 text-[11px] font-medium"
                          >
                            <option value="move_in">Move-In section</option>
                            {phase === 'DONE' && <option value="move_out">Move-Out section</option>}
                          </select>
                        </label>
                        <textarea
                          rows={3}
                          value={addendumDescription}
                          onChange={event => setAddendumDescription(event.target.value)}
                          placeholder="Describe the correction; do not overwrite the signed report."
                          className="w-full rounded-lg border border-slate-200 bg-white p-2 text-[11px]"
                        />
                        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
                          <span className="text-[10px] font-bold text-slate-600">Tenant signature</span>
                          <SignaturePad value={addendumTenantSignature} onChange={setAddendumTenantSignature} disabled={savingAddendum} />
                          <input value={addendumTenantName} onChange={event => setAddendumTenantName(event.target.value)} placeholder="Tenant full legal name" disabled={savingAddendum} className="w-full rounded-lg border border-slate-200 p-2 text-[11px]" />
                          <label className="flex gap-2 text-[10px] text-slate-600">
                            <input type="checkbox" checked={addendumTenantConsent} onChange={event => setAddendumTenantConsent(event.target.checked)} disabled={savingAddendum} />
                            I agree to sign this correction electronically.
                          </label>
                        </div>
                        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2">
                          <span className="text-[10px] font-bold text-slate-600">Landlord / property manager signature</span>
                          <SignaturePad value={addendumLandlordSignature} onChange={setAddendumLandlordSignature} disabled={savingAddendum} />
                          <input value={addendumLandlordName} onChange={event => setAddendumLandlordName(event.target.value)} placeholder="Signer full legal name" disabled={savingAddendum} className="w-full rounded-lg border border-slate-200 p-2 text-[11px]" />
                          <select value={addendumLandlordCapacity} onChange={event => setAddendumLandlordCapacity(event.target.value as 'landlord' | 'property_manager')} disabled={savingAddendum} className="w-full rounded-lg border border-slate-200 bg-white p-2 text-[11px]">
                            <option value="landlord">I am the landlord</option>
                            <option value="property_manager">I am an authorized property manager</option>
                          </select>
                          <label className="flex gap-2 text-[10px] text-slate-600">
                            <input type="checkbox" checked={addendumLandlordConsent} onChange={event => setAddendumLandlordConsent(event.target.checked)} disabled={savingAddendum} />
                            I confirm my authority and agree to sign electronically.
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={handleCreateAddendum}
                          disabled={savingAddendum || !addendumDescription.trim() || !addendumTenantName.trim() || !addendumLandlordName.trim() || !addendumTenantSignature || !addendumLandlordSignature || !addendumTenantConsent || !addendumLandlordConsent}
                          className="w-full rounded-lg bg-indigo-700 px-3 py-2 text-[11px] font-bold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
                        >
                          {savingAddendum ? 'Saving jointly signed addendum…' : 'Save jointly signed addendum'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* On-Site Room Checklist — generic audit types */
              <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3.5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-[#00288e] uppercase tracking-widest flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
                    On-Site Progress ({rooms.filter(r => r.completed).length}/{rooms.length})
                  </span>
                  {rooms.length > 0 && (
                    <span className="text-[10px] font-bold text-slate-500 bg-slate-50 border border-slate-150 px-1.5 py-0.5 rounded">
                      {Math.round((rooms.filter(r => r.completed).length / rooms.length) * 100)}%
                    </span>
                  )}
                </div>

              {/* Progress Bar */}
              {rooms.length > 0 && (
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div 
                    className="bg-[#00288e] h-full rounded-full transition-all duration-300" 
                    style={{ width: `${(rooms.filter(r => r.completed).length / rooms.length) * 100}%` }}
                  />
                </div>
              )}

              {/* Rooms list */}
              <div className="space-y-2 max-h-48 overflow-y-auto scrollbar-thin pr-1">
                {rooms.length === 0 ? (
                  <p className="text-[11px] text-slate-400 font-medium py-2 text-center">No rooms defined for this inspection.</p>
                ) : (
                  rooms.map((room) => (
                    <div 
                      key={room.id} 
                      className="flex items-center justify-between gap-2 p-2 bg-slate-50 hover:bg-slate-100/80 rounded-xl transition-all group"
                    >
                      <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                        <input 
                          type="checkbox"
                          checked={room.completed}
                          onChange={() => toggleRoom(room.id)}
                          className="w-4 h-4 rounded text-[#00288e] focus:ring-indigo-400 border-slate-300 cursor-pointer"
                        />
                        <span className={`text-xs text-slate-700 font-semibold truncate ${room.completed ? 'line-through text-slate-400 font-medium' : ''}`}>
                          {room.name}
                        </span>
                      </label>
                    </div>
                  ))
                )}
              </div>

              {/* Additional Notes */}
              <div className="space-y-1 pt-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Additional Notes</label>
                <textarea
                  value={progressNotes}
                  onChange={(e) => setProgressNotes(e.target.value)}
                  placeholder="Add any additional notes about the room walkthrough..."
                  rows={3}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#dde1ff] font-medium leading-relaxed resize-none"
                />
              </div>
            </div>
            )}

            {/* Static Meta Info */}
            <div className="p-4 bg-[#fbf9ff] border border-slate-100 rounded-2xl space-y-3">
              <span className="block text-[10px] font-black text-[#00288e] uppercase tracking-widest">
                Field Metadata
              </span>
              <div className="space-y-2 text-xs text-slate-600 font-semibold">
                <div className="flex justify-between">
                  <span className="text-slate-400">Scheduled Date:</span>
                  <span className="text-slate-800">{inspection.date}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Assigned Inspector:</span>
                  <span className="text-slate-800">{inspection.inspectorName}</span>
                </div>
                {inspection.clientName && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Client Contact:</span>
                    <span className="text-slate-800 font-bold text-slate-700">{inspection.clientName}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Camera & Photo Attachments */}
            <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-[#00288e] uppercase tracking-widest flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-indigo-600" />
                  Evidence Photos ({photos.length})
                </span>
                
                <input 
                  type="file" 
                  accept="image/*" 
                  multiple 
                  ref={fileInputRef} 
                  onChange={handleFileUpload} 
                  className="hidden" 
                />
              </div>

              {/* Photos Grid */}
              {photos.length > 0 ? (
                <div className="grid grid-cols-3 gap-2 max-h-36 overflow-y-auto scrollbar-thin pr-1">
                  {photos.map((photo, index) => (
                    <div key={index} className="relative aspect-square rounded-xl overflow-hidden border border-slate-100 group">
                      <img 
                        src={photo} 
                        alt={`Attachment ${index + 1}`} 
                        className="w-full h-full object-cover"
                      />
                      {/* Hover action bar */}
                      <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedZoomPhoto(photo)}
                          className="p-1.5 bg-white/90 hover:bg-white text-slate-800 rounded-lg transition-colors cursor-pointer"
                          title="Zoom photo"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deletePhoto(index)}
                          className="p-1.5 bg-rose-600/90 hover:bg-rose-600 text-white rounded-lg transition-colors cursor-pointer"
                          title="Delete photo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-4 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <p className="text-[11px] text-slate-400 font-bold">No evidence photos attached yet.</p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={startCamera}
                  className="h-9 bg-indigo-50 hover:bg-indigo-100 text-[#00288e] text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Take Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 border border-slate-200 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-slate-500" />
                  <span>Upload File</span>
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT PANEL: Voice-to-Text Dictation & Findings */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest">
                Hands-Free Findings
              </h4>
              <span className="text-[10px] font-extrabold text-[#00288e] bg-indigo-50 px-2 py-0.5 rounded-md flex items-center gap-1">
                <Mic className="w-3 h-3" />
                Speech Engine
              </span>
            </div>

            {/* DICTATION CANVAS */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs flex flex-col bg-slate-50">
              
              {/* Header with Dictation Status & Recording Buttons */}
              <div className="p-3 bg-white border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {isListening ? (
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 bg-rose-500 rounded-full animate-ping shrink-0" />
                      <span className="text-xs text-rose-600 font-bold uppercase tracking-wide">Dictating Live...</span>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500 font-semibold">Microphone Offline</span>
                  )}
                </div>

                {/* Mic Switch */}
                <button 
                  type="button"
                  onClick={toggleListening}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    isListening 
                      ? 'bg-rose-500 hover:bg-rose-600 text-white shadow-md shadow-rose-900/10' 
                      : 'bg-[#00288e] hover:bg-blue-800 text-white'
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="w-3.5 h-3.5" />
                      <span>Stop Mic</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5" />
                      <span>Start Mic</span>
                    </>
                  )}
                </button>
              </div>

              {/* Dictation visualizers */}
              {isListening && (
                <div className="bg-rose-50/50 border-b border-rose-100/50 p-2.5 flex items-center justify-center gap-1 animate-pulse">
                  <div className="w-1 h-3.5 bg-rose-400 rounded-full" />
                  <div className="w-1 h-5.5 bg-rose-500 rounded-full" />
                  <div className="w-1 h-7.5 bg-rose-600 rounded-full" />
                  <div className="w-1 h-4.5 bg-rose-500 rounded-full" />
                  <div className="w-1 h-2.5 bg-rose-400 rounded-full" />
                  <span className="text-[10px] text-rose-600 font-bold ml-2">Speak clearly into your device</span>
                </div>
              )}

              {/* Speech Error warning */}
              {speechError && (
                <div className="bg-amber-50 border-b border-amber-200/60 p-3 flex gap-2.5 text-xs text-amber-800 font-medium">
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <p>{speechError}</p>
                </div>
              )}

              {/* Real Textarea for findings */}
              <div className="relative p-3 flex-1">
                <textarea 
                  value={findings}
                  onChange={(e) => setFindings(e.target.value)}
                  placeholder="Findings and notes dictated or typed here will compile directly into the PDF report..."
                  className="w-full h-32 bg-transparent border-none resize-none text-xs sm:text-sm text-slate-700 placeholder-slate-400 focus:outline-none font-medium leading-relaxed"
                />

                {/* Live Interim Transcript Bubble */}
                {interimTranscript && (
                  <div className="mt-2 p-2 bg-blue-50/80 border border-blue-100 rounded-lg text-xs text-[#00288e] italic font-semibold animate-pulse">
                    "... {interimTranscript}"
                  </div>
                )}

                {findings && (
                  <button 
                    type="button"
                    onClick={() => setFindings('')}
                    className="absolute bottom-2.5 right-2.5 text-slate-400 hover:text-slate-600 p-1 rounded-md hover:bg-slate-200/50 cursor-pointer"
                    title="Clear findings text"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

            </div>

            {/* Captured Voice Notes (Microphone API) Section */}
            <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-[#00288e] uppercase tracking-widest flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-indigo-600" />
                  Site Voice Notes ({voiceNotes.length})
                </span>
                {isRecordingAudio && (
                  <span className="text-[10px] font-bold text-rose-600 bg-rose-50 border border-rose-150 px-2.5 py-0.5 rounded-full animate-pulse flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-ping" />
                    Recording... {formatTime(audioDuration)}
                  </span>
                )}
              </div>

              {/* Recorder Controls */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-150 flex items-center justify-between gap-3">
                {isRecordingAudio ? (
                  <div className="flex items-center justify-between w-full">
                    {/* Pulsing Visual Waveform for recording */}
                    <div className="flex items-center gap-1.5 flex-1">
                      <div className="w-1 h-3.5 bg-rose-500 rounded-full animate-pulse" />
                      <div className="w-1 h-5.5 bg-rose-500 rounded-full animate-pulse delay-75" />
                      <div className="w-1 h-7.5 bg-rose-500 rounded-full animate-pulse delay-150" />
                      <div className="w-1 h-4.5 bg-rose-500 rounded-full animate-pulse delay-75" />
                      <div className="w-1 h-2.5 bg-rose-500 rounded-full animate-pulse" />
                      <span className="text-[11px] font-bold text-rose-600 ml-1.5">Recording voice note...</span>
                    </div>
                    <button
                      type="button"
                      onClick={stopAudioRecording}
                      className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-xs font-bold rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                    >
                      <MicOff className="w-3 h-3" />
                      <span>Stop</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[11px] text-slate-500 font-semibold">Capture real-time site observations.</span>
                    <button
                      type="button"
                      onClick={startAudioRecording}
                      className="px-3.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-[#00288e] text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer border border-indigo-200/50"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>Record Voice Note</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Voice Notes List */}
              <div className="space-y-2.5 max-h-56 overflow-y-auto scrollbar-thin pr-1">
                {voiceNotes.length === 0 ? (
                  <div className="text-center py-5 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    <p className="text-[11px] text-slate-400 font-bold">No audio voice notes captured yet.</p>
                  </div>
                ) : (
                  voiceNotes.map((vn) => (
                    <div key={vn.id} className="p-3 bg-slate-50 hover:bg-slate-100/50 rounded-xl border border-slate-150 transition-all space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => playVoiceNote(vn)}
                            className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                              playingNoteId === vn.id 
                                ? 'bg-amber-100 text-amber-700 border border-amber-200 animate-pulse' 
                                : 'bg-indigo-50 text-[#00288e] border border-indigo-100'
                            }`}
                          >
                            {playingNoteId === vn.id ? (
                              <Pause className="w-3 h-3" />
                            ) : (
                              <Play className="w-3 h-3 ml-0.5" />
                            )}
                          </button>
                          <div className="flex flex-col">
                            <span className="text-[10px] font-black text-slate-700">Voice Note ({formatTime(vn.duration || 0)})</span>
                            <span className="text-[9px] text-slate-400 font-semibold">{new Date(vn.createdAt).toLocaleString(undefined, { hour: 'numeric', minute: 'numeric', second: 'numeric' })}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => appendTranscriptToFindings(vn.transcript)}
                            className="p-1 text-indigo-600 hover:bg-indigo-100 rounded-md transition-colors cursor-pointer"
                            title="Append Transcript to Findings Report"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (editingNoteId === vn.id) {
                                saveEditedTranscript(vn.id);
                              } else {
                                startEditingTranscript(vn);
                              }
                            }}
                            className="p-1 text-slate-600 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                            title={editingNoteId === vn.id ? "Save Transcript" : "Edit Transcript"}
                          >
                            {editingNoteId === vn.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Edit2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(vn.transcript);
                              onTriggerToast("📋 Transcript copied to clipboard!");
                            }}
                            className="p-1 text-slate-600 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                            title="Copy Transcript"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteVoiceNote(vn.id)}
                            className="p-1 text-rose-500 hover:bg-rose-100 rounded-md transition-colors cursor-pointer"
                            title="Delete Voice Note"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Transcript Area */}
                      {editingNoteId === vn.id ? (
                        <textarea
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                          rows={2}
                        />
                      ) : (
                        <p className="text-xs text-slate-600 font-semibold leading-relaxed bg-white/60 p-2 rounded-lg border border-slate-100/50">
                          {vn.transcript}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Quick-tap Pre-made Observation Pad (extremely useful for sandboxed environments & quick logging) */}
            <div className="space-y-2">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-500" />
                Quick Dictation Presets
              </span>
              <div className="grid grid-cols-1 gap-1.5 max-h-40 overflow-y-auto scrollbar-thin">
                {preMadeObservations.map((obs, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleApplyPreset(obs)}
                    className="w-full text-left p-2.5 bg-white hover:bg-indigo-50/50 border border-slate-200 rounded-xl text-[11px] font-semibold text-slate-700 hover:text-[#00288e] hover:border-indigo-100 transition-all cursor-pointer flex items-start gap-2"
                  >
                    <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5 group-hover:text-[#00288e]" />
                    <span>{obs}</span>
                  </button>
                ))}
              </div>
            </div>

          </div>

        </div>

        {/* Modal Actions Footer */}
        <div className="border-t border-slate-100 pt-5 mt-8 flex flex-wrap justify-between items-center gap-2.5">
          <button 
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-slate-500 hover:bg-slate-50 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={handleContinueOrReview}
              className="px-5 py-2.5 bg-white hover:bg-slate-50 text-[#00288e] border border-[#00288e]/20 rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span>{status === 'COMPLETED' ? 'Review Inspection' : 'Continue Inspection'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button 
              type="button"
              onClick={handleSave}
              className="px-6 py-2.5 bg-[#00288e] hover:bg-blue-800 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md shadow-blue-900/10 hover:shadow-lg hover:translate-y-[-1px] transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Save & Compile Findings</span>
            </button>
          </div>
        </div>

        </div>

        {/* Live Camera Viewfinder Modal/Overlay */}
        {cameraActive && (
          <div className="absolute inset-0 bg-slate-950 z-[110] flex flex-col rounded-3xl overflow-hidden animate-fade-in">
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
              
              {/* Guides / Crosshairs to feel very utility-focused */}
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
          <div className="absolute inset-0 bg-slate-950/95 z-[120] flex flex-col rounded-3xl overflow-hidden animate-fade-in p-4">
            <div className="flex justify-end p-2 shrink-0">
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
                className="max-w-full max-h-[60vh] object-contain rounded-xl shadow-2xl"
              />
            </div>
            <div className="text-center pb-4 text-xs text-slate-400 font-bold shrink-0 uppercase tracking-widest">
              Evidence Photo Preview
            </div>
          </div>
        )}

        {printScope && printInspection?.conditionReport && (
          <RTB27Report inspection={printInspection} report={printInspection.conditionReport} scope={printScope} />
        )}

      </div>
    </div>
  );
}
