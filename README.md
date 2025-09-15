# News Scraper AI - Sistema Avanzado de Web Scraping de Noticias

Un sistema completo de web scraping de noticias con inteligencia artificial que incluye análisis automático, clasificación de contenido, detección de fake news y visualizaciones en tiempo real.

## 🚀 Características Principales

### 🔍 Scraping Inteligente
- **Múltiples fuentes**: CNN, BBC, El País, Reuters, Associated Press
- **Métodos adaptativos**: RSS, newspaper3k, BeautifulSoup, Selenium
- **Rate limiting inteligente** y rotación de user agents
- **Gestión de errores robusta** con reintentos automáticos

### 🧠 Análisis con IA
- **Clasificación automática** por categorías temáticas y geográficas
- **Análisis de sentimientos** con porcentaje de confianza
- **Detección de fake news** y score de credibilidad
- **Extracción de palabras clave** y resúmenes automáticos
- **Análisis emocional** y detección de sesgo político

### 📊 Dashboard Avanzado
- **Interfaz moderna** con diseño glassmorphism
- **Visualizaciones interactivas** con Chart.js y D3.js
- **Filtros avanzados** por categoría, fuente, sentimiento
- **Actualizaciones en tiempo real** con WebSockets
- **Tema oscuro/claro** intercambiable

### 🖼️ Gestión de Imágenes
- **Descarga automática** de imágenes de artículos
- **Generación de thumbnails** en múltiples tamaños
- **Detección de duplicados** usando hash MD5
- **OCR para extracción de texto** de imágenes
- **Análisis de imágenes con IA**

## 🛠️ Stack Tecnológico

### Backend
- **Python 3.11** con Flask
- **SQLite** con SQLAlchemy ORM
- **Redis** para caching y colas
- **Celery** para tareas asíncronas
- **OpenAI GPT-3.5** para análisis de IA
- **Selenium** para sitios JavaScript
- **Tesseract OCR** para extracción de texto

### Frontend
- **Next.js 14** con React 18
- **TypeScript** para tipado estático
- **Tailwind CSS** para estilos
- **Framer Motion** para animaciones
- **Chart.js** para gráficos
- **Socket.io** para WebSockets

### DevOps
- **Docker** y Docker Compose
- **Nginx** como reverse proxy
- **Prometheus** y Grafana para monitoreo

## 📦 Instalación

### Requisitos Previos
- Docker y Docker Compose
- Node.js 18+ (para desarrollo)
- Python 3.11+ (para desarrollo)

### Instalación Rápida con Docker

1. **Clonar el repositorio**
```bash
git clone https://github.com/tu-usuario/news-scraper-ai.git
cd news-scraper-ai
```

2. **Configurar variables de entorno**
```bash
cp env.example .env
# Editar .env con tu API key de OpenAI
```

3. **Ejecutar con Docker Compose**
```bash
docker-compose up -d
```

4. **Acceder a la aplicación**
- Frontend: http://localhost
- Backend API: http://localhost:5000/api
- Grafana: http://localhost:3000 (admin/admin)

### Instalación para Desarrollo

#### Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate  # En Windows: venv\Scripts\activate
pip install -r requirements.txt

# Configurar variables de entorno
cp ../env.example .env
# Editar .env con tu configuración

# Inicializar base de datos
python -c "from database import init_db; from app import app; init_db(app)"

# Ejecutar servidor
python app.py
```

#### Frontend
```bash
cd frontend
npm install
npm run dev
```

## 🔧 Configuración

### Variables de Entorno

```bash
# OpenAI Configuration
OPENAI_API_KEY=your_openai_api_key_here

# Database Configuration
DATABASE_URL=sqlite:///news_scraper.db
REDIS_URL=redis://localhost:6379

# Flask Configuration
FLASK_ENV=development
SECRET_KEY=your_secret_key_here

