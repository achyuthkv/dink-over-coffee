import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'

// Approved clubs (communities), fetched once per page load and shared by
// the site footer and the /clubs directory.
let cache = null
let pending = null

function load() {
  if (cache) return Promise.resolve(cache)
  if (!pending) {
    pending = supabase.from('communities')
      .select('slug, name, city, about')
      .eq('status', 'approved')
      .order('name')
      .then(({ data, error }) => {
        pending = null
        if (error) return []
        cache = data || []
        return cache
      })
  }
  return pending
}

export function useClubs() {
  const [clubs, setClubs] = useState(cache)
  useEffect(() => {
    let live = true
    load().then(list => { if (live) setClubs(list) })
    return () => { live = false }
  }, [])
  return clubs // null while loading
}
