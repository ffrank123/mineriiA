#!/usr/bin/env python3
"""
Clasificación automática de fuentes de noticias por ámbito geográfico
Basado en la ubicación real de las fuentes y su cobertura
"""

# Clasificación de fuentes por ámbito geográfico
# Basado en la ubicación real de las fuentes y su cobertura de noticias

SOURCE_CLASSIFICATION = {
    # FUENTES LOCALES - Juliaca, Puno, Perú
    'local': {
        'description': 'Fuentes locales de Juliaca, Puno y alrededores',
        'sources': [
            'Diario Sin Fronteras',  # Juliaca, Puno
            'Diario Correo',         # Cobertura local de Puno
        ],
        'keywords': ['juliaca', 'puno', 'altiplano', 'lago titicaca', 'collao']
    },
    
    # FUENTES REGIONALES - Sur del Perú
    'regional': {
        'description': 'Fuentes regionales del sur del Perú',
        'sources': [
            'América Televisión',    # Cobertura regional
            'ATV',                   # Cobertura regional
            'TV Perú',               # Cobertura regional
        ],
        'keywords': ['arequipa', 'cusco', 'tacna', 'moquegua', 'sur del perú', 'macroregión sur']
    },
    
    # FUENTES NACIONALES - Todo el Perú
    'nacional': {
        'description': 'Fuentes nacionales de todo el Perú',
        'sources': [
            'El Comercio',           # Lima, cobertura nacional
            'La República',          # Lima, cobertura nacional
            'Perú21',                # Lima, cobertura nacional
            'Gestión',               # Lima, cobertura nacional
            'RPP Noticias',          # Lima, cobertura nacional
            'Latina Televisión',     # Lima, cobertura nacional
        ],
        'keywords': ['lima', 'perú', 'nacional', 'gobierno peruano', 'congreso peruano']
    },
    
    # FUENTES INTERNACIONALES - Mundo
    'internacional': {
        'description': 'Fuentes internacionales de todo el mundo',
        'sources': [
            'CNN',                   # Estados Unidos
            'BBC News',              # Reino Unido
            'El País',               # España
            'Reuters',               # Reino Unido
            'Associated Press',      # Estados Unidos
            'The Guardian',          # Reino Unido
            'NPR',                   # Estados Unidos
            'Al Jazeera',            # Qatar
        ],
        'keywords': ['estados unidos', 'eeuu', 'europa', 'españa', 'reino unido', 'internacional', 'mundo']
    }
}

def classify_source(source_name: str) -> str:
    """
    Clasificar una fuente por su nombre
    """
    for scope, data in SOURCE_CLASSIFICATION.items():
        if source_name in data['sources']:
            return scope
    
    # Si no se encuentra en la clasificación, intentar clasificar por nombre
    source_lower = source_name.lower()
    
    # Palabras clave para clasificación automática
    if any(keyword in source_lower for keyword in ['diario', 'correo', 'sin fronteras']):
        return 'local'
    elif any(keyword in source_lower for keyword in ['américa', 'atv', 'tv perú']):
        return 'regional'
    elif any(keyword in source_lower for keyword in ['comercio', 'república', 'perú21', 'gestión', 'rpp', 'latina']):
        return 'nacional'
    elif any(keyword in source_lower for keyword in ['cnn', 'bbc', 'país', 'reuters', 'associated', 'guardian', 'npr', 'jazeera']):
        return 'internacional'
    
    # Default a nacional si no se puede clasificar
    return 'nacional'

def get_sources_by_scope(scope: str) -> list:
    """
    Obtener fuentes por ámbito geográfico
    """
    return SOURCE_CLASSIFICATION.get(scope, {}).get('sources', [])

def get_all_sources() -> dict:
    """
    Obtener todas las fuentes clasificadas
    """
    all_sources = {}
    for scope, data in SOURCE_CLASSIFICATION.items():
        all_sources[scope] = data['sources']
    return all_sources

def get_scope_description(scope: str) -> str:
    """
    Obtener descripción de un ámbito geográfico
    """
    return SOURCE_CLASSIFICATION.get(scope, {}).get('description', '')

if __name__ == "__main__":
    # Test de clasificación
    test_sources = [
        'Diario Sin Fronteras',
        'CNN',
        'El Comercio',
        'América Televisión',
        'BBC News'
    ]
    
    print("🧪 PRUEBA DE CLASIFICACIÓN DE FUENTES:")
    for source in test_sources:
        scope = classify_source(source)
        description = get_scope_description(scope)
        print(f"  - {source}: {scope} ({description})")
