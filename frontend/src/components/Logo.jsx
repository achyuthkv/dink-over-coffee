// The full logo (mark + "Dink Over Coffee" wordmark) or the mark alone.
// Light and dark artwork swap with the theme, which follows the device.
export default function Logo({ className = '', variant = 'full' }) {
  const [light, dark] = variant === 'mark'
    ? ['/logo.svg', '/logo-outline.svg']
    : ['/logo-full.svg', '/logo-outline-full.svg']

  return (
    <>
      <img src={light} alt="Dink Over Coffee" className={`dark:hidden ${className}`} />
      <img src={dark} alt="Dink Over Coffee" className={`hidden dark:block ${className}`} />
    </>
  )
}
