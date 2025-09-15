'use client'

import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { endpoints } from '@/lib/api'
import { formatFullDate } from '@/lib/timezone'
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Area,
  AreaChart
} from 'recharts'
import { 
  TrendingUp, 
  TrendingDown, 
  Activity, 
  Users, 
  Globe, 
  Calendar,
  Filter,
  Download
} from 'lucide-react'

const COLORS = ['#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899']

export default function AnalyticsPage() {
  const [selectedPeriod, setSelectedPeriod] = useState(7)
  const [selectedMetric, setSelectedMetric] = useState('trends')

  // Queries para obtener datos
  const { data: trendsData, isLoading: trendsLoading } = useQuery({
    queryKey: ['trends', selectedPeriod],
    queryFn: () => endpoints.getTrends(selectedPeriod),
    refetchInterval: 30000, // Refetch cada 30 segundos
  })

  const { data: sentimentData, isLoading: sentimentLoading } = useQuery({
    queryKey: ['sentiment', selectedPeriod],
    queryFn: () => endpoints.getSentimentAnalysis(selectedPeriod),
    refetchInterval: 30000,
  })

  const { data: articlesData } = useQuery({
    queryKey: ['articles-analytics'],
    queryFn: () => endpoints.getArticles({ per_page: 1000 }),
    refetchInterval: 30000,
  })

  const { data: sourcesData } = useQuery({
    queryKey: ['sources-analytics'],
    queryFn: () => endpoints.getSources(),
    refetchInterval: 30000,
  })

  // Procesar datos para gráficos
  const processTrendsData = () => {
    if (!trendsData?.data?.trends) return []
    
    return Object.entries(trendsData.data.trends).map(([keyword, count]) => ({
      keyword,
      count,
      percentage: ((count as number) / trendsData.data.total_articles * 100).toFixed(1)
    })).sort((a, b) => (b.count as number) - (a.count as number)).slice(0, 10)
  }

  const processSentimentData = () => {
    if (!sentimentData?.data) return []
    
    return [
      { name: 'Positivo', value: sentimentData.data.positive || 0, color: '#10B981' },
      { name: 'Neutro', value: sentimentData.data.neutral || 0, color: '#6B7280' },
      { name: 'Negativo', value: sentimentData.data.negative || 0, color: '#EF4444' }
    ]
  }

  const processSourceData = () => {
    if (!articlesData?.data?.articles) return []
    
    const sourceCounts = articlesData.data.articles.reduce((acc: any, article: any) => {
      // Manejar si source es un objeto o string
      const sourceName = typeof article.source === 'object' && article.source?.name 
        ? article.source.name 
        : typeof article.source === 'string' 
        ? article.source 
        : 'Desconocido'
      
      acc[sourceName] = (acc[sourceName] || 0) + 1
      return acc
    }, {})
    
    return Object.entries(sourceCounts).map(([source, count]) => ({
      source,
      count,
      percentage: ((count as number) / articlesData.data.articles.length * 100).toFixed(1)
    })).sort((a, b) => (b.count as number) - (a.count as number))
  }

  const processGeographicData = () => {
    if (!articlesData?.data?.articles) return []
    
    const geoCounts = articlesData.data.articles.reduce((acc: any, article: any) => {
      const scope = article.geographic_scope || 'nacional'
      acc[scope] = (acc[scope] || 0) + 1
      return acc
    }, {})
    
    return Object.entries(geoCounts).map(([scope, count]) => ({
      scope: scope.charAt(0).toUpperCase() + scope.slice(1),
      count,
      percentage: ((count as number) / articlesData.data.articles.length * 100).toFixed(1)
    })).sort((a, b) => (b.count as number) - (a.count as number))
  }

  const processTimeSeriesData = () => {
    if (!articlesData?.data?.articles) return []
    
    const dailyCounts = articlesData.data.articles.reduce((acc: any, article: any) => {
      const date = new Date(article.published_at).toISOString().split('T')[0]
      acc[date] = (acc[date] || 0) + 1
      return acc
    }, {})
    
    return Object.entries(dailyCounts)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(-selectedPeriod)
  }

  const trendsChartData = processTrendsData()
  const sentimentChartData = processSentimentData()
  const sourceChartData = processSourceData()
  const geographicChartData = processGeographicData()
  const timeSeriesData = processTimeSeriesData()

  const totalArticles = articlesData?.data?.total || 0
  const activeSources = sourcesData?.data?.filter((source: any) => source.active).length || 0
  const avgSentiment = sentimentData?.data ? 
    ((sentimentData.data.positive || 0) - (sentimentData.data.negative || 0)) / 
    ((sentimentData.data.positive || 0) + (sentimentData.data.neutral || 0) + (sentimentData.data.negative || 0)) * 100 : 0

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
                Analytics & Tendencias
              </h1>
              <p className="mt-2 text-gray-600 dark:text-gray-400">
                Análisis en tiempo real de noticias y tendencias
              </p>
            </div>
            <div className="flex items-center space-x-4">
              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(Number(e.target.value))}
                className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              >
                <option value={1}>Último día</option>
                <option value={7}>Última semana</option>
                <option value={30}>Último mes</option>
                <option value={90}>Últimos 3 meses</option>
              </select>
              <button className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors">
                <Download className="w-4 h-4 mr-2" />
                Exportar
              </button>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
                <Activity className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Artículos</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalArticles}</p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 dark:bg-green-900 rounded-lg">
                <TrendingUp className="w-6 h-6 text-green-600 dark:text-green-400" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Sentimiento Promedio</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {avgSentiment > 0 ? '+' : ''}{avgSentiment.toFixed(1)}%
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-purple-100 dark:bg-purple-900 rounded-lg">
                <Globe className="w-6 h-6 text-purple-600 dark:text-purple-400" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Fuentes Activas</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{activeSources}</p>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="p-2 bg-orange-100 dark:bg-orange-900 rounded-lg">
                <Calendar className="w-6 h-6 text-orange-600 dark:text-orange-400" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Período</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{selectedPeriod}d</p>
              </div>
            </div>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Tendencias - Top Keywords */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Top Tendencias
            </h3>
            {trendsLoading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={trendsChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="keyword" 
                    angle={-45}
                    textAnchor="end"
                    height={80}
                    fontSize={12}
                  />
                  <YAxis />
                  <Tooltip 
                    formatter={(value: any) => [value, 'Artículos']}
                    labelFormatter={(label) => `Palabra clave: ${label}`}
                  />
                  <Bar dataKey="count" fill="#3B82F6" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Alcance Geográfico */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Alcance Geográfico
            </h3>
            {!articlesData ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={geographicChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="scope" 
                    tick={{ fontSize: 12 }}
                    angle={-45}
                    textAnchor="end"
                    height={80}
                  />
                  <YAxis />
                  <Tooltip 
                    formatter={(value: any, name: string) => [
                      `${value} artículos (${geographicChartData.find(item => item.scope === name)?.percentage}%)`,
                      'Cantidad'
                    ]}
                    labelFormatter={(label) => `Alcance: ${label}`}
                  />
                  <Bar dataKey="count" fill="#10B981" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Time Series, Sources and Sentiment */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Serie Temporal */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Artículos por Día
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={timeSeriesData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Area 
                  type="monotone" 
                  dataKey="count" 
                  stroke="#3B82F6" 
                  fill="#3B82F6" 
                  fillOpacity={0.3}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Fuentes por Artículos */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Artículos por Fuente
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={sourceChartData.slice(0, 8)}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="source" 
                  angle={-45}
                  textAnchor="end"
                  height={80}
                  fontSize={12}
                />
                <YAxis />
                <Tooltip 
                  formatter={(value: any) => [value, 'Artículos']}
                  labelFormatter={(label) => `Fuente: ${label}`}
                />
                <Bar dataKey="count" fill="#10B981" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Análisis de Sentimientos */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Análisis de Sentimientos
            </h3>
            {sentimentLoading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={sentimentChartData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percentage }) => `${name}: ${percentage}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {sentimentChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Detailed Stats Table */}
        <div className="mt-8 bg-white dark:bg-gray-800 rounded-lg shadow">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Estadísticas Detalladas
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Fuente
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Artículos
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Porcentaje
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Última Actualización
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {sourceChartData.map((source, index) => (
                  <tr key={index}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                      {source.source}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                      {source.count as number}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                      {source.percentage}%
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                      {formatFullDate(new Date().toISOString())}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
