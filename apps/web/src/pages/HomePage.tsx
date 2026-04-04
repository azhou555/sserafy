import { Link } from 'react-router-dom'

const FREE_FEATURES = [
  {
    to: '/tuner',
    icon: '🎸',
    title: 'Guitar Tuner',
    description: 'Tune your guitar in real time using your device microphone. Standard EADGBE tuning with cents-accurate feedback.',
    badge: 'Free',
    badgeClass: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
  },
  {
    to: '/upload',
    icon: '📄',
    title: 'Upload Tabs',
    description: 'Upload MusicXML or Guitar Pro files and view them rendered in standard notation or tab.',
    badge: 'Free',
    badgeClass: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
  },
]

const PAID_FEATURES = [
  {
    icon: '📚',
    title: 'Learning Path',
    description: 'Structured lessons from beginner to intermediate. Track your progress and improve systematically.',
    badge: 'Pro',
    badgeClass: 'bg-brown-100 text-brown-700 dark:bg-brown-800 dark:text-brown-300',
  },
  {
    icon: '🎯',
    title: 'Real-Time Feedback',
    description: 'Play along with tabs and get instant accuracy feedback — notes, chords, and timing analysis.',
    badge: 'Pro',
    badgeClass: 'bg-brown-100 text-brown-700 dark:bg-brown-800 dark:text-brown-300',
  },
  {
    icon: '🎵',
    title: 'Tab Library',
    description: 'Search thousands of tabs from external providers, cached for fast access.',
    badge: 'Pro',
    badgeClass: 'bg-brown-100 text-brown-700 dark:bg-brown-800 dark:text-brown-300',
  },
  {
    icon: '🥁',
    title: 'Playback Tools',
    description: 'Built-in metronome and backing tracks with adjustable tempo and key, synced to your tab.',
    badge: 'Pro',
    badgeClass: 'bg-brown-100 text-brown-700 dark:bg-brown-800 dark:text-brown-300',
  },
]

function FeatureCard({
  to,
  icon,
  title,
  description,
  badge,
  badgeClass,
}: {
  to?: string
  icon: string
  title: string
  description: string
  badge: string
  badgeClass: string
}) {
  const inner = (
    <div className="h-full rounded-2xl bg-white dark:bg-brown-900 border border-brown-100 dark:border-brown-800 p-5 flex flex-col gap-3 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-2">
        <span className="text-3xl">{icon}</span>
        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${badgeClass}`}>
          {badge}
        </span>
      </div>
      <div>
        <h3 className="font-semibold text-brown-900 dark:text-brown-100">{title}</h3>
        <p className="text-sm text-brown-500 dark:text-brown-400 mt-1 leading-relaxed">
          {description}
        </p>
      </div>
    </div>
  )

  if (to) {
    return (
      <Link to={to} className="block">
        {inner}
      </Link>
    )
  }
  return <div className="opacity-70 cursor-not-allowed">{inner}</div>
}

export function HomePage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      {/* Hero */}
      <div className="mb-10">
        <h1 className="text-4xl font-bold text-brown-900 dark:text-brown-50 mb-3">
          Welcome to Guitar World
        </h1>
        <p className="text-brown-600 dark:text-brown-400 text-lg leading-relaxed">
          Your beginner-friendly platform for learning guitar — tune, practice, and improve with
          real-time tools.
        </p>
      </div>

      {/* Free features */}
      <section className="mb-8">
        <h2 className="text-xs font-bold uppercase tracking-widest text-brown-400 dark:text-brown-500 mb-3">
          Available now · Free
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {FREE_FEATURES.map((f) => (
            <FeatureCard key={f.title} {...f} />
          ))}
        </div>
      </section>

      {/* Paid features */}
      <section>
        <h2 className="text-xs font-bold uppercase tracking-widest text-brown-400 dark:text-brown-500 mb-3">
          Coming soon · Pro tier
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {PAID_FEATURES.map((f) => (
            <FeatureCard key={f.title} {...f} />
          ))}
        </div>
      </section>
    </div>
  )
}
