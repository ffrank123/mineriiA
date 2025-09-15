'use client'

import React from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

interface ErrorBoundaryState {
  hasError: boolean
  error?: Error
}

interface ErrorBoundaryProps {
  children: React.ReactNode
  fallback?: React.ComponentType<{ error?: Error; resetError: () => void }>
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Error capturado por ErrorBoundary:', error, errorInfo)
  }

  resetError = () => {
    this.setState({ hasError: false, error: undefined })
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        const FallbackComponent = this.props.fallback
        return <FallbackComponent error={this.state.error} resetError={this.resetError} />
      }

      return <DefaultErrorFallback error={this.state.error} resetError={this.resetError} />
    }

    return this.props.children
  }
}

function DefaultErrorFallback({ error, resetError }: { error?: Error; resetError: () => void }) {
  const isTimeoutError = error?.message?.includes('timeout') || error?.message?.includes('ECONNABORTED')
  const isNetworkError = error?.message?.includes('Network Error') || !error?.message

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 text-center">
        <div className="flex justify-center mb-4">
          <AlertTriangle className="w-16 h-16 text-red-500" />
        </div>
        
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
          {isTimeoutError ? '⏰ Tiempo de espera agotado' : 
           isNetworkError ? '🌐 Error de conexión' : 
           '❌ Error inesperado'}
        </h2>
        
        <p className="text-gray-600 dark:text-gray-400 mb-4">
          {isTimeoutError ? 
            'El servidor está tardando más de lo esperado. Esto puede deberse a que el scraping está en proceso.' :
            isNetworkError ?
            'No se puede conectar con el servidor. Verifica que el backend esté funcionando.' :
            'Ha ocurrido un error inesperado. Por favor, intenta nuevamente.'
          }
        </p>
        
        {error && (
          <details className="mb-4 text-left">
            <summary className="cursor-pointer text-sm text-gray-500 dark:text-gray-400">
              Detalles del error
            </summary>
            <pre className="mt-2 p-2 bg-gray-100 dark:bg-gray-700 rounded text-xs text-gray-800 dark:text-gray-200 overflow-auto">
              {error.message}
            </pre>
          </details>
        )}
        
        <div className="flex space-x-3 justify-center">
          <button
            onClick={resetError}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg flex items-center space-x-2 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Reintentar</span>
          </button>
          
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"
          >
            Recargar página
          </button>
        </div>
        
        <div className="mt-4 text-sm text-gray-500 dark:text-gray-400">
          <p>Si el problema persiste:</p>
          <ul className="text-left mt-2 space-y-1">
            <li>• Verifica que el backend esté corriendo en el puerto 5000</li>
            <li>• Revisa la consola del navegador para más detalles</li>
            <li>• Espera unos minutos si el scraping está en proceso</li>
          </ul>
        </div>
      </div>
    </div>
  )
}

export default ErrorBoundary
