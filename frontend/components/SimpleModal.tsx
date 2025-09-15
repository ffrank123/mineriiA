'use client'

import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { endpoints } from '@/lib/api'
import { 
  X, 
  TrendingUp, 
  TrendingDown, 
  Minus,
  Brain,
  Target,
  Globe,
  Tag,
  Eye,
  Loader2
} from 'lucide-react'
import { createPortal } from 'react-dom'

interface SimpleModalProps {
  articleId: number | null
  isOpen: boolean
  onClose: () => void
}

export function SimpleModal({ articleId, isOpen, onClose }: SimpleModalProps) {
  const queryClient = useQueryClient()
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [mounted, setMounted] = useState(false)
  
  const { data: articleData, isLoading, error } = useQuery({
    queryKey: ['article-analysis', articleId],
    queryFn: () => endpoints.getArticle(articleId!),
    enabled: !!articleId && isOpen,
  })

  const analysis = articleData?.data?.ai_analysis

  // Para el portal
  useEffect(() => {
    setMounted(true)
  }, [])

  // Prevenir scroll del body
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = 'unset'
      }
    }
  }, [isOpen])

  // Mutation para analizar artículo
  const analyzeMutation = useMutation({
    mutationFn: () => {
      setIsAnalyzing(true)
      return endpoints.analyzeArticle(articleId!)
    },
    onSuccess: (response) => {
      queryClient.setQueryData(['article-analysis', articleId], (oldData: any) => {
        if (oldData && response.data) {
          return {
            ...oldData,
            data: {
              ...oldData.data,
              ai_analysis: response.data.analysis
            }
          }
        }
        return oldData
      })
      setIsAnalyzing(false)
    },
    onError: (error) => {
      console.error('Error analyzing article:', error)
      setIsAnalyzing(false)
    }
  })

  const getSentimentIcon = (label?: string) => {
    switch (label) {
      case 'positive':
      case 'positivo':
        return <TrendingUp className="w-5 h-5 text-green-500" />
      case 'negative':
      case 'negativo':
        return <TrendingDown className="w-5 h-5 text-red-500" />
      default:
        return <Minus className="w-5 h-5 text-gray-500" />
    }
  }

  const getSentimentColor = (label?: string) => {
    switch (label) {
      case 'positive':
      case 'positivo':
        return 'text-green-600 bg-green-100 dark:bg-green-900/30'
      case 'negative':
      case 'negativo':
        return 'text-red-600 bg-red-100 dark:bg-red-900/30'
      default:
        return 'text-gray-600 bg-gray-100 dark:bg-gray-900/30'
    }
  }

  if (!isOpen || !mounted) return null

  const modalContent = (
    <div 
      className="fixed inset-0 flex items-center justify-center p-4"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 99999,
        backgroundColor: 'rgba(0, 0, 0, 0.5)'
      }}
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          zIndex: 100000
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
              <Brain className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                Análisis de IA
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {articleData?.data?.title || 'Cargando...'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              <span className="ml-2 text-gray-600 dark:text-gray-400">Cargando artículo...</span>
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <p className="text-red-600 dark:text-red-400">Error al cargar el artículo</p>
            </div>
          ) : !analysis && !isAnalyzing ? (
            <div className="text-center py-12">
              <Brain className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                Sin Análisis Disponible
              </h3>
              <p className="text-gray-500 dark:text-gray-400 mb-6">
                Este artículo aún no ha sido analizado por IA.
              </p>
              <button
                onClick={() => analyzeMutation.mutate()}
                disabled={analyzeMutation.isLoading}
                className="inline-flex items-center px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium rounded-lg transition-colors"
              >
                {analyzeMutation.isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Analizando...
                  </>
                ) : (
                  <>
                    <Brain className="w-5 h-5 mr-2" />
                    Analizar con IA
                  </>
                )}
              </button>
              {analyzeMutation.isError && (
                <p className="text-red-500 text-sm mt-3">
                  Error al analizar el artículo. Inténtalo de nuevo.
                </p>
              )}
            </div>
          ) : isAnalyzing ? (
            <div className="text-center py-12">
              <Loader2 className="w-16 h-16 text-blue-600 mx-auto mb-4 animate-spin" />
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                Analizando con IA
              </h3>
              <p className="text-gray-500 dark:text-gray-400">
                Procesando el artículo con inteligencia artificial...
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Sentiment Analysis */}
              <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                  <TrendingUp className="w-5 h-5 mr-2 text-blue-600" />
                  Análisis de Sentimiento
                </h3>
                <div className="flex items-center space-x-4">
                  {getSentimentIcon(analysis?.sentiment?.label)}
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${getSentimentColor(analysis?.sentiment?.label)}`}>
                    {analysis?.sentiment?.label === 'positive' || analysis?.sentiment?.label === 'positivo' ? 'Positivo' :
                     analysis?.sentiment?.label === 'negative' || analysis?.sentiment?.label === 'negativo' ? 'Negativo' : 'Neutro'}
                  </span>
                  <span className="text-sm text-gray-500 dark:text-gray-400">
                    Confianza: {Math.round((analysis?.sentiment?.confidence || 0) * 100)}%
                  </span>
                </div>
              </div>

              {/* Summary */}
              {analysis?.summary && (
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 flex items-center">
                    <Eye className="w-5 h-5 mr-2 text-green-600" />
                    Resumen Generado por IA
                  </h3>
                  <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                    {analysis.summary}
                  </p>
                </div>
              )}

              {/* Keywords */}
              {analysis?.keywords && analysis.keywords.length > 0 && (
                <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 flex items-center">
                    <Tag className="w-5 h-5 mr-2 text-purple-600" />
                    Palabras Clave
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {analysis.keywords.map((keyword: string, index: number) => (
                      <span
                        key={index}
                        className="px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 rounded-full text-sm"
                      >
                        {keyword}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Additional Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {analysis?.thematic_category && (
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                    <h4 className="font-semibold text-gray-900 dark:text-white mb-2 flex items-center">
                      <Target className="w-4 h-4 mr-2 text-orange-600" />
                      Categoría
                    </h4>
                    <p className="text-gray-600 dark:text-gray-400">{analysis.thematic_category}</p>
                  </div>
                )}

                {analysis?.geographic_scope && (
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                    <h4 className="font-semibold text-gray-900 dark:text-white mb-2 flex items-center">
                      <Globe className="w-4 h-4 mr-2 text-green-600" />
                      Alcance Geográfico
                    </h4>
                    <p className="text-gray-600 dark:text-gray-400 capitalize">{analysis.geographic_scope}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )

  return createPortal(modalContent, document.body)
}
