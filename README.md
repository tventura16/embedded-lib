# Sintesis Pasarela Universal

[![npm version](https://badge.fury.io/js/sintesis-pasarela-universal.svg)](https://badge.fury.io/js/sintesis-pasarela-universal)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

SDK Universal para Sintesis Pasarela de Pagos - Compatible con Web, Mobile y Desktop.

## 🚀 Características

- ✅ **Universal**: Compatible con Web, Node.js, React Native, Deno
- ✅ **UMD**: Soporte para AMD, CommonJS y browser globals
- ✅ **TypeScript**: Definiciones de tipos incluidas
- ✅ **Auto-detección de entorno**: Detecta automáticamente el entorno de ejecución
- ✅ **Logging integrado**: Sistema de logging universal con soporte de debug
- ✅ **Manejo de errores robusto**: Retry automático y manejo de errores
- ✅ **Múltiples modos**: WebView, iFrame, API-only

## 📦 Instalación

### NPM
```bash
npm install sintesis-pasarela-universal
```

### Yarn
```bash
yarn add sintesis-pasarela-universal
```

### CDN (Browser)
```html
<script src="https://unpkg.com/sintesis-pasarela-universal@latest/embedded-intragation.js"></script>
```

## 🔧 Uso

### Node.js / CommonJS

```javascript
const SintesisPasarela = require('sintesis-pasarela-universal');

const pasarela = SintesisPasarela.create({
  apiKey: 'tu-api-key-aqui',
  debug: true,
  onSuccess: (data) => {
    console.log('Pago exitoso:', data);
  },
  onError: (error) => {
    console.error('Error en pago:', error);
  }
});

// Inicializar
await pasarela.init();
```

### ES6 Modules

```javascript
import SintesisPasarela from 'sintesis-pasarela-universal';

const pasarela = SintesisPasarela.create({
  apiKey: 'tu-api-key-aqui',
  mode: 'iframe',
  debug: false
});
```

### Browser / HTML

#### Usando CDN
```html
<!DOCTYPE html>
<html>
<head>
  <script src="https://unpkg.com/sintesis-pasarela-universal@latest/embedded-intragation.js"></script>
</head>
<body>
  <div id="pasarela-container"></div>
  
  <script>
    const pasarela = SintesisPasarela.create({
      apiKey: 'tu-api-key-aqui',
      debug: true
    });
    
    pasarela.render('#pasarela-container');
  </script>
</body>
</html>
```

#### Auto-inicialización
```html
<div 
  data-sintesis-pasarela
  data-api-key="tu-api-key-aqui"
  data-mode="auto"
  data-width="100%"
  data-height="600px"
  data-debug>
</div>
```

### React Native

```javascript
import SintesisPasarela from 'sintesis-pasarela-universal';

import { WebView } from 'react-native-webview';

const pasarela = SintesisPasarela.create({
  apiKey: 'tu-api-key-aqui',
  mode: 'webview'
});

// render() inicializa si hace falta y devuelve { type: 'webview', url, ... }
const { url } = await pasarela.render();

// Mostrar la pasarela dentro de la app
<WebView source={{ uri: url }} />
```

## ⚙️ Configuración

### Opciones de configuración

```javascript
const config = {
  apiKey: 'string',              // Requerido: Tu API key de Sintesis
  baseUrl: 'string',             // Opcional: URL base de la API (default: QA)
  autoInit: boolean,             // Opcional: Auto-inicialización (default: true en web)
  debug: boolean,                // Opcional: Habilitar logging (default: false)
  timeout: number,               // Opcional: Timeout en ms (default: 30000)
  mode: 'string',                // Opcional: 'auto', 'webview', 'iframe', 'api-only'
  
  // Información del cliente (opcional)
  customerInfo: {
    email: 'string',             // Opcional: Email del cliente
    firstName: 'string',         // Opcional: Nombre del cliente
    lastName: 'string',          // Opcional: Apellido del cliente
    identityNumber: 'string'     // Opcional: Número de identidad
  },
  
  // Callbacks
  onSuccess: function,           // Enlace generado (una vez); no confirma ningún pago
  onError: function,             // Callback de error
  onLoad: function,              // Callback de carga
  onTokenExpired: function       // Callback de token expirado
};
```

### Configurar información del cliente

```javascript
// Durante la inicialización
const pasarela = SintesisPasarela.create({
  apiKey: 'tu-api-key',
  customerInfo: {
    email: 'bolivia@sintesis.com.bo',
    firstName: 'Alejandro',
    lastName: 'Montero',
    identityNumber: '8569751'
  }
});

// O dinámicamente después de la inicialización
await pasarela.setCustomerInfo({
  email: 'nuevo@email.com',
  firstName: 'Nuevo',
  lastName: 'Cliente',
  identityNumber: '1234567'
});

// Obtener información actual del cliente
const customerInfo = pasarela.getCustomerInfo();
console.log(customerInfo);
```

### Modos de operación

- **`auto`**: Detecta automáticamente el mejor modo según el entorno
- **`webview`**: Usa WebView para la integración
- **`iframe`**: Usa iFrame embebido
- **`api-only`**: Solo API, sin UI embebida

## 🌍 Compatibilidad de entornos

| Entorno | Soporte | Notas |
|---------|---------|-------|
| **Browser** | ✅ | Soporte completo con auto-detección |
| **Node.js** | ✅ | Node 18+ usa `fetch` nativo; en versiones anteriores instala `node-fetch` |
| **React Native** | ✅ | Usa fetch nativo |
| **Deno** | ✅ | Soporte nativo |
| **Web Workers** | ✅ | Detectado automáticamente |

## 🔧 API Reference

### Métodos principales

#### `SintesisPasarela.create(config)`
Crea una nueva instancia de la pasarela.

#### `pasarela.init()`
Inicializa la pasarela y obtiene el token de acceso.

#### `pasarela.render(container, options)`
Renderiza la pasarela según el modo. Si el SDK no está inicializado, lo inicializa primero.

- `container`: un elemento HTML, un ID (`'mi-div'`) o un selector CSS (`'#mi-div'`). Solo se usa en modo `iframe`.
- Devuelve según el modo:
  - `iframe` → `{ type: 'iframe', element, url }`
  - `webview` → `{ type: 'webview', url, config, environment }`
  - `api-only` → `{ type: 'api', accessToken, embedUrl, config, environment, timestamp }`

#### `pasarela.refresh()`
Descarta el token y el enlace actuales y vuelve a inicializar.

#### `pasarela.destroy()`
Destruye la instancia y limpia recursos.

#### `pasarela.setCustomerInfo(customerInfo)`
Configura la información del cliente y regenera el enlace embebido si es necesario.

#### `pasarela.getCustomerInfo()`
Obtiene la información actual del cliente configurada.

### Métodos de utilidad

- `pasarela.getStatus()`: Obtiene un objeto con el estado actual (`isInitialized`, `isLoading`, `mode`, `version`, ...)
- `pasarela.getEmbedUrl()`: Obtiene la URL embebida (lanza un error si no está inicializado)
- `pasarela.getAccessToken()`: Obtiene el token de acceso (lanza un error si no está inicializado)

## 🛠️ Desarrollo

### Requisitos de desarrollo

```bash
# Solo para Node.js < 18
npm install node-fetch

# Tests (requieren Node 18+)
npm test
```

### Testing

La librería incluye detección automática de entorno y logging para facilitar el debugging.

```javascript
const pasarela = SintesisPasarela.create({
  apiKey: 'test-key',
  debug: true  // Habilita logging detallado
});
```

## 🤝 Contribuir

1. Fork el repositorio
2. Crea una branch para tu feature (`git checkout -b feature/nueva-caracteristica`)
3. Commit tus cambios (`git commit -am 'Añadir nueva característica'`)
4. Push a la branch (`git push origin feature/nueva-caracteristica`)
5. Crear un Pull Request

## 📄 Licencia

Este proyecto está bajo la Licencia MIT - ver el archivo [LICENSE](LICENSE) para más detalles.

## 🆘 Soporte

- **Email**: soporte@sintesis.com.bo
- **Documentación**: [https://docs.sintesis.com.bo](https://docs.sintesis.com.bo)
- **Issues**: [GitHub Issues](https://github.com/sintesis/embedded-lib/issues)

## 📋 Changelog

### v2.1.1
- 🐛 `onSuccess` se dispara solo en la primera inicialización, no en cada renovación del token ni en `refresh()`
- 🐛 Una renovación fallida dispara `onError` una sola vez (`Error refrescando token`)
- 🐛 Si la renovación falla por red, timeout, 408, 429 o 5xx, se reintenta hasta 5 veces (30 s a 8 min)
- 🐛 La auto-inicialización ya no deja promesas rechazadas sin capturar

### v2.1.0
- 🐛 `render()` llamado justo después de `create()` ya no crea el iframe con `src = null`: las llamadas concurrentes a `init()` esperan la misma inicialización
- 🐛 Se envía el header `Content-Type: application/json` (antes se perdía al combinar headers)
- 🐛 `render()` acepta selectores CSS (`'#mi-div'`) además de IDs
- 🐛 `onError` se dispara una sola vez cuando falla la auto-inicialización
- 📝 Tipos TypeScript sincronizados con la implementación (`getStatus`, `render`, `ErrorData`, `refresh`, `utils`)
- 📝 Eliminado `processPayment()` de la documentación y los ejemplos: nunca fue implementado
- 🔧 La versión del código se sincroniza automáticamente con `npm version`
- 🐛 La renovación del token espera al menos 30 s y no queda activa si `init()` falla
- 🔒 `debug` ya no registra tokens, URL embebida ni datos del cliente
- 🐛 Un valor `undefined` en la configuración ya no pisa los defaults
- 🐛 `destroy()` cancela la inicialización en curso
- 🐛 Los `render()` simultáneos sobre un contenedor se ejecutan en serie
- 🐛 Se usa el `fetch` nativo y se aplica el timeout en todos los entornos
- 🐛 Solo se reintentan fallos de red, timeouts, 408, 429 y 5xx, con backoff exponencial y jitter
- 🐛 `setCustomerInfo()` espera la inicialización en curso y actualiza el iframe renderizado
- 🧪 Tests con `node:test` (`npm test`)

### v2.0.0
- ✅ Soporte universal para múltiples entornos
- ✅ Implementación UMD completa
- ✅ Auto-detección de entorno
- ✅ Logging universal mejorado
- ✅ Soporte TypeScript

---

Desarrollado con ❤️ por [Sintesis](https://sintesis.com.bo)