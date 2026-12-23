import type {UserRole} from '../types';

export interface PortalRouteDefinition {
  role: UserRole;
  title: string;
  basePath: string;
  defaultTab: string;
  description: string;
}

export const PORTAL_ROUTES: Record<UserRole, PortalRouteDefinition> = {
  admin: {
    role: 'admin',
    title: 'Admin Control Portal',
    basePath: '/admin',
    defaultTab: 'dashboard',
    description: 'Central institutional management, master module controls, CRUD, and audits.',
  },
  teacher: {
    role: 'teacher',
    title: 'Teacher Portal',
    basePath: '/teacher',
    defaultTab: 'dashboard',
    description: 'Class-allocated attendance, examinations, marks entry, and learning materials.',
  },
  student: {
    role: 'student',
    title: 'Student Portal',
    basePath: '/student',
    defaultTab: 'dashboard',
    description: 'Attendance tracking, question-wise marks, official rank cards, and materials.',
  },
  parent: {
    role: 'parent',
    title: 'Parent Portal',
    basePath: '/parent',
    defaultTab: 'dashboard',
    description: 'Multi-child academic monitoring, attendance, results, and leave tracking.',
  },
};

export const PUBLIC_SECTIONS = [
  'home',
  'about',
  'explore',
  'admissions',
  'announcements',
  'gallery',
  'contact',
] as const;

export type PublicSectionKey = (typeof PUBLIC_SECTIONS)[number];
