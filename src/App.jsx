import { useEffect, useRef, useState } from 'react'
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns3,
  Database,
  FileDown,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Mail,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Quote,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import SkillOrb3D from './components/SkillOrb3D.jsx'
import { SAMPLE_JDS } from './data/sampleJds.js'
import { supabase } from './lib/supabase.js'
import { exportToDocx, exportToPdf } from './utils/exportReports.js'

const LOCAL_PREFS_KEY = 'glacier_skill_extractor_prefs_v1'

const DEFAULT_PREFS = {
  display_name: '',
  bio: '',
  target_role: 'Full-Stack Software Engineer',
  user_mode: 'student',
  known_skills: ['React', 'TypeScript', 'Node.js', 'SQL', 'Tailwind CSS'],
}

const ACCEPTED_FILE_TYPES =
  '.pdf,.docx,.txt,.md,image/png,image/jpeg,image/webp,image/gif'

function getHistoryStorageKey(userId) {
  return userId
    ? `glacier_skill_extractor_history_user_${userId}`
    : 'glacier_skill_extractor_history_guest_v1'
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const commaIdx = result.indexOf(',')
      resolve(commaIdx !== -1 ? result.slice(commaIdx + 1) : result)
    }
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`))
    reader.readAsDataURL(file)
  })
}

function isTextFile(file) {
  const lower = file.name.toLowerCase()
  return (
    file.type.startsWith('text/') ||
    lower.endsWith('.txt') ||
    lower.endsWith('.md')
  )
}

function inferFileMime(file) {
  if (file.type) return file.type
  const lower = file.name.toLowerCase()
  if (lower.endsWith('.pdf')) return 'application/pdf'
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  }
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.webp')) return 'image/webp'
  return 'application/octet-stream'
}

function getFileBadge(file) {
  const lower = file.name.toLowerCase()
  if (lower.endsWith('.pdf') || file.type === 'application/pdf') return 'PDF'
  if (lower.endsWith('.docx') || file.type.includes('wordprocessingml')) return 'DOCX'
  if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/.test(lower)) {
    return 'IMG'
  }
  return 'TXT'
}

function normalizeToken(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.]/g, ' ')
    .trim()
}

function isSkillMatched(skillName, knownSkills) {
  const normSkill = normalizeToken(skillName)
  if (!normSkill || !Array.isArray(knownSkills) || knownSkills.length === 0) {
    return false
  }
  return knownSkills.some((known) => {
    const normKnown = normalizeToken(known)
    return (
      normKnown.length > 0 &&
      (normSkill.includes(normKnown) || normKnown.includes(normSkill))
    )
  })
}

function computeReadiness(mode, result, knownSkills) {
  if (!result) return { percent: 0, matched: 0, total: 0 }
  const skills =
    mode === 'compare'
      ? [
        ...(result.common_skills || []),
        ...(result.unique_to_jd_a || []),
        ...(result.unique_to_jd_b || []),
      ]
      : [
        ...(result.non_negotiables || []),
        ...(result.negotiables || []),
        ...(result.soft_skills || []),
      ]

  if (skills.length === 0) return { percent: 0, matched: 0, total: 0 }
  const matched = skills.filter((item) =>
    isSkillMatched(item.name, knownSkills),
  ).length
  return {
    percent: Math.round((matched / skills.length) * 100),
    matched,
    total: skills.length,
  }
}

function deriveHistoryTitle(mode, result) {
  if (!result) return 'Untitled Extraction'
  if (mode === 'compare') {
    return `${result.jd_a_title || 'JD A'} vs ${result.jd_b_title || 'JD B'}`
  }
  return result.job_title || 'Extracted Role'
}

function loadLocalJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function saveLocalJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota errors in restricted browser modes
  }
}

function TiltSkillCard({
  skill,
  accentColor,
  badgeBg,
  badgeText,
  matched,
  isCompareCommon = false,
}) {
  const cardRef = useRef(null)
  const [expanded, setExpanded] = useState(false)
  const mouseX = useMotionValue(0)
  const mouseY = useMotionValue(0)

  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [6, -6]), {
    stiffness: 260,
    damping: 24,
  })
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-6, 6]), {
    stiffness: 260,
    damping: 24,
  })

  const handleMouseMove = (e) => {
    const rect = cardRef.current?.getBoundingClientRect()
    if (!rect) return
    const px = (e.clientX - rect.left) / rect.width - 0.5
    const py = (e.clientY - rect.top) / rect.height - 0.5
    mouseX.set(px)
    mouseY.set(py)
  }

  const handleMouseLeave = () => {
    mouseX.set(0)
    mouseY.set(0)
  }

  const quotePreview = isCompareCommon
    ? skill.jd_a_evidence || skill.jd_b_evidence
    : skill.evidence_quote

  return (
    <motion.div
      ref={cardRef}
      style={{
        transformPerspective: 950,
        rotateX,
        rotateY,
        transformStyle: 'preserve-3d',
      }}
      whileHover={{ y: -5, scale: 1.015 }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={() => setExpanded((prev) => !prev)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          setExpanded((prev) => !prev)
        }
      }}
      className="glass-card-item group cursor-pointer p-4.5 text-left transition-shadow duration-200 hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-[#0284C7]/40"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-display text-[15px] font-semibold leading-snug text-slate-900">
              {skill.name}
            </h4>
            {matched && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#059669]/20 bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-semibold text-[#059669]">
                <CheckCircle2 className="h-3 w-3" />
                Matched
              </span>
            )}
          </div>
          <span
            className="mt-2 inline-block rounded-full border border-slate-900/5 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide"
            style={{ backgroundColor: badgeBg, color: badgeText }}
          >
            {skill.category || 'Skill'}
          </span>
        </div>

        <span
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-slate-900/8 bg-white/85 text-slate-500 shadow-2xs transition-colors group-hover:bg-white group-hover:text-slate-900"
          title="Toggle evidence quote"
        >
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </span>
      </div>

      {quotePreview && (
        <div
          className="mt-3.5 rounded-xl border border-slate-900/6 bg-white/75 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600 transition-colors group-hover:bg-white/90"
          style={{ borderLeftWidth: '3px', borderLeftColor: accentColor }}
        >
          <div className="flex items-start gap-2">
            <Quote
              className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-75"
              style={{ color: accentColor }}
            />
            <div className="min-w-0 flex-1">
              <AnimatePresence initial={false} mode="wait">
                {isCompareCommon ? (
                  <motion.div
                    key={expanded ? 'expanded' : 'collapsed'}
                    initial={{ opacity: 0.7 }}
                    animate={{ opacity: 1 }}
                    className="space-y-1.5"
                  >
                    <p className={expanded ? '' : 'line-clamp-2'}>
                      <span className="font-semibold text-slate-700">JD A: </span>
                      “{skill.jd_a_evidence}”
                    </p>
                    {expanded && skill.jd_b_evidence && (
                      <p>
                        <span className="font-semibold text-slate-700">JD B: </span>
                        “{skill.jd_b_evidence}”
                      </p>
                    )}
                  </motion.div>
                ) : (
                  <motion.p
                    key={expanded ? 'expanded' : 'collapsed'}
                    initial={{ opacity: 0.7 }}
                    animate={{ opacity: 1 }}
                    className={expanded ? '' : 'line-clamp-2'}
                  >
                    “{skill.evidence_quote}”
                  </motion.p>
                )}
              </AnimatePresence>
              <span
                className="mt-1.5 inline-block text-[11px] font-semibold"
                style={{ color: accentColor }}
              >
                {expanded ? 'Collapse evidence' : 'Inspect evidence quote'}
              </span>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  )
}

function FileDropZone({ label, files, onAddFiles, onRemoveFile }) {
  const inputRef = useRef(null)
  const [isDragging, setIsDragging] = useState(false)

  const handleFiles = (fileList) => {
    const incoming = Array.from(fileList || [])
    if (incoming.length > 0) {
      onAddFiles(incoming)
    }
  }

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setIsDragging(false)
          handleFiles(e.dataTransfer.files)
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            inputRef.current?.click()
          }
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-4 text-center transition-all ${isDragging
            ? 'border-[#0284C7] bg-[#E0F2FE]/80'
            : 'border-cyan-700/25 bg-white/70 hover:border-[#0284C7]/60 hover:bg-white/85'
          }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_FILE_TYPES}
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files)
            e.target.value = ''
          }}
        />
        <Upload className="mb-1.5 h-5 w-5 text-[#0284C7]" />
        <p className="text-xs font-semibold text-slate-800">{label}</p>
        <p className="mt-0.5 text-[11px] text-slate-600">
          Drop or browse multiple .PDF, .DOCX, Image, or .TXT files
        </p>
      </div>

      {files.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {files.map((file, idx) => {
            const badge = getFileBadge(file)
            return (
              <span
                key={`${file.name}-${file.size}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-cyan-700/15 bg-white/85 px-2.5 py-1 text-xs text-slate-700 shadow-2xs"
              >
                {badge === 'IMG' ? (
                  <ImageIcon className="h-3.5 w-3.5 text-[#0284C7]" />
                ) : (
                  <FileText className="h-3.5 w-3.5 text-[#0D9488]" />
                )}
                <span className="rounded bg-[#E0F2FE] px-1.5 py-0.5 text-[10px] font-bold text-[#0284C7]">
                  {badge}
                </span>
                <span className="max-w-[140px] truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={() => onRemoveFile(idx)}
                  className="rounded-full p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                  aria-label={`Remove ${file.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}

