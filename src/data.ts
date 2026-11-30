import { PersonalInfo, CredentialItem, InspectionItem, FAQItem, InspectedRoom, ConditionReport, ConditionReportRoom, KeyControlItem, RoomItem } from './types';

// Standard set of rooms walked through during every property inspection.
// Since properties don't yet store a configurable room layout, this fixed
// list is used to populate the "On-Site Progress" checklist for every inspection.
export const STANDARD_INSPECTION_ROOMS = [
  'Living Room',
  'Kitchen',
  'Dining Room',
  'Master Bedroom',
  'Bedroom 2',
  'Bathroom',
  'Exterior',
];

export const getStandardRooms = (): InspectedRoom[] =>
  STANDARD_INSPECTION_ROOMS.map(name => ({
    id: `room-${name.toLowerCase().replace(/\s+/g, '-')}`,
    name,
    completed: false,
  }));

// RTB-27 style "Move-In/Move-Out Condition Report" room + item template.
// Each room section is lettered (J-V) with its own checklist of items, each
// item tracking a condition independently for the move-in AND move-out passes.
export const RTB27_ROOM_TEMPLATE: { id: string; name: string; items: string[] }[] = [
  { id: 'J', name: 'Entry', items: ['Walls and Trim', 'Ceilings', 'Closets', 'Lighting Fixtures/Ceiling fan/Bulbs', 'Windows/Coverings/Screens', 'Electrical Outlets', 'Floor carpets'] },
  { id: 'K', name: 'Kitchen', items: ['Ceiling', 'Walls and trim', 'Floor/Carpet', 'Countertop', 'Cabinets and Doors', 'Stove/Stove Top', 'Oven', 'Exhaust Hood and Fan', 'Taps, Sink and Stoppers', 'Refrigerator', 'Crisper/Shelves', 'Freezer', 'Door/Exterior', 'Closet(s)', 'Dishwasher', 'Lighting Fixtures/Bulbs', 'Windows/Coverings/Screens', 'Electrical Outlets'] },
  { id: 'L', name: 'Living Room', items: ['Ceiling', 'Walls and Trim', 'Floor/Carpet', 'Air Conditioner/Cover', 'Fireplace', 'TV Cable/Adaptor', 'Closet(s)', 'Lighting Fixtures/Ceiling Fans/Bulbs', 'Window/Coverings/Screens', 'Electrical Outlets'] },
  { id: 'M', name: 'Dining Room', items: ['Walls and Trim', 'Ceilings', 'Floor/Carpets', 'Lighting Fixtures/Ceiling fan/Bulbs', 'Windows/Coverings/Screens', 'Electrical Outlets'] },
  { id: 'N', name: 'Stairwell and Hall', items: ['Treads and Landings', 'Railing/Bannister', 'Walls and trim', 'Ceilings', 'Closets', 'Lighting Fixtures/Bulbs', 'Windows/Coverings/Screens', 'Electrical Outlets'] },
  { id: 'O', name: 'Main Bathroom', items: ['Ceiling', 'Walls and Trim', 'Floor/Carpet', 'Cabinets and Mirror', 'Tub/Shower/Taps/Stopper', 'Sink/Stopper/Taps', 'Toilet', 'Door', 'Lighting Fixtures/Ceiling Fans/Bulbs', 'Window/Coverings/Screens', 'Electrical Outlets'] },
  { id: 'P', name: 'Master Bedroom (1)', items: ['Ceiling', 'Walls and Trim', 'Floor/Carpet', 'Closet(s)', 'Doors', 'Lighting Fixtures/Ceiling Fans/Bulbs', 'Window/Coverings/Screens', 'Electrical Outlets'] },
  { id: 'Q', name: 'Bedroom (2)', items: ['Walls and Trim', 'Ceilings', 'Floor/Carpets', 'Closet(s)', 'Door', 'Lighting Fixtures/Ceiling fan/Bulbs', 'Windows/Coverings/Screens', 'Electrical Outlets'] },
  { id: 'R', name: 'Exterior', items: ['Front and Rear Entrances', 'Patio/Balcony Doors', 'Garbage Containers', 'Glass and Frames', 'Stucco and/or siding', 'Lighting Fixtures/Bulbs', 'Grounds and Walks', 'Electrical Outlets'] },
  { id: 'S', name: 'Utility Room', items: ['Washer/Dryer', 'Electrical Outlets'] },
  { id: 'T', name: 'Garage or Parking Area', items: ['Electrical Outlets'] },
  { id: 'U', name: 'Basement', items: ['Stair and Stairwell', 'Walls and Floor/Carpet', 'Furnace, Water Heater, Plumbing', 'Windows/Coverings/Screens', 'Lighting Fixtures/Bulbs', 'Electrical outlets'] },
  { id: 'V', name: 'Storage', items: ['Additional items'] },
];

