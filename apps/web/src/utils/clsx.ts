// Simple clsx alternative
export function clsx(...args: any[]): string {
  return args
    .filter(Boolean)
    .map((arg) => {
      if (typeof arg === 'string') return arg
      if (typeof arg === 'object') {
        return Object.entries(arg)
          .filter(([, value]) => Boolean(value))
          .map(([key]) => key)
          .join(' ')
      }
      return ''
    })
    .join(' ')
    .trim()
}

export default clsx