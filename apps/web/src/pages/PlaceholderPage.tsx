interface Props {
  icon: string
  title: string
  description: string
  badge?: string
}

export function PlaceholderPage({ icon, title, description, badge }: Props) {
  return (
    <div className="max-w-lg mx-auto px-4 py-20 text-center">
      <span className="text-6xl">{icon}</span>
      <h1 className="text-3xl font-bold text-brown-900 dark:text-brown-100 mt-4 mb-2">{title}</h1>
      {badge && (
        <span className="inline-block mb-3 text-xs font-semibold px-3 py-1 rounded-full bg-brown-100 text-brown-600 dark:bg-brown-800 dark:text-brown-300">
          {badge}
        </span>
      )}
      <p className="text-brown-500 dark:text-brown-400 leading-relaxed">{description}</p>
    </div>
  )
}
