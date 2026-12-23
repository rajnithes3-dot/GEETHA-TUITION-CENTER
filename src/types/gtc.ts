export type UserRole = 'admin' | 'teacher' | 'student' | 'parent';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: string;
  linkedEntityId: string | null;
}

export interface GradingRule {
  min: number;
  max: number;
  grade: string;
  label: string;
}

export interface InstitutionSettings {
  name: string;
  shortName: string;
  tagline: string;
  academicYear: string;
  logoUrl: string;
  logoVersion: number;
  authorizedSignature: string;
  gradingRules: GradingRule[];
  notificationSettings: {
    emailAlerts?: boolean;
    portalBanners?: boolean;
    birthdayWishes?: boolean;
  };
}

export interface WebsiteContent {
  heroTitle: string;
  heroSubtitle: string;
  welcomeTitle: string;
  welcomeMessage: string;
  aboutGtc: string;
  vision: string;
  mission: string;
  objectives: string;
  teachingMethodology: string;
  academicExcellence: string;
  conceptualClarity: string;
  learningFacilities: string;
  academicActivities: string;
  examPreparation: string;
  admissionInfo: string;
  eligibilityInfo: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  officeHours: string;
  mapsUrl?: string;
  footerNote: string;
}

export interface ModuleSetting {
  key: string;
  name: string;
  description: string;
  isEnabled: boolean;
  allowedRoles: string[];
  permissions: Record<string, string>;
  updatedAt: string;
}

export interface ClassItem {
  id: string;
  name: string;
  academic_year: string;
  description: string;
  status: string;
}

export interface SectionItem {
  id: string;
  class_id: string;
  name: string;
  status: string;
}

export interface SubjectItem {
  id: string;
  class_id: string;
  name: string;
  code: string;
  status: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  message: string;
  category: string;
  audience: string;
  class_id: string;
  section_id: string;
  class_name?: string;
  section_name?: string;
  is_public: number;
  status: 'Draft' | 'Published' | 'Archived';
  publish_date: string;
  expiry_date: string;
  created_by: string;
  created_at: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: string;
  image_url: string;
  caption: string;
  consent_verified: number;
  is_published: number;
  uploaded_by: string;
  created_at: string;
}

export interface QuestionConfig {
  id: string;
  label: string;
  part: 'Part A' | 'Part B' | 'Part C';
  maxMarks: number;
  eitherOrGroup?: string;
  isAlt?: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  link_module: string;
  is_read: number;
  created_at: string;
}
