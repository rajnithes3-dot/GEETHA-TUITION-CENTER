import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import React, {useState} from 'react';
import {GtcLogo} from '../../components/GtcLogo';
import {PWAInstallButton} from '../../components/PWAInstallButton';
import {useApp} from '../../contexts/AppContext';
import {apiFetch, getSafeAssetUrl} from '../../services/api';
import {syncAdmissionToFirestore} from '../../services/firestoreSync';

export type PublicPage = 'home' | 'about' | 'explore' | 'admissions' | 'announcements' | 'gallery' | 'contact';

const HERO_IMG = '/src/assets/images/gtc_hero_campus_1796659773727.jpg';
const CLASSROOM_IMG = '/src/assets/images/gtc_classroom_learning_1796659774453.jpg';
const STUDY_IMG = '/src/assets/images/gtc_concept_study_1796659775387.jpg';

const DEFAULT_SUBJECT_CHOICES = ['Mathematics', 'Science', 'Physics', 'Chemistry', 'Biology', 'English', 'Social Studies', 'Computer Science', 'Tamil'];

export const PublicSite: React.FC<{onOpenLogin: () => void}> = ({onOpenLogin}) => {
  const {bootstrap, notify} = useApp();
  const [page, setPage] = useState<PublicPage>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'data' | null>(null);

  const inst = bootstrap?.institution;
  const web = bootstrap?.website;
  const classes = bootstrap?.classes || [];
  const subjects = bootstrap?.subjects || [];
  const publicNotices = bootstrap?.publicAnnouncements || [];
  const gallery = bootstrap?.gallery || [];

  // Announcement & Gallery filters
  const [noticeFilter, setNoticeFilter] = useState('All');
  const [galleryFilter, setGalleryFilter] = useState('All');

  // Online Admission Application Form state
  const [admTab, setAdmTab] = useState<'application' | 'enquiry'>('application');
  const [studentName, setStudentName] = useState('');
  const [dob, setDob] = useState('');
  const [previousSchool, setPreviousSchool] = useState('');
  const [applyingClass, setApplyingClass] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentMobile, setParentMobile] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(['Mathematics', 'Science']);
  const [learningMode, setLearningMode] = useState('Regular Classroom');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [declaration, setDeclaration] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [submittingAdm, setSubmittingAdm] = useState(false);
  const [admConfirmation, setAdmConfirmation] = useState<{code: string; submittedAt: string} | null>(null);

  // Quick Enquiry / Contact Form state
  const [enqName, setEnqName] = useState('');
  const [enqMobile, setEnqMobile] = useState('');
  const [enqEmail, setEnqEmail] = useState('');
  const [enqClass, setEnqClass] = useState('');
  const [enqMessage, setEnqMessage] = useState('');
  const [submittingEnq, setSubmittingEnq] = useState(false);

  const navItems: Array<{id: PublicPage; label: string}> = [
    {id: 'home', label: 'Home'},
    {id: 'about', label: 'About Us'},
    {id: 'explore', label: 'Courses & Classes'},
    {id: 'admissions', label: 'Admissions'},
    {id: 'announcements', label: 'Announcements'},
    {id: 'gallery', label: 'Gallery'},
    {id: 'contact', label: 'Contact Us'},
  ];

  const navigate = (target: PublicPage) => {
    setPage(target);
    setMobileMenuOpen(false);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const toggleSubject = (sub: string) => {
    setSelectedSubjects((prev) => (prev.includes(sub) ? prev.filter((s) => s !== sub) : [...prev, sub]));
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setPhotoFile(f);
    if (f) {
      const reader = new FileReader();
      reader.onload = () => setPhotoPreview(String(reader.result || ''));
      reader.readAsDataURL(f);
    } else {
      setPhotoPreview('');
    }
  };

  const handleAdmissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!declaration) {
      notify('error', 'Please accept the Parent Declaration before submitting.');
      return;
    }
    if (selectedSubjects.length === 0) {
      notify('error', 'Please select at least one subject.');
      return;
    }
    setSubmittingAdm(true);
    try {
      const fd = new FormData();
      fd.append('studentName', studentName);
      fd.append('dob', dob);
      fd.append('previousSchool', previousSchool);
      fd.append('applyingClass', applyingClass || (classes[0]?.name ?? 'Class 10'));
      fd.append('parentName', parentName);
      fd.append('parentMobile', parentMobile);
      fd.append('email', email);
      fd.append('address', address);
      fd.append('subjects', JSON.stringify(selectedSubjects));
      fd.append('learningMode', learningMode);
      fd.append('additionalInfo', additionalInfo);
      fd.append('declarationAccepted', 'true');
      if (photoFile) fd.append('photo', photoFile);

      const res = await apiFetch<{applicationCode: string; submittedAt: string}>('/api/public/admissions', {
        method: 'POST',
        body: fd,
      });
      void syncAdmissionToFirestore({
        applicationCode: res.applicationCode,
        studentName,
        applyingClass: applyingClass || (classes[0]?.name ?? 'Class 10'),
        parentName,
        parentMobile,
      }).catch(() => {
        // Backend record is already safely persisted
      });
      setAdmConfirmation({code: res.applicationCode, submittedAt: res.submittedAt});
      notify('success', `Application ${res.applicationCode} submitted successfully.`);
      setStudentName('');
      setDob('');
      setPreviousSchool('');
      setParentName('');
      setParentMobile('');
      setEmail('');
      setAddress('');
      setAdditionalInfo('');
      setDeclaration(false);
      setPhotoFile(null);
      setPhotoPreview('');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to submit application.');
    } finally {
      setSubmittingAdm(false);
    }
  };

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingEnq(true);
    try {
      await apiFetch('/api/public/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          name: enqName,
          mobile: enqMobile,
          email: enqEmail,
          applyingClass: enqClass,
          message: enqMessage,
        }),
      });
      notify('success', 'Your enquiry has been sent to Geetha Tuition Centre.');
      setEnqName('');
      setEnqMobile('');
      setEnqEmail('');
      setEnqClass('');
      setEnqMessage('');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to send enquiry.');
    } finally {
      setSubmittingEnq(false);
    }
  };

  const contactPhone = web?.phone || '+91 9578145092';
  const contactPhoneHref = `tel:${contactPhone.replace(/[^+0-9]/g, '')}`;
  const contactEmail = web?.email || 'geethatuitoncenter@gmail.com';
  const contactTimings = web?.officeHours || '6:00 PM – 8:30 PM';
  const contactAddress = web?.address || 'Kalapatti, Coimbatore, Tamil Nadu, India';
  const whatsappDigits = (web?.whatsapp || contactPhone || '919578145092').replace(/[^0-9]/g, '');
  const whatsappUrl = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
    'Hello Geetha Tuition Centre (GTC), I would like to enquire about academic guidance, syllabus details, and batch timings for Academic Year 2026–2027.'
  )}`;
  const mapsDirectionsUrl =
    web?.mapsUrl ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contactAddress)}`;
  const mapsEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(contactAddress)}&t=&z=14&ie=UTF8&iwloc=&output=embed`;

  const availableSubjects = Array.from(
    new Set([...subjects.map((s) => s.name), ...DEFAULT_SUBJECT_CHOICES])
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#171717]">
      {/* Strict 3-Zone Top Bar on Charcoal Black (#171717) */}
      <header className="sticky top-0 z-40 bg-[#171717] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#39C95A] rounded-lg"
          >
            <GtcLogo size="sm" />
            <span className="font-bold text-base tracking-tight text-white">
              {inst?.name || 'Geetha Tuition Centre'}
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-neutral-300">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  page === item.id
                    ? 'text-white border-[#39C95A]'
                    : 'border-transparent hover:text-white hover:border-white/30'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenLogin}
              className="rounded-lg bg-[#39C95A] px-4 py-2 text-xs font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition whitespace-nowrap shrink-0"
            >
              Portal Login
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg text-neutral-200 hover:bg-white/10"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#171717] border-t border-white/10 px-4 py-4 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  page === item.id ? 'bg-[#39C95A] text-[#171717] font-bold' : 'text-neutral-200 hover:bg-white/10'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-3 border-t border-white/10">
              <PWAInstallButton variant="dark" className="w-full justify-center" />
            </div>
          </div>
        )}
      </header>

      {/* Main Content Viewport */}
      <main className="flex-1">
        {page === 'home' && (
          <div>
            {/* Hero Section */}
            <section className="bg-[#171717] text-white">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-between gap-8">
                  <div>
                    <p className="text-xs font-medium text-[#39C95A] tracking-wide">
                      Academic Year {inst?.academicYear || '2026–2027'} · {inst?.shortName || 'GTC'} Official Portal
                    </p>
                    <h1 className="mt-4 text-3xl sm:text-4xl lg:text-[3.1rem] font-extrabold tracking-tight leading-[1.1] text-white">
                      {web?.heroTitle || 'Committed to Academic Excellence & Conceptual Clarity'}
                    </h1>
                    <p className="mt-5 text-base text-neutral-300 leading-relaxed max-w-xl">
                      {web?.heroSubtitle}
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => navigate('admissions')}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#39C95A] px-5 py-3 text-sm font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition whitespace-nowrap shrink-0"
                      >
                        <span>Apply for Admission</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('explore')}
                        className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-5 py-3 text-sm font-medium text-white hover:bg-white/10 transition whitespace-nowrap shrink-0"
                      >
                        <span>Explore Courses</span>
                      </button>
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-4 py-3 text-sm font-medium text-neutral-200 hover:text-white hover:border-[#39C95A] transition whitespace-nowrap shrink-0"
                      >
                        <MessageCircle className="h-4 w-4 text-[#39C95A]" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-neutral-400">
                      <PWAInstallButton variant="dark" />
                      <span>Installable on Android, iOS & Desktop · Unified Live Academic Portal</span>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-white/10 bg-neutral-900 relative">
                    <img
                      src={HERO_IMG}
                      alt="Geetha Tuition Centre modern sunlit study hall"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-6">
                      <p className="text-sm font-semibold text-white">{inst?.name || 'Geetha Tuition Centre'}</p>
                      <p className="text-xs text-neutral-300 mt-0.5">
                        Focused small-batch mentoring · Question-wise evaluation · Real-time parent transparency
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Full-Width Key Academic Pillars Strip */}
            <section className="bg-white border-b border-neutral-200">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
                <div>
                  <p className="text-xs text-neutral-500">Academic Year</p>
                  <p className="mt-1 text-xl font-bold text-[#171717] font-mono tabular-nums">{inst?.academicYear || '2026–2027'}</p>
                  <p className="mt-1 text-xs text-neutral-600">Admissions Open Now</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500">Evaluation Method</p>
                  <p className="mt-1 text-xl font-bold text-[#171717]">Question-Wise</p>
                  <p className="mt-1 text-xs text-neutral-600">Parts A, B, C & Either/Or tracking</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500">Learning Modes</p>
                  <p className="mt-1 text-xl font-bold text-[#171717]">Classroom & Hybrid</p>
                  <p className="mt-1 text-xs text-neutral-600">Structured notes & practice papers</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500">Portal Access</p>
                  <p className="mt-1 text-xl font-bold text-[#171717]">4 Dedicated Portals</p>
                  <p className="mt-1 text-xs text-neutral-600">Admin · Teacher · Student · Parent</p>
                </div>
              </div>
            </section>

            {/* Welcome & Teaching Approach */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 grid lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-6 space-y-6">
                <div>
                  <p className="text-xs font-semibold text-[#39C95A]">Institution Introduction</p>
                  <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-[#171717]">
                    {web?.welcomeTitle || 'Welcome to Geetha Tuition Centre (GTC)'}
                  </h2>
                  <p className="mt-4 text-base text-neutral-600 leading-relaxed">{web?.welcomeMessage}</p>
                </div>

                <div className="pt-4 border-t border-neutral-200 space-y-5">
                  <div>
                    <h3 className="text-sm font-bold text-[#171717]">01. Conceptual Clarity First</h3>
                    <p className="mt-1 text-sm text-neutral-600 leading-relaxed">{web?.conceptualClarity}</p>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#171717]">02. Structured Teaching Approach</h3>
                    <p className="mt-1 text-sm text-neutral-600 leading-relaxed">{web?.teachingMethodology}</p>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#171717]">03. Measurable Academic Excellence</h3>
                    <p className="mt-1 text-sm text-neutral-600 leading-relaxed">{web?.academicExcellence}</p>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => navigate('about')}
                    className="inline-flex items-center gap-2 text-sm font-bold text-[#171717] hover:text-[#39C95A] transition"
                  >
                    <span>Read our Vision, Mission & Objectives</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 grid sm:grid-cols-2 gap-5">
                <div className="rounded-xl overflow-hidden border border-neutral-200 bg-white">
                  <div className="aspect-[4/3] bg-neutral-100">
                    <img
                      src={CLASSROOM_IMG}
                      alt="GTC structured classroom teaching session"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4">
                    <h3 className="text-sm font-bold text-[#171717]">Interactive Small Batches</h3>
                    <p className="mt-1 text-xs text-neutral-600 leading-relaxed">
                      Individual attention during concept derivation and problem solving.
                    </p>
                  </div>
                </div>
                <div className="rounded-xl overflow-hidden border border-neutral-200 bg-white">
                  <div className="aspect-[4/3] bg-neutral-100">
                    <img
                      src={STUDY_IMG}
                      alt="GTC mathematical and scientific study desk"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4">
                    <h3 className="text-sm font-bold text-[#171717]">Blueprint Exam Mastery</h3>
                    <p className="mt-1 text-xs text-neutral-600 leading-relaxed">
                      Question-wise feedback, verified progress cards, and curated worksheets.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Classes Offered & Latest Announcements */}
            <section className="bg-white border-y border-neutral-200">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 grid lg:grid-cols-12 gap-12">
                {/* Classes Offered */}
                <div className="lg:col-span-7">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-[#39C95A]">Academic Programmes</p>
                      <h2 className="mt-1 text-2xl font-bold text-[#171717]">Classes Offered</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('explore')}
                      className="text-xs font-semibold text-[#171717] hover:text-[#39C95A] whitespace-nowrap"
                    >
                      View all subjects →
                    </button>
                  </div>

                  {classes.length > 0 ? (
                    <div className="mt-6 grid sm:grid-cols-2 gap-4">
                      {classes.map((cls) => {
                        const clsSubs = subjects.filter((s) => s.class_id === cls.id);
                        return (
                          <div key={cls.id} className="rounded-xl border border-neutral-200 bg-[#F8FAFC] p-5">
                            <p className="text-xs text-neutral-500 font-mono">{cls.academic_year}</p>
                            <h3 className="mt-1 text-base font-bold text-[#171717]">{cls.name}</h3>
                            <p className="mt-1.5 text-xs text-neutral-600 leading-relaxed">
                              {cls.description || 'Structured concept coaching with regular unit tests.'}
                            </p>
                            {clsSubs.length > 0 && (
                              <p className="mt-3 pt-3 border-t border-neutral-200 text-xs text-neutral-700">
                                {clsSubs.map((s) => s.name).join(' · ')}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="mt-6 rounded-xl border border-neutral-200 bg-[#F8FAFC] p-6">
                      <h3 className="text-base font-bold text-[#171717]">Primary, Middle & Secondary Coaching (Classes 1 – 12)</h3>
                      <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                        Mathematics · Science (Physics, Chemistry, Biology) · English · Social Studies · Languages. Classes and batches configured by Admin appear here automatically in real time.
                      </p>
                    </div>
                  )}
                </div>

                {/* Latest Public Announcements */}
                <div className="lg:col-span-5">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-[#A31C1B]">Notice Board</p>
                      <h2 className="mt-1 text-2xl font-bold text-[#171717]">Latest Announcements</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('announcements')}
                      className="text-xs font-semibold text-[#171717] hover:text-[#39C95A] whitespace-nowrap"
                    >
                      All notices →
                    </button>
                  </div>

                  <div className="mt-6 divide-y divide-neutral-200 border border-neutral-200 rounded-xl bg-[#F8FAFC]">
                    {publicNotices.length === 0 ? (
                      <div className="p-6 text-sm text-neutral-500">
                        No public notices published yet. Official GTC announcements published by the Administrator appear here instantly.
                      </div>
                    ) : (
                      publicNotices.slice(0, 4).map((notice) => (
                        <div key={notice.id} className="p-4">
                          <div className="flex items-center gap-2 text-xs text-neutral-500">
                            <span className="font-semibold text-[#171717]">{notice.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{notice.publish_date}</span>
                          </div>
                          <h3 className="mt-1 text-sm font-bold text-[#171717]">{notice.title}</h3>
                          <p className="mt-1 text-xs text-neutral-600 line-clamp-2 leading-relaxed">{notice.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Why Choose GTC + Conversion Band */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
              <div className="rounded-2xl bg-[#171717] text-white p-8 sm:p-12 grid lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-8">
                  <p className="text-xs font-semibold text-[#39C95A]">Admissions {inst?.academicYear || '2026–2027'}</p>
                  <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-white">
                    Why Families Choose Geetha Tuition Centre
                  </h2>
                  <div className="mt-5 grid sm:grid-cols-2 gap-4 text-sm text-neutral-300">
                    <p>01. Verified daily attendance registers visible to parents in calendar & chart views.</p>
                    <p>02. Question-wise marks analysis & automatic official Marks and Rank Cards.</p>
                    <p>03. Dedicated Teacher, Student, and Multi-Child Parent portals on one database.</p>
                    <p>04. Centralized worksheets, revision notes, and downloadable A4 PDF reports.</p>
                  </div>
                </div>
                <div className="lg:col-span-4 flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('admissions')}
                    className="w-full rounded-lg bg-[#39C95A] px-5 py-3 text-sm font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
                  >
                    Submit Online Admission Form
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('contact')}
                    className="w-full rounded-lg border border-white/25 px-5 py-3 text-sm font-medium text-white hover:bg-white/10 transition"
                  >
                    Contact GTC Office
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {page === 'about' && (
          <section className="max-w-5xl mx-auto px-4 sm:px-6 py-14 space-y-10">
            <div>
              <p className="text-xs font-semibold text-[#39C95A]">About Our Institution</p>
              <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold text-[#171717]">About Geetha Tuition Centre (GTC)</h1>
              <p className="mt-4 text-base text-neutral-600 leading-relaxed">{web?.aboutGtc}</p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <div className="rounded-xl bg-white border border-neutral-200 p-6">
                <h2 className="text-base font-bold text-[#171717]">Our Vision</h2>
                <p className="mt-3 text-sm text-neutral-600 leading-relaxed">{web?.vision}</p>
              </div>
              <div className="rounded-xl bg-white border border-neutral-200 p-6">
                <h2 className="text-base font-bold text-[#171717]">Our Mission</h2>
                <p className="mt-3 text-sm text-neutral-600 leading-relaxed">{web?.mission}</p>
              </div>
              <div className="rounded-xl bg-white border border-neutral-200 p-6">
                <h2 className="text-base font-bold text-[#171717]">Our Objectives</h2>
                <p className="mt-3 text-sm text-neutral-600 leading-relaxed">{web?.objectives}</p>
              </div>
            </div>

            <div className="rounded-xl bg-white border border-neutral-200 divide-y divide-neutral-200">
              <div className="p-6">
                <h3 className="text-base font-bold text-[#171717]">Teaching Methodology</h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">{web?.teachingMethodology}</p>
              </div>
              <div className="p-6">
                <h3 className="text-base font-bold text-[#171717]">Academic Excellence</h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">{web?.academicExcellence}</p>
              </div>
              <div className="p-6">
                <h3 className="text-base font-bold text-[#171717]">Conceptual Clarity</h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">{web?.conceptualClarity}</p>
              </div>
            </div>
          </section>
        )}

        {page === 'explore' && (
          <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-12">
            <div>
              <p className="text-xs font-semibold text-[#39C95A]">Curriculum & Learning Ecosystem</p>
              <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold text-[#171717]">Explore GTC Academics</h1>
              <p className="mt-3 text-base text-neutral-600 max-w-2xl">
                Every class and subject offered at Geetha Tuition Centre is structured for clarity, steady evaluation, and exam readiness.
              </p>
            </div>

            <div>
              <h2 className="text-xl font-bold text-[#171717]">Classes & Subjects Offered</h2>
              {classes.length === 0 ? (
                <div className="mt-4 rounded-xl bg-white border border-neutral-200 p-6 text-sm text-neutral-600">
                  Admin-configured classes and subjects for {inst?.academicYear || '2026–2027'} will appear here as soon as classes are added in Class Management. Core coaching covers Mathematics, Physics, Chemistry, Biology, English, Social Studies, and Computer Science.
                </div>
              ) : (
                <div className="mt-4 grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {classes.map((cls) => {
                    const clsSubjects = subjects.filter((s) => s.class_id === cls.id);
                    return (
                      <div key={cls.id} className="rounded-xl bg-white border border-neutral-200 p-5 flex flex-col justify-between">
                        <div>
                          <p className="text-xs font-mono text-neutral-500">{cls.academic_year}</p>
                          <h3 className="mt-1 text-lg font-bold text-[#171717]">{cls.name}</h3>
                          <p className="mt-1.5 text-sm text-neutral-600">{cls.description || 'Comprehensive concept & exam coaching.'}</p>
                        </div>
                        <div className="mt-4 pt-3 border-t border-neutral-200">
                          <p className="text-xs font-semibold text-neutral-500">Subjects</p>
                          <p className="mt-1 text-sm text-[#171717]">
                            {clsSubjects.length > 0 ? clsSubjects.map((s) => s.name).join(' · ') : 'Configured during admission'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <div className="rounded-xl bg-white border border-neutral-200 p-6">
                <h3 className="text-base font-bold text-[#171717]">Learning Facilities</h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">{web?.learningFacilities}</p>
              </div>
              <div className="rounded-xl bg-white border border-neutral-200 p-6">
                <h3 className="text-base font-bold text-[#171717]">Academic Activities</h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">{web?.academicActivities}</p>
              </div>
              <div className="rounded-xl bg-white border border-neutral-200 p-6">
                <h3 className="text-base font-bold text-[#171717]">Examination Preparation</h3>
                <p className="mt-2 text-sm text-neutral-600 leading-relaxed">{web?.examPreparation}</p>
              </div>
            </div>
          </section>
        )}

        {page === 'admissions' && (
          <section className="max-w-5xl mx-auto px-4 sm:px-6 py-14 space-y-8">
            <div>
              <p className="text-xs font-semibold text-[#39C95A]">Academic Year {inst?.academicYear || '2026–2027'}</p>
              <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold text-[#171717]">Online Admissions</h1>
              <p className="mt-3 text-sm sm:text-base text-neutral-600 leading-relaxed">{web?.admissionInfo}</p>
              <p className="mt-2 text-xs text-neutral-500">{web?.eligibilityInfo}</p>
            </div>

            {/* Interactive Tab Switcher */}
            <div className="inline-flex items-center gap-1 p-1 bg-neutral-200/80 rounded-lg">
              <button
                type="button"
                onClick={() => setAdmTab('application')}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition whitespace-nowrap ${
                  admTab === 'application' ? 'bg-[#171717] text-white' : 'text-neutral-700 hover:text-[#171717]'
                }`}
              >
                Online Application Form
              </button>
              <button
                type="button"
                onClick={() => setAdmTab('enquiry')}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition whitespace-nowrap ${
                  admTab === 'enquiry' ? 'bg-[#171717] text-white' : 'text-neutral-700 hover:text-[#171717]'
                }`}
              >
                Quick Admission Enquiry
              </button>
            </div>

            {admTab === 'application' ? (
              admConfirmation ? (
                <div className="rounded-xl bg-white border border-[#39C95A] p-8 space-y-4">
                  <div className="flex items-center gap-3 text-[#25A444]">
                    <CheckCircle2 className="h-7 w-7" />
                    <h2 className="text-xl font-bold text-[#171717]">Application Submitted Successfully</h2>
                  </div>
                  <p className="text-sm text-neutral-600 leading-relaxed">
                    Your online admission application has been saved securely in the centralized GTC admissions database and forwarded to the Administrator for review.
                  </p>
                  <div className="rounded-lg bg-[#F8FAFC] border border-neutral-200 p-4 flex flex-wrap gap-6 text-sm">
                    <div>
                      <span className="text-xs text-neutral-500 block">Application Reference ID</span>
                      <span className="font-mono font-bold text-[#171717]">{admConfirmation.code}</span>
                    </div>
                    <div>
                      <span className="text-xs text-neutral-500 block">Submitted On</span>
                      <span className="font-mono text-[#171717]">{new Date(admConfirmation.submittedAt).toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-xs text-neutral-500 block">Current Status</span>
                      <span className="font-semibold text-[#25A444]">Pending Admin Review</span>
                    </div>
                  </div>
                  <p className="text-xs text-neutral-500">
                    Note: Public admission applications do not automatically create student login accounts. Official student and parent credentials are issued by the GTC Administrator upon approval and enrollment.
                  </p>
                  <button
                    type="button"
                    onClick={() => setAdmConfirmation(null)}
                    className="rounded-lg bg-[#171717] px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 transition"
                  >
                    Submit Another Application
                  </button>
                </div>
              ) : (
                <form onSubmit={handleAdmissionSubmit} className="rounded-xl bg-white border border-neutral-200 p-6 sm:p-8 space-y-6">
                  <div className="border-b border-neutral-200 pb-4">
                    <h2 className="text-lg font-bold text-[#171717]">01. Student Details</h2>
                    <p className="text-xs text-neutral-500 mt-0.5">Provide accurate details as per school records.</p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Student Full Name *</label>
                      <input
                        type="text"
                        required
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        placeholder="Enter student full name"
                        className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Date of Birth *</label>
                      <input
                        type="date"
                        required
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Applying Class *</label>
                      {classes.length > 0 ? (
                        <select
                          required
                          value={applyingClass}
                          onChange={(e) => setApplyingClass(e.target.value)}
                          className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none bg-white"
                        >
                          <option value="">Select Class</option>
                          {classes.map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          required
                          value={applyingClass}
                          onChange={(e) => setApplyingClass(e.target.value)}
                          placeholder="e.g. Class 10 CBSE"
                          className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                        />
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Previous / Current School</label>
                      <input
                        type="text"
                        value={previousSchool}
                        onChange={(e) => setPreviousSchool(e.target.value)}
                        placeholder="School name (optional)"
                        className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Student Photograph Upload */}
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Student Photograph (Optional · PNG/JPG)</label>
                    <div className="flex items-center gap-4">
                      <label className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 px-4 py-2 text-xs font-semibold text-[#171717] hover:bg-neutral-50 cursor-pointer">
                        <Upload className="h-4 w-4 text-[#39C95A]" />
                        <span>{photoFile ? photoFile.name : 'Upload Student Photo'}</span>
                        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handlePhotoChange} className="hidden" />
                      </label>
                      {photoPreview && (
                        <img
                          src={photoPreview}
                          alt="Student preview"
                          className="h-14 w-14 rounded-lg object-cover border border-neutral-200"
                        />
                      )}
                    </div>
                  </div>

                  <div className="border-b border-neutral-200 pb-4 pt-2">
                    <h2 className="text-lg font-bold text-[#171717]">02. Parent & Contact Details</h2>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Parent / Guardian Name *</label>
                      <input
                        type="text"
                        required
                        value={parentName}
                        onChange={(e) => setParentName(e.target.value)}
                        placeholder="Full name of parent or guardian"
                        className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Parent Mobile Number *</label>
                      <input
                        type="tel"
                        required
                        value={parentMobile}
                        onChange={(e) => setParentMobile(e.target.value)}
                        placeholder="10-digit mobile number"
                        className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm font-mono focus:border-[#39C95A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Email Address (Optional)</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="parent@example.com"
                        className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Preferred Learning Mode *</label>
                      <select
                        required
                        value={learningMode}
                        onChange={(e) => setLearningMode(e.target.value)}
                        className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm bg-white focus:border-[#39C95A] focus:outline-none"
                      >
                        <option value="Regular Classroom">Regular Classroom (In-Person)</option>
                        <option value="Hybrid">Hybrid (Classroom + Online Support)</option>
                        <option value="Online Live">Online Live Batch</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Residential Address *</label>
                    <textarea
                      required
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Complete residential address"
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                    />
                  </div>

                  <div className="border-b border-neutral-200 pb-4 pt-2">
                    <h2 className="text-lg font-bold text-[#171717]">03. Subject Selection & Declaration</h2>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-2">Subjects Required *</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {availableSubjects.map((sub) => (
                        <label
                          key={sub}
                          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer transition ${
                            selectedSubjects.includes(sub)
                              ? 'border-[#39C95A] bg-[#39C95A]/10 text-[#171717]'
                              : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={selectedSubjects.includes(sub)}
                            onChange={() => toggleSubject(sub)}
                            className="accent-[#39C95A]"
                          />
                          <span>{sub}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Additional Information (Optional)</label>
                    <textarea
                      rows={2}
                      value={additionalInfo}
                      onChange={(e) => setAdditionalInfo(e.target.value)}
                      placeholder="Specific focus topics, board syllabus, or timing preferences"
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                    />
                  </div>

                  <label className="flex items-start gap-3 rounded-lg bg-[#F8FAFC] border border-neutral-200 p-4 cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={declaration}
                      onChange={(e) => setDeclaration(e.target.checked)}
                      className="mt-0.5 accent-[#39C95A]"
                    />
                    <span className="text-xs text-neutral-700 leading-relaxed">
                      <strong>Parent Declaration:</strong> I confirm that the information furnished above is true and accurate. I understand that submitting this online application does not automatically confirm admission or generate login credentials until reviewed and approved by the Geetha Tuition Centre (GTC) Administration.
                    </span>
                  </label>

                  <div className="flex items-center justify-end">
                    <button
                      type="submit"
                      disabled={submittingAdm}
                      className="rounded-lg bg-[#39C95A] px-6 py-3 text-sm font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition disabled:opacity-60"
                    >
                      {submittingAdm ? 'Submitting Application...' : 'Submit Online Admission Application'}
                    </button>
                  </div>
                </form>
              )
            ) : (
              <form onSubmit={handleEnquirySubmit} className="rounded-xl bg-white border border-neutral-200 p-6 sm:p-8 space-y-4">
                <h2 className="text-lg font-bold text-[#171717]">Quick Admission Enquiry</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Parent / Student Name *</label>
                    <input
                      type="text"
                      required
                      value={enqName}
                      onChange={(e) => setEnqName(e.target.value)}
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Mobile Number *</label>
                    <input
                      type="tel"
                      required
                      value={enqMobile}
                      onChange={(e) => setEnqMobile(e.target.value)}
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm font-mono focus:border-[#39C95A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Email (Optional)</label>
                    <input
                      type="email"
                      value={enqEmail}
                      onChange={(e) => setEnqEmail(e.target.value)}
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Class of Interest</label>
                    <input
                      type="text"
                      value={enqClass}
                      onChange={(e) => setEnqClass(e.target.value)}
                      placeholder="e.g. Class 9 / Class 12"
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Enquiry Message *</label>
                  <textarea
                    required
                    rows={3}
                    value={enqMessage}
                    onChange={(e) => setEnqMessage(e.target.value)}
                    placeholder="Ask about timings, batch sizes, or syllabus coverage"
                    className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingEnq}
                  className="rounded-lg bg-[#39C95A] px-5 py-2.5 text-sm font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
                >
                  {submittingEnq ? 'Sending...' : 'Send Enquiry'}
                </button>
              </form>
            )}
          </section>
        )}

        {page === 'announcements' && (
          <section className="max-w-5xl mx-auto px-4 sm:px-6 py-14 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#A31C1B]">Official Notice Board</p>
                <h1 className="mt-1 text-3xl font-extrabold text-[#171717]">Public Announcements</h1>
              </div>
              <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-200/80 rounded-lg">
                {['All', 'General', 'Academic', 'Holiday', 'Examination', 'Important'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setNoticeFilter(cat)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition whitespace-nowrap ${
                      noticeFilter === cat ? 'bg-[#171717] text-white' : 'text-neutral-700 hover:text-[#171717]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {publicNotices.filter((n) => noticeFilter === 'All' || n.category === noticeFilter).length === 0 ? (
                <div className="rounded-xl bg-white border border-neutral-200 p-10 text-center text-sm text-neutral-500">
                  No published public announcements in this category yet.
                </div>
              ) : (
                publicNotices
                  .filter((n) => noticeFilter === 'All' || n.category === noticeFilter)
                  .map((notice) => (
                    <article key={notice.id} className="rounded-xl bg-white border border-neutral-200 p-6">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                        <span className="font-semibold text-[#171717]">{notice.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">Published {notice.publish_date}</span>
                        {notice.expiry_date && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">Valid until {notice.expiry_date}</span>
                          </>
                        )}
                      </div>
                      <h2 className="mt-2 text-lg font-bold text-[#171717]">{notice.title}</h2>
                      <p className="mt-2 text-sm text-neutral-600 whitespace-pre-line leading-relaxed">{notice.message}</p>
                    </article>
                  ))
              )}
            </div>
          </section>
        )}

        {page === 'gallery' && (
          <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#39C95A]">Campus & Learning Moments</p>
                <h1 className="mt-1 text-3xl font-extrabold text-[#171717]">GTC Gallery</h1>
              </div>
              <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-200/80 rounded-lg">
                {['All', 'Classroom Gallery', 'Learning Activities', 'Academic Events', 'Institution Activities'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setGalleryFilter(cat)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition whitespace-nowrap ${
                      galleryFilter === cat ? 'bg-[#171717] text-white' : 'text-neutral-700 hover:text-[#171717]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {gallery.filter((g) => galleryFilter === 'All' || g.category === galleryFilter).length === 0 ? (
                <>
                  <div className="rounded-xl overflow-hidden bg-white border border-neutral-200">
                    <div className="aspect-[4/3] bg-neutral-100">
                      <img src={HERO_IMG} alt="GTC Main Study Hall" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </div>
                    <div className="p-4">
                      <p className="text-xs text-neutral-500">Classroom Gallery</p>
                      <h3 className="mt-1 text-sm font-bold text-[#171717]">Main Academic Study Hall</h3>
                    </div>
                  </div>
                  <div className="rounded-xl overflow-hidden bg-white border border-neutral-200">
                    <div className="aspect-[4/3] bg-neutral-100">
                      <img src={CLASSROOM_IMG} alt="GTC Classroom Session" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </div>
                    <div className="p-4">
                      <p className="text-xs text-neutral-500">Learning Activities</p>
                      <h3 className="mt-1 text-sm font-bold text-[#171717]">Concept Derivation Classroom</h3>
                    </div>
                  </div>
                  <div className="rounded-xl overflow-hidden bg-white border border-neutral-200">
                    <div className="aspect-[4/3] bg-neutral-100">
                      <img src={STUDY_IMG} alt="GTC Exam Prep Desk" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </div>
                    <div className="p-4">
                      <p className="text-xs text-neutral-500">Academic Events</p>
                      <h3 className="mt-1 text-sm font-bold text-[#171717]">Mathematics & Science Practice</h3>
                    </div>
                  </div>
                </>
              ) : (
                gallery
                  .filter((g) => galleryFilter === 'All' || g.category === galleryFilter)
                  .map((item) => (
                    <div key={item.id} className="rounded-xl overflow-hidden bg-white border border-neutral-200">
                      <div className="aspect-[4/3] bg-neutral-100">
                        <img
                          src={getSafeAssetUrl(item.image_url)}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4">
                        <p className="text-xs text-neutral-500">{item.category}</p>
                        <h3 className="mt-1 text-sm font-bold text-[#171717]">{item.title}</h3>
                        {item.caption && <p className="mt-1 text-xs text-neutral-600">{item.caption}</p>}
                      </div>
                    </div>
                  ))
              )}
            </div>
          </section>
        )}

        {page === 'contact' && (
          <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-10">
            <div className="grid lg:grid-cols-12 gap-10">
              <div className="lg:col-span-5 space-y-6">
                <div>
                  <p className="text-xs font-semibold text-[#39C95A]">Get In Touch</p>
                  <h1 className="mt-1 text-3xl font-extrabold text-[#171717]">Contact Geetha Tuition Centre</h1>
                  <p className="mt-2 text-sm text-neutral-600 leading-relaxed">
                    Visit Geetha Tuition Centre for academic guidance, syllabus details and batch enquiries.
                  </p>
                </div>

                <div className="rounded-xl bg-white border border-neutral-200 divide-y divide-neutral-200 text-sm">
                  <div className="p-4 flex items-start gap-3">
                    <Phone className="h-4 w-4 text-[#39C95A] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-neutral-500">Phone / WhatsApp</p>
                      <a
                        href={contactPhoneHref}
                        className="mt-0.5 inline-block font-mono font-bold text-[#171717] hover:text-[#25A444] underline underline-offset-2 transition"
                      >
                        {contactPhone}
                      </a>
                    </div>
                  </div>
                  <div className="p-4 flex items-start gap-3">
                    <Mail className="h-4 w-4 text-[#39C95A] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-neutral-500">Email</p>
                      <a
                        href={`mailto:${contactEmail}`}
                        className="mt-0.5 inline-block font-medium text-[#171717] hover:text-[#25A444] underline underline-offset-2 break-all transition"
                      >
                        {contactEmail}
                      </a>
                    </div>
                  </div>
                  <div className="p-4 flex items-start gap-3">
                    <Clock className="h-4 w-4 text-[#39C95A] mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-neutral-500">Tuition Timings</p>
                      <p className="mt-0.5 font-semibold text-[#171717]">{contactTimings}</p>
                    </div>
                  </div>
                  <div className="p-4 flex items-start gap-3">
                    <MapPin className="h-4 w-4 text-[#39C95A] mt-0.5 shrink-0" />
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-neutral-500">Location</p>
                      <p className="text-[#171717]">{contactAddress}</p>
                      <a
                        href={mapsDirectionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#25A444] hover:text-[#171717] transition"
                      >
                        <span>Open in Google Maps &amp; Get Directions</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <a
                    href={contactPhoneHref}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#171717] bg-white px-4 py-3 text-sm font-bold text-[#171717] hover:bg-neutral-100 transition"
                  >
                    <Phone className="h-4 w-4 text-[#25A444]" />
                    <span>Call Now</span>
                  </a>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#39C95A] px-4 py-3 text-sm font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>WhatsApp Enquiry</span>
                  </a>
                </div>
              </div>

            <div className="lg:col-span-7">
              <form onSubmit={handleEnquirySubmit} className="rounded-xl bg-white border border-neutral-200 p-6 sm:p-8 space-y-4">
                <h2 className="text-lg font-bold text-[#171717]">Send an Enquiry</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Your Name *</label>
                    <input
                      type="text"
                      required
                      value={enqName}
                      onChange={(e) => setEnqName(e.target.value)}
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Mobile Number *</label>
                    <input
                      type="tel"
                      required
                      value={enqMobile}
                      onChange={(e) => setEnqMobile(e.target.value)}
                      className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm font-mono focus:border-[#39C95A] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Email</label>
                  <input
                    type="email"
                    value={enqEmail}
                    onChange={(e) => setEnqEmail(e.target.value)}
                    className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Message *</label>
                  <textarea
                    required
                    rows={4}
                    value={enqMessage}
                    onChange={(e) => setEnqMessage(e.target.value)}
                    className="w-full rounded-lg border border-neutral-300 px-3.5 py-2.5 text-sm focus:border-[#39C95A] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingEnq}
                  className="rounded-lg bg-[#39C95A] px-6 py-2.5 text-sm font-bold text-[#171717] hover:bg-[#25A444] hover:text-white transition"
                >
                  {submittingEnq ? 'Sending...' : 'Submit Enquiry'}
                </button>
              </form>
            </div>
            </div>

            {/* Google Maps Location & Directions Card */}
            <div className="rounded-xl bg-white border border-neutral-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#39C95A]" />
                  <div>
                    <h2 className="text-sm font-bold text-[#171717]">Find Geetha Tuition Centre on Google Maps</h2>
                    <p className="text-xs text-neutral-500">{contactAddress}</p>
                  </div>
                </div>
                <a
                  href={mapsDirectionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#171717] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#39C95A] hover:text-[#171717] transition"
                >
                  <span>Get Directions</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
              <iframe
                title="Geetha Tuition Centre Location Map"
                src={mapsEmbedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="w-full h-72 border-0"
              />
            </div>
          </section>
        )}
      </main>

      {/* Charcoal Black Footer */}
      <footer className="bg-[#171717] text-neutral-300 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-3">
              <GtcLogo size="sm" />
              <div>
                <p className="text-sm font-bold text-white">{inst?.name || 'Geetha Tuition Centre'}</p>
                <p className="text-xs text-neutral-400">{inst?.tagline}</p>
              </div>
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed max-w-sm">{contactAddress}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-300">
              <a href={contactPhoneHref} className="font-mono hover:text-[#39C95A] transition">
                {contactPhone}
              </a>
              <span className="text-neutral-600" aria-hidden="true">·</span>
              <a href={`mailto:${contactEmail}`} className="hover:text-[#39C95A] transition">
                {contactEmail}
              </a>
              <span className="text-neutral-600" aria-hidden="true">·</span>
              <span>Timings: {contactTimings}</span>
            </div>
            <div className="pt-1">
              <PWAInstallButton variant="dark" />
            </div>
          </div>

          <div className="md:col-span-4 space-y-2 text-xs">
            <p className="font-bold text-white">Quick Navigation</p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              {navItems.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => navigate(n.id)}
                  className="text-left text-neutral-400 hover:text-[#39C95A] transition"
                >
                  {n.label}
                </button>
              ))}
              <button type="button" onClick={onOpenLogin} className="text-left text-[#39C95A] font-semibold">
                Portal Login
              </button>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2 text-xs">
            <p className="font-bold text-white">Privacy & Legal</p>
            <div className="flex flex-col gap-2 pt-1">
              <button type="button" onClick={() => setLegalModal('privacy')} className="text-left text-neutral-400 hover:text-white">
                Privacy Policy
              </button>
              <button type="button" onClick={() => setLegalModal('terms')} className="text-left text-neutral-400 hover:text-white">
                Terms & Conditions
              </button>
              <button type="button" onClick={() => setLegalModal('data')} className="text-left text-neutral-400 hover:text-white">
                Data Protection Information
              </button>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 px-4 sm:px-6 text-center text-xs text-neutral-500">
          {web?.footerNote || 'Geetha Tuition Centre (GTC) · Academic Year 2026–2027'}
        </div>
      </footer>

      {/* Legal Modals */}
      {legalModal && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl border border-neutral-200 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#39C95A]" />
                <h3 className="text-base font-bold text-[#171717]">
                  {legalModal === 'privacy'
                    ? 'Privacy Policy'
                    : legalModal === 'terms'
                      ? 'Terms & Conditions'
                      : 'Data Protection Information'}
                </h3>
              </div>
              <button type="button" onClick={() => setLegalModal(null)} className="p-1 text-neutral-500 hover:text-[#171717]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 text-sm text-neutral-600 space-y-3 leading-relaxed">
              {legalModal === 'privacy' && (
                <>
                  <p>
                    Geetha Tuition Centre (GTC) collects student, parent, and faculty information strictly for academic instruction, attendance recording, examination reporting, and parent communication.
                  </p>
                  <p>
                    Student academic records are strictly private and accessible only to the student, Admin-verified linked parents, assigned subject teachers, and authorized GTC Administrators.
                  </p>
                </>
              )}
              {legalModal === 'terms' && (
                <>
                  <p>
                    Portal credentials issued by Geetha Tuition Centre are strictly personal. Users must keep login credentials confidential and notify the Administrator immediately if unauthorized access is suspected.
                  </p>
                  <p>
                    Online admission applications are subject to verification and seat availability; login accounts are provisioned only upon formal enrollment approval by GTC Administration.
                  </p>
                </>
              )}
              {legalModal === 'data' && (
                <>
                  <p>
                    All GTC records—including attendance locks, question-wise marks, verification logs, and leave applications—are maintained in our centralized database with full administrative audit logging and backup procedures.
                  </p>
                  <p>
                    Identifiable student photographs are published in the public gallery only after verified parent/guardian consent.
                  </p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setLegalModal(null)}
              className="mt-6 w-full rounded-lg bg-[#171717] py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