function ReadinessBar({ readiness, userMode, targetRole }) {
  const barColor =
    readiness.percent >= 75
      ? '#059669'
      : readiness.percent >= 45
        ? '#0284C7'
        : '#D97706'

  return (
    <div className="glass-panel-subtle rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-semibold text-slate-800">
          {userMode === 'placement_coordinator' ? (
            <Users className="h-4 w-4 text-[#0284C7]" />
          ) : (
            <GraduationCap className="h-4 w-4 text-[#059669]" />
          )}
          <span>
            {userMode === 'placement_coordinator'
              ? 'Cohort Readiness Match'
              : 'Personal Readiness Match'}
          </span>
          {targetRole && (
            <span className="rounded-full bg-[#E0F2FE] px-2.5 py-0.5 text-[11px] font-medium text-[#0284C7]">
              {targetRole}
            </span>
          )}
        </div>
        <span className="tabular-nums font-bold" style={{ color: barColor }}>
          {readiness.percent}% ({readiness.matched}/{readiness.total} skills)
        </span>
      </div>
      <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${readiness.percent}%` }}
          transition={{ duration: 0.65, ease: 'easeOut' }}
          className="h-full rounded-full"
          style={{ backgroundColor: barColor }}
        />
      </div>
    </div>
  )
}

function GlacierBackdrop() {
  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      aria-hidden="true"
    >
      <div className="glacier-dot-grid absolute inset-0 opacity-60" />
      <div
        className="ambient-blob-ice absolute -left-24 -top-20 h-[420px] w-[420px] rounded-full blur-3xl"
        style={{ background: 'rgba(6, 182, 212, 0.14)' }}
      />
      <div
        className="ambient-blob-sage absolute -right-24 top-12 h-[380px] w-[380px] rounded-full blur-3xl"
        style={{ background: 'rgba(16, 185, 129, 0.12)' }}
      />
      <div
        className="ambient-blob-ice absolute bottom-[-120px] left-1/3 h-[400px] w-[460px] rounded-full blur-3xl"
        style={{ background: 'rgba(2, 132, 199, 0.1)' }}
      />
    </div>
  )
}

function CapabilityBadges({ compact = false }) {
  const badges = [
    {
      label: 'Multi-Format JDs',
      sublabel: 'PDF, DOCX, Image & Text',
      tone: 'border-[#06B6D4]/25 bg-white/80 text-[#0284C7]',
      icon: (
        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none">
          <rect x="4" y="2.5" width="12" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7 7h6M7 10.5h6M7 14h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      ),
    },
    {
      label: 'Skill Priority & Quotes',
      sublabel: 'Evidence-backed tiers',
      tone: 'border-[#0D9488]/25 bg-white/80 text-[#0D9488]',
      icon: (
        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none">
          <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7.2 10.2l1.9 1.9 3.8-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    },
    {
      label: '2-JD Overlap',
      sublabel: 'Side-by-side matrix',
      tone: 'border-[#059669]/25 bg-white/80 text-[#059669]',
      icon: (
        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none">
          <circle cx="7.7" cy="10" r="4.5" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="12.3" cy="10" r="4.5" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      ),
    },
    {
      label: 'DOCX & PDF Export',
      sublabel: 'One-click reports',
      tone: 'border-[#06B6D4]/25 bg-white/80 text-[#0369A1]',
      icon: (
        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none">
          <path d="M5 3.5h6.5L15 7v9.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-12a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10 9.5v4.5m0 0l-2-2m2 2l2-2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    },
  ]

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {badges.map((badge) => (
          <span
            key={badge.label}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-2xs ${badge.tone}`}
          >
            {badge.icon}
            <span>{badge.label}</span>
          </span>
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
      {badges.map((badge) => (
        <div
          key={badge.label}
          className="glass-panel-subtle flex items-center gap-3 rounded-2xl px-4 py-3.5 transition hover:bg-white/90"
        >
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${badge.tone}`}
          >
            {badge.icon}
          </div>
          <div className="min-w-0">
            <p className="whitespace-nowrap font-display text-xs font-bold text-slate-900">
              {badge.label}
            </p>
            <p className="truncate text-[11px] text-slate-600">{badge.sublabel}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

export function App() {
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(Boolean(supabase))
  const [guestMode, setGuestMode] = useState(false)
  const [authTab, setAuthTab] = useState('login')
  const [showAuthBand, setShowAuthBand] = useState(true)
  const authBandRef = useRef(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [authError, setAuthError] = useState('')
  const [emailLoading, setEmailLoading] = useState(false)

  const [activeView, setActiveView] = useState('extractor')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const [mode, setMode] = useState('single')
  const [singleText, setSingleText] = useState('')
  const [singleFiles, setSingleFiles] = useState([])
  const [jdAText, setJdAText] = useState('')
  const [jdAFiles, setJdAFiles] = useState([])
  const [jdBText, setJdBText] = useState('')
  const [jdBFiles, setJdBFiles] = useState([])

  const [isScanning, setIsScanning] = useState(false)
  const [extractError, setExtractError] = useState('')
  const [activeResult, setActiveResult] = useState(null)
  const [activeResultMode, setActiveResultMode] = useState('single')

  const [historyItems, setHistoryItems] = useState([])
  const [historySearch, setHistorySearch] = useState('')

  const [prefs, setPrefs] = useState(() => loadLocalJson(LOCAL_PREFS_KEY, DEFAULT_PREFS))
  const [skillInput, setSkillInput] = useState('')
  const [prefsStatus, setPrefsStatus] = useState('')

  const user = session?.user ?? null
  const isEntered = Boolean(user || guestMode)
  const historyStorageKey = getHistoryStorageKey(user?.id)

  useEffect(() => {
    if (!supabase) {
      return
    }

    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data?.session ?? null)
      setAuthLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (nextSession) {
        setGuestMode(false)
      }
    })

    return () => {
      active = false
      listener?.subscription?.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!isEntered) return
    let cancelled = false

    const localItems = loadLocalJson(historyStorageKey, [])
    setHistoryItems(localItems)
    setActiveResult(null)

    if (!supabase || !user) return

    Promise.all([
      supabase
        .from('extraction_history')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(40),
      supabase
        .from('user_preferences')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle(),
    ]).then(([{ data: histData, error: histError }, { data: prefData, error: prefError }]) => {
      if (cancelled) return

      if (histError) {
        console.error('Supabase extraction_history load error:', histError)
      } else if (Array.isArray(histData)) {
        const ownedRows = histData.filter((row) => row.user_id === user.id)
        setHistoryItems(ownedRows)
        saveLocalJson(historyStorageKey, ownedRows)
      }

      if (!prefError && prefData) {
        const nextPrefs = {
          display_name: prefData.display_name ?? DEFAULT_PREFS.display_name,
          bio: prefData.bio ?? DEFAULT_PREFS.bio,
          target_role: prefData.target_role || DEFAULT_PREFS.target_role,
          user_mode: prefData.user_mode || DEFAULT_PREFS.user_mode,
          known_skills: Array.isArray(prefData.known_skills)
            ? prefData.known_skills
            : DEFAULT_PREFS.known_skills,
        }
        setPrefs(nextPrefs)
        saveLocalJson(LOCAL_PREFS_KEY, nextPrefs)
      }
    })

    return () => {
      cancelled = true
    }
  }, [isEntered, user?.id, historyStorageKey])

  const enterGuestDemo = () => {
    setActiveView('extractor')
    setActiveResult(null)
    setHistoryItems(loadLocalJson(getHistoryStorageKey(null), []))
    setPrefs(loadLocalJson(LOCAL_PREFS_KEY, DEFAULT_PREFS))
    setGuestMode(true)
  }

  const handleAuthSubmit = async (e) => {
    e.preventDefault()
    setAuthError('')
    setAuthMessage('')
    if (!supabase) {
      const msg =
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY or continue with Guest Demo.'
      console.error(msg)
      setAuthError(msg)
      return
    }

    setEmailLoading(true)
    try {
      if (authTab === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) {
          console.error('Email sign-in error:', error)
          setAuthError(error.message)
        }
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password })
        if (error) {
          console.error('Email sign-up error:', error)
          setAuthError(error.message)
        } else if (!data.session) {
          setAuthMessage('Check your inbox to confirm your email address before signing in.')
        }
      }
    } catch (err) {
      console.error('Authentication error:', err)
      setAuthError(err?.message || 'Unable to complete email authentication.')
    } finally {
      setEmailLoading(false)
    }
  }

  const handleSignOut = async () => {
    if (supabase && user) {
      await supabase.auth.signOut()
    }
    setGuestMode(false)
    setActiveView('extractor')
    setActiveResult(null)
    setHistoryItems([])
  }

  const savePreferences = async (nextPrefs) => {
    setPrefs(nextPrefs)
    saveLocalJson(LOCAL_PREFS_KEY, nextPrefs)
    setPrefsStatus('Saved')

    if (supabase && user) {
      const { error } = await supabase.from('user_preferences').upsert(
        {
          user_id: user.id,
          display_name: nextPrefs.display_name || '',
          bio: nextPrefs.bio || '',
          target_role: nextPrefs.target_role,
          user_mode: nextPrefs.user_mode,
          known_skills: nextPrefs.known_skills,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      )
      if (error) {
        setPrefsStatus('Saved locally')
      }
    }

    window.setTimeout(() => setPrefsStatus(''), 2000)
  }

  const handleAddSkillTag = (e) => {
    e.preventDefault()
    const tokens = skillInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (tokens.length === 0) return

    const existingLower = new Set(prefs.known_skills.map((s) => s.toLowerCase()))
    const merged = [...prefs.known_skills]
    for (const token of tokens) {
      if (!existingLower.has(token.toLowerCase())) {
        existingLower.add(token.toLowerCase())
        merged.push(token)
      }
    }
    setSkillInput('')
    savePreferences({ ...prefs, known_skills: merged })
  }

  const persistHistoryEntry = async (entryMode, result) => {
    const entry = {
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}`,
      user_id: user?.id || null,
      mode: entryMode,
      title: deriveHistoryTitle(entryMode, result),
      result,
      created_at: new Date().toISOString(),
    }

    setHistoryItems((prev) => {
      const next = [entry, ...prev].slice(0, 40)
      saveLocalJson(historyStorageKey, next)
      return next
    })

    if (supabase && user) {
      const { data, error } = await supabase
        .from('extraction_history')
        .insert({
          user_id: user.id,
          mode: entry.mode,
          title: entry.title,
          result: entry.result,
        })
        .select()
        .single()

      if (error) {
        console.error('Supabase extraction_history insert error:', error)
        return
      }

      if (data) {
        setHistoryItems((prev) => {
          const updated = [
            data,
            ...prev.filter((item) => item.id !== entry.id),
          ].slice(0, 40)
          saveLocalJson(historyStorageKey, updated)
          return updated
        })
      }
    }
  }

  const deleteHistoryEntry = async (id, e) => {
    e.stopPropagation()
    if (supabase && user) {
      await supabase
        .from('extraction_history')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id)
    }
    setHistoryItems((prev) => {
      const next = prev.filter((item) => item.id !== id)
      saveLocalJson(historyStorageKey, next)
      return next
    })
  }

  const clearCurrentUserHistory = async () => {
    if (supabase && user) {
      await supabase
        .from('extraction_history')
        .delete()
        .eq('user_id', user.id)
    }
    setHistoryItems([])
    saveLocalJson(historyStorageKey, [])
  }

  const handleNewAction = (targetMode) => {
    setActiveView('extractor')
    setMode(targetMode)
    setActiveResult(null)
    setExtractError('')
    if (targetMode === 'single') {
      setSingleText('')
      setSingleFiles([])
    } else {
      setJdAText('')
      setJdAFiles([])
      setJdBText('')
      setJdBFiles([])
    }
  }

  const handleLoadSample = (sample, slot) => {
    setExtractError('')
    if (mode === 'single') {
      setSingleText(sample.text)
      return
    }
    if (slot === 'A') {
      setJdAText(sample.text)
    } else {
      setJdBText(sample.text)
    }
  }

  const preparePayload = async () => {
    const encodedFiles = []
    const textChunks = []

    const processBucket = async (rawText, fileList, labelPrefix) => {
      if (rawText.trim()) {
        textChunks.push(
          labelPrefix ? `=== ${labelPrefix} ===\n${rawText.trim()}` : rawText.trim(),
        )
      }
      for (const file of fileList) {
        if (isTextFile(file)) {
          const content = await file.text()
          if (content.trim()) {
            const header = labelPrefix
              ? `${labelPrefix} (${file.name})`
              : file.name
            textChunks.push(`=== ${header} ===\n${content.trim()}`)
          }
        } else {
          const base64 = await readFileAsBase64(file)
          encodedFiles.push({
            name: file.name,
            mimeType: inferFileMime(file),
            data: base64,
            label: labelPrefix || undefined,
          })
        }
      }
    }

    if (mode === 'compare') {
      await processBucket(jdAText, jdAFiles, 'JD A')
      await processBucket(jdBText, jdBFiles, 'JD B')
    } else {
      await processBucket(singleText, singleFiles, '')
    }

    return {
      mode,
      promptText: textChunks.join('\n\n'),
      files: encodedFiles,
    }
  }

  const handleExtract = async (e) => {
    e.preventDefault()
    setExtractError('')

    if (mode === 'single' && !singleText.trim() && singleFiles.length === 0) {
      setExtractError('Paste a job description or upload at least one file.')
      return
    }
    if (
      mode === 'compare' &&
      ((!jdAText.trim() && jdAFiles.length === 0) ||
        (!jdBText.trim() && jdBFiles.length === 0))
    ) {
      setExtractError('Provide text or files for both JD A and JD B to compare.')
      return
    }

    setIsScanning(true)
    try {
      const payload = await preparePayload()
      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data?.error || 'Extraction request failed')
      }

      setActiveResult(data)
      setActiveResultMode(mode)
      await persistHistoryEntry(mode, data)
    } catch (err) {
      setExtractError(err?.message || 'Unable to extract skills.')
    } finally {
      setIsScanning(false)
    }
  }

  const filteredHistory = historyItems.filter((item) => {
    if (!historySearch.trim()) return true
    const q = historySearch.toLowerCase()
    return (
      (item.title || '').toLowerCase().includes(q) ||
      (item.mode || '').toLowerCase().includes(q)
    )
  })

  const readiness = computeReadiness(
    activeResultMode,
    activeResult,
    prefs.known_skills,
  )

  if (authLoading) {
    return (
      <div className="relative flex min-h-screen items-center justify-center">
        <GlacierBackdrop />
        <SkillOrb3D isScanning={false} />
        <div className="glass-panel-subtle relative z-10 flex items-center gap-3 rounded-2xl px-6 py-4 text-sm font-medium text-slate-700">
          <Loader2 className="h-4 w-4 animate-spin text-[#0284C7]" />
          <span>Restoring session…</span>
        </div>
      </div>
    )
  }

  if (!isEntered) {
    return (
      <div className="relative min-h-screen overflow-x-hidden">
        <GlacierBackdrop />
        <SkillOrb3D isScanning={false} />

        <div className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col justify-between px-4 py-6 sm:px-8">
          <header className="glass-panel-subtle flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0284C7] to-[#0D9488] text-white shadow-sm">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-bold text-slate-900">
                    SkillExtractor 3D
                  </span>
                  <span className="rounded-full border border-[#0D9488]/25 bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#059669]">
                    Aqua & Sage Edition
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  Structured JD intelligence with verbatim evidence quotes
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowAuthBand(true)
                  authBandRef.current?.scrollIntoView({ behavior: 'smooth' })
                }}
                className="rounded-xl border border-cyan-700/20 bg-white/80 px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-white"
              >
                Email Sign In
              </button>
              <button
                type="button"
                onClick={enterGuestDemo}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#0D9488] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Enter Guest Demo</span>
              </button>
            </div>
          </header>

          <main className="my-10 space-y-8">
            <div className="max-w-2xl space-y-5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#06B6D4]/30 bg-white/80 px-3.5 py-1 text-xs font-semibold text-[#0284C7] shadow-2xs">
                <Sparkles className="h-3.5 w-3.5 text-[#0D9488]" />
                <span>Glacier, Aqua & Sage Talent Intelligence</span>
              </span>

              <h1 className="font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-slate-900 sm:text-5xl">
                Turn Complex JDs into{' '}
                <span className="bg-gradient-to-r from-[#0284C7] via-[#0D9488] to-[#059669] bg-clip-text text-transparent">
                  Structured 3D Clarity
                </span>
              </h1>

              <p className="max-w-xl text-sm leading-relaxed text-slate-700 sm:text-base">
                Upload PDFs, DOCX documents, screenshots, or raw text to separate
                non-negotiables, preferred skills, and soft skills with verbatim{' '}
                <code className="rounded bg-white/85 px-1.5 py-0.5 text-xs font-semibold text-[#0284C7]">
                  evidence_quote
                </code>{' '}
                snippets—or compare two job descriptions side by side.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={enterGuestDemo}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#0D9488] px-5 py-3 text-sm font-semibold text-white shadow-md transition hover:opacity-95"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Enter Workspace (Guest Demo)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAuthBand((prev) => {
                      const next = !prev
                      if (next) {
                        window.setTimeout(
                          () =>
                            authBandRef.current?.scrollIntoView({
                              behavior: 'smooth',
                            }),
                          50,
                        )
                      }
                      return next
                    })
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-cyan-700/20 bg-white/85 px-4 py-3 text-sm font-semibold text-slate-800 shadow-2xs transition hover:bg-white"
                >
                  <span>{showAuthBand ? 'Hide Email Sign In' : 'Sign In with Email'}</span>
                </button>
              </div>
            </div>

            <CapabilityBadges />

            <AnimatePresence initial={false}>
              {showAuthBand && (
                <motion.section
                  ref={authBandRef}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.25 }}
                  className="glass-panel-subtle rounded-2xl p-6 sm:p-7"
                >
                  <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
                    <div className="space-y-3 lg:col-span-5">
                      <span className="inline-block rounded-full bg-[#E0F2FE] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#0284C7]">
                        Account & Demo Access
                      </span>
                      <h2 className="font-display text-xl font-bold text-slate-900">
                        Sync History or Launch Instantly
                      </h2>
                      <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                        Sign in with your email and password to sync extractions and
                        readiness preferences in Supabase, or launch Guest Demo
                        immediately with local storage.
                      </p>
                      <button
                        type="button"
                        onClick={enterGuestDemo}
                        className="inline-flex items-center gap-2 rounded-xl border border-[#059669]/30 bg-[#ECFDF5] px-4 py-2.5 text-xs font-semibold text-[#059669] transition hover:bg-[#DCFCE7]"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Continue as Guest Demo</span>
                      </button>
                    </div>

                    <div className="rounded-2xl border border-cyan-700/15 bg-white/85 p-5 shadow-2xs lg:col-span-7">
                      <div className="mb-4 flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                          Email Authentication
                        </span>
                        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() => {
                              setAuthTab('login')
                              setAuthError('')
                              setAuthMessage('')
                            }}
                            className={`rounded-lg px-3 py-1 transition ${authTab === 'login'
                                ? 'bg-white text-[#0284C7] shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                              }`}
                          >
                            Login
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAuthTab('signup')
                              setAuthError('')
                              setAuthMessage('')
                            }}
                            className={`rounded-lg px-3 py-1 transition ${authTab === 'signup'
                                ? 'bg-white text-[#0284C7] shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                              }`}
                          >
                            Sign Up
                          </button>
                        </div>
                      </div>

                      <form onSubmit={handleAuthSubmit} className="space-y-3.5">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                              Email Address
                            </label>
                            <input
                              type="email"
                              required
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="you@example.com"
                              className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0284C7] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-700">
                              Password
                            </label>
                            <input
                              type="password"
                              required
                              minLength={6}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="••••••••"
                              className="w-full rounded-xl border border-slate-300/90 bg-white px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0284C7] focus:outline-none"
                            />
                          </div>
                        </div>

                        {authError && (
                          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>{authError}</span>
                          </div>
                        )}

                        {authMessage && (
                          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>{authMessage}</span>
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={emailLoading}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#0D9488] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
                        >
                          {emailLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : null}
                          <span>
                            {authTab === 'login'
                              ? 'Sign In with Email'
                              : 'Create Account with Email'}
                          </span>
                        </button>
                      </form>
                    </div>
                  </div>
                </motion.section>
              )}
            </AnimatePresence>
          </main>

          <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>SkillExtractor 3D • Glacier, Aqua & Sage Workspace</span>
            <span>Email Auth & Guest Demo • DOCX & PDF Exports</span>
          </footer>
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex min-h-screen overflow-x-hidden">
      <GlacierBackdrop />
      <SkillOrb3D isScanning={isScanning} />

      <aside
        className={`glass-panel-subtle relative z-20 flex shrink-0 flex-col border-r border-cyan-700/15 transition-all duration-200 ${sidebarOpen ? 'w-72' : 'w-0 overflow-hidden border-r-0'
          }`}
      >
        <div className="flex items-center justify-between border-b border-slate-900/8 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#0284C7] to-[#0D9488] text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="font-display text-sm font-bold text-slate-900">
              SkillExtractor 3D
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-white/80 hover:text-slate-900"
            title="Collapse sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 p-3">
          <button
            type="button"
            onClick={() => handleNewAction('single')}
            className="flex w-full items-center gap-2 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#0D9488] px-3.5 py-2.5 text-xs font-semibold text-white shadow-2xs transition hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            <span>New Extraction</span>
          </button>
          <button
            type="button"
            onClick={() => handleNewAction('compare')}
            className="flex w-full items-center gap-2 rounded-xl border border-[#059669]/25 bg-[#ECFDF5]/90 px-3.5 py-2.5 text-xs font-semibold text-[#059669] transition hover:bg-[#DCFCE7]"
          >
            <Columns3 className="h-4 w-4" />
            <span>Compare 2 JDs</span>
          </button>
        </div>

        <div className="px-3 pb-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Search history..."
              className="w-full rounded-xl border border-slate-200/90 bg-white/85 py-2 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#0284C7] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2">
          <div className="mb-2 flex items-center justify-between px-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span>Saved History</span>
            <span className="tabular-nums">{filteredHistory.length}</span>
          </div>

          {filteredHistory.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs text-slate-500">
              Extractions and 2-JD comparisons will appear here.
            </p>
          ) : (
            <div className="space-y-1.5">
              {filteredHistory.map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    setActiveView('extractor')
                    setActiveResult(item.result)
                    setActiveResultMode(item.mode || 'single')
                    setMode(item.mode || 'single')
                    setExtractError('')
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setActiveView('extractor')
                      setActiveResult(item.result)
                      setActiveResultMode(item.mode || 'single')
                      setMode(item.mode || 'single')
                    }
                  }}
                  className="group flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-transparent bg-white/65 px-3 py-2.5 text-left transition hover:border-cyan-700/20 hover:bg-white/90"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-800">
                      {item.title}
                    </p>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-[#0D9488]">
                      {item.mode === 'compare' ? '2-JD Compare' : 'Single JD'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => deleteHistoryEntry(item.id, e)}
                    className="rounded-lg p-1 text-slate-400 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                    title="Delete entry"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-slate-900/8 bg-white/55 p-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                setActiveView((prev) =>
                  prev === 'account' ? 'extractor' : 'account',
                )
              }
              className="min-w-0 flex-1 rounded-xl px-2 py-1.5 text-left transition hover:bg-white/80"
              title="Open Account & User History page"
            >
              <p className="truncate text-xs font-semibold text-slate-800">
                {prefs.display_name || (user ? user.email : 'Guest Demo')}
              </p>
              <p className="text-[11px] font-medium text-[#0284C7]">
                {activeView === 'account'
                  ? 'Viewing Account Page'
                  : 'Open Account & History →'}
              </p>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-lg border border-slate-200 bg-white/85 p-2 text-slate-600 transition hover:bg-white hover:text-slate-900"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-cyan-700/12 bg-white/55 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-2.5">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-700/20 bg-white/85 px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-white"
                title="Open sidebar"
              >
                <PanelLeftOpen className="h-4 w-4 text-[#0284C7]" />
                <Menu className="h-3.5 w-3.5 sm:hidden" />
              </button>
            )}

            <div className="inline-flex rounded-xl border border-cyan-700/15 bg-white/75 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setActiveView('extractor')
                  setMode('single')
                  setExtractError('')
                }}
                className={`rounded-lg px-3.5 py-1.5 transition ${activeView === 'extractor' && mode === 'single'
                    ? 'bg-[#0284C7] text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-white/70'
                  }`}
              >
                Single JD
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveView('extractor')
                  setMode('compare')
                  setExtractError('')
                }}
                className={`rounded-lg px-3.5 py-1.5 transition ${activeView === 'extractor' && mode === 'compare'
                    ? 'bg-[#0D9488] text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-white/70'
                  }`}
              >
                Compare 2 JDs
              </button>
              <button
                type="button"
                onClick={() => setActiveView('account')}
                className={`rounded-lg px-3.5 py-1.5 transition ${activeView === 'account'
                    ? 'bg-[#059669] text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-white/70'
                  }`}
              >
                Account & History
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-cyan-700/20 bg-white/85 px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-white"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#0284C7]" />
            <span>Personalize</span>
            <span className="tabular-nums rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-bold text-[#059669]">
              {prefs.known_skills.length} skills
            </span>
          </button>
        </header>

        {activeView === 'account' ? (
          <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#059669]/25 bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#059669]">
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>User Profile & Private History</span>
                </span>
                <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-slate-900">
                  {prefs.display_name || 'Account & Saved Extractions'}
                </h1>
                {prefs.bio && (
                  <p className="mt-1 text-xs text-slate-600">{prefs.bio}</p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setActiveView('extractor')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-700/20 bg-white/85 px-4 py-2 text-xs font-semibold text-slate-800 transition hover:bg-white"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#0284C7]" />
                <span>Back to Extractor</span>
              </button>
            </div>

            <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <div className="glass-card-item space-y-4 p-5 md:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0284C7]">
                    <Mail className="h-4 w-4" />
                    <span>Basic Account Details</span>
                  </div>
                  {prefsStatus && (
                    <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#059669]">
                      {prefsStatus}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3.5 text-xs sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={prefs.display_name || ''}
                      onChange={(e) =>
                        savePreferences({ ...prefs, display_name: e.target.value })
                      }
                      placeholder="Enter your name"
                      className="w-full rounded-xl border border-slate-300 bg-white/90 px-3.5 py-2 text-xs font-medium text-slate-900 focus:border-[#0284C7] focus:outline-none"
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-white/75 px-3.5 py-2">
                    <p className="text-[11px] font-semibold text-slate-500">
                      Email Address
                    </p>
                    <p className="mt-0.5 break-all text-xs font-semibold text-slate-900">
                      {user?.email || 'Guest Demo'}
                    </p>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Target Role
                    </label>
                    <input
                      type="text"
                      value={prefs.target_role || ''}
                      onChange={(e) =>
                        savePreferences({ ...prefs, target_role: e.target.value })
                      }
                      placeholder="e.g., AI / Full-Stack Engineer"
                      className="w-full rounded-xl border border-slate-300 bg-white/90 px-3.5 py-2 text-xs font-medium text-slate-900 focus:border-[#0284C7] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Workspace Mode
                    </label>
                    <select
                      value={prefs.user_mode || 'student'}
                      onChange={(e) =>
                        savePreferences({ ...prefs, user_mode: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white/90 px-3.5 py-2 text-xs font-medium text-slate-900 focus:border-[#0284C7] focus:outline-none"
                    >
                      <option value="student">Student</option>
                      <option value="placement_coordinator">Placement Cell</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Short Bio / Headline
                  </label>
                  <input
                    type="text"
                    value={prefs.bio || ''}
                    onChange={(e) =>
                      savePreferences({ ...prefs, bio: e.target.value })
                    }
                    placeholder="e.g., 3rd-year AIML student building full-stack & AI tools"
                    className="w-full rounded-xl border border-slate-300 bg-white/90 px-3.5 py-2 text-xs font-medium text-slate-900 focus:border-[#0284C7] focus:outline-none"
                  />
                </div>
              </div>

              <div className="glass-card-item flex flex-col justify-between space-y-4 p-5">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0D9488]">
                    <Database className="h-4 w-4" />
                    <span>Account Controls</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    You have{' '}
                    <strong className="text-slate-900">
                      {historyItems.length}
                    </strong>{' '}
                    saved extraction(s) and{' '}
                    <strong className="text-slate-900">
                      {prefs.known_skills.length}
                    </strong>{' '}
                    known skills configured.
                  </p>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    className="w-full rounded-xl border border-cyan-700/20 bg-white/90 px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-white"
                  >
                    Edit Known Skills & Role
                  </button>
                  <button
                    type="button"
                    onClick={clearCurrentUserHistory}
                    className="w-full rounded-xl border border-red-200 bg-red-50/80 px-3.5 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                  >
                    Clear This Account’s History
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            </section>

            <section className="glass-card-item space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    History for {prefs.display_name || user?.email || 'Guest Demo'}
                  </h2>
                  <p className="text-xs text-slate-600">
                    Only extractions belonging to this active account are listed
                    here.
                  </p>
                </div>
                <span className="tabular-nums rounded-full bg-[#E0F2FE] px-3 py-1 text-xs font-bold text-[#0284C7]">
                  {historyItems.length} items
                </span>
              </div>

              {historyItems.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No saved extractions for this account yet. Run an extraction on
                  the Single JD or Compare 2 JDs tab to build your history.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {historyItems.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        setActiveView('extractor')
                        setActiveResult(item.result)
                        setActiveResultMode(item.mode || 'single')
                        setMode(item.mode || 'single')
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setActiveView('extractor')
                          setActiveResult(item.result)
                          setActiveResultMode(item.mode || 'single')
                          setMode(item.mode || 'single')
                        }
                      }}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white/85 px-4 py-3 transition hover:border-[#0284C7]/40 hover:bg-white"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {item.mode === 'compare' ? '2-JD Compare' : 'Single JD'}
                          {item.created_at
                            ? ` • ${new Date(item.created_at).toLocaleString()}`
                            : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => deleteHistoryEntry(item.id, e)}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                        title="Delete entry"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </main>
        ) : (
          <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8 sm:px-8">
            <section className="space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#06B6D4]/30 bg-white/80 px-3 py-1 text-xs font-semibold text-[#0284C7] shadow-2xs">
                <Sparkles className="h-3.5 w-3.5 text-[#0D9488]" />
                <span>Structured Skill Extraction</span>
              </span>

              <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                Extract & Prioritize Every JD Skill
              </h1>

              <p className="max-w-2xl text-sm leading-relaxed text-slate-700">
                Upload PDFs, DOCX files, screenshots, or paste job descriptions.
                Click any extracted 3D card to inspect its verbatim{' '}
                <code className="rounded bg-white/85 px-1.5 py-0.5 text-xs font-semibold text-[#0284C7]">
                  evidence_quote
                </code>{' '}
                and export polished DOCX or PDF reports.
              </p>

              <CapabilityBadges compact />

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-semibold text-slate-600">
                  Quick-load sample:
                </span>
                {SAMPLE_JDS.map((sample, idx) => (
                  <div key={sample.id} className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleLoadSample(sample, idx === 0 ? 'A' : 'B')
                      }
                      className="rounded-xl border border-cyan-700/20 bg-white/85 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:border-[#0284C7] hover:bg-white"
                    >
                      {sample.label}
                    </button>
                    {mode === 'compare' && (
                      <button
                        type="button"
                        onClick={() => handleLoadSample(sample, 'B')}
                        className="rounded-xl border border-[#0D9488]/25 bg-[#ECFDF5]/85 px-2.5 py-1.5 text-[11px] font-semibold text-[#0D9488] transition hover:bg-[#DCFCE7]"
                        title={`Load ${sample.label} into JD B`}
                      >
                        as JD B
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>

            <form onSubmit={handleExtract} className="space-y-5">
              {mode === 'single' ? (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <div className="space-y-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                      Paste Job Description Text
                    </label>
                    <textarea
                      rows={7}
                      value={singleText}
                      onChange={(e) => setSingleText(e.target.value)}
                      placeholder="Paste role overview, requirements, and qualifications here..."
                      className="w-full rounded-2xl border border-cyan-700/20 bg-white/80 p-4 text-xs leading-relaxed text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-[#0284C7] focus:bg-white/95 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                      Or Upload Multi-Format Files
                    </label>
                    <FileDropZone
                      label="Attach Job Description Files"
                      files={singleFiles}
                      onAddFiles={(incoming) =>
                        setSingleFiles((prev) => [...prev, ...incoming])
                      }
                      onRemoveFile={(idx) =>
                        setSingleFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <div className="space-y-3">
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#0284C7]">
                      Job Description A
                    </label>
                    <textarea
                      rows={5}
                      value={jdAText}
                      onChange={(e) => setJdAText(e.target.value)}
                      placeholder="Paste JD A text here..."
                      className="w-full rounded-2xl border border-cyan-700/20 bg-white/80 p-3.5 text-xs leading-relaxed text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-[#0284C7] focus:bg-white/95 focus:outline-none"
                    />
                    <FileDropZone
                      label="Attach Files for JD A"
                      files={jdAFiles}
                      onAddFiles={(incoming) =>
                        setJdAFiles((prev) => [...prev, ...incoming])
                      }
                      onRemoveFile={(idx) =>
                        setJdAFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                    />
                  </div>

                  <div className="space-y-3">
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#0D9488]">
                      Job Description B
                    </label>
                    <textarea
                      rows={5}
                      value={jdBText}
                      onChange={(e) => setJdBText(e.target.value)}
                      placeholder="Paste JD B text here..."
                      className="w-full rounded-2xl border border-[#0D9488]/25 bg-white/80 p-3.5 text-xs leading-relaxed text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-[#0D9488] focus:bg-white/95 focus:outline-none"
                    />
                    <FileDropZone
                      label="Attach Files for JD B"
                      files={jdBFiles}
                      onAddFiles={(incoming) =>
                        setJdBFiles((prev) => [...prev, ...incoming])
                      }
                      onRemoveFile={(idx) =>
                        setJdBFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                    />
                  </div>
                </div>
              )}

              {extractError && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50/95 px-4 py-3 text-xs font-medium text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{extractError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-600">
                  Powered by Gemini structured extraction • Supports multi-file PDF,
                  DOCX, Images, and Text
                </p>
                <button
                  type="submit"
                  disabled={isScanning}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0284C7] to-[#0D9488] px-5 py-3 text-xs font-semibold text-white shadow-md transition hover:opacity-95 disabled:opacity-60"
                >
                  {isScanning ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>
                        {mode === 'compare' ? 'Comparing JDs…' : 'Extracting Skills…'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>
                        {mode === 'compare' ? 'Compare 2 JDs' : 'Extract Skills'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {activeResult && (
              <section className="space-y-6 pt-2">
                <div className="glass-card-item p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      {activeResultMode === 'compare' ? (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-[#E0F2FE] px-2.5 py-0.5 text-xs font-bold text-[#0284C7]">
                              {activeResult.jd_a_title || 'JD A'}
                            </span>
                            <span className="text-xs font-semibold text-slate-500">
                              vs
                            </span>
                            <span className="rounded-full bg-[#CCFBF1] px-2.5 py-0.5 text-xs font-bold text-[#0D9488]">
                              {activeResult.jd_b_title || 'JD B'}
                            </span>
                            <span className="tabular-nums rounded-full bg-[#ECFDF5] px-3 py-0.5 text-xs font-bold text-[#059669]">
                              {activeResult.overlap_percentage ?? 0}% Overlap
                            </span>
                          </div>
                          <h2 className="font-display text-2xl font-bold text-slate-900">
                            Role Comparison Matrix
                          </h2>
                          {activeResult.comparison_verdict && (
                            <p className="max-w-3xl text-sm leading-relaxed text-slate-700">
                              {activeResult.comparison_verdict}
                            </p>
                          )}
                        </>
                      ) : (
                        <>
                          <h2 className="font-display text-2xl font-bold text-slate-900">
                            {activeResult.job_title || 'Extracted Role'}
                          </h2>
                          <div className="flex flex-wrap items-center gap-2">
                            {activeResult.seniority && (
                              <span className="rounded-full bg-[#E0F2FE] px-2.5 py-0.5 text-xs font-semibold text-[#0284C7]">
                                {activeResult.seniority}
                              </span>
                            )}
                            {activeResult.company_or_domain && (
                              <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-xs font-semibold text-[#059669]">
                                {activeResult.company_or_domain}
                              </span>
                            )}
                          </div>
                          {activeResult.role_summary && (
                            <p className="max-w-3xl pt-1 text-sm leading-relaxed text-slate-700">
                              {activeResult.role_summary}
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => exportToDocx(activeResultMode, activeResult)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-700/20 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50"
                      >
                        <FileDown className="h-3.5 w-3.5 text-[#0284C7]" />
                        <span>Export .DOCX</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => exportToPdf(activeResultMode, activeResult)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#059669]/25 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50"
                      >
                        <FileDown className="h-3.5 w-3.5 text-[#059669]" />
                        <span>Export .PDF</span>
                      </button>
                    </div>
                  </div>

                  <div className="mt-4">
                    <ReadinessBar
                      readiness={readiness}
                      userMode={prefs.user_mode}
                      targetRole={prefs.target_role}
                    />
                  </div>
                </div>

                {activeResultMode === 'compare' ? (
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-[#0284C7]/25 pb-2">
                        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#0284C7]">
                          Unique to JD A
                        </h3>
                        <span className="tabular-nums rounded-full bg-[#E0F2FE] px-2.5 py-0.5 text-xs font-bold text-[#0284C7]">
                          {(activeResult.unique_to_jd_a || []).length}
                        </span>
                      </div>
                      <div className="space-y-3">
                        {(activeResult.unique_to_jd_a || []).map((skill, idx) => (
                          <TiltSkillCard
                            key={`a-${skill.name}-${idx}`}
                            skill={skill}
                            accentColor="#0284C7"
                            badgeBg="#E0F2FE"
                            badgeText="#0284C7"
                            matched={isSkillMatched(skill.name, prefs.known_skills)}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-[#059669]/25 pb-2">
                        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#059669]">
                          Common Skills
                        </h3>
                        <span className="tabular-nums rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-bold text-[#059669]">
                          {(activeResult.common_skills || []).length}
                        </span>
                      </div>
                      <div className="space-y-3">
                        {(activeResult.common_skills || []).map((skill, idx) => (
                          <TiltSkillCard
                            key={`c-${skill.name}-${idx}`}
                            skill={skill}
                            accentColor="#059669"
                            badgeBg="#DCFCE7"
                            badgeText="#059669"
                            matched={isSkillMatched(skill.name, prefs.known_skills)}
                            isCompareCommon
                          />
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-[#0D9488]/25 pb-2">
                        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#0D9488]">
                          Unique to JD B
                        </h3>
                        <span className="tabular-nums rounded-full bg-[#CCFBF1] px-2.5 py-0.5 text-xs font-bold text-[#0D9488]">
                          {(activeResult.unique_to_jd_b || []).length}
                        </span>
                      </div>
                      <div className="space-y-3">
                        {(activeResult.unique_to_jd_b || []).map((skill, idx) => (
                          <TiltSkillCard
                            key={`b-${skill.name}-${idx}`}
                            skill={skill}
                            accentColor="#0D9488"
                            badgeBg="#CCFBF1"
                            badgeText="#0D9488"
                            matched={isSkillMatched(skill.name, prefs.known_skills)}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-[#0284C7]/25 pb-2">
                        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#0284C7]">
                          Non-Negotiables
                        </h3>
                        <span className="tabular-nums rounded-full bg-[#E0F2FE] px-2.5 py-0.5 text-xs font-bold text-[#0284C7]">
                          {(activeResult.non_negotiables || []).length}
                        </span>
                      </div>
                      <div className="space-y-3">
                        {(activeResult.non_negotiables || []).map((skill, idx) => (
                          <TiltSkillCard
                            key={`nn-${skill.name}-${idx}`}
                            skill={skill}
                            accentColor="#0284C7"
                            badgeBg="#E0F2FE"
                            badgeText="#0284C7"
                            matched={isSkillMatched(skill.name, prefs.known_skills)}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-[#D97706]/25 pb-2">
                        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#D97706]">
                          Negotiables / Preferred
                        </h3>
                        <span className="tabular-nums rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-[#D97706]">
                          {(activeResult.negotiables || []).length}
                        </span>
                      </div>
                      <div className="space-y-3">
                        {(activeResult.negotiables || []).map((skill, idx) => (
                          <TiltSkillCard
                            key={`neg-${skill.name}-${idx}`}
                            skill={skill}
                            accentColor="#D97706"
                            badgeBg="#FEF3C7"
                            badgeText="#B45309"
                            matched={isSkillMatched(skill.name, prefs.known_skills)}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between border-b border-[#059669]/25 pb-2">
                        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#059669]">
                          Soft Skills
                        </h3>
                        <span className="tabular-nums rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-bold text-[#059669]">
                          {(activeResult.soft_skills || []).length}
                        </span>
                      </div>
                      <div className="space-y-3">
                        {(activeResult.soft_skills || []).map((skill, idx) => (
                          <TiltSkillCard
                            key={`soft-${skill.name}-${idx}`}
                            skill={skill}
                            accentColor="#059669"
                            badgeBg="#DCFCE7"
                            badgeText="#059669"
                            matched={isSkillMatched(skill.name, prefs.known_skills)}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}
          </main>
        )}
      </div>

      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 z-30 bg-slate-900/25 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              className="fixed right-0 top-0 z-40 flex h-full w-full max-w-md flex-col justify-between border-l border-cyan-700/20 bg-white/95 p-6 shadow-2xl backdrop-blur-xl"
            >
              <div className="space-y-5 overflow-y-auto pr-1">
                <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="h-4 w-4 text-[#0284C7]" />
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Personalization
                    </h2>
                    {prefsStatus && (
                      <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-semibold text-[#059669]">
                        {prefsStatus}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Workspace Mode
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        savePreferences({ ...prefs, user_mode: 'student' })
                      }
                      className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${prefs.user_mode === 'student'
                          ? 'border-[#0284C7] bg-[#E0F2FE] text-[#0284C7]'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                    >
                      Student
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        savePreferences({
                          ...prefs,
                          user_mode: 'placement_coordinator',
                        })
                      }
                      className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${prefs.user_mode === 'placement_coordinator'
                          ? 'border-[#0D9488] bg-[#CCFBF1] text-[#0D9488]'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                    >
                      Placement Cell
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Target Role
                  </label>
                  <input
                    type="text"
                    value={prefs.target_role}
                    onChange={(e) =>
                      savePreferences({ ...prefs, target_role: e.target.value })
                    }
                    placeholder="e.g., AI / Backend Software Engineer"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-900 focus:border-[#0284C7] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Known Skills (comma-separated or one by one)
                  </label>
                  <form onSubmit={handleAddSkillTag} className="flex gap-2">
                    <input
                      type="text"
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      placeholder="e.g., Python, SQL, React"
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 focus:border-[#0284C7] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white transition hover:opacity-95"
                    >
                      Add
                    </button>
                  </form>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {prefs.known_skills.map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex items-center gap-1 rounded-full border border-[#059669]/20 bg-[#ECFDF5] px-2.5 py-1 text-xs font-medium text-[#059669]"
                      >
                        <span>{skill}</span>
                        <button
                          type="button"
                          onClick={() =>
                            savePreferences({
                              ...prefs,
                              known_skills: prefs.known_skills.filter(
                                (s) => s !== skill,
                              ),
                            })
                          }
                          className="rounded-full p-0.5 hover:bg-[#059669]/15"
                          aria-label={`Remove ${skill}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="mt-4 w-full rounded-xl bg-gradient-to-r from-[#0284C7] to-[#0D9488] py-2.5 text-xs font-semibold text-white shadow-sm"
              >
                Done
              </button>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}

export default App