export const getConditionReportRooms = (): ConditionReportRoom[] =>
  RTB27_ROOM_TEMPLATE.map(room => ({
    id: room.id,
    categoryId: room.id,
    name: room.name,
    moveInCompleted: false,
    moveOutCompleted: false,
    moveInSkipped: false,
    moveOutSkipped: false,
    items: room.items.map((label): RoomItem => ({
      label,
      moveIn: { comment: '', code: undefined, photos: [] },
      moveOut: { comment: '', code: undefined, photos: [] },
    })),
  }));

// Creates a new room instance for an existing RTB-27 category (e.g. a second
// Bedroom). Clones the category's item template with blank code/comment/photos
// (not the existing instance's entered values) and numbers the name based on
// how many instances of that category already exist.
export const createRoomInstance = (categoryId: string, existingRooms: ConditionReportRoom[]): ConditionReportRoom => {
  const template = RTB27_ROOM_TEMPLATE.find(room => room.id === categoryId);
  if (!template) {
    throw new Error(`Unknown room category: ${categoryId}`);
  }
  const instanceCount = existingRooms.filter(room => room.categoryId === categoryId).length;
  const baseName = template.name.replace(/\s*\(\d+\)\s*$/, '').trim();
  return {
    id: `${categoryId}-${Date.now()}`,
    categoryId,
    name: `${baseName} ${instanceCount + 1}`,
    moveInCompleted: false,
    moveOutCompleted: false,
    moveInSkipped: false,
    moveOutSkipped: false,
    items: template.items.map((label): RoomItem => ({
      label,
      moveIn: { comment: '', code: undefined, photos: [] },
      moveOut: { comment: '', code: undefined, photos: [] },
    })),
  };
};

const emptyConditionReportAddress = () => ({
  firstName: '',
  lastName: '',
  unit: '',
  street: '',
  city: '',
  province: '',
  postalCode: '',
  email: '',
});

export const createDefaultKeyControls = (): KeyControlItem[] => [
  { type: 'Building entrance keys', issuedStart: 0, returnedEnd: 0 },
  { type: 'Rental unit entrance main locks', issuedStart: 0, returnedEnd: 0 },
  { type: 'Rental unit deadbolt', issuedStart: 0, returnedEnd: 0 },
  { type: 'Parking remote control', issuedStart: 0, returnedEnd: 0 },
];

export const withDefaultKeyControls = (saved: KeyControlItem[] = []): KeyControlItem[] => {
  const defaults = createDefaultKeyControls();
  const defaultTypes = new Set(defaults.map(item => item.type));
  const savedByType = new Map(saved.map(item => [item.type, item]));
  return [
    ...defaults.map(item => savedByType.get(item.type) ?? item),
    ...saved.filter(item => !defaultTypes.has(item.type)),
  ];
};

export const createEmptyConditionReport = (unitAddress: string): ConditionReport => ({
  phase: 'MOVE_IN',
  landlordNames: [],
  landlordAddress: emptyConditionReportAddress(),
  tenantNames: [],
  unitAddress: { ...emptyConditionReportAddress(), street: unitAddress },
  dates: {},
  participants: {},
  rooms: getConditionReportRooms(),
  moveInNotes: '',
  moveOutNotes: '',
  keysAndControls: createDefaultKeyControls(),
  repairsStartOfTenancy: [],
  repairsEndOfTenancy: [],
  damageEndOfTenancy: [],
  agreements: {
    tenantMoveInDisagreeReason: '',
    tenantMoveOutDisagreeReason: '',
    depositDeductions: { securityDeposit: 0, petDeposit: 0, items: [] },
  },
  signatures: {},
  forwardingAddress: emptyConditionReportAddress(),
  landlordEndOfTenancyAddress: emptyConditionReportAddress(),
});


