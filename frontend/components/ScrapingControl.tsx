'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { 
  Play, 
  Pause, 
  Settings, 
  Clock, 
  CheckCircle, 
  XCircle, 
  AlertCircle,
  RefreshCw,
  Globe,
  MapPin,
  Building,
  Home,
  Loader2
} from 'lucide-react'
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query'
import { endpoints } from '@/lib/api'
import toast from 'react-hot-toast'
import { formatFullDate, formatCompactRelativeDate } from '@/lib/timezone'

interface ScrapingControlProps {
  sources: Array<{
    id: number
    name: string
    active: boolean
    scraping_interval: number
    last_scraped?: string
  }>
  status?: {
    scheduler_running: boolean
    active_jobs: number
    jobs_status: Record<string, any>
    total_jobs: number
  }
}

interface ClassifiedSource {
  id: number
  name: string
  url: string
  active: boolean
  scraping_interval: number
  priority: string
  scope: string
}

interface ClassifiedSources {
  local: {
    description: string
    sources: ClassifiedSource[]
  }
  regional: {
    description: string
    sources: ClassifiedSource[]
  }
  nacional: {
    description: string
    sources: ClassifiedSource[]
  }
  internacional: {
    description: string
    sources: ClassifiedSource[]
  }
}

export function ScrapingControl({ sources, status }: ScrapingControlProps) {
  const [selectedSources, setSelectedSources] = useState<string[]>([])
  const [selectedScope, setSelectedScope] = useState<string>('all')
  const queryClient = useQueryClient()

  // Obtener fuentes clasificadas
  const { data: classifiedSources } = useQuery<ClassifiedSources>({
    queryKey: ['classified-sources'],
    queryFn: async () => {
      const response = await endpoints.getClassifiedSources()
      return response.data
    },
  })

  const startScrapingMutation = useMutation({
    mutationFn: (sources: string[]) => endpoints.startScraping(sources),
    onSuccess: (data) => {
      toast.success('Scraping iniciado correctamente')
      queryClient.invalidateQueries({ queryKey: ['scraping-status'] })
      queryClient.invalidateQueries({ queryKey: ['articles'] })
    },
    onError: (error: any) => {
      toast.error('Error iniciando scraping: ' + (error.response?.data?.error || error.message))
    }
  })

  const handleStartScraping = () => {
    const sourcesToScrape = selectedSources.length > 0 ? selectedSources : 
      (sources && Array.isArray(sources) ? sources.filter(s => s.active).map(s => s.name) : [])
    startScrapingMutation.mutate(sourcesToScrape)
  }

  const handleSelectScope = (scope: string) => {
    setSelectedScope(scope)
    
    if (scope === 'all') {
      // Seleccionar todas las fuentes activas
      if (sources && Array.isArray(sources)) {
        const allActiveSources = sources.filter(s => s.active).map(s => s.name)
        setSelectedSources(allActiveSources)
      } else {
        setSelectedSources([])
      }
    } else if (classifiedSources && scope in classifiedSources) {
      // Seleccionar fuentes del ámbito específico
      const scopeSources = classifiedSources[scope as keyof ClassifiedSources].sources
        .filter(s => s.active)
        .map(s => s.name)
      setSelectedSources(scopeSources)
    }
  }

  const getScopeIcon = (scope: string) => {
    switch (scope) {
      case 'local':
        return <Home className="w-4 h-4" />
      case 'regional':
        return <MapPin className="w-4 h-4" />
      case 'nacional':
        return <Building className="w-4 h-4" />
      case 'internacional':
        return <Globe className="w-4 h-4" />
      default:
        return <Settings className="w-4 h-4" />
    }
  }

  const getScopeColor = (scope: string) => {
    switch (scope) {
      case 'local':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
      case 'regional':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
      case 'nacional':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
      case 'internacional':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200'
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
    }
  }

  const getJobStatus = (sourceName: string) => {
    const jobId = `scrape_${sourceName.toLowerCase()}`
    return status?.jobs_status?.[jobId] || { status: 'unknown' }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'running':
        return <RefreshCw className="w-4 h-4 text-blue-500 animate-spin" />
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-500" />
      case 'error':
        return <XCircle className="w-4 h-4 text-red-500" />
      case 'scheduled':
        return <Clock className="w-4 h-4 text-yellow-500" />
      default:
        return <AlertCircle className="w-4 h-4 text-gray-500" />
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running':
        return 'text-blue-600 bg-blue-100 dark:bg-blue-900/30'
      case 'completed':
        return 'text-green-600 bg-green-100 dark:bg-green-900/30'
      case 'error':
        return 'text-red-600 bg-red-100 dark:bg-red-900/30'
      case 'scheduled':
        return 'text-yellow-600 bg-yellow-100 dark:bg-yellow-900/30'
      default:
        return 'text-gray-600 bg-gray-100 dark:bg-gray-900/30'
    }
  }

  const formatInterval = (seconds: number) => {
    if (seconds < 60) return `${seconds}s`
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m`
    return `${Math.floor(seconds / 3600)}h`
  }

  const formatLastScraped = (dateString?: string) => {
    if (!dateString) return 'Nunca'
    try {
      return formatCompactRelativeDate(dateString)
    } catch {
      return 'Desconocido'
    }
  }

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
          Control de Scraping
        </h3>
        <div className="flex items-center space-x-2">
          <div className={`w-2 h-2 rounded-full ${
            status?.scheduler_running ? 'bg-green-500' : 'bg-red-500'
          }`} />
          <span className="text-sm text-gray-600 dark:text-gray-400">
            {status?.scheduler_running ? 'Activo' : 'Inactivo'}
          </span>
        </div>
      </div>

      {/* Scope Selection Buttons */}
      <div className="mb-6">
        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
          Seleccionar por Ámbito Geográfico
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          <button
            onClick={() => handleSelectScope('all')}
            className={`p-3 rounded-lg border-2 transition-all ${
              selectedScope === 'all'
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                : 'border-gray-200 dark:border-gray-600 hover:border-gray-300'
            }`}
          >
            <div className="flex flex-col items-center space-y-1">
              <Settings className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
                Todas
              </span>
            </div>
          </button>
          
          {classifiedSources && Object.entries(classifiedSources).map(([scope, data]) => (
            <button
              key={scope}
              onClick={() => handleSelectScope(scope)}
              className={`p-3 rounded-lg border-2 transition-all ${
                selectedScope === scope
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                  : 'border-gray-200 dark:border-gray-600 hover:border-gray-300'
              }`}
            >
              <div className="flex flex-col items-center space-y-1">
                {getScopeIcon(scope)}
                <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
                  {scope === 'local' ? 'Local' :
                   scope === 'regional' ? 'Regional' :
                   scope === 'nacional' ? 'Nacional' :
                   scope === 'internacional' ? 'Internacional' : scope}
                </span>
                <span className={`px-2 py-1 rounded-full text-xs ${getScopeColor(scope)}`}>
                  {data.sources.filter((s: ClassifiedSource) => s.active).length}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Start Scraping Button */}
      <div className="mb-6">
        <button
          onClick={handleStartScraping}
          disabled={startScrapingMutation.isLoading}
          className="w-full btn-primary flex items-center justify-center"
        >
          {startScrapingMutation.isLoading ? (
            <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Play className="w-4 h-4 mr-2" />
          )}
          {startScrapingMutation.isLoading ? 'Iniciando...' : `Iniciar Scraping (${selectedSources.length} fuentes)`}
        </button>
      </div>

      {/* Sources List */}
      <div className="space-y-3">
        <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {selectedScope === 'all' ? 'Todas las Fuentes' : 
           selectedScope === 'local' ? '🏠 Fuentes Locales (Juliaca/Puno)' :
           selectedScope === 'regional' ? '🏛️ Fuentes Regionales (Sur del Perú)' :
           selectedScope === 'nacional' ? '🇵🇪 Fuentes Nacionales (Todo el Perú)' :
           selectedScope === 'internacional' ? '🌍 Fuentes Internacionales' : 'Fuentes Configuradas'} 
          ({selectedSources.length} seleccionadas)
        </h4>
        
        {/* Filtrar fuentes según el ámbito seleccionado */}
        {(() => {
          // Verificar que sources sea un array válido
          if (!sources || !Array.isArray(sources)) {
            return (
              <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2" />
                <p>Cargando fuentes...</p>
              </div>
            );
          }
          
          let filteredSources = sources;
          
          if (selectedScope !== 'all' && classifiedSources) {
            const scopeData = classifiedSources[selectedScope as keyof ClassifiedSources];
            if (scopeData && sources && Array.isArray(sources)) {
              const scopeSourceNames = scopeData.sources.map(s => s.name);
              filteredSources = sources.filter(source => scopeSourceNames.includes(source.name));
            }
          }
          
          return filteredSources.map((source) => {
            const jobStatus = getJobStatus(source.name)
            
            // Determinar el ámbito de la fuente
            let sourceScope = 'nacional'
            if (classifiedSources) {
              for (const [scope, data] of Object.entries(classifiedSources)) {
                if (data.sources.some((s: ClassifiedSource) => s.name === source.name)) {
                  sourceScope = scope
                  break
                }
              }
            }
            
            return (
              <motion.div
                key={source.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="p-3 bg-gray-50 dark:bg-gray-700 rounded-lg"
              >
                <div className="flex items-start space-x-3">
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
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500 mt-1"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2 mb-2">
                      <span className="font-medium text-gray-900 dark:text-white truncate">
                        {source.name}
                      </span>
                      {getStatusIcon(jobStatus.status)}
                      <span className={`px-2 py-1 rounded-full text-xs ${getScopeColor(sourceScope)} flex-shrink-0`}>
                        {sourceScope === 'local' ? '🏠 Local' :
                         sourceScope === 'regional' ? '🏛️ Regional' :
                         sourceScope === 'nacional' ? '🇵🇪 Nacional' :
                         sourceScope === 'internacional' ? '🌍 Internacional' : sourceScope}
                      </span>
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 space-y-1">
                      <div className="flex items-center justify-between">
                        <span>Intervalo: {formatInterval(source.scraping_interval)}</span>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(jobStatus.status)}`}>
                          {jobStatus.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Último: {formatLastScraped(source.last_scraped)}</span>
                        {source.active ? (
                          <div className="w-2 h-2 bg-green-500 rounded-full" />
                        ) : (
                          <div className="w-2 h-2 bg-gray-400 rounded-full" />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )
          })
        })()}
      </div>

      {/* Stats */}
      {status && (
        <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-600 dark:text-gray-400">Trabajos activos:</span>
              <span className="ml-2 font-medium text-gray-900 dark:text-white">
                {status.active_jobs}
              </span>
            </div>
            <div>
              <span className="text-gray-600 dark:text-gray-400">Total trabajos:</span>
              <span className="ml-2 font-medium text-gray-900 dark:text-white">
                {status.total_jobs}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
