"""
Sistema de Gestión de Imágenes Avanzado
Descarga, procesamiento y análisis de imágenes de noticias
"""

import os
import io
import hashlib
import logging
import requests
from datetime import datetime
from typing import Optional, Dict, List, Tuple
from urllib.parse import urlparse, urljoin
from PIL import Image, ImageOps
import pytesseract
import magic
from io import BytesIO

from database import db
from models import Article, Image as ImageModel

logger = logging.getLogger(__name__)

class ImageManager:
    """Gestor de imágenes para noticias"""
    
    def __init__(self):
        # Configuración de directorios
        self.base_dir = os.getenv('IMAGES_DIR', 'images')
        self.thumbnails_dir = os.path.join(self.base_dir, 'thumbnails')
        self.originals_dir = os.path.join(self.base_dir, 'originals')
        
        # Crear directorios si no existen
        os.makedirs(self.originals_dir, exist_ok=True)
        os.makedirs(self.thumbnails_dir, exist_ok=True)
        
        # Configuración de imágenes
        self.max_image_size = self._parse_size(os.getenv('MAX_IMAGE_SIZE', '5MB'))
        self.thumbnail_sizes = [150, 300, 600]
        self.image_quality = int(os.getenv('IMAGE_QUALITY', 85))
        self.allowed_formats = ['JPEG', 'PNG', 'GIF', 'WEBP']
        
        # Configurar Tesseract para OCR
        try:
            pytesseract.get_tesseract_version()
        except Exception as e:
            logger.warning(f"Tesseract no encontrado: {e}")
    
    def _parse_size(self, size_str: str) -> int:
        """Convertir string de tamaño a bytes"""
        size_str = size_str.upper()
        if size_str.endswith('KB'):
            return int(size_str[:-2]) * 1024
        elif size_str.endswith('MB'):
            return int(size_str[:-2]) * 1024 * 1024
        elif size_str.endswith('GB'):
            return int(size_str[:-2]) * 1024 * 1024 * 1024
        else:
            return int(size_str)
    
    def download_and_process_image(self, image_url: str, article_id: int) -> Optional[ImageModel]:
        """Descargar y procesar imagen de un artículo"""
        try:
            logger.info(f"Procesando imagen: {image_url}")
            
            # Verificar si ya existe
            existing_image = ImageModel.query.filter_by(original_url=image_url).first()
            if existing_image:
                logger.info(f"Imagen ya existe: {image_url}")
                return existing_image
            
            # Descargar imagen
            image_data = self._download_image(image_url)
            if not image_data:
                return None
            
            # Calcular hash MD5
            image_hash = hashlib.md5(image_data).hexdigest()
            
            # Verificar duplicados por hash
            duplicate = ImageModel.query.filter_by(hash_md5=image_hash).first()
            if duplicate:
                logger.info(f"Imagen duplicada encontrada por hash: {image_hash}")
                return duplicate
            
            # Procesar imagen
            processed_image = self._process_image(image_data, image_url, article_id, image_hash)
            
            if processed_image:
                logger.info(f"Imagen procesada exitosamente: {processed_image.filename}")
                return processed_image
            
        except Exception as e:
            logger.error(f"Error procesando imagen {image_url}: {str(e)}")
            return None
    
    def _download_image(self, image_url: str) -> Optional[bytes]:
        """Descargar imagen desde URL"""
        try:
            # Validar URL
            parsed_url = urlparse(image_url)
            if not parsed_url.scheme or not parsed_url.netloc:
                logger.warning(f"URL inválida: {image_url}")
                return None
            
            # Headers para evitar bloqueos
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
                'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
                'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
                'Accept-Encoding': 'gzip, deflate, br',
                'Connection': 'keep-alive',
                'Upgrade-Insecure-Requests': '1'
            }
            
            # Descargar con timeout
            response = requests.get(
                image_url, 
                headers=headers, 
                timeout=30,
                stream=True
            )
            response.raise_for_status()
            
            # Verificar tipo de contenido
            content_type = response.headers.get('content-type', '').lower()
            if not any(fmt.lower() in content_type for fmt in self.allowed_formats):
                logger.warning(f"Tipo de contenido no permitido: {content_type}")
                return None
            
            # Verificar tamaño
            content_length = response.headers.get('content-length')
            if content_length and int(content_length) > self.max_image_size:
                logger.warning(f"Imagen demasiado grande: {content_length} bytes")
                return None
            
            # Leer datos
            image_data = b''
            for chunk in response.iter_content(chunk_size=8192):
                if len(image_data) + len(chunk) > self.max_image_size:
                    logger.warning("Imagen excede tamaño máximo durante descarga")
                    return None
                image_data += chunk
            
            return image_data
            
        except requests.exceptions.RequestException as e:
            logger.error(f"Error descargando imagen {image_url}: {str(e)}")
            return None
        except Exception as e:
            logger.error(f"Error inesperado descargando imagen {image_url}: {str(e)}")
            return None
    
    def _process_image(self, image_data: bytes, image_url: str, article_id: int, image_hash: str) -> Optional[ImageModel]:
        """Procesar imagen descargada"""
        try:
            # Abrir imagen con PIL
            image = Image.open(BytesIO(image_data))
            
            # Convertir a RGB si es necesario
            if image.mode in ('RGBA', 'LA', 'P'):
                # Crear fondo blanco para transparencias
                background = Image.new('RGB', image.size, (255, 255, 255))
                if image.mode == 'P':
                    image = image.convert('RGBA')
                background.paste(image, mask=image.split()[-1] if image.mode == 'RGBA' else None)
                image = background
            elif image.mode != 'RGB':
                image = image.convert('RGB')
            
            # Obtener metadatos
            width, height = image.size
            format_name = image.format or 'JPEG'
            
            # Generar nombre de archivo
            file_extension = format_name.lower()
            filename = f"{image_hash}.{file_extension}"
            local_path = os.path.join(self.originals_dir, filename)
            
            # Guardar imagen original
            image.save(local_path, format=format_name, quality=self.image_quality, optimize=True)
            
            # Generar thumbnails
            thumbnails = self._generate_thumbnails(image, image_hash, file_extension)
            
            # Análisis de imagen
            description = self._analyze_image_with_ai(image)
            ocr_text = self._extract_text_from_image(image)
            tags = self._generate_image_tags(image)
            
            # Crear registro en base de datos
            image_record = ImageModel(
                article_id=article_id,
                original_url=image_url,
                local_path=local_path,
                filename=filename,
                file_size=len(image_data),
                width=width,
                height=height,
                format=format_name,
                hash_md5=image_hash,
                thumbnail_150=thumbnails.get(150),
                thumbnail_300=thumbnails.get(300),
                thumbnail_600=thumbnails.get(600),
                description=description,
                ocr_text=ocr_text,
                tags=tags,
                processed_at=datetime.utcnow()
            )
            
            db.session.add(image_record)
            db.session.commit()
            
            return image_record
            
        except Exception as e:
            logger.error(f"Error procesando imagen: {str(e)}")
            return None
    
    def _generate_thumbnails(self, image: Image.Image, image_hash: str, file_extension: str) -> Dict[int, str]:
        """Generar thumbnails en diferentes tamaños"""
        thumbnails = {}
        
        try:
            for size in self.thumbnail_sizes:
                # Crear thumbnail manteniendo aspect ratio
                thumbnail = ImageOps.fit(image, (size, size), Image.Resampling.LANCZOS)
                
                # Generar nombre de archivo
                thumbnail_filename = f"{image_hash}_{size}.{file_extension}"
                thumbnail_path = os.path.join(self.thumbnails_dir, thumbnail_filename)
                
                # Guardar thumbnail
                thumbnail.save(thumbnail_path, format='JPEG', quality=self.image_quality, optimize=True)
                
                thumbnails[size] = thumbnail_path
                
        except Exception as e:
            logger.error(f"Error generando thumbnails: {str(e)}")
        
        return thumbnails
    
    def _analyze_image_with_ai(self, image: Image.Image) -> Optional[str]:
        """Analizar imagen con IA para generar descripción"""
        try:
            # Por ahora, implementación básica
            # En una implementación completa, se usaría una API de visión por computadora
            
            # Análisis básico de la imagen
            width, height = image.size
            aspect_ratio = width / height
            
            # Clasificación básica por aspecto
            if aspect_ratio > 1.5:
                shape_desc = "imagen panorámica"
            elif aspect_ratio < 0.7:
                shape_desc = "imagen vertical"
            else:
                shape_desc = "imagen cuadrada"
            
            # Análisis de colores dominantes
            colors = image.getcolors(maxcolors=256*256*256)
            if colors:
                dominant_color = max(colors, key=lambda x: x[0])
                color_desc = f"color dominante en RGB{dominant_color[1]}"
            else:
                color_desc = "colores variados"
            
            description = f"Imagen de noticias: {shape_desc} con {color_desc}, dimensiones {width}x{height} píxeles"
            
            return description
            
        except Exception as e:
            logger.error(f"Error analizando imagen con IA: {str(e)}")
            return None
    
    def _extract_text_from_image(self, image: Image.Image) -> Optional[str]:
        """Extraer texto de imagen usando OCR"""
        try:
            # Verificar si Tesseract está disponible
            pytesseract.get_tesseract_version()
            
            # Configurar Tesseract para español
            custom_config = r'--oem 3 --psm 6 -l spa'
            
            # Extraer texto
            text = pytesseract.image_to_string(image, config=custom_config)
            
            # Limpiar texto
            text = text.strip()
            if len(text) > 10:  # Solo retornar si hay texto significativo
                return text
            
        except Exception as e:
            logger.debug(f"OCR no disponible o sin texto: {str(e)}")
        
        return None
    
    def _generate_image_tags(self, image: Image.Image) -> List[str]:
        """Generar tags automáticos para la imagen"""
        tags = []
        
        try:
            # Análisis básico para generar tags
            width, height = image.size
            
            # Tags por tamaño
            if width > 1920 or height > 1080:
                tags.append("alta-resolucion")
            elif width < 640 or height < 480:
                tags.append("baja-resolucion")
            else:
                tags.append("resolucion-media")
            
            # Tags por aspecto
            aspect_ratio = width / height
            if aspect_ratio > 1.5:
                tags.append("panoramica")
            elif aspect_ratio < 0.7:
                tags.append("vertical")
            else:
                tags.append("cuadrada")
            
            # Análisis de colores
            colors = image.getcolors(maxcolors=256*256*256)
            if colors:
                # Verificar si es principalmente blanco y negro
                bw_colors = [c for c in colors if self._is_grayscale(c[1])]
                if len(bw_colors) / len(colors) > 0.8:
                    tags.append("blanco-y-negro")
                else:
                    tags.append("color")
            
            # Tags por formato
            if image.format:
                tags.append(f"formato-{image.format.lower()}")
            
        except Exception as e:
            logger.error(f"Error generando tags: {str(e)}")
        
        return tags
    
    def _is_grayscale(self, rgb_color: Tuple[int, int, int]) -> bool:
        """Verificar si un color RGB es escala de grises"""
        r, g, b = rgb_color
        return abs(r - g) < 10 and abs(g - b) < 10 and abs(r - b) < 10
    
    def get_image_by_id(self, image_id: int) -> Optional[ImageModel]:
        """Obtener imagen por ID"""
        try:
            return ImageModel.query.get(image_id)
        except Exception as e:
            logger.error(f"Error obteniendo imagen {image_id}: {str(e)}")
            return None
    
    def get_images_by_article(self, article_id: int) -> List[ImageModel]:
        """Obtener todas las imágenes de un artículo"""
        try:
            return ImageModel.query.filter_by(article_id=article_id).all()
        except Exception as e:
            logger.error(f"Error obteniendo imágenes del artículo {article_id}: {str(e)}")
            return []
    
    def delete_image(self, image_id: int) -> bool:
        """Eliminar imagen y archivos asociados"""
        try:
            image = ImageModel.query.get(image_id)
            if not image:
                return False
            
            # Eliminar archivos del sistema
            files_to_delete = [
                image.local_path,
                image.thumbnail_150,
                image.thumbnail_300,
                image.thumbnail_600
            ]
            
            for file_path in files_to_delete:
                if file_path and os.path.exists(file_path):
                    try:
                        os.remove(file_path)
                    except Exception as e:
                        logger.warning(f"Error eliminando archivo {file_path}: {str(e)}")
            
            # Eliminar registro de base de datos
            db.session.delete(image)
            db.session.commit()
            
            logger.info(f"Imagen {image_id} eliminada exitosamente")
            return True
            
        except Exception as e:
            logger.error(f"Error eliminando imagen {image_id}: {str(e)}")
            db.session.rollback()
            return False
    
    def get_image_stats(self) -> Dict:
        """Obtener estadísticas de imágenes"""
        try:
            total_images = ImageModel.query.count()
            
            # Imágenes por formato
            formats = db.session.query(
                ImageModel.format,
                db.func.count(ImageModel.id).label('count')
            ).group_by(ImageModel.format).all()
            
            # Tamaño total de archivos
            total_size = db.session.query(
                db.func.sum(ImageModel.file_size)
            ).scalar() or 0
            
            # Imágenes con OCR
            images_with_ocr = ImageModel.query.filter(
                ImageModel.ocr_text.isnot(None),
                ImageModel.ocr_text != ''
            ).count()
            
            return {
                'total_images': total_images,
                'total_size_bytes': total_size,
                'total_size_mb': round(total_size / (1024 * 1024), 2),
                'images_with_ocr': images_with_ocr,
                'ocr_percentage': round((images_with_ocr / total_images * 100), 2) if total_images > 0 else 0,
                'formats': {fmt: count for fmt, count in formats},
                'last_update': datetime.utcnow().isoformat()
            }
            
        except Exception as e:
            logger.error(f"Error obteniendo estadísticas de imágenes: {str(e)}")
            return {'error': str(e)}
    
    def cleanup_orphaned_images(self) -> int:
        """Limpiar imágenes huérfanas (sin artículo asociado)"""
        try:
            # Encontrar imágenes huérfanas
            orphaned_images = db.session.query(ImageModel).outerjoin(
                Article, ImageModel.article_id == Article.id
            ).filter(Article.id.is_(None)).all()
            
            deleted_count = 0
            for image in orphaned_images:
                if self.delete_image(image.id):
                    deleted_count += 1
            
            logger.info(f"Eliminadas {deleted_count} imágenes huérfanas")
            return deleted_count
            
        except Exception as e:
            logger.error(f"Error limpiando imágenes huérfanas: {str(e)}")
            return 0
    
    def optimize_storage(self) -> Dict:
        """Optimizar almacenamiento de imágenes"""
        try:
            results = {
                'duplicates_removed': 0,
                'space_saved_bytes': 0,
                'images_optimized': 0
            }
            
            # Encontrar duplicados por hash
            duplicates = db.session.query(
                ImageModel.hash_md5,
                db.func.count(ImageModel.id).label('count')
            ).group_by(ImageModel.hash_md5).having(
                db.func.count(ImageModel.id) > 1
            ).all()
            
            for hash_md5, count in duplicates:
                # Mantener la primera imagen, eliminar las demás
                images = ImageModel.query.filter_by(hash_md5=hash_md5).all()
                for image in images[1:]:  # Saltar la primera
                    file_size = image.file_size or 0
                    if self.delete_image(image.id):
                        results['duplicates_removed'] += 1
                        results['space_saved_bytes'] += file_size
            
            # Optimizar imágenes existentes (recomprimir)
            images = ImageModel.query.limit(100).all()  # Procesar en lotes
            for image in images:
                if image.local_path and os.path.exists(image.local_path):
                    try:
                        # Reabrir y reoptimizar
                        with Image.open(image.local_path) as img:
                            img.save(image.local_path, quality=self.image_quality, optimize=True)
                        results['images_optimized'] += 1
                    except Exception as e:
                        logger.warning(f"Error optimizando imagen {image.id}: {str(e)}")
            
            results['space_saved_mb'] = round(results['space_saved_bytes'] / (1024 * 1024), 2)
            return results
            
        except Exception as e:
            logger.error(f"Error optimizando almacenamiento: {str(e)}")
            return {'error': str(e)}
