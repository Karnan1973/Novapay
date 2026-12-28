import type { BillerCategory, DthPlan, RechargePlan } from './types';

export const ASSETS = {
  heroBanner: '/src/assets/images/upi_banner_hero_1798437695057.jpg',
  userAvatar: '/src/assets/images/user_avatar_portrait_1798437696505.jpg',
  rewardsLifestyle: '/src/assets/images/bill_rewards_lifestyle_1798437696013.jpg',
  fastagHighway: '/src/assets/images/fastag_transit_scene_1798437693216.jpg',
} as const;

export const BILL_CATEGORY_META: Record<
  BillerCategory,
  {
    label: string;
    shortLabel: string;
    accountLabel: string;
    accountPlaceholder: string;
    providers: string[];
    defaultAmount: number;
    sampleCircle: string;
  }
> = {
  mobile: {
    label: 'Mobile Recharge',
    shortLabel: 'Mobile',
    accountLabel: '10-digit Mobile Number',
    accountPlaceholder: '98401 22310',
    providers: ['Jio', 'Airtel', 'Vi', 'BSNL'],
    defaultAmount: 299,
    sampleCircle: 'Tamil Nadu',
  },
  dth: {
    label: 'DTH & TV Recharge',
    shortLabel: 'DTH / TV',
    accountLabel: 'Subscriber / VC Number',
    accountPlaceholder: '1029384756',
    providers: ['Tata Play', 'Airtel Digital TV', 'Dish TV', 'Sun Direct', 'd2h'],
    defaultAmount: 360,
    sampleCircle: 'South Pack HD',
  },
  electricity: {
    label: 'Electricity Bill',
    shortLabel: 'Electricity',
    accountLabel: 'Consumer / Service Number',
    accountPlaceholder: '05-114-008-429',
    providers: ['TANGEDCO (TN)', 'BESCOM', 'Tata Power', 'Adani Electricity', 'MSEDCL', 'BSES Rajdhani'],
    defaultAmount: 1480,
    sampleCircle: 'Domestic LT',
  },
  broadband: {
    label: 'Broadband & WiFi',
    shortLabel: 'Broadband',
    accountLabel: 'Account / Landline ID',
    accountPlaceholder: 'ACT-77829104',
    providers: ['JioFiber', 'Airtel Xstream', 'ACT Fibernet', 'BSNL Fiber', 'Hathway'],
    defaultAmount: 999,
    sampleCircle: '150 Mbps Unlimited',
  },
  water: {
    label: 'Water Bill',
    shortLabel: 'Water',
    accountLabel: 'CAN / Meter Number',
    accountPlaceholder: 'WTR-4489201',
    providers: ['CMWSSB Metro Water', 'BWSSB', 'Delhi Jal Board', 'HMWSSB', 'Municipal Corp'],
    defaultAmount: 420,
    sampleCircle: 'Residential',
  },
  gas: {
    label: 'Piped Gas & Cylinder',
    shortLabel: 'Gas',
    accountLabel: 'CA / LPG Consumer ID',
    accountPlaceholder: 'LPG-80234911',
    providers: ['Indane Gas', 'HP Gas', 'Bharat Gas', 'IGL Piped Gas', 'Mahanagar Gas'],
    defaultAmount: 903,
    sampleCircle: '14.2 kg Domestic',
  },
  fastag: {
    label: 'FASTag Recharge',
    shortLabel: 'FASTag',
    accountLabel: 'Vehicle Registration No.',
    accountPlaceholder: 'TN09CD4829',
    providers: ['ICICI Bank FASTag', 'HDFC Bank FASTag', 'Axis Bank FASTag', 'IDFC First FASTag', 'SBI FASTag'],
    defaultAmount: 500,
    sampleCircle: 'Car / Jeep / Van',
  },
  credit_card: {
    label: 'Credit Card Bill',
    shortLabel: 'Credit Card',
    accountLabel: 'Last 4 digits & Name',
    accountPlaceholder: '4492',
    providers: ['HDFC Bank Card', 'ICICI Bank Card', 'SBI Card', 'Axis Bank Card', 'Kotak Card'],
    defaultAmount: 6420,
    sampleCircle: 'Statement Due',
  },
  insurance: {
    label: 'Insurance Premium',
    shortLabel: 'Insurance',
    accountLabel: 'Policy Number',
    accountPlaceholder: 'LIC-74920118',
    providers: ['LIC of India', 'HDFC Life', 'ICICI Prudential', 'Star Health', 'Bajaj Allianz'],
    defaultAmount: 2850,
    sampleCircle: 'Monthly Premium',
  },
  rent: {
    label: 'House Rent',
    shortLabel: 'Rent',
    accountLabel: 'Landlord UPI ID',
    accountPlaceholder: 'landlord@okaxis',
    providers: ['Home Rent Transfer', 'Society Maintenance', 'Office Lease'],
    defaultAmount: 14500,
    sampleCircle: 'Monthly Rent',
  },
};

