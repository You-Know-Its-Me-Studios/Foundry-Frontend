export interface SellerPayout {
  attempts: {
    id: string;
    attempt: number;
    amount: number;
    currency: string;
    status: string;
    destination: string | null;
    arrivalAt: string;
    failure?: string;
    fee: number | null;
    error?: string;
  }[];
  id: string;
  amount: number;
  currency: string;
  stage: string;
  scheduledAt: string;
  destination: string | null;
  transferredAt?: string;
  payoutStatus?: string;
  payoutAmount?: number;
  payoutId?: string;
  transferId?: string;
  arrivalAt?: string;
  payoutFailure?: string;
  error?: string;
  reversed?: number;
  allocations: {
    source: string;
    orderId: string;
    amount: number;
    breakdown?: {
      sales: number;
      tax: number;
      commission: number;
      processingFees: number;
      refunds: number;
      net: number;
    };
  }[];
}
export interface SellerPayouts {
  hasHistory?: boolean;
  paymentReady?: boolean;
  reconciliationPending: boolean;
  currency: string;
  available: number;
  pending: number;
  held: number;
  outstanding: number;
  nextAt: string | null;
  nextAmount: number;
  schedule: { weekday: number; hour: number; timezone: string } | null;
  destination: string | null;
  payoutRequirements: string | null;
  destinations: {
    channel: string;
    destination: string | null;
    requirements: string | null;
  }[];
  holds: {
    amount: number;
    reason: string;
    releaseAt: string | null;
    orderId: string;
  }[];
  history: SellerPayout[];
  historyPage: number;
  historyPages: number;
  debts: {
    id: string;
    amount: number;
    remaining: number;
    repaid: number;
    coveredByFoundry: number;
    currency: string;
    dueAt: string;
    reason: string;
    suspensionEligible: boolean;
  }[];
  repayments: {
    id: string;
    amount: number;
    currency: string;
    state: string;
    createdAt: string;
    checkoutUrl?: string;
  }[];
  breakdown: {
    sales: number;
    commission: number;
    processingFees: number;
    refunds: number;
    tax: number;
  };
  journal: {
    id: string;
    kind: string;
    amount: number;
    currency: string;
    createdAt: string;
    orderId?: string;
  }[];
}
export interface SellerPayoutDetails extends SellerPayout {
  adjustments: SellerPayouts["journal"];
}
