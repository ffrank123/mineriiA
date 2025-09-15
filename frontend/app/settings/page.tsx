'use client'

import { useState, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { endpoints } from '@/lib/api'
import { formatCurrentTime, formatFullDate } from '@/lib/timezone'
import { 
  Settings as SettingsIcon, 
  Save, 
  RefreshCw, 
  Globe, 
  Clock,
  Database,
  Bell,
  Shield
} from 'lucide-react'

export default function SettingsPage() {
  const [isSaving, setIsSaving] = useState(false)
  const [currentTime, setCurrentTime] = useState<string>('')
  const queryClient = useQueryClient()
  const [settings, setSettings] = useState({
    scrapingInterval: 300, // 5 minutos
    maxArticlesPerSource: 50,
    enableNotifications: true,
    autoAnalysis: true,
    language: 'es',
    timezone: 'America/Lima',
    // Nuevas opciones
    enableDuplicateDetection: false,
    enableImageProcessing: true,
    enableEmailNotifications: false,
    enableDesktopNotifications: true,
    notificationFrequency: 'immediate',
    articleRetentionDays: 30,
    memoryLimit: 512,
    enableCaching: true,
    enableCompression: false,
    enableHTTPS: true,
    enableDataEncryption: false,
    enableAuditLog: true,
    sessionTimeout: 60
  })

  // Efecto para actualizar la hora cada segundo
  useEffect(() => {
    const updateTime = () => {
      setCurrentTime(formatCurrentTime())
    }
    
    // Actualizar inmediatamente
    updateTime()
    
    // Actualizar cada segundo
    const interval = setInterval(updateTime, 1000)
    
    return () => clearInterval(interval)
  }, [])

  const { data: sources, refetch: refetchSources, isLoading: sourcesLoading, error: sourcesError } = useQuery({
    queryKey: ['sources'],
    queryFn: async () => {
      const response = await endpoints.getSources()
      return response.data // Acceder a .data de la respuesta de axios
    },
    refetchInterval: 30000, // Refetch cada 30 segundos
  })

  // Debug logging
  useEffect(() => {
    console.log('=== SOURCES DEBUG ===')
    console.log('Sources data:', sources)
    console.log('Sources loading:', sourcesLoading)
    console.log('Sources error:', sourcesError)
    console.log('Sources type:', typeof sources)
    console.log('Sources is array:', Array.isArray(sources))
    if (sources && Array.isArray(sources)) {
      console.log('Sources count:', sources.length)
      console.log('First few sources:', sources.slice(0, 3))
    } else if (sources) {
      console.log('Sources structure:', Object.keys(sources))
    }
    console.log('===================')
  }, [sources, sourcesLoading, sourcesError])

  const { data: scrapingStatus } = useQuery({
    queryKey: ['scraping-status'],
    queryFn: async () => {
      const response = await endpoints.getScrapingStatus()
      return response.data
    },
    refetchInterval: 5000,
  })

  const handleSave = async () => {
    setIsSaving(true)
    // Aquí se implementaría la lógica para guardar configuraciones
    setTimeout(() => {
      setIsSaving(false)
      // Mostrar notificación de éxito
    }, 1000)
  }

  const [selectedSources, setSelectedSources] = useState<string[]>([])
  const [sourceIntervals, setSourceIntervals] = useState<{[key: string]: number}>({})

  const handleStartScraping = async () => {
    if (selectedSources.length > 0) {
      await endpoints.startScraping(selectedSources)
    } else if (sources && Array.isArray(sources)) {
      const sourceNames = sources.map((source: any) => source.name)
      await endpoints.startScraping(sourceNames)
    }
  }

  const handleUpdateSourceInterval = async (sourceName: string, interval: number) => {
    try {
      console.log(`Updating source ${sourceName} interval to ${interval}`)
      await endpoints.updateSourceConfig(sourceName, { scraping_interval: interval })
      setSourceIntervals(prev => ({ ...prev, [sourceName]: interval }))
      
      // Invalidar y refetch las queries relacionadas
      await queryClient.invalidateQueries({ queryKey: ['sources'] })
      await queryClient.invalidateQueries({ queryKey: ['scraping-status'] })
      
      console.log('Source interval updated successfully')
    } catch (error) {
      console.error('Error updating source interval:', error)
    }
  }

  const handleToggleSource = async (sourceName: string, active: boolean) => {
    try {
      console.log(`Toggling source ${sourceName} to ${active ? 'active' : 'inactive'}`)
      await endpoints.updateSourceConfig(sourceName, { active })
      
      // Invalidar y refetch las queries relacionadas
      await queryClient.invalidateQueries({ queryKey: ['sources'] })
      await queryClient.invalidateQueries({ queryKey: ['scraping-status'] })
      
      console.log('Source toggled successfully')
    } catch (error) {
      console.error('Error toggling source:', error)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Configuración del Sistema
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            Gestiona la configuración del sistema de scraping y análisis
          </p>
        </div>

        <div className="space-y-8">
          {/* Estado del Sistema */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center mb-4">
              <div className="p-2 bg-green-100 dark:bg-green-900 rounded-lg">
                <SettingsIcon className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
              <h2 className="ml-3 text-xl font-semibold text-gray-900 dark:text-white">
                Estado del Sistema
              </h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                <div className="flex items-center">
                  <Database className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  <span className="ml-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                    Base de Datos
                  </span>
                </div>
                <p className="mt-1 text-lg font-bold text-green-600 dark:text-green-400">
                  Conectada
                </p>
              </div>
              
              <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center">
                    <Globe className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    <span className="ml-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                      Scraping
                    </span>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={async () => {
                        try {
                          console.log('Starting scheduler...')
                          await endpoints.startScheduler()
                          console.log('Scheduler started, invalidating queries...')
                          
                          // Invalidar y refetch las queries relacionadas
                          await queryClient.invalidateQueries({ queryKey: ['sources'] })
                          await queryClient.invalidateQueries({ queryKey: ['scraping-status'] })
                          
                          console.log('Queries invalidated successfully')
                        } catch (error) {
                          console.error('Error starting scheduler:', error)
                        }
                      }}
                      className="px-2 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
                    >
                      Iniciar
                    </button>
                    <button
                      onClick={async () => {
                        try {
                          console.log('Stopping scheduler...')
                          await endpoints.stopScheduler()
                          console.log('Scheduler stopped, invalidating queries...')
                          
                          // Invalidar y refetch las queries relacionadas
                          await queryClient.invalidateQueries({ queryKey: ['sources'] })
                          await queryClient.invalidateQueries({ queryKey: ['scraping-status'] })
                          
                          console.log('Queries invalidated successfully')
                        } catch (error) {
                          console.error('Error stopping scheduler:', error)
                        }
                      }}
                      className="px-2 py-1 text-xs bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
                    >
                      Detener
                    </button>
                  </div>
                </div>
                <p className={`mt-1 text-lg font-bold ${
                  (scrapingStatus as any)?.is_running ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                }`}>
                  {(scrapingStatus as any)?.is_running ? 'Activo' : 'Inactivo'}
                </p>
              </div>
              
              <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                <div className="flex items-center">
                  <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  <span className="ml-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                    Última Actualización
                  </span>
                </div>
                <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                  {(scrapingStatus as any)?.last_run ? 
                    formatFullDate((scrapingStatus as any).last_run) : 
                    'Nunca'
                  }
                </p>
              </div>
            </div>
          </div>

          {/* Gestión de Fuentes */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center mb-4">
              <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
                <Globe className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
              <h2 className="ml-3 text-xl font-semibold text-gray-900 dark:text-white">
                Gestión de Fuentes de Noticias
              </h2>
            </div>

            <div className="space-y-4">
              {/* Selector de fuentes para scraping manual */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Seleccionar Fuentes para Scraping Manual
                </label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-40 overflow-y-auto border border-gray-300 dark:border-gray-600 rounded-md p-3">
                  {sourcesLoading ? (
                    <div className="col-span-full flex items-center justify-center py-4">
                      <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                      <span className="text-sm text-gray-500">Cargando...</span>
                    </div>
                  ) : !sources || !Array.isArray(sources) || sources.length === 0 ? (
                    <div className="col-span-full text-center py-4 text-gray-500 dark:text-gray-400">
                      No hay fuentes disponibles
                    </div>
                  ) : (
                    sources.map((source: any) => (
                    <label key={source.name} className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={selectedSources.includes(source.name)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedSources([...selectedSources, source.name])
                          } else {
                            setSelectedSources(selectedSources.filter(s => s !== source.name))
                          }
                        }}
                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        {source.name}
                      </span>
                    </label>
                    ))
                  )}
                </div>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Selecciona las fuentes que quieres actualizar manualmente
                </p>
              </div>

              {/* Configuración individual de fuentes */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                    Configuración Individual de Fuentes
                  </h3>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={async () => {
                        console.log('=== DEBUG SOURCES ===')
                        console.log('Sources data:', sources)
                        console.log('Sources loading:', sourcesLoading)
                        console.log('Sources error:', sourcesError)
                        console.log('Sources type:', typeof sources)
                        console.log('Sources is array:', Array.isArray(sources))
                        if (sources && Array.isArray(sources)) {
                          console.log('Sources count:', sources.length)
                          console.log('First source:', sources[0])
                        }
                        console.log('===================')
                        
                        // Invalidar y refetch las queries
                        await queryClient.invalidateQueries({ queryKey: ['sources'] })
                        console.log('Sources query invalidated')
                      }}
                      className="px-3 py-1 text-xs bg-gray-600 text-white rounded hover:bg-gray-700 transition-colors"
                    >
                      Debug
                    </button>
                    <button
                      onClick={async () => {
                        console.log('Manually reloading sources...')
                        await queryClient.invalidateQueries({ queryKey: ['sources'] })
                        console.log('Sources reloaded')
                      }}
                      className="px-3 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                    >
                      Recargar
                    </button>
                  </div>
                </div>
                <div className="space-y-3 max-h-80 overflow-y-auto">
                  {sourcesError ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="text-center">
                        <div className="w-12 h-12 bg-red-100 dark:bg-red-900 rounded-full flex items-center justify-center mx-auto mb-2">
                          <span className="text-red-600 dark:text-red-400 text-xl">⚠️</span>
                        </div>
                        <p className="text-red-600 dark:text-red-400 mb-2">Error cargando fuentes</p>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                          {(sourcesError as any)?.message || 'Error desconocido'}
                        </p>
                        <button
                          onClick={async () => {
                            console.log('Retrying sources load...')
                            await queryClient.invalidateQueries({ queryKey: ['sources'] })
                            console.log('Sources retry completed')
                          }}
                          className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
                        >
                          Reintentar
                        </button>
                      </div>
                    </div>
                  ) : sourcesLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="flex items-center space-x-2 text-gray-500 dark:text-gray-400">
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        <span>Cargando fuentes...</span>
                      </div>
                    </div>
                  ) : !sources || !Array.isArray(sources) || sources.length === 0 ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="text-center">
                        <Globe className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                        <p className="text-gray-500 dark:text-gray-400">No hay fuentes disponibles</p>
                        <button
                          onClick={async () => {
                            console.log('Reloading sources from empty state...')
                            await queryClient.invalidateQueries({ queryKey: ['sources'] })
                            console.log('Sources reloaded from empty state')
                          }}
                          className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                        >
                          Recargar Fuentes
                        </button>
                      </div>
                    </div>
                  ) : (
                    sources.map((source: any) => (
                    <div key={source.name} className="p-4 border border-gray-200 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-700">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center space-x-3">
                          <input
                            type="checkbox"
                            checked={source.active}
                            onChange={(e) => handleToggleSource(source.name, e.target.checked)}
                            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                          />
                          <span className="text-sm font-medium text-gray-900 dark:text-white">
                            {source.name}
                          </span>
                          <span className={`px-2 py-1 text-xs rounded-full ${
                            source.active 
                              ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' 
                              : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                          }`}>
                            {source.active ? 'Activa' : 'Inactiva'}
                          </span>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-600 dark:text-gray-400 mb-1">
                            Intervalo de Scraping
                          </label>
                          <select
                            value={sourceIntervals[source.name] || source.scraping_interval || 300}
                            onChange={(e) => handleUpdateSourceInterval(source.name, Number(e.target.value))}
                            className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                          >
                            <option value={60}>1 minuto</option>
                            <option value={300}>5 minutos</option>
                            <option value={600}>10 minutos</option>
                            <option value={900}>15 minutos</option>
                            <option value={1800}>30 minutos</option>
                            <option value={3600}>1 hora</option>
                            <option value={7200}>2 horas</option>
                            <option value={14400}>4 horas</option>
                            <option value={28800}>8 horas</option>
                            <option value={86400}>24 horas</option>
                          </select>
                        </div>
                        
                        <div>
                          <label className="block text-sm font-medium text-gray-600 dark:text-gray-400 mb-1">
                            Última Actualización
                          </label>
                          <div className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-600 rounded">
                            {source.last_scraped ? 
                              new Date(source.last_scraped).toLocaleString('es-PE', {
                                timeZone: 'America/Lima',
                                year: 'numeric',
                                month: '2-digit',
                                day: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit'
                              }) : 
                              'Nunca'
                            }
                          </div>
                        </div>
                      </div>
                      
                      <div className="mt-3 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                        <span>URL: {source.url}</span>
                        <span>ID: {source.id}</span>
                      </div>
                    </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Configuración General de Scraping */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center mb-4">
              <div className="p-2 bg-green-100 dark:bg-green-900 rounded-lg">
                <SettingsIcon className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
              <h2 className="ml-3 text-xl font-semibold text-gray-900 dark:text-white">
                Configuración General
              </h2>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Intervalo de Scraping Global
                </label>
                <select
                  value={settings.scrapingInterval}
                  onChange={(e) => setSettings({...settings, scrapingInterval: Number(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                >
                  <option value={300}>5 minutos</option>
                  <option value={600}>10 minutos</option>
                  <option value={900}>15 minutos</option>
                  <option value={1800}>30 minutos</option>
                  <option value={3600}>1 hora</option>
                  <option value={7200}>2 horas</option>
                </select>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Intervalo por defecto para nuevas fuentes
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Máximo de Artículos por Fuente
                </label>
                <input
                  type="number"
                  value={settings.maxArticlesPerSource}
                  onChange={(e) => setSettings({...settings, maxArticlesPerSource: Number(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  min="10"
                  max="200"
                />
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Número máximo de artículos a procesar por fuente
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="autoAnalysis"
                    checked={settings.autoAnalysis}
                    onChange={(e) => setSettings({...settings, autoAnalysis: e.target.checked})}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                  <label htmlFor="autoAnalysis" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                    Análisis automático con IA
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="enableDuplicateDetection"
                    checked={settings.enableDuplicateDetection || false}
                    onChange={(e) => setSettings({...settings, enableDuplicateDetection: e.target.checked})}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                  <label htmlFor="enableDuplicateDetection" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                    Detección automática de duplicados
                  </label>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="enableImageProcessing"
                    checked={settings.enableImageProcessing || true}
                    onChange={(e) => setSettings({...settings, enableImageProcessing: e.target.checked})}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                  <label htmlFor="enableImageProcessing" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                    Procesamiento automático de imágenes
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Configuración de Notificaciones */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center mb-4">
              <div className="p-2 bg-yellow-100 dark:bg-yellow-900 rounded-lg">
                <Bell className="w-6 h-6 text-yellow-600 dark:text-yellow-400" />
              </div>
              <h2 className="ml-3 text-xl font-semibold text-gray-900 dark:text-white">
                Notificaciones
              </h2>
            </div>

            <div className="space-y-4">
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="enableNotifications"
                  checked={settings.enableNotifications}
                  onChange={(e) => setSettings({...settings, enableNotifications: e.target.checked})}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="enableNotifications" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                  Habilitar notificaciones en tiempo real
                </label>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="enableEmailNotifications"
                  checked={settings.enableEmailNotifications || false}
                  onChange={(e) => setSettings({...settings, enableEmailNotifications: e.target.checked})}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="enableEmailNotifications" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                  Notificaciones por correo electrónico
                </label>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="enableDesktopNotifications"
                  checked={settings.enableDesktopNotifications || true}
                  onChange={(e) => setSettings({...settings, enableDesktopNotifications: e.target.checked})}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="enableDesktopNotifications" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                  Notificaciones del sistema
                </label>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Frecuencia de Notificaciones
                </label>
                <select
                  value={settings.notificationFrequency || 'immediate'}
                  onChange={(e) => setSettings({...settings, notificationFrequency: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                >
                  <option value="immediate">Inmediata</option>
                  <option value="5min">Cada 5 minutos</option>
                  <option value="15min">Cada 15 minutos</option>
                  <option value="30min">Cada 30 minutos</option>
                  <option value="1hour">Cada hora</option>
                </select>
              </div>
            </div>
          </div>

          {/* Configuración de Almacenamiento y Rendimiento */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center mb-4">
              <div className="p-2 bg-indigo-100 dark:bg-indigo-900 rounded-lg">
                <Database className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
              </div>
              <h2 className="ml-3 text-xl font-semibold text-gray-900 dark:text-white">
                Almacenamiento y Rendimiento
              </h2>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Días de Retención de Artículos
                </label>
                <input
                  type="number"
                  value={settings.articleRetentionDays || 30}
                  onChange={(e) => setSettings({...settings, articleRetentionDays: Number(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  min="1"
                  max="365"
                />
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Número de días para mantener los artículos en la base de datos
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Límite de Memoria (MB)
                </label>
                <input
                  type="number"
                  value={settings.memoryLimit || 512}
                  onChange={(e) => setSettings({...settings, memoryLimit: Number(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  min="128"
                  max="2048"
                />
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Límite de memoria para el procesamiento de artículos
                </p>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="enableCaching"
                  checked={settings.enableCaching || true}
                  onChange={(e) => setSettings({...settings, enableCaching: e.target.checked})}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="enableCaching" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                  Habilitar caché para mejorar el rendimiento
                </label>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="enableCompression"
                  checked={settings.enableCompression || false}
                  onChange={(e) => setSettings({...settings, enableCompression: e.target.checked})}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="enableCompression" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                  Comprimir imágenes para ahorrar espacio
                </label>
              </div>
            </div>
          </div>

          {/* Configuración Regional */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center mb-4">
              <div className="p-2 bg-purple-100 dark:bg-purple-900 rounded-lg">
                <Shield className="w-6 h-6 text-purple-600 dark:text-purple-400" />
              </div>
              <h2 className="ml-3 text-xl font-semibold text-gray-900 dark:text-white">
                Configuración Regional
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Idioma
                </label>
                <select
                  value={settings.language}
                  onChange={(e) => setSettings({...settings, language: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                >
                  <option value="es">Español</option>
                  <option value="en">English</option>
                  <option value="fr">Français</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Zona Horaria
                </label>
                <select
                  value={settings.timezone}
                  onChange={(e) => setSettings({...settings, timezone: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                >
                  <option value="America/Lima">Perú (GMT-5)</option>
                  <option value="America/Mexico_City">México (GMT-6)</option>
                  <option value="America/New_York">Nueva York (GMT-5)</option>
                  <option value="Europe/Madrid">Madrid (GMT+1)</option>
                  <option value="UTC">UTC (GMT+0)</option>
                </select>
                <div className="mt-2 p-2 bg-gray-50 dark:bg-gray-700 rounded-md">
                  <div className="flex items-center space-x-2">
                    <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span className="text-sm text-gray-600 dark:text-gray-400">
                      Hora actual: <span className="font-mono font-medium">{currentTime}</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Configuración de Seguridad */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center mb-4">
              <div className="p-2 bg-red-100 dark:bg-red-900 rounded-lg">
                <Shield className="w-6 h-6 text-red-600 dark:text-red-400" />
              </div>
              <h2 className="ml-3 text-xl font-semibold text-gray-900 dark:text-white">
                Seguridad y Privacidad
              </h2>
            </div>

            <div className="space-y-4">
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="enableHTTPS"
                  checked={settings.enableHTTPS || true}
                  onChange={(e) => setSettings({...settings, enableHTTPS: e.target.checked})}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="enableHTTPS" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                  Forzar conexiones HTTPS
                </label>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="enableDataEncryption"
                  checked={settings.enableDataEncryption || false}
                  onChange={(e) => setSettings({...settings, enableDataEncryption: e.target.checked})}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="enableDataEncryption" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                  Encriptar datos sensibles
                </label>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="enableAuditLog"
                  checked={settings.enableAuditLog || true}
                  onChange={(e) => setSettings({...settings, enableAuditLog: e.target.checked})}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="enableAuditLog" className="ml-2 block text-sm text-gray-700 dark:text-gray-300">
                  Habilitar registro de auditoría
                </label>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Tiempo de Sesión (minutos)
                </label>
                <input
                  type="number"
                  value={settings.sessionTimeout || 60}
                  onChange={(e) => setSettings({...settings, sessionTimeout: Number(e.target.value)})}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  min="5"
                  max="480"
                />
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Tiempo antes de que expire la sesión por inactividad
                </p>
              </div>
            </div>
          </div>

          {/* Acciones */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isSaving ? (
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 mr-2" />
                )}
                {isSaving ? 'Guardando...' : 'Guardar'}
              </button>

              <button
                onClick={handleStartScraping}
                className="flex items-center justify-center px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
              >
                <RefreshCw className="w-4 h-4 mr-2" />
                Scraping Manual
              </button>

              <button
                onClick={() => {
                  // Función para limpiar caché
                  console.log('Limpiando caché...')
                }}
                className="flex items-center justify-center px-4 py-2 bg-yellow-600 text-white rounded-md hover:bg-yellow-700 transition-colors"
              >
                <SettingsIcon className="w-4 h-4 mr-2" />
                Limpiar Caché
              </button>

              <button
                onClick={() => {
                  // Función para exportar configuración
                  console.log('Exportando configuración...')
                }}
                className="flex items-center justify-center px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 transition-colors"
              >
                <Save className="w-4 h-4 mr-2" />
                Exportar Config
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
