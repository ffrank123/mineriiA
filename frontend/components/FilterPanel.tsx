'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { 
  Filter, 
  X, 
  Calendar,
  Globe,
  Tag,
  TrendingUp,
  TrendingDown,
  Minus
} from 'lucide-react'

interface FilterPanelProps {
  filters: {
    category: string
    source: string
    sentiment: string
    dateFrom: string
    dateTo: string
    search: string
    lastHour: boolean
    geographicScope: string
  }
  sources: Array<{ id: number; name: string; active: boolean }>
  categories: Array<{ id: number; name: string; type: string }>
  geographicScopes: Array<{ id: number; name: string; type: string }>
  onFilterChange: (filters: any) => void
  onSearch: (search: string) => void
  onClose?: () => void
}

export function FilterPanel({ 
  filters, 
  sources, 
  categories, 
  geographicScopes,
  onFilterChange, 
  onSearch,
  onClose
}: FilterPanelProps) {
  const [localFilters, setLocalFilters] = useState(filters)

  const handleFilterChange = (key: string, value: string | boolean) => {
    const newFilters = { ...localFilters, [key]: value }
    setLocalFilters(newFilters)
    // No aplicar automáticamente, solo actualizar el estado local
  }

  const clearFilters = () => {
    const clearedFilters = {
      category: '',
      source: '',
      sentiment: '',
      dateFrom: '',
      dateTo: '',
      search: '',
      lastHour: false,
      geographicScope: ''
    }
    setLocalFilters(clearedFilters)
    onFilterChange(clearedFilters)
  }

  const applyFilters = () => {
    onFilterChange(localFilters)
  }

  // Verificar si hay cambios pendientes
  const hasPendingChanges = JSON.stringify(localFilters) !== JSON.stringify(filters)

  const hasActiveFilters = Object.values(localFilters).some(value => value !== '' && value !== false)

  const sentimentOptions = [
    { value: 'positive', label: 'Positivo', icon: <TrendingUp className="w-4 h-4" />, color: 'text-green-600' },
    { value: 'negative', label: 'Negativo', icon: <TrendingDown className="w-4 h-4" />, color: 'text-red-600' },
    { value: 'neutral', label: 'Neutral', icon: <Minus className="w-4 h-4" />, color: 'text-gray-600' }
  ]


  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="card p-6 mb-6"
    >
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <div className="flex items-center">
            <Filter className="w-5 h-5 text-primary-600 mr-2" />
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Filtros Avanzados
            </h3>
          </div>
          {hasPendingChanges && (
            <span className="px-2 py-1 text-xs bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200 rounded-full animate-pulse">
              🔄 Cambios pendientes
            </span>
          )}
        </div>
        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="text-sm text-primary-600 hover:text-primary-700 font-medium"
          >
            Limpiar filtros
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Búsqueda */}
        <div className="lg:col-span-3">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Búsqueda
          </label>
          <input
            type="text"
            value={localFilters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
            placeholder="Buscar en títulos y contenido..."
            className="input-field"
          />
        </div>

        {/* Fuente */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            <Globe className="w-4 h-4 inline mr-1" />
            Fuente
          </label>
          <select
            value={localFilters.source}
            onChange={(e) => handleFilterChange('source', e.target.value)}
            className="input-field"
          >
            <option value="">Todas las fuentes</option>
            {sources.filter(source => source.active).map(source => (
              <option key={source.id} value={source.name}>
                {source.name}
              </option>
            ))}
          </select>
        </div>

        {/* Categoría Temática */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            <Tag className="w-4 h-4 inline mr-1" />
            Categoría
          </label>
          <select
            value={localFilters.category}
            onChange={(e) => handleFilterChange('category', e.target.value)}
            className="input-field"
          >
            <option value="">Todas las categorías</option>
            {categories.map(category => (
              <option key={category.id} value={category.name}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        {/* Sentimiento */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Sentimiento
          </label>
          <select
            value={localFilters.sentiment}
            onChange={(e) => handleFilterChange('sentiment', e.target.value)}
            className="input-field"
          >
            <option value="">Todos los sentimientos</option>
            {sentimentOptions.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {/* Ámbito Geográfico */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            🌍 Ámbito Geográfico
          </label>
          <select
            value={localFilters.geographicScope}
            onChange={(e) => handleFilterChange('geographicScope', e.target.value)}
            className="input-field"
          >
            <option value="">Todos los ámbitos</option>
             {geographicScopes.map((scope) => (
               <option key={scope.id} value={scope.name}>
                 {scope.name === 'local' ? '🏠 Local (Juliaca/Puno)' : 
                  scope.name === 'regional' ? '🏛️ Regional (Sur del Perú)' :
                  scope.name === 'nacional' ? '🇵🇪 Nacional (Todo el Perú)' :
                  scope.name === 'internacional' ? '🌍 Internacional' : scope.name}
               </option>
             ))}
          </select>
        </div>

        {/* Fecha Desde */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            <Calendar className="w-4 h-4 inline mr-1" />
            Desde
          </label>
          <input
            type="date"
            value={localFilters.dateFrom}
            onChange={(e) => handleFilterChange('dateFrom', e.target.value)}
            className="input-field"
          />
        </div>

        {/* Fecha Hasta */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            <Calendar className="w-4 h-4 inline mr-1" />
            Hasta
          </label>
          <input
            type="date"
            value={localFilters.dateTo}
            onChange={(e) => handleFilterChange('dateTo', e.target.value)}
            className="input-field"
          />
        </div>

        {/* Última Hora */}
        <div className="lg:col-span-3">
          <div className="flex items-center space-x-3 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
            <input
              type="checkbox"
              id="lastHour"
              checked={localFilters.lastHour}
              onChange={(e) => handleFilterChange('lastHour', e.target.checked)}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <label htmlFor="lastHour" className="text-sm font-medium text-blue-900 dark:text-blue-100">
              📰 Mostrar solo artículos de la última hora (más actuales)
            </label>
            {localFilters.lastHour && (
              <span className="px-2 py-1 text-xs bg-blue-100 text-blue-800 dark:bg-blue-800 dark:text-blue-100 rounded-full">
                Activo
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Filtros Activos */}
      {hasActiveFilters && (
        <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700">
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
            Filtros activos:
          </h4>
          <div className="flex flex-wrap gap-2">
            {localFilters.search && (
              <span className="badge badge-neutral">
                Búsqueda: "{localFilters.search}"
                <button
                  onClick={() => handleFilterChange('search', '')}
                  className="ml-2 hover:text-red-500"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {localFilters.source && (
              <span className="badge badge-neutral">
                Fuente: {localFilters.source}
                <button
                  onClick={() => handleFilterChange('source', '')}
                  className="ml-2 hover:text-red-500"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {localFilters.category && (
              <span className="badge badge-neutral">
                Categoría: {localFilters.category}
                <button
                  onClick={() => handleFilterChange('category', '')}
                  className="ml-2 hover:text-red-500"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {localFilters.sentiment && (
              <span className="badge badge-neutral">
                Sentimiento: {localFilters.sentiment}
                <button
                  onClick={() => handleFilterChange('sentiment', '')}
                  className="ml-2 hover:text-red-500"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {localFilters.dateFrom && (
              <span className="badge badge-neutral">
                Desde: {localFilters.dateFrom}
                <button
                  onClick={() => handleFilterChange('dateFrom', '')}
                  className="ml-2 hover:text-red-500"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {localFilters.dateTo && (
              <span className="badge badge-neutral">
                Hasta: {localFilters.dateTo}
                <button
                  onClick={() => handleFilterChange('dateTo', '')}
                  className="ml-2 hover:text-red-500"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
            {localFilters.lastHour && (
              <span className="badge badge-blue">
                📰 Última hora
                <button
                  onClick={() => handleFilterChange('lastHour', false)}
                  className="ml-2 hover:text-red-500"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
             {localFilters.geographicScope && (
               <span className="badge badge-green">
                 {localFilters.geographicScope === 'local' ? '🏠 Local (Juliaca/Puno)' : 
                  localFilters.geographicScope === 'regional' ? '🏛️ Regional (Sur del Perú)' :
                  localFilters.geographicScope === 'nacional' ? '🇵🇪 Nacional (Todo el Perú)' :
                  localFilters.geographicScope === 'internacional' ? '🌍 Internacional' : localFilters.geographicScope}
                 <button
                   onClick={() => handleFilterChange('geographicScope', '')}
                   className="ml-2 hover:text-red-500"
                 >
                   <X className="w-3 h-3" />
                 </button>
               </span>
             )}
          </div>
        </div>
      )}

      {/* Botones de acción para filtros */}
      <div className="mt-6 flex justify-between items-center">
        <button
          onClick={clearFilters}
          className="px-4 py-2 text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
        >
          🗑️ Limpiar todos los filtros
        </button>
        
        <div className="flex space-x-3">
          <button
            onClick={applyFilters}
            className={`px-6 py-2 text-white text-sm font-medium rounded-lg transition-colors duration-200 flex items-center space-x-2 ${
              hasPendingChanges 
                ? 'bg-orange-600 hover:bg-orange-700 animate-pulse' 
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            <span>{hasPendingChanges ? '🔄' : '✅'}</span>
            <span>
              {hasPendingChanges ? 'Aplicar Cambios' : 'Filtros Aplicados'}
            </span>
            {hasPendingChanges && (
              <span className="ml-1 text-xs bg-white text-orange-600 px-2 py-1 rounded-full">
                !
              </span>
            )}
          </button>
          
          {hasPendingChanges && (
            <button
              onClick={() => {
                applyFilters()
                onClose?.()
              }}
              className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-lg transition-colors duration-200 flex items-center space-x-2"
            >
              <span>✅</span>
              <span>Aplicar y Cerrar</span>
            </button>
          )}
          
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-500 hover:bg-gray-600 text-white text-sm font-medium rounded-lg transition-colors duration-200"
          >
            Cerrar
          </button>
        </div>
      </div>
    </motion.div>
  )
}