export const initialProfile: PersonalInfo = {
  fullName: 'Marcus Thompson',
  email: 'm.thompson@proinspect.com',
  phone: '+1 (555) 923-4410',
  timezone: 'Central Standard Time (CST)',
  avatarUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuBAbo2K_N_Ec9ACPbwE3mhSiczHJ-PbLOLj7N8ofTbVJesncyYu0cZuImuj3f1clu6Xyo-LWwUD_WOuLF1BxNvsNdPOS-4viE8LbpjT0zC3d_w_ojX1L72O7HjTS_Npz72QrlgBTdtG3Sl3XqWTdDUS2rb9B0Fbnr-oG6VMUEykZ-T0Mu1hdHr7p_7_z8Ij-pwuGDWp72kx73sELA0X8mnsSH77V8eCpFchbjNcRbtkzGjKpV-wGFTaZ2NpvBoAk8G1yYJ60CZ78No',
};

export const initialCredentials: CredentialItem[] = [
  {
    id: 'cred-1',
    type: 'TREC Property Inspector',
    licenseId: 'TX-98234-A',
    expiryDate: 'Dec 15, 2025',
    status: 'ACTIVE',
  },
  {
    id: 'cred-2',
    type: 'Lead-Based Paint Certification',
    licenseId: 'LBP-11029',
    expiryDate: 'Jan 20, 2024',
    status: 'EXPIRING SOON',
  },
  {
    id: 'cred-3',
    type: 'WDI/Termite Technician',
    licenseId: 'WDI-4458',
    expiryDate: 'May 12, 2026',
    status: 'ACTIVE',
  },
];

