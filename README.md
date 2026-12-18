# Φ PHYREXIAN LENS — Traductor Compleat (Web + Android APK)

Traductor bidireccional de **idioma Phyrexiano** (*Magic: The Gathering*) con soporte completo para **Español / Inglés ⇄ Phyrexiano**, renderizado auténtico en **escritura vertical tradicional y horizontal** con la ortografía oficial de Wizards of the Coast, **escáner de cámara estilo Google Lens** para imágenes y cartas MTG, diccionario de **365+ palabras** y sintetizador fonético metálico.

## ✨ Características Principales

- **Traductor Bidireccional (ES / EN ⇄ Phyrexiano)**
  - Traduce frases en **Español o Inglés** a Phyrexiano aplicando reglas oficiales de WotC (partículas de modo `xe`, `xə`, `ko`, `ta`, `ba`, `wa`, `ni`, pluralización por alargamiento vocálico como `φe'x → φee'x`, omisión de artículos y adaptación fonológica oficial para nombres propios y préstamos).
  - Decodifica texto en **ortografía Phyrexiana oficial**, aproximaciones latinas o texto de cartas MTG hacia Español e Inglés con **desglose morfológico palabra por palabra**.
  - Renderiza glifos Phyrexianos auténticos con la fuente **Phi Normal 3.1** (SIL OFL) tanto en formato **vertical tradicional** (espina central `^... .`) como **horizontal**.
  - **Exportación a PNG caligráfico** listo para compartir en redes sociales o imprimir.
  - **Sintetizador de voz metálica Phyrexiana** (Web Audio API) simulando consonantes *sliced* y *clanked*.
- **Phyrexian Lens (Escáner de Cámara e Imágenes estilo Google Lens)**
  - Visor de cámara en vivo (trasera/frontal) con láser de escaneo y detección automática de regiones de escritura en el canvas.
  - Escaneo de **imágenes subidas desde galería o PC** con filtro de **Alto Contraste** para cartas foil o inscripciones tenues.
  - **Modo IA Vision (opcional)**: agrega tu propia clave gratuita de **Gemini Vision API** en Ajustes (`⚙`) para reconocimiento visual automático de cartas MTG, tatuajes e inscripciones Phyrexianas con superposición AR flotante.
  - **Modo 100% Offline**: incluye un **Teclado Visual de Glifos Phyrexianos** y un **Buscador de 46 Cartas Oficiales MTG en Phyrexiano** (Elesh Norn, Sheoldred, Urabrask, Vorinclex, Jin-Gitaxias, Ajani, Tamiyo, Phyrexian Scriptures, etc.) con traducciones y desglose completo.
- **Diccionario y Guía Gramatical**
  - Más de **365 entradas** verificadas del léxico Phyrexiano con traducción al **Español e Inglés**, IPA, guía fonética, plurales y categoría gramatical.
  - Tabla interactiva completa del **Alfabeto Phyrexiano** con audio al tocar cada glifo.
- **Multiplataforma: Web / PWA + Android APK**
  - Funciona directamente en cualquier navegador (y se instala como PWA offline).
  - Empaquetado como **Android APK** nativo con Capacitor y permisos de cámara.

## 📱 Descargar APK / Ejecutar Web

### Opción 1: Web App (HTML / PWA)
Puedes abrir la app directamente en GitHub Pages o ejecutar un servidor local:
```bash
npm install
npm run serve
```

### Opción 2: Android APK
Descarga el archivo `phyrexian-lens.apk` desde la sección **Releases** de este repositorio (o desde `releases/phyrexian-lens.apk`) e instálalo en tu dispositivo Android.

Para compilar el APK tú mismo:
```bash
npm install
npx cap sync android
cd android
./gradlew assembleDebug
```
El APK generado estará en `android/app/build/outputs/apk/debug/app-debug.apk`.

## 🧠 Estructura del Proyecto

```text
phyrexian-translator/
├── www/
│   ├── index.html              # Interfaz Web / PWA / Capacitor
│   ├── manifest.json           # Manifiesto PWA
│   ├── sw.js                   # Service Worker offline
│   ├── css/styles.css          # Tema Obsidian Oil + Porcelain + Crimson Ichor
│   ├── js/
│   │   ├── phyrexian-engine.js # Motor lingüístico y traductor bidireccional ES/EN <-> Φ
│   │   ├── lens-scanner.js     # Escáner cámara/imagen estilo Google Lens + Gemini Vision
│   │   ├── audio-synth.js      # Sintetizador fonético metálico Web Audio API
│   │   └── app.js              # Controlador UI, teclado de glifos y exportador PNG
│   ├── data/
│   │   ├── lexicon.json        # 365+ entradas bilingües (ES/EN/Phyrexian/IPA)
│   │   └── corpus.json         # 46 cartas oficiales de MTG en Phyrexiano
│   └── assets/fonts/
│       └── Phi_normal_sf_3.1.* # Fuente oficial WotC orthography (SIL OFL 1.1)
├── scripts/
│   └── build-lexicon.js        # Compilador de léxico CSV/TSV -> JSON bilingüe
├── android/                    # Proyecto Android (Capacitor + Gradle)
└── capacitor.config.json       # Configuración Capacitor
```

## 📜 Créditos y Licencias

- **Fuente `Phi Normal 3.1`**: Licenciada bajo **SIL Open Font License 1.1** (creada por Phie / mantenida por NilsEnevoldsen para Scryfall).
- **Léxico base y corpus**: Basado en [fxbuson/PhyrexianDictionary](https://github.com/fxbuson/PhyrexianDictionary) (**GPL-3.0**) y la investigación lingüística de la comunidad `r/PhyrexianLanguage` y MTG Wiki.
- **Aviso legal**: *Magic: The Gathering* y *Phyrexia* son marcas registradas de Wizards of the Coast LLC. Este es un proyecto fan open-source sin fines de lucro.
