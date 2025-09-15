'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { 
  Newspaper, 
  TrendingUp, 
  Clock, 
  Filter,
  Search,
  RefreshCw,
  Settings,
  BarChart3,
  Globe,
  Zap
} from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { endpoints } from '@/lib/api'
import { useViewedArticles } from '@/hooks/useViewedArticles'
import { ArticleCard } from '@/components/ArticleCard'
import { StatsCard } from '@/components/StatsCard'
import { FilterPanel } from '@/components/FilterPanel'
import { ScrapingControl } from '@/components/ScrapingControl'
import { RealTimeUpdates } from '@/components/RealTimeUpdates'
import { formatCurrentTime, formatFullDate } from '@/lib/timezone'

export default function DashboardPage() {
  const [filters, setFilters] = useState({
    category: '',
    source: '',
    sentiment: '',
    dateFrom: '',
    dateTo: '',
    search: '',
    lastHour: false,
    geographicScope: ''
  })
  const [page, setPage] = useState(1)
  const [showFilters, setShowFilters] = useState(false)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const [currentTime, setCurrentTime] = useState<string>('')
  const { isViewed, clearViewed, getStats } = useViewedArticles()
  const queryClient = useQueryClient()

  // Fetch articles
  const { data: articlesData, isLoading: articlesLoading, isFetching: articlesFetching, refetch: refetchArticles } = useQuery({
    queryKey: ['articles', filters, page],
    queryFn: async () => {
      const params: any = { ...filters, page, per_page: 20 }
      if (filters.lastHour) {
        params.last_hour = 'true'
        delete params.lastHour
      }
      
      // Mapear parámetros para el backend
      if (filters.geographicScope) {
        params.geographic_scope = filters.geographicScope
        delete params.geographicScope
      }
      if (filters.dateFrom) {
        params.date_from = filters.dateFrom
        delete params.dateFrom
      }
      if (filters.dateTo) {
        params.date_to = filters.dateTo
        delete params.dateTo
      }
      
      // Debug: Log parameters being sent
      console.log('🔍 Sending parameters to backend:', params)
      
      const response = await endpoints.getArticles(params)
      console.log('📄 Response from backend:', response.data)
      setLastUpdate(new Date()) // Actualizar timestamp
      return response.data
    },
    keepPreviousData: false, // No mantener datos anteriores para forzar actualización
    refetchInterval: 10000, // Refrescar cada 10 segundos para obtener noticias nuevas
    staleTime: 5000, // Considerar datos obsoletos después de 5 segundos
  })

  // Contar noticias nuevas (no vistas)
  const countNewArticles = () => {
    if (!articlesData?.articles) return 0
    const now = new Date()
    
    return articlesData.articles.filter((article: any) => {
      // Solo contar si no ha sido vista
      if (isViewed(article.id)) return false
      
      try {
        const scrapedDate = new Date(article.scraped_at)
        const diffHours = (now.getTime() - scrapedDate.getTime()) / (1000 * 60 * 60)
        return diffHours <= 2 // Noticias de las últimas 2 horas
      } catch {
        return false
      }
    }).length
  }

  // Fetch sources
  const { data: sources } = useQuery({
    queryKey: ['sources'],
    queryFn: async () => {
      const response = await endpoints.getSources()
      return response.data
    },
  })

  // Fetch categories
  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const response = await endpoints.getCategories()
      return response.data
    },
  })

  // Fetch geographic scopes
  const { data: geographicScopes } = useQuery({
    queryKey: ['geographic-scopes'],
    queryFn: async () => {
      const response = await endpoints.getGeographicScopes()
      return response.data
    },
  })

  // Fetch scraping status
  const { data: scrapingStatus } = useQuery({
    queryKey: ['scraping-status'],
    queryFn: async () => {
      const response = await endpoints.getScrapingStatus()
      return response.data
    },
    refetchInterval: 5000,
  })

  // Fetch trends
  const { data: trends } = useQuery({
    queryKey: ['trends'],
    queryFn: async () => {
      const response = await endpoints.getTrends(7)
      return response.data
    },
    refetchInterval: 60000,
  })

  const handleFilterChange = (newFilters: any) => {
    setFilters(newFilters)
    setPage(1)
  }

  const handleSearch = (searchTerm: string) => {
    setFilters(prev => ({ ...prev, search: searchTerm }))
    setPage(1)
  }

  const handleRefresh = () => {
    // Limpiar cache y forzar actualización
    queryClient.invalidateQueries({ queryKey: ['articles'] })
    refetchArticles()
  }

  // Efecto para actualizar automáticamente al montar el componente
  useEffect(() => {
    // Forzar actualización inicial
    handleRefresh()
  }, [])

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

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center space-x-4">
              <Newspaper className="w-8 h-8 text-primary-600" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                  Dashboard de Noticias
                </h1>
                {countNewArticles() > 0 && (
                  <div className="flex items-center space-x-2 mt-1">
                    <div className="flex items-center space-x-1 px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-200 rounded-full text-xs">
                      <Zap className="w-3 h-3" />
                      <span className="font-medium">{countNewArticles()} nuevas</span>
                    </div>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      (últimas 2h)
                    </span>
                  </div>
                )}
                <div className="flex items-center space-x-1 mt-1">
                  <Clock className="w-3 h-3 text-gray-400" />
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    Hora actual (Perú): {currentTime}
                  </span>
                </div>
                {lastUpdate && (
                  <div className="flex items-center space-x-1 mt-1">
                    <Clock className="w-3 h-3 text-gray-400" />
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      Última actualización: {formatFullDate(lastUpdate.toISOString())}
                    </span>
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <button
                onClick={() => {
                  clearViewed()
                  window.location.reload()
                }}
                className="btn-secondary text-xs"
                title="Limpiar historial de artículos vistos"
              >
                <Settings className="w-4 h-4 mr-1" />
                Limpiar Vistas
              </button>
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="btn-secondary"
              >
                <Filter className="w-4 h-4 mr-2" />
                Filtros
              </button>
              <button
                onClick={handleRefresh}
                className="btn-primary"
                disabled={articlesLoading || articlesFetching}
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${(articlesLoading || articlesFetching) ? 'animate-spin' : ''}`} />
                {articlesLoading ? 'Cargando...' : articlesFetching ? 'Actualizando...' : 'Actualizar'}
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            {/* Stats Cards */}
            <div className="space-y-4">
              <StatsCard
                title="Total Artículos"
                value={articlesData?.total || 0}
                icon={<Newspaper className="w-5 h-5" />}
                color="blue"
              />
              <StatsCard
                title="Fuentes Activas"
                value={scrapingStatus?.total_jobs || 0}
                icon={<Globe className="w-5 h-5" />}
                color="green"
              />
              <StatsCard
                title="Última Actualización"
                value={scrapingStatus?.last_update ? formatFullDate(scrapingStatus.last_update) : 'N/A'}
                icon={<Clock className="w-5 h-5" />}
                color="purple"
              />
            </div>

            {/* Scraping Control */}
            <ScrapingControl 
              sources={sources || []}
              status={scrapingStatus}
            />

            {/* Real-time Updates */}
            <RealTimeUpdates />
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3">
            {/* Filters Panel */}
            {showFilters && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-6"
              >
                <FilterPanel
                  filters={filters}
                  sources={sources || []}
                  categories={categories || []}
                  geographicScopes={geographicScopes || []}
                  onFilterChange={handleFilterChange}
                  onSearch={handleSearch}
                  onClose={() => setShowFilters(false)}
                />
              </motion.div>
            )}

            {/* Search Bar */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Noticias Recientes
                </h2>
                <div className="flex items-center space-x-2 text-sm text-gray-500 dark:text-gray-400">
                  <Clock className="w-4 h-4" />
                  <span>Ordenadas por fecha de publicación</span>
                </div>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="text"
                  placeholder="Buscar artículos..."
                  value={filters.search}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="input-field pl-10"
                />
              </div>
            </div>

            {/* Articles Grid */}
            <div className="space-y-6">
              {/* Indicador de actualización en tiempo real */}
              {articlesFetching && !articlesLoading && (
                <div className="flex items-center justify-center py-2">
                  <div className="flex items-center space-x-2 text-sm text-blue-600 dark:text-blue-400">
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Actualizando noticias...</span>
                  </div>
                </div>
              )}
              
              {articlesLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {[...Array(6)].map((_, i) => (
                    <div key={i} className="card p-6">
                      <div className="skeleton h-4 w-3/4 mb-4"></div>
                      <div className="skeleton h-3 w-full mb-2"></div>
                      <div className="skeleton h-3 w-2/3 mb-4"></div>
                      <div className="skeleton h-20 w-full"></div>
                    </div>
                  ))}
                </div>
              ) : articlesData?.articles?.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {articlesData.articles.map((article: any, index: number) => (
                    <motion.div
                      key={article.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.1 }}
                    >
                      <ArticleCard article={article} />
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <Newspaper className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                    No se encontraron artículos
                  </h3>
                  <p className="text-gray-500 dark:text-gray-400">
                    Intenta ajustar los filtros o espera a que se actualicen las noticias
                  </p>
                </div>
              )}

              {/* Pagination */}
              {articlesData?.pages > 1 && (
                <div className="flex justify-center space-x-2 mt-8">
                  <button
                    onClick={() => setPage(prev => Math.max(1, prev - 1))}
                    disabled={page === 1}
                    className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Anterior
                  </button>
                  <span className="flex items-center px-4 py-2 text-gray-700 dark:text-gray-300">
                    Página {page} de {articlesData.pages}
                  </span>
                  <button
                    onClick={() => setPage(prev => Math.min(articlesData.pages, prev + 1))}
                    disabled={page === articlesData.pages}
                    className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Siguiente
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
