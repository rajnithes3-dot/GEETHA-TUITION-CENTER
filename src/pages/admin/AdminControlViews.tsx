import {onAuthStateChanged, type User as FirebaseUser} from 'firebase/auth';
import {Cloud, Database, Download, Globe, KeyRound, Pencil, RefreshCw, Shield, Sliders, Trash2, Upload} from 'lucide-react';
import React, {useCallback, useEffect, useState} from 'react';
import {ConfirmDialog} from '../../components/ConfirmDialog';
import {GtcLogo} from '../../components/GtcLogo';
import {useApp} from '../../contexts/AppContext';
import {apiFetch, getSafeAssetUrl} from '../../services/api';
import {auth, firebaseMeta, testConnection, type FirebaseConnectionState} from '../../services/firebase';
import {
  signInFirebaseGoogle,
  signOutFirebaseGoogle,
  syncAllGtcToFirestore,
  syncPublicSiteConfigToFirestore,
  type FirestoreSyncReport,
} from '../../services/firestoreSync';

// 1. MASTER CONTROL PANEL (Module ON/OFF Switches + Permanent Centralized GTC Logo + Institution Settings)
export const AdminMasterControlView: React.FC = () => {
  const {bootstrap, refreshBootstrap, notify} = useApp();
  const [name, setName] = useState(bootstrap?.institution.name || 'Geetha Tuition Centre');
  const [tagline, setTagline] = useState(bootstrap?.institution.tagline || '');
  const [academicYear, setAcademicYear] = useState(bootstrap?.institution.academicYear || '2026–2027');
  const [signature, setSignature] = useState(bootstrap?.institution.authorizedSignature || 'GEETHA');

  // Centralized Permanent Logo Upload state
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const modules = bootstrap?.modules || [];

  const toggleModule = async (key: string, current: boolean) => {
    try {
      await apiFetch(`/api/modules/${encodeURIComponent(key)}`, {
        method: 'PATCH',
        body: JSON.stringify({isEnabled: !current}),
      });
      notify(
        'success',
        `Module "${key.replace(/_/g, ' ')}" turned ${!current ? 'ON' : 'OFF'}. All existing database records are preserved.`
      );
      await refreshBootstrap();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to toggle module.');
    }
  };

  const handleSaveInstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/institution', {
        method: 'PATCH',
        body: JSON.stringify({name, tagline, academicYear, authorizedSignature: signature}),
      });
      notify('success', 'Institution branding & settings updated globally.');
      await refreshBootstrap();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setLogoFile(f);
    if (f) {
      const r = new FileReader();
      r.onload = () => setLogoPreview(String(r.result || ''));
      r.readAsDataURL(f);
    } else {
      setLogoPreview('');
    }
  };

  const handleSaveLogo = async () => {
    if (!logoFile) return;
    setUploadingLogo(true);
    try {
      const fd = new FormData();
      fd.append('logo', logoFile);
      await apiFetch('/api/institution/logo', {method: 'POST', body: fd});
      notify('success', 'Permanent GTC Logo updated across all portals, public pages, cards, and PDFs!');
      setLogoFile(null);
      setLogoPreview('');
      await refreshBootstrap();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setUploadingLogo(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-[#171717]">Master Control Panel</h1>
        <p className="text-xs text-neutral-500 mt-0.5">
          Control individual system modules ON/OFF without losing data, and manage the permanent centralized GTC logo.
        </p>
      </div>

      {/* Permanent Centralized GTC Logo & Branding Manager */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl bg-white border border-neutral-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#171717]">Permanent Centralized GTC Logo</h2>
          <p className="text-xs text-neutral-600 leading-relaxed">
            Upload, preview, and confirm a new official GTC logo. Saving immediately updates the Public Website, Login Page, all 4 Portals, Progress Cards, Marks & Rank Cards, Certificates, Birthday Cards, and A4 PDFs.
          </p>

          <div className="flex items-center gap-4 pt-2">
            <div className="text-center">
              <p className="text-[11px] font-semibold text-neutral-500 mb-1.5">Active Logo (v{bootstrap?.institution.logoVersion})</p>
              <GtcLogo size="lg" />
            </div>
            {logoPreview && (
              <div className="text-center">
                <p className="text-[11px] font-semibold text-[#25A444] mb-1.5">New Preview</p>
                <img src={logoPreview} alt="New logo preview" className="h-16 w-16 rounded-lg object-cover border-2 border-[#39C95A]" />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <label className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 px-3.5 py-2 text-xs font-semibold text-[#171717] hover:bg-neutral-50 cursor-pointer">
              <Upload className="h-3.5 w-3.5 text-[#39C95A]" />
              <span>Choose New Logo (PNG/JPG/WEBP)</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogoFileChange} className="hidden" />
            </label>
            {logoFile && (
              <button
                type="button"
                disabled={uploadingLogo}
                onClick={() => void handleSaveLogo()}
                className="rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
              >
                {uploadingLogo ? 'Saving...' : 'Confirm & Save Logo Globally'}
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSaveInstitution} className="lg:col-span-7 rounded-xl bg-white border border-neutral-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-[#171717]">Institution Identity & Signature</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Institution Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Academic Year</label>
              <input value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Official Tagline</label>
              <input value={tagline} onChange={(e) => setTagline(e.target.value)} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Authorized Signature Text (Cards & PDFs)</label>
              <input value={signature} onChange={(e) => setSignature(e.target.value)} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-serif italic" />
            </div>
          </div>
          <button type="submit" className="rounded-lg bg-[#171717] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#39C95A] hover:text-[#171717] transition">
            Save Institution Settings
          </button>
        </form>
      </div>

      {/* Individual Module ON/OFF Switches */}
      <div className="rounded-xl bg-white border border-neutral-200 overflow-hidden">
        <div className="px-6 py-4 bg-[#171717] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[#39C95A]" />
            <h2 className="text-sm font-bold">Individual Module Availability Switches ({modules.length} Modules)</h2>
          </div>
          <span className="text-xs text-neutral-400">Disabling hides routes & blocks backend writes without deleting data</span>
        </div>

        <div className="divide-y divide-neutral-200">
          {modules.map((m) => (
            <div key={m.key} className="px-6 py-4 flex flex-wrap items-center justify-between gap-4">
              <div className="max-w-2xl">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-[#171717]">{m.name}</p>
                  <span className="text-xs text-neutral-400">·</span>
                  <span className={`text-xs font-bold ${m.isEnabled ? 'text-[#25A444]' : 'text-[#A31C1B]'}`}>
                    {m.isEnabled ? 'ACTIVE (ON)' : 'DISABLED (OFF)'}
                  </span>
                </div>
                <p className="text-xs text-neutral-600 mt-0.5">{m.description}</p>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  Allowed Roles: {m.allowedRoles.join(', ')} · Updated {new Date(m.updatedAt).toLocaleDateString()}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={m.isEnabled}
                onClick={() => void toggleModule(m.key, m.isEnabled)}
                className={`relative inline-flex h-7 w-14 items-center rounded-full transition ${
                  m.isEnabled ? 'bg-[#39C95A]' : 'bg-[#A31C1B]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    m.isEnabled ? 'translate-x-8' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// 2. WEBSITE & GALLERY MANAGEMENT
export const AdminWebsiteView: React.FC = () => {
  const {bootstrap, refreshBootstrap, notify} = useApp();
  const [form, setForm] = useState(bootstrap?.website);
  const [gallery, setGallery] = useState<Array<Record<string, unknown>>>([]);
  const [gTitle, setGTitle] = useState('');
  const [gCategory, setGCategory] = useState('Classroom Gallery');
  const [gCaption, setGCaption] = useState('');
  const [gConsent, setGConsent] = useState(false);
  const [gFile, setGFile] = useState<File | null>(null);
  const [editGallery, setEditGallery] = useState<{id: string; title: string; category: string; caption: string} | null>(null);
  const [deleteGalleryTarget, setDeleteGalleryTarget] = useState<{id: string; title: string} | null>(null);

  const loadGallery = useCallback(async () => {
    try {
      const res = await apiFetch<{gallery: Array<Record<string, unknown>>}>('/api/gallery');
      setGallery(res.gallery || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    setForm(bootstrap?.website);
    void loadGallery();
  }, [bootstrap?.website, loadGallery]);

  const handleSaveWebsite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    try {
      await apiFetch('/api/website', {method: 'PATCH', body: JSON.stringify(form)});
      await refreshBootstrap();
      let cloudSynced = false;
      if (auth.currentUser?.emailVerified) {
        try {
          await syncPublicSiteConfigToFirestore();
          cloudSynced = true;
        } catch {
          // Backend saved cleanly; admin can retry cloud sync in Database & Audits
        }
      }
      notify(
        'success',
        cloudSynced
          ? 'Website & contact details updated live and synchronized to Firebase Firestore.'
          : 'Website & contact details updated live in the GTC database.'
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save website content.');
    }
  };

  const handleUploadGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gFile || !gConsent) {
      notify('error', 'Select an image and confirm consent verification.');
      return;
    }
    try {
      const fd = new FormData();
      fd.append('title', gTitle);
      fd.append('category', gCategory);
      fd.append('caption', gCaption);
      fd.append('consentVerified', 'true');
      fd.append('isPublished', 'true');
      fd.append('image', gFile);
      await apiFetch('/api/gallery', {method: 'POST', body: fd});
      notify('success', 'Gallery image published.');
      setGTitle('');
      setGCaption('');
      setGConsent(false);
      setGFile(null);
      await Promise.all([loadGallery(), refreshBootstrap()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gallery upload failed.');
    }
  };

  const handleSaveGalleryEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editGallery) return;
    try {
      await apiFetch(`/api/gallery/${encodeURIComponent(editGallery.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editGallery.title,
          category: editGallery.category,
          caption: editGallery.caption,
        }),
      });
      notify('success', 'Gallery photo details updated.');
      setEditGallery(null);
      await Promise.all([loadGallery(), refreshBootstrap()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to update photo.');
    }
  };

  const confirmDeleteGallery = async () => {
    if (!deleteGalleryTarget) return;
    try {
      await apiFetch(`/api/gallery/${encodeURIComponent(deleteGalleryTarget.id)}`, {method: 'DELETE'});
      notify('success', `Gallery photo "${deleteGalleryTarget.title}" deleted.`);
      setDeleteGalleryTarget(null);
      await Promise.all([loadGallery(), refreshBootstrap()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  if (!form) return null;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-[#171717]">Website &amp; Gallery Management</h1>
        <p className="text-xs text-neutral-500 mt-0.5">
          Edit Home, About Us, Contact, and Footer copy live, and publish, edit, or delete consent-verified Gallery photos.
        </p>
      </div>

      <form onSubmit={handleSaveWebsite} className="rounded-xl bg-white border border-neutral-200 p-6 space-y-4">
        <h2 className="text-base font-bold text-[#171717] flex items-center gap-2">
          <Globe className="h-4 w-4 text-[#39C95A]" />
          <span>Public Website Content Editor</span>
        </h2>
        <div className="grid sm:grid-cols-2 gap-4 text-xs">
          <div className="sm:col-span-2">
            <label className="block font-semibold text-neutral-700 mb-1">Hero Headline</label>
            <input value={form.heroTitle} onChange={(e) => setForm({...form, heroTitle: e.target.value})} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-neutral-700 mb-1">Welcome Message</label>
            <textarea rows={2} value={form.welcomeMessage} onChange={(e) => setForm({...form, welcomeMessage: e.target.value})} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Our Vision</label>
            <textarea rows={2} value={form.vision} onChange={(e) => setForm({...form, vision: e.target.value})} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Our Mission</label>
            <textarea rows={2} value={form.mission} onChange={(e) => setForm({...form, mission: e.target.value})} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Location / Address</label>
            <input value={form.address} onChange={(e) => setForm({...form, address: e.target.value})} placeholder="Kalapatti, Coimbatore, Tamil Nadu, India" className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Phone &amp; WhatsApp</label>
            <div className="grid grid-cols-2 gap-2">
              <input value={form.phone} onChange={(e) => setForm({...form, phone: e.target.value})} placeholder="+91 9578145092" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono" />
              <input value={form.whatsapp} onChange={(e) => setForm({...form, whatsapp: e.target.value})} placeholder="919578145092" className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono" />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Official Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm({...form, email: e.target.value})} placeholder="geethatuitoncenter@gmail.com" className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block font-semibold text-neutral-700 mb-1">Tuition Timings</label>
            <input value={form.officeHours} onChange={(e) => setForm({...form, officeHours: e.target.value})} placeholder="6:00 PM – 8:30 PM" className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-neutral-700 mb-1">Google Maps Location / Directions URL</label>
            <input type="url" value={form.mapsUrl || ''} onChange={(e) => setForm({...form, mapsUrl: e.target.value})} placeholder="https://www.google.com/maps/search/?api=1&query=Kalapatti%2C+Coimbatore%2C+Tamil+Nadu%2C+India" className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono" />
          </div>
        </div>
        <button type="submit" className="rounded-lg bg-[#39C95A] px-5 py-2.5 text-xs font-bold text-[#171717]">
          Publish Website &amp; Contact Changes
        </button>
      </form>

      {editGallery && (
        <form onSubmit={handleSaveGalleryEdit} className="rounded-xl bg-white border-2 border-[#39C95A] p-5 space-y-3">
          <h3 className="text-sm font-bold text-[#171717]">Edit Gallery Photo Details</h3>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              required
              value={editGallery.title}
              onChange={(e) => setEditGallery({...editGallery, title: e.target.value})}
              className="rounded-lg border border-neutral-300 px-3 py-2 text-xs"
            />
            <select
              value={editGallery.category}
              onChange={(e) => setEditGallery({...editGallery, category: e.target.value})}
              className="rounded-lg border border-neutral-300 px-3 py-2 text-xs bg-white"
            >
              <option value="Classroom Gallery">Classroom Gallery</option>
              <option value="Learning Activities">Learning Activities</option>
              <option value="Academic Events">Academic Events</option>
              <option value="Institution Activities">Institution Activities</option>
            </select>
            <input
              value={editGallery.caption}
              onChange={(e) => setEditGallery({...editGallery, caption: e.target.value})}
              placeholder="Caption"
              className="rounded-lg border border-neutral-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditGallery(null)} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-[#39C95A] px-4 py-1.5 text-xs font-bold text-[#171717]">
              Save Changes
            </button>
          </div>
        </form>
      )}

      {/* Gallery Uploader */}
      <form onSubmit={handleUploadGallery} className="rounded-xl bg-white border border-neutral-200 p-6 space-y-4">
        <h2 className="text-base font-bold text-[#171717]">Gallery Upload &amp; Publication</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <input required placeholder="Photo Title *" value={gTitle} onChange={(e) => setGTitle(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
          <select value={gCategory} onChange={(e) => setGCategory(e.target.value)} className="rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white">
            <option value="Classroom Gallery">Classroom Gallery</option>
            <option value="Learning Activities">Learning Activities</option>
            <option value="Academic Events">Academic Events</option>
            <option value="Institution Activities">Institution Activities</option>
          </select>
          <input type="file" required accept="image/png,image/jpeg,image/webp" onChange={(e) => setGFile(e.target.files?.[0] || null)} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs" />
        </div>
        <input placeholder="Caption (optional)" value={gCaption} onChange={(e) => setGCaption(e.target.value)} className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm" />
        <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
          <input type="checkbox" required checked={gConsent} onChange={(e) => setGConsent(e.target.checked)} className="accent-[#39C95A]" />
          <span>I verify that appropriate parent/student consent has been obtained before publishing any identifiable photographs.</span>
        </label>
        <button type="submit" className="rounded-lg bg-[#171717] px-5 py-2 text-xs font-bold text-white">
          Upload &amp; Publish Photo
        </button>

        {gallery.length > 0 && (
          <div className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-neutral-200">
            {gallery.map((g) => (
              <div key={String(g.id)} className="rounded-lg border border-neutral-200 overflow-hidden">
                <img src={getSafeAssetUrl(String(g.image_url))} alt={String(g.title)} className="h-32 w-full object-cover" />
                <div className="p-3 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold truncate">{String(g.title)}</p>
                    <p className="text-[11px] text-neutral-500 truncate">{String(g.category)}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setEditGallery({
                          id: String(g.id),
                          title: String(g.title || ''),
                          category: String(g.category || 'Classroom Gallery'),
                          caption: String(g.caption || ''),
                        })
                      }
                      className="text-[#171717] hover:text-[#25A444]"
                      aria-label="Edit photo"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteGalleryTarget({id: String(g.id), title: String(g.title)})}
                      className="text-[#A31C1B]"
                      aria-label="Delete photo"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </form>

      <ConfirmDialog
        open={Boolean(deleteGalleryTarget)}
        title="Delete Gallery Photograph"
        description={`Permanently delete "${deleteGalleryTarget?.title || ''}" and its uploaded image file from the GTC Gallery? This action will be recorded in the audit log.`}
        confirmLabel="Delete Photo"
        variant="danger"
        onConfirm={() => void confirmDeleteGallery()}
        onCancel={() => setDeleteGalleryTarget(null)}
      />
    </div>
  );
};

// 3. USER MANAGEMENT (Edit, Reset Password, Activate/Deactivate, Safe Delete)
export const AdminUsersView: React.FC = () => {
  const {user: currentUser, notify} = useApp();
  const [users, setUsers] = useState<Array<Record<string, string>>>([]);
  const [roleFilter, setRoleFilter] = useState('all');
  const [resetUserId, setResetUserId] = useState('');
  const [resetPass, setResetPass] = useState('');
  const [editUser, setEditUser] = useState<{id: string; fullName: string; email: string; username: string} | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Record<string, string> | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{users: Array<Record<string, string>>}>('/api/users');
      setUsers(res.users || []);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load users.');
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleStatus = async (id: string, current: string) => {
    try {
      await apiFetch(`/api/users/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({status: current === 'active' ? 'inactive' : 'active'}),
      });
      notify('success', 'User account status updated.');
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    try {
      await apiFetch(`/api/users/${encodeURIComponent(editUser.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({fullName: editUser.fullName, email: editUser.email}),
      });
      notify('success', `Account @${editUser.username} updated.`);
      setEditUser(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to update account.');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(`/api/users/${encodeURIComponent(resetUserId)}`, {
        method: 'PATCH',
        body: JSON.stringify({newPassword: resetPass}),
      });
      notify('success', 'Password reset completed.');
      setResetUserId('');
      setResetPass('');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Password reset failed.');
    }
  };

  const confirmDeleteUser = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/users/${encodeURIComponent(deleteTarget.id)}`, {method: 'DELETE'});
      notify('success', `Login account @${deleteTarget.username} deleted safely (student academic history preserved).`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to delete user.');
      setDeleteTarget(null);
    }
  };

  const filtered = users.filter((u) => roleFilter === 'all' || u.role === roleFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">User Management</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Edit, reset passwords, activate/deactivate, or safely delete portal accounts across all roles.
          </p>
        </div>
        <div className="inline-flex p-1 bg-neutral-200/80 rounded-lg gap-1">
          {['all', 'admin', 'teacher', 'student', 'parent'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`px-3 py-1.5 text-xs font-semibold capitalize rounded-md ${roleFilter === r ? 'bg-[#171717] text-white' : 'text-neutral-700'}`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {editUser && (
        <form onSubmit={handleSaveEdit} className="rounded-xl bg-white border-2 border-[#39C95A] p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#171717]">Edit User Account (@{editUser.username})</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              required
              value={editUser.fullName}
              onChange={(e) => setEditUser({...editUser, fullName: e.target.value})}
              placeholder="Full Name"
              className="rounded-lg border border-neutral-300 px-3 py-2 text-xs"
            />
            <input
              type="email"
              value={editUser.email}
              onChange={(e) => setEditUser({...editUser, email: e.target.value})}
              placeholder="Email Address"
              className="rounded-lg border border-neutral-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditUser(null)} className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-[#39C95A] px-4 py-1.5 text-xs font-bold text-[#171717]">
              Save Account
            </button>
          </div>
        </form>
      )}

      {resetUserId && (
        <form onSubmit={handleResetPassword} className="rounded-xl bg-white border border-[#171717] p-5 flex flex-wrap items-center gap-3">
          <KeyRound className="h-4 w-4 text-[#A31C1B]" />
          <input
            type="password"
            required
            minLength={6}
            value={resetPass}
            onChange={(e) => setResetPass(e.target.value)}
            placeholder="Enter new password (min 6 chars)"
            className="flex-1 min-w-[200px] rounded-lg border border-neutral-300 px-3 py-2 text-xs"
          />
          <button type="submit" className="rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717]">
            Confirm Reset
          </button>
          <button type="button" onClick={() => setResetUserId('')} className="text-xs font-semibold text-neutral-600">
            Cancel
          </button>
        </form>
      )}

      <div className="rounded-xl bg-white border border-neutral-200 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#171717] text-white">
              <th className="py-3 px-4">Login ID</th>
              <th className="py-3 px-4">Full Name</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {filtered.map((u) => (
              <tr key={u.id} className="hover:bg-neutral-50">
                <td className="py-3 px-4 font-mono font-bold">{u.username}</td>
                <td className="py-3 px-4 font-semibold text-[#171717]">{u.full_name}</td>
                <td className="py-3 px-4 capitalize font-semibold">{u.role}</td>
                <td className="py-3 px-4 font-bold capitalize">
                  <span className={u.status === 'active' ? 'text-[#25A444]' : 'text-[#A31C1B]'}>{u.status}</span>
                </td>
                <td className="py-3 px-4 text-right space-x-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => setEditUser({id: u.id, fullName: u.full_name, email: u.email || '', username: u.username})}
                    className="text-[#171717] font-semibold hover:text-[#25A444]"
                  >
                    Edit
                  </button>
                  <button type="button" onClick={() => setResetUserId(u.id)} className="text-[#171717] font-semibold hover:underline">
                    Reset Password
                  </button>
                  <button type="button" onClick={() => void toggleStatus(u.id, u.status)} className="text-neutral-600 font-semibold hover:underline">
                    {u.status === 'active' ? 'Deactivate' : 'Activate'}
                  </button>
                  {u.id !== currentUser?.id && (
                    <button type="button" onClick={() => setDeleteTarget(u)} className="text-[#A31C1B] font-semibold hover:underline">
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Portal User Account"
        description={`Delete login account "@${deleteTarget?.username || ''}" (${deleteTarget?.full_name || ''}, ${deleteTarget?.role || ''})? Linked student academic records remain safely preserved. This action is audit logged.`}
        confirmLabel="Delete Account"
        variant="danger"
        onConfirm={() => void confirmDeleteUser()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

// 4. DATABASE MANAGEMENT, BACKUPS & AUDIT LOGS
export const AdminDatabaseView: React.FC = () => {
  const {notify} = useApp();
  const [health, setHealth] = useState<Record<string, unknown> | null>(null);
  const [stats, setStats] = useState<{
    counts: Record<string, number>;
    totalRecords: number;
    uploadCount: number;
    storageBytes: number;
    backups: Array<Record<string, unknown>>;
  } | null>(null);
  const [logs, setLogs] = useState<Array<Record<string, string>>>([]);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [fbState, setFbState] = useState<FirebaseConnectionState | null>(null);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [syncReport, setSyncReport] = useState<FirestoreSyncReport | null>(null);

  const load = useCallback(async () => {
    try {
      const [h, s, l, fb] = await Promise.all([
        apiFetch<Record<string, unknown>>('/api/health'),
        apiFetch<typeof stats>('/api/database/stats'),
        apiFetch<{logs: Array<Record<string, string>>}>('/api/audit-logs?limit=100'),
        testConnection(),
      ]);
      setHealth(h);
      setStats(s);
      setLogs(l.logs || []);
      setFbState(fb);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to probe database.');
    }
  }, [notify]);

  useEffect(() => {
    void load();
    const unsub = onAuthStateChanged(auth, (u) => setFbUser(u));
    return unsub;
  }, [load]);

  const handleFirebaseSignIn = async () => {
    try {
      await signInFirebaseGoogle();
      notify('success', 'Connected to Production Firebase Authentication.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Google Sign-In failed.');
    }
  };

  const handleSyncToFirestore = async () => {
    setSyncingCloud(true);
    try {
      const report = await syncAllGtcToFirestore();
      setSyncReport(report);
      notify(
        'success',
        `Synced ${report.syncedStudents} students, ${report.syncedClasses} classes & ${report.syncedModules} modules to Production Firestore (verified read-back: ${report.verifiedReadBack ? 'PASS' : 'PENDING'}).`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Firestore sync failed.');
    } finally {
      setSyncingCloud(false);
    }
  };

  const handleBackup = async () => {
    setCreatingBackup(true);
    try {
      const res = await apiFetch<{id: string; snapshot: unknown}>('/api/database/backups', {
        method: 'POST',
        body: JSON.stringify({label: `GTC Full Snapshot ${new Date().toISOString().slice(0, 16)}`}),
      });
      // Immediately trigger JSON file download
      const blob = new Blob([JSON.stringify(res.snapshot, null, 2)], {type: 'application/json'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gtc-backup-${res.id}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('success', 'Full database snapshot saved and downloaded.');
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Backup failed.');
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleExportStudentsCsv = async () => {
    try {
      const res = await apiFetch<{students: Array<Record<string, string>>}>('/api/students');
      const rows = res.students || [];
      if (!rows.length) {
        notify('info', 'No student records available to export.');
        return;
      }
      const headers = ['Student Code', 'Roll Number', 'Full Name', 'Class', 'Section', 'DOB', 'Academic Year', 'Status'];
      const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csvLines = [
        headers.join(','),
        ...rows.map((s) =>
          [s.student_code, s.roll_number, s.full_name, s.class_name, s.section_name, s.dob, s.academic_year, s.status]
            .map(esc)
            .join(',')
        ),
      ];
      const blob = new Blob([csvLines.join('\n')], {type: 'text/csv;charset=utf-8;'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gtc-students-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      notify('success', `Exported ${rows.length} student records to CSV.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'CSV export failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#171717]">Database Management &amp; Cloud Sync</h1>
          <p className="text-xs text-neutral-500 mt-0.5">
            Spark-plan optimized Firestore sync, zero-cost JSON/CSV exports, and immutable audit logs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExportStudentsCsv()}
            className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-bold text-[#171717] hover:border-[#39C95A] transition"
          >
            <Download className="h-4 w-4 text-[#25A444]" />
            <span>Export Students CSV</span>
          </button>
          <button
            type="button"
            disabled={creatingBackup}
            onClick={() => void handleBackup()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717]"
          >
            <Download className="h-4 w-4" />
            <span>{creatingBackup ? 'Creating Backup...' : 'Create & Download Backup'}</span>
          </button>
        </div>
      </div>

      {/* Production Firebase Firestore Cloud Panel */}
      <div className="rounded-xl bg-[#171717] text-white border border-neutral-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Cloud className="h-5 w-5 text-[#39C95A] mt-0.5 shrink-0" />
            <div>
              <h2 className="text-sm font-bold text-white">Production Firebase Firestore Connection</h2>
              <p className="text-xs text-neutral-400 font-mono mt-0.5">
                Project: {firebaseMeta.projectId} · DB: {firebaseMeta.firestoreDatabaseId}
              </p>
            </div>
          </div>
          <div className="text-xs font-semibold">
            {fbState?.reachable ? (
              <span className="text-[#39C95A]">Firestore Online ({fbState.latencyMs}ms)</span>
            ) : (
              <span className="text-[#A31C1B]">Checking Firestore...</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10 text-xs">
          {fbUser ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-neutral-300">
                Firebase Admin: <strong className="text-white">{fbUser.email}</strong>
              </span>
              <button
                type="button"
                disabled={syncingCloud}
                onClick={() => void handleSyncToFirestore()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncingCloud ? 'animate-spin' : ''}`} />
                <span>{syncingCloud ? 'Syncing & Verifying...' : 'Sync All GTC Data to Firestore'}</span>
              </button>
              <button
                type="button"
                onClick={() => void signOutFirebaseGoogle()}
                className="rounded-lg border border-white/20 px-3 py-1.5 text-xs text-neutral-300 hover:text-white"
              >
                Disconnect Google
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 w-full">
              <span className="text-neutral-300">
                Sign in with your verified Google Admin account to push &amp; verify live GTC records in Firebase Firestore.
              </span>
              <button
                type="button"
                onClick={() => void handleFirebaseSignIn()}
                className="rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
              >
                Connect Google Admin to Firestore
              </button>
            </div>
          )}
        </div>

        {syncReport && (
          <div className="rounded-lg bg-white/5 border border-[#39C95A]/40 p-3 text-xs text-neutral-200 flex flex-wrap gap-x-5 gap-y-1 font-mono">
            <span>Snapshot: {syncReport.snapshotId}</span>
            <span>Classes: {syncReport.syncedClasses}</span>
            <span>Students: {syncReport.syncedStudents}</span>
            <span>Modules: {syncReport.syncedModules}</span>
            <span className="text-[#39C95A] font-bold">
              Server Read-Back: {syncReport.verifiedReadBack ? 'VERIFIED' : 'FAILED'}
            </span>
          </div>
        )}
      </div>

      {/* Live Health & Storage Strip */}
      <div className="grid sm:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-neutral-200 p-4">
          <p className="text-xs text-neutral-500">Live Connection Probe</p>
          <p className={`mt-1 text-base font-extrabold ${health?.connected ? 'text-[#25A444]' : 'text-[#A31C1B]'}`}>
            {health?.connected ? `Connected (${String(health.latencyMs)}ms)` : 'Offline / Error'}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-neutral-200 p-4">
          <p className="text-xs text-neutral-500">Total Database Records</p>
          <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-[#171717]">{stats?.totalRecords ?? 0}</p>
        </div>
        <div className="rounded-xl bg-white border border-neutral-200 p-4">
          <p className="text-xs text-neutral-500">Uploaded Files</p>
          <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-[#171717]">{stats?.uploadCount ?? 0}</p>
        </div>
        <div className="rounded-xl bg-white border border-neutral-200 p-4">
          <p className="text-xs text-neutral-500">File Storage Used</p>
          <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-[#171717]">
            {Math.round(((stats?.storageBytes || 0) / 1024) * 10) / 10} KB
          </p>
        </div>
      </div>

      {/* Collection Counts */}
      {stats && (
        <div className="rounded-xl bg-white border border-neutral-200 p-5">
          <h2 className="text-sm font-bold text-[#171717] flex items-center gap-2 mb-3">
            <Database className="h-4 w-4 text-[#39C95A]" />
            <span>Centralized Collections</span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs">
            {Object.entries(stats.counts).map(([table, count]) => (
              <div key={table} className="rounded-lg bg-[#F8FAFC] border border-neutral-200 p-2.5">
                <p className="text-[11px] font-mono text-neutral-500 truncate">{table}</p>
                <p className="mt-0.5 text-base font-bold font-mono tabular-nums text-[#171717]">{count}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Audit Logs */}
      <div className="rounded-xl bg-white border border-neutral-200 overflow-hidden">
        <div className="px-5 py-3.5 bg-[#171717] text-white flex items-center gap-2">
          <Shield className="h-4 w-4 text-[#39C95A]" />
          <h2 className="text-xs font-bold">Administrative & Security Audit Logs ({logs.length})</h2>
        </div>
        <div className="max-h-96 overflow-y-auto divide-y divide-neutral-200 text-xs">
          {logs.map((l) => (
            <div key={l.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono font-bold text-[#171717]">{l.action}</span>
                <span className="text-neutral-500 ml-2">
                  [{l.module}] by <strong>{l.actor_name}</strong> ({l.actor_role})
                </span>
              </div>
              <span className="font-mono text-neutral-400">{new Date(l.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
