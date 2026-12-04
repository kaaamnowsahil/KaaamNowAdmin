export type BusinessVerificationStatus = 'verified' | 'pending' | 'rejected';

export type Business = {
  id: string;
  userId: string;
  isActive: boolean;
  name: string;
  ownerName: string;
  contactName: string;
  phone: string;
  email: string | null;
  logoUrl: string | null;
  category: string | null;
  businessTypes: string[];
  address: string;
  locality: string;
  city: string;
  state: string;
  pinCode: string;
  verificationStatus: BusinessVerificationStatus;
  verificationNote: string | null;
  joinedAt: string | null;
  verifiedAt: string | null;
  rating: number;
  ratingCount: number;
};
