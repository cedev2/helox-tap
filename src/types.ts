/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum Language {
  EN = 'EN',
  RW = 'RW',
  FR = 'FR'
}

export enum TransactionType {
  TOP_UP = 'TOP_UP',
  FARE_DEDUCTION = 'FARE_DEDUCTION',
  REFUND = 'REFUND',
  OFFLINE_TAP = 'OFFLINE_TAP'
}

export enum TransactionStatus {
  SUCCESS = 'SUCCESS',
  PENDING = 'PENDING',
  FAILED = 'FAILED'
}

export enum PaymentMethod {
  MTN_MOMO = 'MTN_MOMO',
  AIRTEL_MONEY = 'AIRTEL_MONEY',
  BANK_CARD = 'BANK_CARD',
  VAL_NFC = 'VAL_NFC',
  VAL_QR = 'VAL_QR'
}

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  avatar: string;
}

export interface Wallet {
  balance: number;
  currency: string;
  lastUpdated: string;
}

export interface WalletTransaction {
  id: string;
  type: TransactionType;
  amount: number;
  timestamp: string;
  description: string;
  status: TransactionStatus;
  paymentMethod: PaymentMethod;
  reference?: string;
}

export interface BusRoute {
  id: string;
  line: string;
  name: string;
  fare: number;
  durationMinutes: number;
  stops: string[];
  capacityProgress: number; // e.g. 0.85 for 85% full
}

export interface BusArrival {
  routeId: string;
  line: string;
  name: string;
  arrivalTimeMinutes: number;
  status: 'Approaching' | 'On time' | 'Delayed';
}

export interface QRTicket {
  id: string;
  passengerName: string;
  routeId: string;
  routeName: string;
  fare: number;
  timestamp: string;
  expiresAt: string;
  qrPayload: string;
}

export interface SystemStats {
  revenueRwf: number;
  activePassengers: number;
  onlineValidators: number;
  fraudAlertCount: number;
}

export interface ValidatorLog {
  id: string;
  validatorId: string;
  busNumber: string;
  routeLine: string;
  passengerPhone: string;
  amount: number;
  timestamp: string;
  type: 'NFC' | 'QR';
  status: 'APPROVED' | 'REJECTED' | 'OFFLINE_QUEUED';
}

export interface AuditLog {
  id: string;
  action: string;
  details: string;
  timestamp: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: 'WALLET' | 'TRIP' | 'SECURITY';
}
