import { useEffect, useRef, useState } from 'react'

export default function useDirectoryLocation({ setFilters, setSelectedId, setMessage }) {
  const [userLocation, setUserLocation] = useState(null)
  const [locationLoading, setLocationLoading] = useState(false)
  const generation = useRef(0)
  useEffect(
    () => () => {
      generation.current = generation.current + 1
    },
    [],
  )

  function clearLocation() {
    generation.current++
    setUserLocation(null)
    setLocationLoading(false)
    setFilters((previous) => ({ ...previous, sort: 'nombre' }))
    setMessage('Ubicación eliminada de esta sesión.')
  }

  function requestLocation() {
    if (!navigator.geolocation) {
      setMessage('Tu navegador no admite ubicación. Busca por municipio o región.')
      return
    }
    const id = ++generation.current
    setLocationLoading(true)
    setMessage('')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (id !== generation.current) return
        setUserLocation({ latitude: coords.latitude, longitude: coords.longitude })
        setSelectedId(null)
        setLocationLoading(false)
        setFilters((previous) => ({ ...previous, sort: 'distancia' }))
        setMessage(
          'Centros ordenados por distancia en línea recta. No representa el tiempo de traslado.',
        )
      },
      (error) => {
        if (id !== generation.current) return
        setLocationLoading(false)
        const reason = {
          1: 'No se concedió acceso a tu ubicación.',
          2: 'No pudimos obtener tu ubicación.',
          3: 'La solicitud de ubicación tardó demasiado.',
        }
        setMessage(
          `${reason[error.code] || 'No se pudo consultar tu ubicación.'} Puedes seguir buscando por municipio.`,
        )
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    )
  }

  return { userLocation, locationLoading, requestLocation, clearLocation }
}
