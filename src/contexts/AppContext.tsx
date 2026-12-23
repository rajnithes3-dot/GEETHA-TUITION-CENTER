import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {apiFetch, setOnUnauthorized, setSessionToken} from '../services/api';
import {subscribePublicAnnouncements, subscribePublicSiteConfig} from '../services/firestoreSync';
import type {
  AnnouncementItem,
  AuthUser,
  ClassItem,
  GalleryItem,
  InstitutionSettings,
  ModuleSetting,
  NotificationItem,
  SectionItem,
  SubjectItem,
  WebsiteContent,
} from '../types/gtc';

interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface BootstrapData {
  institution: InstitutionSettings;
  website: WebsiteContent;
  classes: ClassItem[];
  sections: SectionItem[];
  subjects: SubjectItem[];
  publicAnnouncements: AnnouncementItem[];
  gallery: GalleryItem[];
  modules: ModuleSetting[];
  hasAdmin: boolean;
  hasEnvAdminPasscode: boolean;
}

interface AppContextValue {
  loading: boolean;
  bootstrap: BootstrapData | null;
  user: AuthUser | null;
  notifications: NotificationItem[];
  refreshBootstrap: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  loginSuccess: (token: string, expiresAt: number, user: AuthUser) => void;
  logout: () => void;
  notify: (type: 'success' | 'error' | 'info', message: string) => void;
  isModuleEnabled: (key: string) => boolean;
  resolvedLogoUrl: string;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [loading, setLoading] = useState(true);
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, {id, type, message}]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await apiFetch<BootstrapData>('/api/bootstrap');
      setBootstrap(data);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to connect to GTC server.');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  const refreshNotifications = useCallback(async () => {
    try {
      const data = await apiFetch<{notifications: NotificationItem[]}>('/api/notifications');
      setNotifications(data.notifications || []);
    } catch {
      // ignore if unauthenticated
    }
  }, []);

  const logout = useCallback(() => {
    setSessionToken(null, null);
    setUser(null);
    setNotifications([]);
  }, []);

  const loginSuccess = useCallback(
    (token: string, expiresAt: number, loggedUser: AuthUser) => {
      setSessionToken(token, expiresAt);
      setUser(loggedUser);
      void refreshBootstrap();
      void refreshNotifications();
    },
    [refreshBootstrap, refreshNotifications]
  );

  useEffect(() => {
    setOnUnauthorized(() => {
      setSessionToken(null, null);
      setUser(null);
      notify('error', 'Your session has expired. Please sign in again.');
    });
    void refreshBootstrap();

    const handleOnline = () => {
      void refreshBootstrap();
      void refreshNotifications();
      notify('info', 'Back online — synchronized with centralized GTC database.');
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [notify, refreshBootstrap, refreshNotifications]);

  // Real-time Firestore sync for public website config & published announcements
  useEffect(() => {
    let unsubConfig: (() => void) | undefined;
    let unsubNotices: (() => void) | undefined;
    try {
      unsubConfig = subscribePublicSiteConfig(
        (data) => {
          if (!data) return;
          setBootstrap((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              institution: {
                ...prev.institution,
                name: typeof data.name === 'string' && data.name ? data.name : prev.institution.name,
                tagline: typeof data.tagline === 'string' ? data.tagline : prev.institution.tagline,
                academicYear:
                  typeof data.academicYear === 'string' && data.academicYear
                    ? data.academicYear
                    : prev.institution.academicYear,
              },
              website: {
                ...prev.website,
                phone: typeof data.phone === 'string' && data.phone ? data.phone : prev.website.phone,
                whatsapp: typeof data.whatsapp === 'string' && data.whatsapp ? data.whatsapp : prev.website.whatsapp,
                email: typeof data.email === 'string' && data.email ? data.email : prev.website.email,
                officeHours:
                  typeof data.officeHours === 'string' && data.officeHours
                    ? data.officeHours
                    : prev.website.officeHours,
                address: typeof data.address === 'string' && data.address ? data.address : prev.website.address,
                mapsUrl: typeof data.mapsUrl === 'string' && data.mapsUrl ? data.mapsUrl : prev.website.mapsUrl,
              },
            };
          });
        },
        () => {
          // Graceful fallback: primary GTC backend API remains active
        }
      );
      unsubNotices = subscribePublicAnnouncements(
        (items) => {
          if (!items.length) return;
          setBootstrap((prev) => {
            if (!prev) return prev;
            const mapped: AnnouncementItem[] = items.map((item) => ({
              id: String(item.id || item.announcementId || ''),
              title: String(item.title || ''),
              message: String(item.message || ''),
              category: String(item.category || 'General'),
              audience: String(item.audience || 'Public'),
              class_id: '',
              section_id: '',
              is_public: Number(Boolean(item.isPublic)),
              status:
                item.status === 'Draft' || item.status === 'Archived'
                  ? item.status
                  : 'Published',
              publish_date: String(item.publishDate || ''),
              expiry_date: '',
              created_by: String(item.createdBy || ''),
              created_at: String(item.publishDate || ''),
            }));
            return {...prev, publicAnnouncements: mapped};
          });
        },
        () => {
          // Graceful fallback: primary GTC backend API remains active
        }
      );
    } catch {
      // Primary backend API remains authoritative if Firestore listener cannot connect
    }
    return () => {
      unsubConfig?.();
      unsubNotices?.();
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    void refreshNotifications();
  }, [user, refreshNotifications]);

  const isModuleEnabled = useCallback(
    (key: string) => {
      if (!bootstrap) return true;
      const mod = bootstrap.modules.find((m) => m.key === key);
      return mod ? mod.isEnabled : true;
    },
    [bootstrap]
  );

  const resolvedLogoUrl = bootstrap?.institution?.logoUrl
    ? `${bootstrap.institution.logoUrl}?v=${bootstrap.institution.logoVersion || 1}`
    : '/src/assets/images/gtc_default_emblem_1796659776315.jpg';

  return (
    <AppContext.Provider
      value={{
        loading,
        bootstrap,
        user,
        notifications,
        refreshBootstrap,
        refreshNotifications,
        loginSuccess,
        logout,
        notify,
        isModuleEnabled,
        resolvedLogoUrl,
      }}
    >
      {children}
      {/* Global Toast Stack */}
      <div className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 max-w-sm w-full pointer-events-none no-print">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto rounded-lg px-4 py-3 text-sm font-medium shadow-lg border flex items-start justify-between gap-3 ${
              t.type === 'success'
                ? 'bg-[#171717] text-white border-[#39C95A]'
                : t.type === 'error'
                  ? 'bg-[#A31C1B] text-white border-[#821514]'
                  : 'bg-[#171717] text-white border-neutral-700'
            }`}
          >
            <span>{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="text-white/70 hover:text-white text-xs shrink-0"
              aria-label="Dismiss notification"
            >
              Dismiss
            </button>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
