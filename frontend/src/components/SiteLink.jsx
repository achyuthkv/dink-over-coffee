import { Link } from 'react-router-dom'
import { isExternal } from '../lib/site.js'

// A link that may cross between Dink Over Coffee and Playladder: an app
// link on the same site, a plain link to the other one.
export default function SiteLink({ to, children, ...rest }) {
  if (isExternal(to)) return <a href={to} {...rest}>{children}</a>
  return <Link to={to} {...rest}>{children}</Link>
}
