import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { getPublicPoints } from '../lib/points.js'
const PointsContext = createContext(null)
export function PointsProvider({ children }) {
  const [data, setData] = useState({ points: [], source: 'loading', notice: '', loading: true })
  const request = useRef(0)
  const reload = useCallback(async () => {
    const id = ++request.current
    setData((previous) => ({ ...previous, loading: true }))
    const next = await getPublicPoints()
    if (id === request.current) setData({ ...next, loading: false })
  }, [])
  useEffect(() => { reload(); return () => { request.current = request.current + 1 } }, [reload])
  return <PointsContext.Provider value={{ ...data, reload }}>{children}</PointsContext.Provider>
}
export function usePoints() { return useContext(PointsContext) }