# Scraping Configuration
SCRAPING_INTERVAL=300  # 5 minutes
MAX_ARTICLES_PER_SOURCE=50
REQUEST_TIMEOUT=30

# Image Processing
MAX_IMAGE_SIZE=5MB
THUMBNAIL_SIZES=150,300,600
IMAGE_QUALITY=85
```

### Configuración de Fuentes

Las fuentes de noticias se configuran automáticamente en la base de datos. Puedes modificar las fuentes editando el archivo `backend/database.py`.

## 📖 Uso

### Dashboard Principal
1. Accede a http://localhost
2. Explora las noticias en tiempo real
3. Usa los filtros para encontrar contenido específico
4. Monitorea el estado del scraping

### API REST

#### Obtener Artículos
```bash
GET /api/articles?page=1&per_page=20&category=Política&sentiment=positive
```

#### Iniciar Scraping Manual
```bash
POST /api/scraping/start
{
  "sources": ["CNN", "BBC"]
}
```

#### Análisis de Tendencias
```bash
GET /api/analytics/trends?days=7
```

#### Análisis de Sentimientos
```bash
GET /api/analytics/sentiment?days=7
```

### WebSockets

Conecta a `ws://localhost:5000` para recibir actualizaciones en tiempo real:

```javascript
const socket = io('http://localhost:5000');

socket.on('new_article', (data) => {
  console.log('Nuevo artículo:', data);
});

socket.on('scraping_status', (data) => {
  console.log('Estado del scraping:', data);
});
```

## 📊 Monitoreo

### Métricas Disponibles
- Artículos procesados por hora/día
- Precisión de clasificación IA
- Tiempo promedio de procesamiento
- Cobertura por fuente y categoría
- Tasa de éxito del scraping

### Grafana Dashboard
Accede a http://localhost:3000 para ver métricas detalladas:
- Usuario: `admin`
- Contraseña: `admin` (cambiar en producción)

## 🧪 Testing

```bash
# Backend tests
cd backend
python -m pytest tests/

# Frontend tests
cd frontend
npm test

# E2E tests
npm run test:e2e
```

## 🚀 Deployment

### Producción con Docker
```bash
# Construir imagen de producción
docker build -t news-scraper-ai .

# Ejecutar en producción
docker-compose -f docker-compose.prod.yml up -d
```

### Variables de Entorno para Producción
```bash
FLASK_ENV=production
SECRET_KEY=your-very-secure-secret-key
OPENAI_API_KEY=your-openai-api-key
DATABASE_URL=postgresql://user:pass@db:5432/news_scraper
REDIS_URL=redis://redis:6379
```

## 🤝 Contribución

1. Fork el proyecto
2. Crea una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

## 📝 Roadmap

### Fase 1: Core ✅
- [x] Backend básico con scraping
- [x] Base de datos optimizada
- [x] Integración ChatGPT básica
- [x] API REST completa

### Fase 2: Frontend ✅
- [x] Dashboard responsive
- [x] Sistema de filtros
- [x] Visualizaciones básicas
- [x] PWA setup

### Fase 3: IA Avanzada ✅
- [x] Análisis de tendencias
- [x] Detección fake news
- [x] Personalización usuario
- [x] Alertas inteligentes

### Fase 4: Premium Features
- [ ] Análisis visual avanzado
- [ ] Exportaciones y reportes
- [ ] API pública
- [ ] Integraciones sociales

## 📄 Licencia

Este proyecto está bajo la Licencia MIT. Ver el archivo `LICENSE` para más detalles.

## 🙏 Agradecimientos

- OpenAI por la API de GPT
- Los desarrolladores de las librerías utilizadas
- La comunidad de código abierto

## 📞 Soporte

Si tienes preguntas o necesitas ayuda:
- Abre un issue en GitHub
- Contacta al equipo de desarrollo
- Consulta la documentación completa

---

**News Scraper AI** - Transformando la forma en que consumimos noticias con inteligencia artificial.
