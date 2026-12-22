import { useLiveQuery } from 'dexie-react-hooks'
import { getCourseShares } from '../../db/preferences'
import { DEFAULT_COURSE_SHARES } from '../../lib/starters'
import type { CourseShares } from '../../types'

/** Mengen-Anteile des Haushalts bei Vor- und Hauptspeise (reaktiv). Standard, solange noch geladen wird. */
export function useCourseShares(): CourseShares {
  return useLiveQuery(() => getCourseShares().catch(() => DEFAULT_COURSE_SHARES), [], DEFAULT_COURSE_SHARES)
}
