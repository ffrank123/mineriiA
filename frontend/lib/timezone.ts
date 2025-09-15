/**
 * Utilidades para manejo de zonas horarias
 */

import { formatDistanceToNow, format } from 'date-fns'
import { es } from 'date-fns/locale'

// Zona horaria por defecto (Perú)
const DEFAULT_TIMEZONE = 'America/Lima'

/**
 * Obtiene la zona horaria configurada del usuario
 */
export function getUserTimezone(): string {
  // Por ahora usamos la zona horaria por defecto
  // En el futuro se puede obtener de localStorage o configuración del usuario
  return DEFAULT_TIMEZONE
}

/**
 * Convierte una fecha UTC a la zona horaria del usuario
 */
export function convertToUserTimezone(dateString: string): Date {
  const userTimezone = getUserTimezone()
  
  // Crear una nueva fecha interpretando la cadena como UTC
  let date: Date
  
  if (dateString.includes('Z') || dateString.includes('+') || dateString.includes('-')) {
    // La fecha ya tiene información de zona horaria
    date = new Date(dateString)
  } else {
    // Asumimos que es UTC y agregamos la Z
    date = new Date(dateString + 'Z')
  }
  
  // Obtener los componentes de fecha y hora en la zona horaria del usuario
  const userTimeString = date.toLocaleString("en-CA", { 
    timeZone: userTimezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  })
  
  // Crear nueva fecha en la zona horaria del usuario
  // Formato: YYYY-MM-DD HH:mm:ss
  const [datePart, timePart] = userTimeString.split(', ')
  const [year, month, day] = datePart.split('-')
  const [hour, minute, second] = timePart.split(':')
  
  return new Date(parseInt(year), parseInt(month) - 1, parseInt(day), parseInt(hour), parseInt(minute), parseInt(second))
}

/**
 * Obtiene el offset de una zona horaria en minutos
 */
function getTimezoneOffset(timezone: string): number {
  const now = new Date()
  const utc = new Date(now.getTime() + (now.getTimezoneOffset() * 60000))
  
  // Crear fecha en la zona horaria especificada
  const targetTime = new Date(utc.toLocaleString("en-US", { timeZone: timezone }))
  const localTime = new Date(utc.toLocaleString("en-US"))
  
  return (targetTime.getTime() - localTime.getTime()) / 60000
}

/**
 * Formatea una fecha para mostrar en la zona horaria del usuario
 */
export function formatDateForUser(dateString: string, options?: {
  includeTime?: boolean
  relative?: boolean
}): string {
  try {
    // Si la fecha viene del backend sin Z, asumimos que es UTC
    let utcDate: Date
    if (dateString.includes('Z') || dateString.includes('+') || dateString.includes('-')) {
      utcDate = new Date(dateString)
    } else {
      // Agregar Z para indicar que es UTC
      utcDate = new Date(dateString + 'Z')
    }
    
    if (options?.relative) {
      return formatDistanceToNow(utcDate, { 
        addSuffix: true, 
        locale: es 
      })
    }
    
    if (options?.includeTime) {
      // Formatear directamente usando la zona horaria de Perú
      return utcDate.toLocaleString('es-PE', {
        timeZone: 'America/Lima',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      })
    }
    
    return utcDate.toLocaleDateString('es-PE', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    })
  } catch (error) {
    console.error('Error formatting date:', error)
    return 'Fecha inválida'
  }
}

/**
 * Formatea una fecha relativa (hace X tiempo) en la zona horaria del usuario
 */
export function formatRelativeDate(dateString: string): string {
  return formatDateForUser(dateString, { relative: true })
}

/**
 * Formatea una fecha completa con hora en la zona horaria del usuario
 */
export function formatFullDate(dateString: string): string {
  return formatDateForUser(dateString, { includeTime: true })
}

/**
 * Obtiene la hora actual en la zona horaria del usuario
 */
export function getCurrentUserTime(): Date {
  const now = new Date()
  
  // Obtener la fecha y hora en la zona horaria de Perú
  const userTimeString = now.toLocaleString("en-CA", { 
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  })
  
  // Formato: YYYY-MM-DD HH:mm:ss
  const [datePart, timePart] = userTimeString.split(', ')
  const [year, month, day] = datePart.split('-')
  const [hour, minute, second] = timePart.split(':')
  
  return new Date(parseInt(year), parseInt(month) - 1, parseInt(day), parseInt(hour), parseInt(minute), parseInt(second))
}

/**
 * Formatea la hora actual para mostrar
 */
export function formatCurrentTime(): string {
  const currentTime = getCurrentUserTime()
  return format(currentTime, 'HH:mm:ss', { locale: es })
}

/**
 * Formatea una fecha de manera compacta para espacios reducidos
 */
export function formatCompactDate(dateString: string): string {
  try {
    // Si la fecha viene del backend sin Z, asumimos que es UTC
    let utcDate: Date
    if (dateString.includes('Z') || dateString.includes('+') || dateString.includes('-')) {
      utcDate = new Date(dateString)
    } else {
      // Agregar Z para indicar que es UTC
      utcDate = new Date(dateString + 'Z')
    }
    
    // Formato compacto: DD/MM HH:mm
    return utcDate.toLocaleString('es-PE', {
      timeZone: 'America/Lima',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
  } catch (error) {
    console.error('Error formatting compact date:', error)
    return 'Fecha inválida'
  }
}

/**
 * Formatea una fecha relativa compacta (hace X tiempo)
 */
export function formatCompactRelativeDate(dateString: string): string {
  try {
    // Si la fecha viene del backend sin Z, asumimos que es UTC
    let utcDate: Date
    if (dateString.includes('Z') || dateString.includes('+') || dateString.includes('-')) {
      utcDate = new Date(dateString)
    } else {
      // Agregar Z para indicar que es UTC
      utcDate = new Date(dateString + 'Z')
    }
    
    const now = new Date()
    const diffMs = now.getTime() - utcDate.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)
    
    if (diffMins < 1) return 'Ahora'
    if (diffMins < 60) return `${diffMins}m`
    if (diffHours < 24) return `${diffHours}h`
    if (diffDays < 7) return `${diffDays}d`
    
    // Para fechas más antiguas, usar formato compacto
    return formatCompactDate(dateString)
  } catch (error) {
    console.error('Error formatting compact relative date:', error)
    return 'Fecha inválida'
  }
}
