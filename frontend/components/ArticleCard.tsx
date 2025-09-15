'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useViewedArticles } from '@/hooks/useViewedArticles'
import { SimpleModal } from './SimpleModal'
import { 
  ExternalLink, 
  Calendar, 
  User, 
  Tag,
  TrendingUp,
  TrendingDown,
  Minus,
  Eye,
  Share2,
  Bookmark,
  Clock,
  Zap
} from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import { formatRelativeDate, formatFullDate } from '@/lib/timezone'

interface ArticleCardProps {
  article: {
    id: number
    title: string
    content: string
    summary: string
    url: string
    image_url?: string
    author?: string
    published_at?: string
    scraped_at: string
    category?: string
    geographic_scope?: string
    importance_level?: number
    source: {
      name: string
      url: string
    }
    ai_analysis?: {
      sentiment_label?: string
      sentiment_score?: number
      sentiment_confidence?: number
      keywords?: string[]
      summary?: string
      credibility_score?: number
      fake_news_score?: number
      emotions?: Record<string, number>
      political_bias?: string
      social_impact?: string
    }
  }
}

export function ArticleCard({ article }: ArticleCardProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [isBookmarked, setIsBookmarked] = useState(false)
  const [showAnalysis, setShowAnalysis] = useState(false)
  const { markAsViewed, isViewed } = useViewedArticles()
  
  const hasBeenViewed = isViewed(article.id)

  // Marcar como visto cuando el artículo entra en el viewport
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !hasBeenViewed) {
            markAsViewed(article.id)
          }
        })
      },
      { threshold: 0.5 } // Marcar como visto cuando el 50% del artículo es visible
    )

    const cardElement = document.getElementById(`article-${article.id}`)
    if (cardElement) {
      observer.observe(cardElement)
    }

    return () => {
      if (cardElement) {
        observer.unobserve(cardElement)
      }
    }
  }, [article.id, hasBeenViewed, markAsViewed])

  const getSentimentIcon = (label?: string) => {
    switch (label) {
      case 'positive':
        return <TrendingUp className="w-4 h-4 text-green-500" />
      case 'negative':
        return <TrendingDown className="w-4 h-4 text-red-500" />
      default:
        return <Minus className="w-4 h-4 text-gray-500" />
    }
  }

  const getSentimentColor = (label?: string) => {
    switch (label) {
      case 'positive':
        return 'badge-positive'
      case 'negative':
        return 'badge-negative'
      default:
        return 'badge-neutral'
    }
  }

  const getCredibilityColor = (score?: number) => {
    if (!score) return 'text-gray-500'
    if (score >= 0.8) return 'text-green-500'
    if (score >= 0.6) return 'text-yellow-500'
    return 'text-red-500'
  }

  const formatDate = (dateString: string) => {
    return formatRelativeDate(dateString)
  }

  const truncateText = (text: string, maxLength: number) => {
    if (text.length <= maxLength) return text
    return text.substring(0, maxLength) + '...'
  }

  // Detectar si es una noticia nueva (últimas 2 horas) Y no ha sido vista
  const isNewArticle = () => {
    if (hasBeenViewed) return false // No resaltar si ya fue vista
    try {
      const scrapedDate = new Date(article.scraped_at)
      const now = new Date()
      const diffHours = (now.getTime() - scrapedDate.getTime()) / (1000 * 60 * 60)
      return diffHours <= 2 // Considerar "nuevo" si fue scrapeado en las últimas 2 horas
    } catch {
      return false
    }
  }

  // Detectar si es una noticia muy reciente (últimos 30 minutos) Y no ha sido vista
  const isVeryRecent = () => {
    if (hasBeenViewed) return false // No resaltar si ya fue vista
    try {
      const scrapedDate = new Date(article.scraped_at)
      const now = new Date()
      const diffMinutes = (now.getTime() - scrapedDate.getTime()) / (1000 * 60)
      return diffMinutes <= 30 // Considerar "muy reciente" si fue scrapeado en los últimos 30 minutos
    } catch {
      return false
    }
  }

  // Obtener el tiempo transcurrido en formato más preciso
  const getTimeAgo = () => {
    try {
      const scrapedDate = new Date(article.scraped_at)
      const now = new Date()
      const diffMs = now.getTime() - scrapedDate.getTime()
      const diffSeconds = Math.floor(diffMs / 1000)
      const diffMinutes = Math.floor(diffSeconds / 60)
      const diffHours = Math.floor(diffMinutes / 60)
      
      if (diffSeconds < 60) {
        return `${diffSeconds} seg`
      } else if (diffMinutes < 60) {
        return `${diffMinutes} min`
      } else if (diffHours < 24) {
        return `${diffHours} h`
      } else {
        return `${Math.floor(diffHours / 24)} d`
      }
    } catch {
      return 'hace un momento'
    }
  }

  return (
    <>
    <motion.div
      id={`article-${article.id}`}
      whileHover={{ y: -2 }}
      className={`card card-hover overflow-hidden relative ${
        isVeryRecent() 
          ? 'ring-2 ring-green-400 bg-green-50/50 dark:bg-green-900/20' 
          : isNewArticle() 
            ? 'ring-1 ring-blue-400 bg-blue-50/30 dark:bg-blue-900/10' 
            : ''
      }`}
    >
      {/* Badge de noticia nueva */}
      {isNewArticle() && (
        <div className="absolute top-3 left-3 z-10">
          <div className={`flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${
            isVeryRecent() 
              ? 'bg-green-500 text-white animate-pulse' 
              : 'bg-blue-500 text-white'
          }`}>
            {isVeryRecent() ? (
              <>
                <Zap className="w-3 h-3" />
                <span>¡NUEVO! {getTimeAgo()}</span>
              </>
            ) : (
              <>
                <Clock className="w-3 h-3" />
                <span>Reciente {getTimeAgo()}</span>
              </>
            )}
          </div>
        </div>
      )}
      {/* Image */}
      {article.image_url && (
        <div className="relative h-48 overflow-hidden">
          <img
            src={article.image_url}
            alt={article.title}
            className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
            onError={(e) => {
              e.currentTarget.style.display = 'none'
            }}
          />
          <div className="absolute top-2 right-2 flex space-x-1">
            <button
              onClick={() => setIsBookmarked(!isBookmarked)}
              className={`p-2 rounded-full backdrop-blur-sm transition-colors ${
                isBookmarked 
                  ? 'bg-yellow-500 text-white' 
                  : 'bg-white/20 text-white hover:bg-white/30'
              }`}
            >
              <Bookmark className="w-4 h-4" />
            </button>
            <button className="p-2 rounded-full bg-white/20 text-white hover:bg-white/30 backdrop-blur-sm transition-colors">
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className="p-6">
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2 line-clamp-2">
              {article.title}
            </h3>
            <div className="flex items-center space-x-4 text-sm text-gray-500 dark:text-gray-400">
              <div className="flex items-center">
                <Calendar className="w-4 h-4 mr-1" />
                <span>Actualizado {formatDate(article.scraped_at)}</span>
              </div>
              {article.published_at && article.published_at !== article.scraped_at && (
                <div className="flex items-center text-xs text-gray-400">
                  <span>Publicado {formatDate(article.published_at)}</span>
                </div>
              )}
              {article.author && (
                <div className="flex items-center">
                  <User className="w-4 h-4 mr-1" />
                  {article.author}
                </div>
              )}
              {isNewArticle() && (
                <div className={`flex items-center ${
                  isVeryRecent() ? 'text-green-600 dark:text-green-400' : 'text-blue-600 dark:text-blue-400'
                }`}>
                  <Clock className="w-4 h-4 mr-1" />
                  <span className="text-xs font-medium">
                    {isVeryRecent() ? 'Actualizado hace ' : 'Actualizado hace '}
                    {formatDate(article.scraped_at)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Source and Category */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <span className="badge badge-neutral">
              {article.source.name}
            </span>
            {article.category && (
              <span className="badge badge-neutral">
                <Tag className="w-3 h-3 mr-1" />
                {article.category}
              </span>
            )}
          </div>
          {article.importance_level && (
            <div className="flex items-center text-sm text-gray-500">
              <span className="mr-1">Importancia:</span>
              <div className="flex">
                {[...Array(10)].map((_, i) => (
                  <div
                    key={i}
                    className={`w-2 h-2 rounded-full mr-1 ${
                      i < article.importance_level! 
                        ? 'bg-primary-500' 
                        : 'bg-gray-200 dark:bg-gray-700'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* AI Analysis */}
        {article.ai_analysis && (
          <div className="mb-4 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-2">
                {getSentimentIcon(article.ai_analysis.sentiment_label)}
                <span className={`badge ${getSentimentColor(article.ai_analysis.sentiment_label)}`}>
                  {article.ai_analysis.sentiment_label || 'neutral'}
                </span>
                {article.ai_analysis.sentiment_confidence && (
                  <span className="text-xs text-gray-500">
                    ({Math.round(article.ai_analysis.sentiment_confidence * 100)}%)
                  </span>
                )}
              </div>
              {article.ai_analysis.credibility_score && (
                <div className="flex items-center text-xs">
                  <span className="mr-1">Credibilidad:</span>
                  <span className={getCredibilityColor(article.ai_analysis.credibility_score)}>
                    {Math.round(article.ai_analysis.credibility_score * 100)}%
                  </span>
                </div>
              )}
            </div>
            
            {article.ai_analysis.keywords && article.ai_analysis.keywords.length > 0 && (
              <div className="flex flex-wrap gap-1 mb-2">
                {article.ai_analysis.keywords.slice(0, 5).map((keyword, index) => (
                  <span key={index} className="text-xs bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-200 px-2 py-1 rounded">
                    {keyword}
                  </span>
                ))}
              </div>
            )}

            {article.ai_analysis.summary && (
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {truncateText(article.ai_analysis.summary, 150)}
              </p>
            )}
          </div>
        )}

        {/* Content */}
        <div className="mb-4">
          <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
            {isExpanded 
              ? article.content 
              : truncateText(article.content || article.summary || '', 200)
            }
          </p>
          {(article.content || article.summary) && 
           (article.content || article.summary)!.length > 200 && (
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className="text-primary-600 hover:text-primary-700 text-sm font-medium mt-2"
            >
              {isExpanded ? 'Ver menos' : 'Leer más'}
            </button>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
          <div className="flex items-center space-x-4">
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center text-primary-600 hover:text-primary-700 text-sm font-medium"
            >
              <ExternalLink className="w-4 h-4 mr-1" />
              Leer original
            </a>
            <button 
              onClick={() => setShowAnalysis(true)}
              className="flex items-center text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 text-sm"
            >
              <Eye className="w-4 h-4 mr-1" />
              Ver análisis
            </button>
          </div>
          
          {article.geographic_scope && (
            <span className="text-xs text-gray-500 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">
              {article.geographic_scope}
            </span>
          )}
        </div>
      </div>

    </motion.div>

    {/* Modal de análisis - FUERA del motion.div */}
    <SimpleModal
      articleId={article.id}
      isOpen={showAnalysis}
      onClose={() => setShowAnalysis(false)}
    />
  </>
  )
}
