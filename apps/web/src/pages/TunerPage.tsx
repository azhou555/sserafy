import { usePitchDetection } from '../hooks/usePitchDetection'
import { GUITAR_STRINGS } from '../lib/pitch'

/** Map cents [-50, +50] to a needle angle in degrees */
function centsToAngle(cents: number): number {
  const clamped = Math.max(-50, Math.min(50, cents))
  return (clamped / 50) * 60 // ±60° arc
}

function NeedleGauge({ cents, inTune }: { cents: number; inTune: boolean }) {
  const angle = centsToAngle(cents)

  let colorClass = 'text-amber-500'
  if (inTune) colorClass = 'text-green-500'
  else if (cents > 0) colorClass = 'text-red-400'
  else colorClass = 'text-blue-400'

  return (
    <div className="relative w-64 h-36 mx-auto select-none">
      {/* Arc background */}
      <svg viewBox="0 0 200 110" className="w-full h-full">
        {/* Gauge arc */}
        <path
          d="M 20 100 A 80 80 0 0 1 180 100"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          className="text-brown-200 dark:text-brown-700"
        />
        {/* Center tick */}
        <line x1="100" y1="22" x2="100" y2="40" stroke="currentColor" strokeWidth="2.5"
          className="text-brown-400 dark:text-brown-500" />
        {/* ±25c ticks */}
        <line x1="48" y1="47" x2="58" y2="61" stroke="currentColor" strokeWidth="1.5"
          className="text-brown-300 dark:text-brown-600" />
        <line x1="152" y1="47" x2="142" y2="61" stroke="currentColor" strokeWidth="1.5"
          className="text-brown-300 dark:text-brown-600" />

        {/* Colored zone: ±5c */}
        <path
          d="M 85 24 A 76 76 0 0 1 115 24"
          fill="none"
          stroke="#22c55e"
          strokeWidth="4"
          opacity="0.35"
        />

        {/* Needle */}
        <g transform={`rotate(${angle}, 100, 100)`}>
          <line
            x1="100" y1="100" x2="100" y2="28"
            strokeWidth="2.5"
            strokeLinecap="round"
            stroke="currentColor"
            className={colorClass}
          />
          <circle cx="100" cy="100" r="5" fill="currentColor" className={colorClass} />
        </g>

        {/* Labels */}
        <text x="14" y="108" fontSize="9" fill="currentColor" className="fill-brown-400 dark:fill-brown-500">-50</text>
        <text x="90" y="16" fontSize="9" fill="currentColor" className="fill-brown-400 dark:fill-brown-500">0</text>
        <text x="178" y="108" fontSize="9" textAnchor="end" fill="currentColor" className="fill-brown-400 dark:fill-brown-500">+50</text>
      </svg>
    </div>
  )
}

function StringIndicator({ activeString }: { activeString: string | null }) {
  return (
    <div className="flex gap-3 justify-center mt-2">
      {[...GUITAR_STRINGS].reverse().map((s) => {
        const isActive = activeString === s.name
        return (
          <div
            key={s.name}
            className={`flex flex-col items-center gap-1 transition-all duration-150 ${
              isActive ? 'scale-110' : 'opacity-40'
            }`}
          >
            <span
              className={`text-xs font-bold px-2 py-0.5 rounded ${
                isActive
                  ? 'bg-brown-700 text-white dark:bg-brown-500'
                  : 'bg-brown-100 text-brown-500 dark:bg-brown-800 dark:text-brown-400'
              }`}
            >
              {s.name.replace(/\d/, '')}
            </span>
            <span className="text-xs text-brown-400 dark:text-brown-500">{s.string}</span>
          </div>
        )
      })}
    </div>
  )
}