export const INDIAN_BANKS = [
  { name: 'HDFC Bank', ifscPrefix: 'HDFC000', color: '#1E3A8A', handle: '@okhdfcbank' },
  { name: 'State Bank of India', ifscPrefix: 'SBIN000', color: '#0369A1', handle: '@oksbi' },
  { name: 'ICICI Bank', ifscPrefix: 'ICIC000', color: '#B45309', handle: '@okicici' },
  { name: 'Axis Bank', ifscPrefix: 'UTIB000', color: '#831843', handle: '@okaxis' },
  { name: 'Kotak Mahindra Bank', ifscPrefix: 'KKBK000', color: '#991B1B', handle: '@kotak' },
  { name: 'Canara Bank', ifscPrefix: 'CNRB000', color: '#0F766E', handle: '@cnrb' },
];

export type BankCategory =
  | 'Public'
  | 'Private'
  | 'Small Finance'
  | 'Payments'
  | 'Foreign'
  | 'Cooperative';

export const BANK_CATEGORIES: ('All' | BankCategory)[] = [
  'All',
  'Public',
  'Private',
  'Small Finance',
  'Payments',
  'Foreign',
  'Cooperative',
];

export interface ResolvedIfscInfo {
  ifsc: string;
  bankName: string;
  branchName: string;
  color: string;
  handle: string;
  network: 'rupay' | 'visa' | 'mastercard';
  category?: BankCategory;
  city?: string;
  state?: string;
  source?: 'live' | 'directory' | 'prefix';
}

