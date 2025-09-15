'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { 
  Newspaper, 
  TrendingUp, 
  Brain, 
  Settings, 
  BarChart3,
  Globe,
  Zap,
  Shield
} from 'lucide-react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

export default function HomePage() {
  const [stats, setStats] = useState({
    totalArticles: 0,
    sourcesActive: 0,
    lastUpdate: null
  })

  const { data: healthData } = useQuery({
    queryKey: ['health'],
    queryFn: () => api.get('/health'),
    refetchInterval: 30000
  })

  const { data: articlesData } = useQuery({
    queryKey: ['articles', 'stats'],
    queryFn: () => api.get('/articles?per_page=1'),
    refetchInterval: 60000
  })

  const { data: sourcesData } = useQuery({
    queryKey: ['sources', 'stats'],
    queryFn: async () => {
      const response = await api.get('/sources')
      return response.data
    },
    refetchInterval: 60000
  })

  useEffect(() => {
    if (articlesData?.data) {
      setStats(prev => ({
        ...prev,
        totalArticles: articlesData.data.total || 0
      }))
    }
  }, [articlesData])

  useEffect(() => {
    if (sourcesData) {
      const activeSources = sourcesData.filter((source: any) => source.active).length
      setStats(prev => ({
        ...prev,
        sourcesActive: activeSources
      }))
    }
  }, [sourcesData])

  const features = [
    {
      icon: <Newspaper className="w-8 h-8" />,
      title: "Scraping Inteligente",
      description: "Extracción automática de noticias de múltiples fuentes con IA avanzada",
      color: "from-blue-500 to-cyan-500"
    },
    {
      icon: <Brain className="w-8 h-8" />,
      title: "Análisis con IA",
      description: "Clasificación automática, análisis de sentimientos y detección de fake news",
      color: "from-purple-500 to-pink-500"
    },
    {
      icon: <TrendingUp className="w-8 h-8" />,
      title: "Tendencias en Tiempo Real",
      description: "Identificación de patrones emergentes y análisis de correlaciones",
      color: "from-green-500 to-emerald-500"
    },
    {
      icon: <BarChart3 className="w-8 h-8" />,
      title: "Dashboard Avanzado",
      description: "Visualizaciones interactivas y métricas detalladas",
      color: "from-orange-500 to-red-500"
    },
    {
      icon: <Globe className="w-8 h-8" />,
      title: "Múltiples Fuentes",
      description: "CNN, BBC, El País, Reuters y más fuentes confiables",
      color: "from-indigo-500 to-blue-500"
    },
    {
      icon: <Zap className="w-8 h-8" />,
      title: "Tiempo Real",
      description: "Actualizaciones instantáneas con WebSockets",
      color: "from-yellow-500 to-orange-500"
    }
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      {/* Header */}
      <header className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-primary-600/10 to-purple-600/10" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center"
          >
            <h1 className="text-5xl md:text-7xl font-bold text-gradient mb-6">
              News Scraper AI
            </h1>
            <p className="text-xl md:text-2xl text-gray-600 dark:text-gray-300 mb-8 max-w-3xl mx-auto">
              Sistema avanzado de web scraping de noticias con inteligencia artificial
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/dashboard" className="btn-primary text-lg px-8 py-3">
                <Newspaper className="w-5 h-5 mr-2" />
                Ver Dashboard
              </Link>
              <Link href="/analytics" className="btn-secondary text-lg px-8 py-3">
                <BarChart3 className="w-5 h-5 mr-2" />
                Análisis
              </Link>
            </div>
          </motion.div>
        </div>
      </header>

      {/* Stats Section */}
      <section className="py-16 bg-white/50 dark:bg-gray-800/50 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="grid grid-cols-1 md:grid-cols-3 gap-8"
          >
            <div className="text-center">
              <div className="text-4xl font-bold text-primary-600 mb-2">
                {stats.totalArticles.toLocaleString()}
              </div>
              <div className="text-gray-600 dark:text-gray-300">Artículos Procesados</div>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold text-green-600 mb-2">
                {stats.sourcesActive}
              </div>
              <div className="text-gray-600 dark:text-gray-300">Fuentes Activas</div>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold text-purple-600 mb-2">
                <Shield className="w-10 h-10 mx-auto" />
              </div>
              <div className="text-gray-600 dark:text-gray-300">IA Verificada</div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-6">
              Características Avanzadas
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto">
              Tecnología de vanguardia para el análisis inteligente de noticias
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                className="card card-hover p-8 text-center group"
              >
                <div className={`inline-flex p-4 rounded-2xl bg-gradient-to-r ${feature.color} text-white mb-6 group-hover:scale-110 transition-transform duration-300`}>
                  {feature.icon}
                </div>
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
                  {feature.title}
                </h3>
                <p className="text-gray-600 dark:text-gray-300">
                  {feature.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-r from-primary-600 to-purple-600">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="text-4xl md:text-5xl font-bold text-white mb-6">
              ¿Listo para explorar?
            </h2>
            <p className="text-xl text-primary-100 mb-8">
              Accede al dashboard y descubre el poder del análisis inteligente de noticias
            </p>
            <Link 
              href="/dashboard" 
              className="inline-flex items-center bg-white text-primary-600 font-semibold px-8 py-4 rounded-lg hover:bg-gray-100 transition-colors duration-200 text-lg"
            >
              <Newspaper className="w-5 h-5 mr-2" />
              Comenzar Ahora
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h3 className="text-2xl font-bold mb-4">News Scraper AI</h3>
            <p className="text-gray-400 mb-6">
              Sistema avanzado de web scraping de noticias con inteligencia artificial
            </p>
            <div className="flex justify-center space-x-6">
              <Link href="/dashboard" className="text-gray-400 hover:text-white transition-colors">
                Dashboard
              </Link>
              <Link href="/analytics" className="text-gray-400 hover:text-white transition-colors">
                Análisis
              </Link>
              <Link href="/settings" className="text-gray-400 hover:text-white transition-colors">
                Configuración
              </Link>
            </div>
            <div className="mt-8 pt-8 border-t border-gray-800 text-gray-400">
              <p>&copy; 2024 News Scraper AI. Todos los derechos reservados.</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