export const initialInspections: InspectionItem[] = [
  {
    id: 'insp-1',
    propertyName: 'Oakwood Luxury Apartments',
    address: '402 Oakwood Dr, Suite 100, Austin, TX',
    date: 'Jun 25, 2026',
    inspectorName: 'Marcus Thompson',
    status: 'COMPLETED',
    score: 94,
    type: 'Full Structural',
    clientName: 'Sarah Jenkins (Oakwood Property Management)',
    photos: [
      'https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=600&q=80',
      'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=600&q=80'
    ],
    subtasks: [
      { id: 'sub-1-1', title: 'Verify load-bearing walls integrity', completed: true },
      { id: 'sub-1-2', title: 'Assess foundation alignment & cracks', completed: true },
      { id: 'sub-1-3', title: 'Inspect roof truss & support columns', completed: true },
      { id: 'sub-1-4', title: 'Test structural concrete moisture levels', completed: true }
    ],
    rooms: STANDARD_INSPECTION_ROOMS.map((name) => ({
      id: `room-${name.toLowerCase().replace(/\s+/g, '-')}`,
      name,
      completed: true
    })),
    progressNotes: 'Full walkthrough complete. All rooms verified with no outstanding access issues. Property manager confirmed all utilities were on during the audit.',
    voiceNotes: [
      {
        id: 'vn-1-1',
        transcript: 'Completed primary structural evaluation of Oakwood Luxury Apartments. No significant foundation cracking found. Roof trusses look secure, but minor shingle wear was noted on the southern side.',
        createdAt: '2026-06-25T14:30:00Z',
        duration: 24
      }
    ]
  },
  {
    id: 'insp-2',
    propertyName: 'Westside Commercial Plaza',
    address: '1090 Westside Blvd, Building B, Austin, TX',
    date: 'Jun 28, 2026',
    inspectorName: 'Marcus Thompson',
    status: 'IN_PROGRESS',
    type: 'WDI / Termite',
    clientName: 'David Miller (Westside Commerce Ltd)',
    photos: [
      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=600&q=80'
    ],
    subtasks: [
      { id: 'sub-2-1', title: 'Check perimeter soil and mulch beds', completed: true },
      { id: 'sub-2-2', title: 'Probe sub-floor wood frames & joists', completed: true },
      { id: 'sub-2-3', title: 'Inspect wall voids near plumbing penetrations', completed: false },
      { id: 'sub-2-4', title: 'Set up moisture monitoring sensors', completed: false }
    ],
    rooms: STANDARD_INSPECTION_ROOMS.map((name, idx) => ({
      id: `room-${name.toLowerCase().replace(/\s+/g, '-')}`,
      name,
      completed: idx < 3
    })),
    progressNotes: 'Kitchen and dining areas cleared. Still need access to the master bedroom closet and rear exterior wall before sign-off.',
    voiceNotes: [
      {
        id: 'vn-2-1',
        transcript: 'Checked sub-floor joists under kitchen area. High moisture readings detected around the main sink drain stack. Recommend termite moisture barriers.',
        createdAt: '2026-06-28T10:15:00Z',
        duration: 18
      }
    ]
  },
  {
    id: 'insp-3',
    propertyName: 'Summit Ridge Residential Complex',
    address: '8910 Summit Ridge Rd, Austin, TX',
    date: 'Jul 02, 2026',
    inspectorName: 'Marcus Thompson',
    status: 'SCHEDULED',
    type: 'Lead-Based Paint',
    clientName: 'Elena Rostova (Summit Ridge HOA)',
    photos: [],
    rooms: getStandardRooms(),
    progressNotes: '',
    subtasks: [
      { id: 'sub-3-1', title: 'Calibrate XRF analyzer gun', completed: false },
      { id: 'sub-3-2', title: 'Take core paint samples from window sills', completed: false },
      { id: 'sub-3-3', title: 'Test kitchen trim and cabinet finishes', completed: false },
      { id: 'sub-3-4', title: 'Assess exterior door frame paint layers', completed: false }
    ]
  },
  {
    id: 'insp-4',
    propertyName: 'Cedar Park Townhomes - Unit 12',
    address: '215 Cedar Park Ln, Unit 12, Austin, TX',
    date: 'Jul 05, 2026',
    inspectorName: 'Marcus Thompson',
    status: 'IN_PROGRESS',
    type: 'Move-In/Move-Out Condition Report',
    clientName: 'Priya Nair (Cedar Park Rentals)',
    photos: [],
    conditionReport: (() => {
      const report = createEmptyConditionReport('215 Cedar Park Ln, Unit 12, Austin, TX');
      report.rooms = report.rooms.map((room, idx) => idx < 4 ? { ...room, moveInCompleted: true } : room);
      report.dates = { possessionDate: 'Jul 05, 2026', moveInInspectionDate: 'Jul 05, 2026' };
      report.tenantNames = ['Jordan Reyes'];
      report.landlordNames = ['Priya Nair'];
      return report;
    })(),
  },
];

export const faqs: FAQItem[] = [
  {
    question: 'Can I change plans at any time?',
    answer: 'Yes, you can upgrade or downgrade your plan at any time through your dashboard. Changes to pricing will be reflected in your next billing cycle.',
  },
  {
    question: 'Is there a free trial available?',
    answer: 'Absolutely. We offer a 14-day full-featured trial for our Team plan. No credit card is required to get started and test out our utility-focused inspection tools.',
  },
  {
    question: 'How does the storage limit work?',
    answer: 'Storage refers to the total file size of photos and documents uploaded across all inspections. 1GB typically covers hundreds of high-resolution property photos.',
  },
  {
    question: 'Do you offer discounts for non-profits?',
    answer: 'Yes, we support housing charities and non-profit organizations. Please contact our support team with your documentation to receive a 30% discount on any annual plan.',
  },
];

export const comparisonFeatures = [
  { name: 'Monthly Reports', solo: '10', team: 'Unlimited', enterprise: 'Unlimited' },
  { name: 'Photo Evidence', solo: 'Basic', team: 'Advanced Markup', enterprise: 'Pro Editing Toolset' },
  { name: 'Team Members', solo: '1', team: 'Up to 5', enterprise: 'Custom' },
  { name: 'Integrations', solo: '—', team: 'Basic CRM', enterprise: 'Full API / Zapier' },
  { name: 'Support', solo: 'Email', team: 'Priority Email', enterprise: '24/7 Dedicated Support' },
];