export const BANK_SEARCH_DIRECTORY: ResolvedIfscInfo[] = [
  // Public Sector Banks (12)
  { ifsc: 'SBIN0004192', bankName: 'State Bank of India', branchName: 'Chennai T Nagar', city: 'Chennai', state: 'Tamil Nadu', category: 'Public', color: '#0369A1', handle: '@oksbi', network: 'rupay', source: 'directory' },
  { ifsc: 'BARB0001040', bankName: 'Bank of Baroda', branchName: 'Vadodara Alkapuri', city: 'Vadodara', state: 'Gujarat', category: 'Public', color: '#C2410C', handle: '@barodampay', network: 'rupay', source: 'directory' },
  { ifsc: 'BKID0008001', bankName: 'Bank of India', branchName: 'Mumbai Fort Main', city: 'Mumbai', state: 'Maharashtra', category: 'Public', color: '#1E3A8A', handle: '@boi', network: 'rupay', source: 'directory' },
  { ifsc: 'MAHB0000001', bankName: 'Bank of Maharashtra', branchName: 'Pune Bajirao Road', city: 'Pune', state: 'Maharashtra', category: 'Public', color: '#0369A1', handle: '@mahb', network: 'rupay', source: 'directory' },
  { ifsc: 'CNRB0001420', bankName: 'Canara Bank', branchName: 'Melur Main Branch', city: 'Madurai', state: 'Tamil Nadu', category: 'Public', color: '#0F766E', handle: '@cnrb', network: 'rupay', source: 'directory' },
  { ifsc: 'CBIN0280001', bankName: 'Central Bank of India', branchName: 'Mumbai Main Office', city: 'Mumbai', state: 'Maharashtra', category: 'Public', color: '#1D4ED8', handle: '@cbin', network: 'rupay', source: 'directory' },
  { ifsc: 'IDIB000M102', bankName: 'Indian Bank', branchName: 'Madurai Main', city: 'Madurai', state: 'Tamil Nadu', category: 'Public', color: '#1D4ED8', handle: '@indianbk', network: 'rupay', source: 'directory' },
  { ifsc: 'IOBA0000105', bankName: 'Indian Overseas Bank', branchName: 'Chennai Anna Salai', city: 'Chennai', state: 'Tamil Nadu', category: 'Public', color: '#1E40AF', handle: '@iob', network: 'rupay', source: 'directory' },
  { ifsc: 'PSIB0000001', bankName: 'Punjab & Sind Bank', branchName: 'Delhi Rajendra Place', city: 'New Delhi', state: 'Delhi', category: 'Public', color: '#065F46', handle: '@psb', network: 'rupay', source: 'directory' },
  { ifsc: 'PUNB0001020', bankName: 'Punjab National Bank', branchName: 'Delhi Connaught Place', city: 'New Delhi', state: 'Delhi', category: 'Public', color: '#7C2D12', handle: '@pnb', network: 'rupay', source: 'directory' },
  { ifsc: 'UCBA0000001', bankName: 'UCO Bank', branchName: 'Kolkata Main', city: 'Kolkata', state: 'West Bengal', category: 'Public', color: '#0E7490', handle: '@uco', network: 'rupay', source: 'directory' },
  { ifsc: 'UBIN0001024', bankName: 'Union Bank of India', branchName: 'Hyderabad Banjara Hills', city: 'Hyderabad', state: 'Telangana', category: 'Public', color: '#3730A3', handle: '@unionbank', network: 'rupay', source: 'directory' },

  // Private Sector Banks (21)
  { ifsc: 'HDFC0001204', bankName: 'HDFC Bank', branchName: 'Madurai Anna Nagar', city: 'Madurai', state: 'Tamil Nadu', category: 'Private', color: '#1E3A8A', handle: '@okhdfcbank', network: 'visa', source: 'directory' },
  { ifsc: 'ICIC0001822', bankName: 'ICICI Bank', branchName: 'Bengaluru Indiranagar', city: 'Bengaluru', state: 'Karnataka', category: 'Private', color: '#92400E', handle: '@okicici', network: 'mastercard', source: 'directory' },
  { ifsc: 'UTIB0000411', bankName: 'Axis Bank', branchName: 'Coimbatore RS Puram', city: 'Coimbatore', state: 'Tamil Nadu', category: 'Private', color: '#831843', handle: '@okaxis', network: 'visa', source: 'directory' },
  { ifsc: 'KKBK0000958', bankName: 'Kotak Mahindra Bank', branchName: 'Mumbai Bandra West', city: 'Mumbai', state: 'Maharashtra', category: 'Private', color: '#991B1B', handle: '@kotak', network: 'visa', source: 'directory' },
  { ifsc: 'IDFB0001012', bankName: 'IDFC First Bank', branchName: 'Pune FC Road', city: 'Pune', state: 'Maharashtra', category: 'Private', color: '#7F1D1D', handle: '@idfcfirst', network: 'visa', source: 'directory' },
  { ifsc: 'INDB0000215', bankName: 'IndusInd Bank', branchName: 'Kochi MG Road', city: 'Kochi', state: 'Kerala', category: 'Private', color: '#4C1D95', handle: '@indus', network: 'mastercard', source: 'directory' },
  { ifsc: 'YESB0000308', bankName: 'Yes Bank', branchName: 'Noida Sector 18', city: 'Noida', state: 'Uttar Pradesh', category: 'Private', color: '#1D4ED8', handle: '@ybl', network: 'visa', source: 'directory' },
  { ifsc: 'FDRL0001001', bankName: 'Federal Bank', branchName: 'Aluva Main', city: 'Aluva', state: 'Kerala', category: 'Private', color: '#1E3A8A', handle: '@federal', network: 'visa', source: 'directory' },
  { ifsc: 'BDBL0001001', bankName: 'Bandhan Bank', branchName: 'Kolkata Park Street', city: 'Kolkata', state: 'West Bengal', category: 'Private', color: '#1E40AF', handle: '@bandhan', network: 'rupay', source: 'directory' },
  { ifsc: 'CSBK0000001', bankName: 'CSB Bank', branchName: 'Thrissur Main', city: 'Thrissur', state: 'Kerala', category: 'Private', color: '#1E3A8A', handle: '@csb', network: 'rupay', source: 'directory' },
  { ifsc: 'CIUB0000001', bankName: 'City Union Bank', branchName: 'Kumbakonam Main', city: 'Kumbakonam', state: 'Tamil Nadu', category: 'Private', color: '#7C2D12', handle: '@cub', network: 'rupay', source: 'directory' },
  { ifsc: 'DCBL0000001', bankName: 'DCB Bank', branchName: 'Mumbai Peninsula', city: 'Mumbai', state: 'Maharashtra', category: 'Private', color: '#0F766E', handle: '@dcb', network: 'visa', source: 'directory' },
  { ifsc: 'DLXB0000001', bankName: 'Dhanlaxmi Bank', branchName: 'Thrissur Naickanal', city: 'Thrissur', state: 'Kerala', category: 'Private', color: '#581C87', handle: '@dlxb', network: 'rupay', source: 'directory' },
  { ifsc: 'IBKL0000001', bankName: 'IDBI Bank', branchName: 'Mumbai Cuffe Parade', city: 'Mumbai', state: 'Maharashtra', category: 'Private', color: '#065F46', handle: '@idbi', network: 'rupay', source: 'directory' },
  { ifsc: 'JAKA0000001', bankName: 'Jammu & Kashmir Bank', branchName: 'Srinagar Residency Rd', city: 'Srinagar', state: 'Jammu & Kashmir', category: 'Private', color: '#1E3A8A', handle: '@jkb', network: 'rupay', source: 'directory' },
  { ifsc: 'KARB0000001', bankName: 'Karnataka Bank', branchName: 'Mangaluru Kodialbail', city: 'Mangaluru', state: 'Karnataka', category: 'Private', color: '#991B1B', handle: '@kbl', network: 'rupay', source: 'directory' },
  { ifsc: 'KVBL0001101', bankName: 'Karur Vysya Bank', branchName: 'Karur Main Branch', city: 'Karur', state: 'Tamil Nadu', category: 'Private', color: '#064E3B', handle: '@kvb', network: 'rupay', source: 'directory' },
  { ifsc: 'NTBL0000001', bankName: 'Nainital Bank', branchName: 'Nainital Mall Road', city: 'Nainital', state: 'Uttarakhand', category: 'Private', color: '#92400E', handle: '@ntbl', network: 'rupay', source: 'directory' },
  { ifsc: 'RATN0000001', bankName: 'RBL Bank', branchName: 'Kolhapur Shahupuri', city: 'Kolhapur', state: 'Maharashtra', category: 'Private', color: '#1E3A8A', handle: '@rbl', network: 'mastercard', source: 'directory' },
  { ifsc: 'SIBL0000001', bankName: 'South Indian Bank', branchName: 'Thrissur Round South', city: 'Thrissur', state: 'Kerala', category: 'Private', color: '#991B1B', handle: '@sib', network: 'rupay', source: 'directory' },
  { ifsc: 'TMBL0000001', bankName: 'Tamilnad Mercantile Bank', branchName: 'Thoothukudi Main', city: 'Thoothukudi', state: 'Tamil Nadu', category: 'Private', color: '#581C87', handle: '@tmb', network: 'rupay', source: 'directory' },

  // Small Finance Banks (11)
  { ifsc: 'AUBL0002011', bankName: 'AU Small Finance Bank', branchName: 'Jaipur Malviya Nagar', city: 'Jaipur', state: 'Rajasthan', category: 'Small Finance', color: '#4C1D95', handle: '@aubank', network: 'visa', source: 'directory' },
  { ifsc: 'CLBL0000001', bankName: 'Capital Small Finance Bank', branchName: 'Jalandhar Civil Lines', city: 'Jalandhar', state: 'Punjab', category: 'Small Finance', color: '#1E40AF', handle: '@csfb', network: 'rupay', source: 'directory' },
  { ifsc: 'ESFB0001001', bankName: 'Equitas Small Finance Bank', branchName: 'Chennai Mount Road', city: 'Chennai', state: 'Tamil Nadu', category: 'Small Finance', color: '#0369A1', handle: '@equitas', network: 'rupay', source: 'directory' },
  { ifsc: 'ESMF0001001', bankName: 'ESAF Small Finance Bank', branchName: 'Mannuthy Main', city: 'Thrissur', state: 'Kerala', category: 'Small Finance', color: '#0F766E', handle: '@esaf', network: 'rupay', source: 'directory' },
  { ifsc: 'JSFB0004001', bankName: 'Jana Small Finance Bank', branchName: 'Bengaluru Koramangala', city: 'Bengaluru', state: 'Karnataka', category: 'Small Finance', color: '#7C2D12', handle: '@janabank', network: 'rupay', source: 'directory' },
  { ifsc: 'NESF0000001', bankName: 'North East Small Finance Bank', branchName: 'Guwahati Dispur', city: 'Guwahati', state: 'Assam', category: 'Small Finance', color: '#065F46', handle: '@nesfb', network: 'rupay', source: 'directory' },
  { ifsc: 'SMCB0001001', bankName: 'Shivalik Small Finance Bank', branchName: 'Saharanpur Court Rd', city: 'Saharanpur', state: 'Uttar Pradesh', category: 'Small Finance', color: '#1E3A8A', handle: '@shivalik', network: 'rupay', source: 'directory' },
  { ifsc: 'SURY0000001', bankName: 'Suryoday Small Finance Bank', branchName: 'Navi Mumbai Belapur', city: 'Navi Mumbai', state: 'Maharashtra', category: 'Small Finance', color: '#C2410C', handle: '@suryoday', network: 'rupay', source: 'directory' },
  { ifsc: 'UJVN0001001', bankName: 'Ujjivan Small Finance Bank', branchName: 'Bengaluru Electronic City', city: 'Bengaluru', state: 'Karnataka', category: 'Small Finance', color: '#0F766E', handle: '@ujjivan', network: 'rupay', source: 'directory' },
  { ifsc: 'UNBA0000001', bankName: 'Unity Small Finance Bank', branchName: 'Mumbai Lower Parel', city: 'Mumbai', state: 'Maharashtra', category: 'Small Finance', color: '#3730A3', handle: '@unitybank', network: 'rupay', source: 'directory' },
  { ifsc: 'UTKS0001001', bankName: 'Utkarsh Small Finance Bank', branchName: 'Varanasi Lanka', city: 'Varanasi', state: 'Uttar Pradesh', category: 'Small Finance', color: '#581C87', handle: '@utkarsh', network: 'rupay', source: 'directory' },

  // Payments Banks (6)
  { ifsc: 'AIRP0000001', bankName: 'Airtel Payments Bank', branchName: 'Gurugram HQ', city: 'Gurugram', state: 'Haryana', category: 'Payments', color: '#991B1B', handle: '@airtel', network: 'mastercard', source: 'directory' },
  { ifsc: 'IPOS0000001', bankName: 'India Post Payments Bank', branchName: 'New Delhi Sansad Marg', city: 'New Delhi', state: 'Delhi', category: 'Payments', color: '#92400E', handle: '@postbank', network: 'rupay', source: 'directory' },
  { ifsc: 'JIOP0000001', bankName: 'Jio Payments Bank', branchName: 'Navi Mumbai Ghansoli', city: 'Navi Mumbai', state: 'Maharashtra', category: 'Payments', color: '#1E40AF', handle: '@jio', network: 'rupay', source: 'directory' },
  { ifsc: 'FINO0000001', bankName: 'Fino Payments Bank', branchName: 'Navi Mumbai Juinagar', city: 'Navi Mumbai', state: 'Maharashtra', category: 'Payments', color: '#0369A1', handle: '@fino', network: 'rupay', source: 'directory' },
  { ifsc: 'NSPB0000001', bankName: 'NSDL Payments Bank', branchName: 'Mumbai Lower Parel', city: 'Mumbai', state: 'Maharashtra', category: 'Payments', color: '#4C1D95', handle: '@nsdl', network: 'rupay', source: 'directory' },
  { ifsc: 'PYTM0123456', bankName: 'Paytm Payments Bank', branchName: 'Noida Sector 5', city: 'Noida', state: 'Uttar Pradesh', category: 'Payments', color: '#0369A1', handle: '@paytm', network: 'rupay', source: 'directory' },

  // Major Foreign Banks in India (6)
  { ifsc: 'HSBC0400002', bankName: 'HSBC Bank India', branchName: 'Mumbai Fort', city: 'Mumbai', state: 'Maharashtra', category: 'Foreign', color: '#991B1B', handle: '@hsbc', network: 'visa', source: 'directory' },
  { ifsc: 'SCBL0036001', bankName: 'Standard Chartered Bank', branchName: 'Mumbai MG Road', city: 'Mumbai', state: 'Maharashtra', category: 'Foreign', color: '#065F46', handle: '@scbl', network: 'mastercard', source: 'directory' },
  { ifsc: 'CITI0000002', bankName: 'Citibank India', branchName: 'Mumbai BKC', city: 'Mumbai', state: 'Maharashtra', category: 'Foreign', color: '#1E3A8A', handle: '@citi', network: 'visa', source: 'directory' },
  { ifsc: 'DBSS0IN0811', bankName: 'DBS Bank India', branchName: 'Mumbai Nariman Point', city: 'Mumbai', state: 'Maharashtra', category: 'Foreign', color: '#991B1B', handle: '@dbs', network: 'visa', source: 'directory' },
  { ifsc: 'DEUT0784BBY', bankName: 'Deutsche Bank India', branchName: 'Mumbai Fort', city: 'Mumbai', state: 'Maharashtra', category: 'Foreign', color: '#1E40AF', handle: '@deut', network: 'mastercard', source: 'directory' },
  { ifsc: 'BARC0INBB01', bankName: 'Barclays Bank India', branchName: 'Mumbai Worli', city: 'Mumbai', state: 'Maharashtra', category: 'Foreign', color: '#0369A1', handle: '@barc', network: 'visa', source: 'directory' },

  // Major Cooperative & Regional Rural Banks (10)
  { ifsc: 'SRCB0000001', bankName: 'Saraswat Co-op Bank', branchName: 'Mumbai Prabhadevi', city: 'Mumbai', state: 'Maharashtra', category: 'Cooperative', color: '#1E3A8A', handle: '@srcb', network: 'rupay', source: 'directory' },
  { ifsc: 'COSB0000001', bankName: 'Cosmos Co-op Bank', branchName: 'Pune Laxmi Road', city: 'Pune', state: 'Maharashtra', category: 'Cooperative', color: '#0369A1', handle: '@cosb', network: 'rupay', source: 'directory' },
  { ifsc: 'SVCB0000001', bankName: 'SVC Co-op Bank', branchName: 'Mumbai Vakola', city: 'Mumbai', state: 'Maharashtra', category: 'Cooperative', color: '#0F766E', handle: '@svcb', network: 'rupay', source: 'directory' },
  { ifsc: 'TJSB0000001', bankName: 'TJSB Sahakari Bank', branchName: 'Thane West Main', city: 'Thane', state: 'Maharashtra', category: 'Cooperative', color: '#4C1D95', handle: '@tjsb', network: 'rupay', source: 'directory' },
  { ifsc: 'TNSC0000001', bankName: 'TN State Apex Co-op Bank', branchName: 'Chennai Parrys', city: 'Chennai', state: 'Tamil Nadu', category: 'Cooperative', color: '#065F46', handle: '@tnsc', network: 'rupay', source: 'directory' },
  { ifsc: 'KLGB0040101', bankName: 'Kerala Gramin Bank', branchName: 'Malappuram Head Office', city: 'Malappuram', state: 'Kerala', category: 'Cooperative', color: '#0E7490', handle: '@klgb', network: 'rupay', source: 'directory' },
  { ifsc: 'APGB0000001', bankName: 'Andhra Pragathi Grameena Bank', branchName: 'Kadapa Main', city: 'Kadapa', state: 'Andhra Pradesh', category: 'Cooperative', color: '#7C2D12', handle: '@apgb', network: 'rupay', source: 'directory' },
  { ifsc: 'PKGB0010501', bankName: 'Karnataka Gramin Bank', branchName: 'Ballari Main', city: 'Ballari', state: 'Karnataka', category: 'Cooperative', color: '#C2410C', handle: '@pkgb', network: 'rupay', source: 'directory' },
  { ifsc: 'KCCB0000001', bankName: 'Kalupur Commercial Co-op Bank', branchName: 'Ahmedabad Ashram Rd', city: 'Ahmedabad', state: 'Gujarat', category: 'Cooperative', color: '#1E40AF', handle: '@kccb', network: 'rupay', source: 'directory' },
  { ifsc: 'ABHY0065001', bankName: 'Abhyudaya Co-op Bank', branchName: 'Mumbai Parel', city: 'Mumbai', state: 'Maharashtra', category: 'Cooperative', color: '#831843', handle: '@abhy', network: 'rupay', source: 'directory' },
];

