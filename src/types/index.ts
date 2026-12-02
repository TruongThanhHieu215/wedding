export type Role = 'admin' | 'manager' | 'user';

export type Side = 'groom' | 'bride';
export type GuestGroup = 'family' | 'friend' | 'colleague' | 'neighbor' | 'parentsFriend' | 'vip' | 'other';
export type RsvpStatus = 'pending' | 'confirmed' | 'declined';
export type PaymentMethod = 'cash' | 'transfer';
export type GiftStatus = 'none' | 'pending' | 'received';

export interface Guest {
  id: string;
  name: string;
  phone: string;
  side: Side;
  group: GuestGroup;
  /** Total heads including the guest (>= 1). */
  partySize: number;
  rsvp: RsvpStatus;
  invited: boolean;
  tableId: string | null;
  vegetarian: boolean;
  children: number;
  needsTransport: boolean;
  note: string;
  checkedIn: boolean;
  checkedInCount: number;
  giftAmount: number;
  giftMethod: PaymentMethod;
  giftStatus: GiftStatus;
  giftItem: string;
  updatedAt: string;
}

export interface WeddingTable {
  id: string;
  name: string;
  zone: string;
  capacity: number;
  note: string;
}

export type ExpenseCategory = 'venue' | 'catering' | 'decoration' | 'photo' | 'attire' | 'ring' | 'other';

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  estimated: number;
  actual: number;
  /** Amount already paid (deposit or full). */
  paid: number;
  dueDate: string;
  note: string;
}

export interface EventSettings {
  coupleName: string;
  eventDate: string;
  venue: string;
  defaultCapacity: number;
  plannedGuests: number;
  plannedTables: number;
  /** Catering price per table, used for the estimated budget when no expense rows exist. */
  pricePerTable: number;
}

export interface Activity {
  id: string;
  at: string;
  role: Role;
  message: string;
}

export interface Snapshot {
  guests: Guest[];
  tables: WeddingTable[];
  expenses: Expense[];
  settings: EventSettings;
  activities: Activity[];
}

export interface SeatLookupResult {
  name: string;
  side: Side;
  tableName: string | null;
  zone: string | null;
}

/** Which data source the UI is currently talking to. */
export type DataSource = 'mock' | 'v2' | 'legacy';
