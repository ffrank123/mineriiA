import axios from 'axios'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000, // Aumentar a 60 segundos
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor
api.interceptors.request.use(
  (config) => {
    // Add auth token if available
    const token = localStorage.getItem('auth_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response  // Devolver la respuesta completa, no solo .data
  },
  (error) => {
    if (error.response?.status === 401) {
      // Handle unauthorized access
      localStorage.removeItem('auth_token')
      window.location.href = '/login'
    }
    
    // Handle timeout errors
    if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
      console.error('⏰ Timeout en petición:', error.config?.url)
      // Retry logic could be added here
    }
    
    // Handle network errors
    if (!error.response) {
      console.error('🌐 Error de red:', error.message)
    }
    
    return Promise.reject(error)
  }
)

// API endpoints
export const endpoints = {
  // Health
  health: () => api.get('/health', { timeout: 10000 }),
  
  // Articles
  getArticles: (params?: any) => api.get('/articles', { params, timeout: 30000 }),
  getArticle: (id: number) => api.get(`/articles/${id}`, { timeout: 15000 }),
  
  // Sources
  getSources: () => api.get('/sources', { timeout: 10000 }),
  getClassifiedSources: () => api.get('/sources/classified', { timeout: 10000 }),
  
  // Categories
  getCategories: () => api.get('/categories', { timeout: 10000 }),
  
  // Geographic scopes
  getGeographicScopes: () => api.get('/geographic-scopes', { timeout: 10000 }),
  
  // Scraping
  startScraping: (sources: string[]) => api.post('/scraping/start', { sources }, { timeout: 120000 }), // 2 minutos para scraping
  getScrapingStatus: () => api.get('/scraping/status', { timeout: 10000 }),
  startScheduler: () => api.post('/scheduler/start', {}, { timeout: 10000 }),
  stopScheduler: () => api.post('/scheduler/stop', {}, { timeout: 10000 }),
  updateSourceConfig: (sourceName: string, config: any) => api.post('/scraping/sources/update', { source_name: sourceName, config }, { timeout: 15000 }),
  
  // Analytics
  getTrends: (days?: number) => api.get('/analytics/trends', { params: { days }, timeout: 30000 }),
  getSentimentAnalysis: (days?: number) => api.get('/analytics/sentiment', { params: { days }, timeout: 30000 }),
  
  // Article Analysis
  analyzeArticle: (articleId: number) => api.post(`/articles/${articleId}/analyze`, {}, { timeout: 120000 }), // 2 minutos para análisis
}

export default api