export const SAMPLE_IFSC_CODES: ResolvedIfscInfo[] = [
  BANK_SEARCH_DIRECTORY.find((b) => b.ifsc === 'HDFC0001204')!,
  BANK_SEARCH_DIRECTORY.find((b) => b.ifsc === 'SBIN0004192')!,
  BANK_SEARCH_DIRECTORY.find((b) => b.ifsc === 'ICIC0001822')!,
  BANK_SEARCH_DIRECTORY.find((b) => b.ifsc === 'UTIB0000411')!,
  BANK_SEARCH_DIRECTORY.find((b) => b.ifsc === 'CNRB0001420')!,
  BANK_SEARCH_DIRECTORY.find((b) => b.ifsc === 'KKBK0000958')!,
];

// Single source of truth prefix lookup map derived from all 66 banks
const IFSC_BANK_PREFIX_MAP: Record<string, Omit<ResolvedIfscInfo, 'ifsc' | 'branchName'>> =
  Object.fromEntries(
    BANK_SEARCH_DIRECTORY.map((b) => [
      b.ifsc.slice(0, 4),
      {
        bankName: b.bankName,
        color: b.color,
        handle: b.handle,
        network: b.network,
        category: b.category,
      },
    ]),
  );

export function resolveIfscDetails(rawIfsc: string): ResolvedIfscInfo | null {
  const clean = rawIfsc.trim().toUpperCase();
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(clean)) return null;
  const exact = BANK_SEARCH_DIRECTORY.find((item) => item.ifsc === clean);
  if (exact) return exact;
  const prefix = clean.slice(0, 4);
  const bank = IFSC_BANK_PREFIX_MAP[prefix];
  if (bank) {
    return {
      ifsc: clean,
      bankName: bank.bankName,
      branchName: `Branch ${clean.slice(-6)}`,
      color: bank.color,
      handle: bank.handle,
      network: bank.network,
      category: bank.category,
      source: 'prefix',
    };
  }
  return {
    ifsc: clean,
    bankName: `${prefix} Bank`,
    branchName: `Branch ${clean.slice(-6)}`,
    color: '#2E1065',
    handle: `@${prefix.toLowerCase()}`,
    network: 'rupay',
    source: 'prefix',
  };
}

