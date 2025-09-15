'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  Wifi, 
  WifiOff, 
  Bell, 
  Newspaper, 
  TrendingUp,
  AlertTriangle
} from 'lucide-react'
import { io, Socket } from 'socket.io-client'
import { formatFullDate } from '@/lib/timezone'

interface RealTimeUpdatesProps {
  className?: string
}

interface UpdateNotification {
  id: string
  type: 'new_article' | 'scraping_status' | 'trend_alert' | 'error'
  title: string
  message: string
  timestamp: Date
  data?: any
}

export function RealTimeUpdates({ className = '' }: RealTimeUpdatesProps) {
  const [socket, setSocket] = useState<Socket | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [notifications, setNotifications] = useState<UpdateNotification[]>([])
  const [showNotifications, setShowNotifications] = useState(false)
  const [connectionError, setConnectionError] = useState<string | null>(null)

  useEffect(() => {
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:5000'
    const newSocket = io(wsUrl, {
      transports: ['polling', 'websocket'], // Cambiar orden: polling primero
      timeout: 20000,
      forceNew: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5
    })

    newSocket.on('connect', () => {
      console.log('Conectado al WebSocket')
      setIsConnected(true)
      
      // Suscribirse a actualizaciones
      newSocket.emit('subscribe_to_updates')
    })

    newSocket.on('disconnect', () => {
      console.log('Desconectado del WebSocket')
      setIsConnected(false)
    })

    newSocket.on('connect_error', (error) => {
      console.error('Error de conexión WebSocket:', error)
      setIsConnected(false)
      setConnectionError(error.message || 'Error de conexión')
    })

    newSocket.on('new_article', (data) => {
      console.log('Nuevo artículo recibido:', data)
      addNotification({
        type: 'new_article',
        title: 'Nuevo Artículo',
        message: data.title || 'Se ha agregado un nuevo artículo',
        data
      })
    })

    newSocket.on('scraping_status', (data) => {
      console.log('Estado de scraping actualizado:', data)
      addNotification({
        type: 'scraping_status',
        title: 'Estado de Scraping',
        message: data.message || 'El estado del scraping ha cambiado',
        data
      })
    })

    newSocket.on('subscribed', (data) => {
      console.log('Suscrito a actualizaciones:', data)
    })

    setSocket(newSocket)

    return () => {
      newSocket.close()
    }
  }, [])

  const addNotification = (notification: Omit<UpdateNotification, 'id' | 'timestamp'>) => {
    const newNotification: UpdateNotification = {
      ...notification,
      id: Date.now().toString(),
      timestamp: new Date()
    }

    setNotifications(prev => [newNotification, ...prev.slice(0, 9)]) // Mantener solo 10 notificaciones

    // Auto-remover notificación después de 10 segundos
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== newNotification.id))
    }, 10000)
  }

  const removeNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id))
  }

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'new_article':
        return <Newspaper className="w-4 h-4 text-blue-500" />
      case 'scraping_status':
        return <TrendingUp className="w-4 h-4 text-green-500" />
      case 'trend_alert':
        return <TrendingUp className="w-4 h-4 text-purple-500" />
      case 'error':
        return <AlertTriangle className="w-4 h-4 text-red-500" />
      default:
        return <Bell className="w-4 h-4 text-gray-500" />
    }
  }

  const getNotificationColor = (type: string) => {
    switch (type) {
      case 'new_article':
        return 'border-l-blue-500 bg-blue-50 dark:bg-blue-900/20'
      case 'scraping_status':
        return 'border-l-green-500 bg-green-50 dark:bg-green-900/20'
      case 'trend_alert':
        return 'border-l-purple-500 bg-purple-50 dark:bg-purple-900/20'
      case 'error':
        return 'border-l-red-500 bg-red-50 dark:bg-red-900/20'
      default:
        return 'border-l-gray-500 bg-gray-50 dark:bg-gray-900/20'
    }
  }

  return (
    <div className={`relative ${className}`}>
      {/* Connection Status */}
      <div className="card p-4 mb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            {isConnected ? (
              <Wifi className="w-5 h-5 text-green-500" />
            ) : (
              <WifiOff className="w-5 h-5 text-red-500" />
            )}
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Actualizaciones en Tiempo Real
            </span>
            {connectionError && (
              <span className="text-xs text-red-500 ml-2">
                ({connectionError})
              </span>
            )}
          </div>
          <div className="flex items-center space-x-2">
            <span className={`text-xs px-2 py-1 rounded-full ${
              isConnected 
                ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
            }`}>
              {isConnected ? 'Conectado' : 'Desconectado'}
            </span>
            {!isConnected && (
              <button
                onClick={() => {
                  if (socket) {
                    socket.disconnect()
                    socket.connect()
                  }
                }}
                className="text-xs px-2 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
              >
                Reintentar
              </button>
            )}
            {notifications.length > 0 && (
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-1 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
              >
                <Bell className="w-5 h-5" />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                    {notifications.length}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Notifications Panel */}
      <AnimatePresence>
        {showNotifications && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className="absolute top-full left-0 right-0 z-50 mt-2"
          >
            <div className="card p-4 max-h-96 overflow-y-auto">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-medium text-gray-900 dark:text-white">
                  Notificaciones Recientes
                </h4>
                <button
                  onClick={() => setShowNotifications(false)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  ×
                </button>
              </div>
              
              {notifications.length === 0 ? (
                <div className="text-center py-4 text-gray-500 dark:text-gray-400">
                  <Bell className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No hay notificaciones</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {notifications.map((notification) => (
                    <motion.div
                      key={notification.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className={`p-3 rounded-lg border-l-4 ${getNotificationColor(notification.type)}`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-2 flex-1">
                          {getNotificationIcon(notification.type)}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900 dark:text-white">
                              {notification.title}
                            </p>
                            <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                              {notification.message}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                              {formatFullDate(notification.timestamp.toISOString())}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => removeNotification(notification.id)}
                          className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 ml-2"
                        >
                          ×
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Recent Activity */}
      {notifications.length > 0 && (
        <div className="card p-4">
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
            Actividad Reciente
          </h4>
          <div className="space-y-2">
            {notifications.slice(0, 3).map((notification) => (
              <div key={notification.id} className="flex items-center space-x-2 text-xs">
                {getNotificationIcon(notification.type)}
                <span className="text-gray-600 dark:text-gray-400 truncate">
                  {notification.message}
                </span>
                <span className="text-gray-500 dark:text-gray-500">
                  {formatFullDate(notification.timestamp.toISOString())}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