export function TunerPage() {
  const { status, reading, start, stop } = usePitchDetection()

  const isActive = status === 'active'

  let tuneLabel = ''
  let tuneLabelClass = 'text-brown-400'
  if (reading) {
    if (reading.inTune) {
      tuneLabel = 'In Tune ✓'
      tuneLabelClass = 'text-green-500 font-semibold'
    } else if (reading.cents > 0) {
      tuneLabel = `Sharp +${reading.cents.toFixed(0)}¢`
      tuneLabelClass = 'text-red-400'
    } else {
      tuneLabel = `Flat ${reading.cents.toFixed(0)}¢`
      tuneLabelClass = 'text-blue-400'
    }
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold text-brown-900 dark:text-brown-100 mb-1">Guitar Tuner</h1>
      <p className="text-brown-500 dark:text-brown-400 text-sm mb-8">
        Standard EADGBE tuning · ±5 cents in-tune threshold
      </p>

      {/* Main card */}
      <div className="rounded-2xl bg-white dark:bg-brown-900 shadow-lg border border-brown-100 dark:border-brown-800 p-6">

        {/* Gauge */}
        <div className="relative">
          {reading ? (
            <NeedleGauge cents={reading.cents} inTune={reading.inTune} />
          ) : (
            <div className="w-64 h-36 mx-auto flex items-end justify-center pb-2">
              <svg viewBox="0 0 200 110" className="w-full h-full">
                <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="currentColor"
                  strokeWidth="4" className="text-brown-200 dark:text-brown-700" />
                <line x1="100" y1="22" x2="100" y2="40" stroke="currentColor" strokeWidth="2.5"
                  className="text-brown-200 dark:text-brown-700" />
              </svg>
            </div>
          )}
        </div>

        {/* Note display */}
        <div className="text-center mt-2 h-20 flex flex-col items-center justify-center gap-1">
          {reading ? (
            <>
              <span className="text-6xl font-bold text-brown-900 dark:text-brown-50 leading-none">
                {reading.string.name.replace(/\d/, '')}
                <span className="text-2xl font-normal text-brown-400 ml-1">
                  {reading.hz.toFixed(1)} Hz
                </span>
              </span>
              <span className={`text-sm mt-1 ${tuneLabelClass}`}>{tuneLabel}</span>
            </>
          ) : (
            <span className="text-brown-300 dark:text-brown-600 text-sm">
              {isActive ? 'Play a note…' : 'Start the tuner to begin'}
            </span>
          )}
        </div>

        {/* String indicators */}
        <StringIndicator activeString={reading?.string.name ?? null} />

        {/* Reference frequencies */}
        <div className="mt-5 grid grid-cols-6 gap-1 text-center">
          {[...GUITAR_STRINGS].reverse().map((s) => (
            <div key={s.name} className="text-xs text-brown-400 dark:text-brown-600">
              <div className="font-medium">{s.name}</div>
              <div>{s.freq} Hz</div>
            </div>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="mt-6 flex gap-3 justify-center">
        {!isActive ? (
          <button
            onClick={start}
            disabled={status === 'requesting'}
            className="px-8 py-3 rounded-xl bg-brown-700 text-white font-semibold hover:bg-brown-600 disabled:opacity-50 transition-colors shadow"
          >
            {status === 'requesting' ? 'Requesting mic…' : 'Start Tuner'}
          </button>
        ) : (
          <button
            onClick={stop}
            className="px-8 py-3 rounded-xl bg-brown-200 dark:bg-brown-800 text-brown-800 dark:text-brown-200 font-semibold hover:bg-brown-300 dark:hover:bg-brown-700 transition-colors shadow"
          >
            Stop
          </button>
        )}
      </div>

      {/* Error states */}
      {status === 'denied' && (
        <p className="mt-4 text-center text-sm text-red-500">
          Microphone access denied. Please allow mic access in your browser settings and try again.
        </p>
      )}
      {status === 'error' && (
        <p className="mt-4 text-center text-sm text-red-500">
          Could not access the microphone. Check that no other app is using it.
        </p>
      )}

      {/* Tips */}
      <div className="mt-8 rounded-xl bg-brown-50 dark:bg-brown-900 border border-brown-100 dark:border-brown-800 p-4 text-sm text-brown-600 dark:text-brown-400 space-y-1">
        <p className="font-medium text-brown-800 dark:text-brown-200 mb-2">Tips</p>
        <p>• Play one string at a time, let the note ring out cleanly</p>
        <p>• Stay within ~30 cm of your device microphone</p>
        <p>• Minimise background noise for best accuracy</p>
        <p>• Tune up to pitch rather than down for best stability</p>
      </div>
    </div>
  )
}