interface RazorpayIfscPayload {
  BANK?: string;
  BRANCH?: string;
  CITY?: string;
  STATE?: string;
  IFSC?: string;
}

/**
 * Fetches real branch metadata for any RBI-registered Indian IFSC code
 * via Razorpay's free public IFSC directory (160,000+ branches).
 * Falls back gracefully to the local 66-bank prefix directory if offline.
 */
export async function lookupIfscLive(
  rawIfsc: string,
  signal?: AbortSignal,
): Promise<ResolvedIfscInfo | null> {
  const clean = rawIfsc.trim().toUpperCase();
  const fallback = resolveIfscDetails(clean);
  if (!fallback) return null;

  const timeoutController = new AbortController();
  const timer = window.setTimeout(() => timeoutController.abort(), 4500);
  const onExternalAbort = () => timeoutController.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const res = await fetch(`https://ifsc.razorpay.com/${encodeURIComponent(clean)}`, {
      signal: timeoutController.signal,
    });
    if (!res.ok) {
      return fallback;
    }
    const data = (await res.json()) as RazorpayIfscPayload;
    const prefix = clean.slice(0, 4);
    const known = IFSC_BANK_PREFIX_MAP[prefix];
    const bankName = (data.BANK || known?.bankName || fallback.bankName).trim().slice(0, 60);
    const branchParts = [data.BRANCH, data.CITY].filter((v): v is string => Boolean(v && v.trim()));
    const branchName = (branchParts.join(', ') || fallback.branchName).trim().slice(0, 80);

    return {
      ifsc: clean,
      bankName,
      branchName,
      city: data.CITY?.trim(),
      state: data.STATE?.trim(),
      category: known?.category,
      color: known?.color || '#2E1065',
      handle: known?.handle || `@${prefix.toLowerCase()}`,
      network: known?.network || 'rupay',
      source: 'live',
    };
  } catch {
    return fallback;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

export interface AtmBinLookupResult {
  network: 'rupay' | 'visa' | 'mastercard';
  bank: ResolvedIfscInfo | null;
  matchedByBin: boolean;
}

const ATM_BIN_PREFIX_MAP: { prefix: string; ifsc: string; network?: 'rupay' | 'visa' | 'mastercard' }[] = [
  { prefix: '453201', ifsc: 'HDFC0001204', network: 'visa' },
  { prefix: '411111', ifsc: 'HDFC0001204', network: 'visa' },
  { prefix: '4532', ifsc: 'HDFC0001204', network: 'visa' },
  { prefix: '607094', ifsc: 'SBIN0004192', network: 'rupay' },
  { prefix: '652150', ifsc: 'SBIN0004192', network: 'rupay' },
  { prefix: '6070', ifsc: 'SBIN0004192', network: 'rupay' },
  { prefix: '524193', ifsc: 'ICIC0001822', network: 'mastercard' },
  { prefix: '552211', ifsc: 'ICIC0001822', network: 'mastercard' },
  { prefix: '5241', ifsc: 'ICIC0001822', network: 'mastercard' },
  { prefix: '421428', ifsc: 'UTIB0000411', network: 'visa' },
  { prefix: '491612', ifsc: 'UTIB0000411', network: 'visa' },
  { prefix: '4214', ifsc: 'UTIB0000411', network: 'visa' },
  { prefix: '607153', ifsc: 'CNRB0001420', network: 'rupay' },
  { prefix: '403105', ifsc: 'KKBK0000958', network: 'visa' },
  { prefix: '607421', ifsc: 'IDIB000M102', network: 'rupay' },
  { prefix: '606985', ifsc: 'PUNB0001020', network: 'rupay' },
  { prefix: '652245', ifsc: 'BARB0001040', network: 'rupay' },
  { prefix: '607152', ifsc: 'UBIN0001024', network: 'rupay' },
  { prefix: '607387', ifsc: 'IOBA0000105', network: 'rupay' },
];

export const SAMPLE_ATM_CARDS: { label: string; bank: string; sampleNumber: string; ifsc: string; network: 'rupay' | 'visa' | 'mastercard' }[] = [
  { label: 'HDFC VISA', bank: 'HDFC Bank', sampleNumber: '4532018842104829', ifsc: 'HDFC0001204', network: 'visa' },
  { label: 'SBI RuPay', bank: 'State Bank of India', sampleNumber: '6070941288347310', ifsc: 'SBIN0004192', network: 'rupay' },
  { label: 'ICICI MC', bank: 'ICICI Bank', sampleNumber: '5241935501926048', ifsc: 'ICIC0001822', network: 'mastercard' },
  { label: 'Canara RuPay', bank: 'Canara Bank', sampleNumber: '6071537742091182', ifsc: 'CNRB0001420', network: 'rupay' },
];

export function detectCardNetwork(digits: string): 'rupay' | 'visa' | 'mastercard' {
  if (/^(60|65|81|82|508|353)/.test(digits)) return 'rupay';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'mastercard';
  if (/^4/.test(digits)) return 'visa';
  return 'rupay';
}

export function resolveBankByAtmCard(rawNumber: string): AtmBinLookupResult {
  const digits = rawNumber.replace(/\D/g, '');
  const network = detectCardNetwork(digits);
  if (digits.length < 4) {
    return { network, bank: null, matchedByBin: false };
  }
  const match = ATM_BIN_PREFIX_MAP.find((entry) => digits.startsWith(entry.prefix));
  if (match) {
    const info = resolveIfscDetails(match.ifsc);
    return {
      network: match.network || network,
      bank: info,
      matchedByBin: Boolean(info),
    };
  }
  return { network, bank: null, matchedByBin: false };
}

export const TELECOM_CIRCLES = [
  'Tamil Nadu',
  'Karnataka',
  'Maharashtra & Goa',
  'Delhi NCR',
  'Kerala',
  'Telangana & AP',
  'Gujarat',
  'West Bengal',
];

export const MOBILE_RECHARGE_PLANS: RechargePlan[] = [
  { id: 'p_jio_299', operator: 'Jio', price: 299, validity: '28 Days', data: '1.5 GB/day', calls: 'Unlimited', type: 'unlimited', benefit: 'JioCinema + 100 SMS/day' },
  { id: 'p_jio_349', operator: 'Jio', price: 349, validity: '28 Days', data: '2 GB/day', calls: 'Unlimited', type: 'unlimited', benefit: 'Unlimited True 5G Data' },
  { id: 'p_jio_859', operator: 'Jio', price: 859, validity: '84 Days', data: '2 GB/day', calls: 'Unlimited', type: 'unlimited', benefit: 'Unlimited True 5G Data' },
  { id: 'p_jio_3599', operator: 'Jio', price: 3599, validity: '365 Days', data: '2.5 GB/day', calls: 'Unlimited', type: 'annual', benefit: 'Annual 5G Hero Plan' },
  { id: 'p_jio_69', operator: 'Jio', price: 69, validity: '7 Days', data: '6 GB', calls: 'Data Only', type: 'data', benefit: 'High-speed add-on pack' },
  { id: 'p_air_299', operator: 'Airtel', price: 299, validity: '28 Days', data: '1 GB/day', calls: 'Unlimited', type: 'unlimited', benefit: 'Free Hellotunes + Wynk' },
  { id: 'p_air_379', operator: 'Airtel', price: 379, validity: '1 Month', data: '2 GB/day', calls: 'Unlimited', type: 'unlimited', benefit: 'Unlimited 5G + Apollo 24/7' },
  { id: 'p_air_979', operator: 'Airtel', price: 979, validity: '84 Days', data: '2 GB/day', calls: 'Unlimited', type: 'unlimited', benefit: '22+ OTT via Xstream Play' },
  { id: 'p_air_3599', operator: 'Airtel', price: 3599, validity: '365 Days', data: '2 GB/day', calls: 'Unlimited', type: 'annual', benefit: 'Full year peace of mind' },
  { id: 'p_air_99', operator: 'Airtel', price: 99, validity: '2 Days', data: 'Unlimited', calls: 'Data Only', type: 'data', benefit: '20 GB FUP high-speed/day' },
  { id: 'p_vi_299', operator: 'Vi', price: 299, validity: '28 Days', data: '1 GB/day', calls: 'Unlimited', type: 'unlimited', benefit: 'Vi Movies & TV access' },
  { id: 'p_vi_349', operator: 'Vi', price: 349, validity: '28 Days', data: '1.5 GB/day', calls: 'Unlimited', type: 'unlimited', benefit: 'Binge All Night data' },
  { id: 'p_vi_859', operator: 'Vi', price: 859, validity: '84 Days', data: '1.5 GB/day', calls: 'Unlimited', type: 'unlimited', benefit: 'Weekend Data Rollover' },
  { id: 'p_bsnl_199', operator: 'BSNL', price: 199, validity: '30 Days', data: '2 GB/day', calls: 'Unlimited', type: 'unlimited', benefit: '100 SMS/day included' },
  { id: 'p_bsnl_397', operator: 'BSNL', price: 397, validity: '150 Days', data: '2 GB/day (30d)', calls: 'Unlimited (30d)', type: 'annual', benefit: 'Long validity value pack' },
  { id: 'p_top_100', operator: 'All', price: 100, validity: 'Unlimited', data: '₹81.75 Talktime', calls: 'Balance Top-up', type: 'topup', benefit: 'Instant talktime credit' },
];

export const DTH_PLANS: DthPlan[] = [
  { id: 'dth_tp_1', provider: 'Tata Play', name: 'Tamil Family Sports HD', price: 399, validity: '30 Days', channels: '185 Channels · 24 HD' },
  { id: 'dth_tp_2', provider: 'Tata Play', name: 'South Value Lite', price: 265, validity: '30 Days', channels: '132 Channels · SD' },
  { id: 'dth_tp_3', provider: 'Tata Play', name: 'Annual Cinema & Sports HD', price: 4299, validity: '365 Days', channels: '210 Channels · 38 HD' },
  { id: 'dth_ad_1', provider: 'Airtel Digital TV', name: 'South Dhamaka HD', price: 360, validity: '30 Days', channels: '164 Channels · 18 HD' },
  { id: 'dth_ad_2', provider: 'Airtel Digital TV', name: 'My Family Basic', price: 249, validity: '30 Days', channels: '115 Channels · SD' },
  { id: 'dth_sd_1', provider: 'Sun Direct', name: 'Tamil Value HD Pack', price: 295, validity: '30 Days', channels: '148 Channels · 16 HD' },
  { id: 'dth_dt_1', provider: 'Dish TV', name: 'Family Entertainment HD', price: 345, validity: '30 Days', channels: '170 Channels · 20 HD' },
  { id: 'dth_d2_1', provider: 'd2h', name: 'Smart South Combo', price: 315, validity: '30 Days', channels: '150 Channels · 14 HD' },
];

export const CATEGORY_LABELS: Record<string, string> = {
  transfer: 'Money Transfer',
  mobile: 'Mobile Recharge',
  dth: 'DTH & TV',
  electricity: 'Electricity',
  broadband: 'Broadband',
  water: 'Water',
  gas: 'Gas',
  fastag: 'FASTag',
  credit_card: 'Credit Card',
  insurance: 'Insurance',
  rent: 'House Rent',
  wallet: 'Wallet Top-up',
  cashback: 'Cashback',
};
