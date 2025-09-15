#!/bin/bash

# Script de configuración para News Scraper AI

set -e

echo "🚀 Configurando News Scraper AI..."

# Colores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Función para imprimir mensajes
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Verificar si Docker está instalado
check_docker() {
    if ! command -v docker &> /dev/null; then
        print_error "Docker no está instalado. Por favor instala Docker primero."
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        print_error "Docker Compose no está instalado. Por favor instala Docker Compose primero."
        exit 1
    fi
    
    print_success "Docker y Docker Compose están instalados"
}

# Verificar si Node.js está instalado
check_node() {
    if ! command -v node &> /dev/null; then
        print_warning "Node.js no está instalado. Se requiere para desarrollo del frontend."
        return 1
    fi
    
    NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 18 ]; then
        print_warning "Node.js versión $NODE_VERSION detectada. Se recomienda versión 18 o superior."
        return 1
    fi
    
    print_success "Node.js está instalado (versión $(node --version))"
    return 0
}

# Verificar si Python está instalado
check_python() {
    if ! command -v python3 &> /dev/null; then
        print_warning "Python 3 no está instalado. Se requiere para desarrollo del backend."
        return 1
    fi
    
    PYTHON_VERSION=$(python3 --version | cut -d' ' -f2 | cut -d'.' -f1,2)
    print_success "Python está instalado (versión $PYTHON_VERSION)"
    return 0
}

# Crear archivo .env si no existe
setup_env() {
    if [ ! -f .env ]; then
        print_status "Creando archivo .env..."
        cp env.example .env
        print_success "Archivo .env creado. Por favor edita las variables de entorno."
        print_warning "IMPORTANTE: Configura tu OPENAI_API_KEY en el archivo .env"
    else
        print_success "Archivo .env ya existe"
    fi
}

# Crear directorios necesarios
create_directories() {
    print_status "Creando directorios necesarios..."
    
    mkdir -p data
    mkdir -p logs
    mkdir -p images/originals
    mkdir -p images/thumbnails
    mkdir -p docker/ssl
    
    print_success "Directorios creados"
}

# Instalar dependencias del frontend
setup_frontend() {
    if check_node; then
        print_status "Instalando dependencias del frontend..."
        cd frontend
        npm install
        cd ..
        print_success "Dependencias del frontend instaladas"
    else
        print_warning "Saltando instalación del frontend (Node.js no disponible)"
    fi
}

# Instalar dependencias del backend
setup_backend() {
    if check_python; then
        print_status "Configurando entorno virtual del backend..."
        cd backend
        
        if [ ! -d "venv" ]; then
            python3 -m venv venv
            print_success "Entorno virtual creado"
        fi
        
        source venv/bin/activate
        pip install -r requirements.txt
        deactivate
        
        cd ..
        print_success "Dependencias del backend instaladas"
    else
        print_warning "Saltando instalación del backend (Python no disponible)"
    fi
}

# Construir imágenes de Docker
build_docker() {
    print_status "Construyendo imágenes de Docker..."
    docker-compose build
    print_success "Imágenes de Docker construidas"
}

# Inicializar base de datos
init_database() {
    print_status "Inicializando base de datos..."
    
    # Crear contenedor temporal para inicializar la BD
    docker-compose run --rm backend python -c "
from database import init_db
from app import app
with app.app_context():
    init_db(app)
    print('Base de datos inicializada correctamente')
"
    
    print_success "Base de datos inicializada"
}

# Mostrar información de configuración
show_info() {
    echo ""
    echo "🎉 ¡Configuración completada!"
    echo ""
    echo "📋 Próximos pasos:"
    echo "1. Edita el archivo .env y configura tu OPENAI_API_KEY"
    echo "2. Ejecuta 'docker-compose up -d' para iniciar la aplicación"
    echo "3. Accede a http://localhost para ver el dashboard"
    echo ""
    echo "🔧 Comandos útiles:"
    echo "  docker-compose up -d          # Iniciar aplicación"
    echo "  docker-compose down           # Detener aplicación"
    echo "  docker-compose logs -f        # Ver logs"
    echo "  docker-compose exec backend python app.py  # Ejecutar backend manualmente"
    echo ""
    echo "📚 Documentación:"
    echo "  README.md                     # Documentación completa"
    echo "  http://localhost:5000/api/health  # Health check del API"
    echo ""
}

# Función principal
main() {
    echo "🔧 Iniciando configuración de News Scraper AI..."
    echo ""
    
    check_docker
    setup_env
    create_directories
    setup_frontend
    setup_backend
    build_docker
    init_database
    show_info
}

# Ejecutar función principal
main "$@"
