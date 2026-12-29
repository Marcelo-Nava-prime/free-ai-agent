# Betas

Agente de IA web con modos **Chat**, **Cowork** y **Computer**, búsqueda web, lectura de páginas, calculadora y comandos de voz con Whisper.

URL pública: https://betas-ai.msh-es.workers.dev

## Modelos por modo

| Modo | Modelo principal | Uso |
| --- | --- | --- |
| Chat | `deepseek/deepseek-v4.1-flash-1214` | Preguntas básicas |
| Cowork | `nvidia/nemotron-3.5-super-vl:free` | Trabajo medio: código, textos, informes |
| Computer | `nvidia/nemotron-3-ultra-550b-a55b:free` | Tareas complejas con herramientas |
| Live | igual que Chat | Conversación por voz |

Si un modelo falla, se prueba un modelo gratis de respaldo. Se pueden cambiar con `OPENROUTER_MODEL_CHAT`, `OPENROUTER_MODEL_COWORK`, `OPENROUTER_MODEL_COMPUTER` y `OPENROUTER_MODEL_LIVE`.

## Voz

- En la web, el botón del micrófono graba audio y lo envía a `/api/transcribe`, que usa Whisper (`@cf/openai/whisper-large-v3-turbo`) en Cloudflare Workers AI. Si el binding `AI` no está disponible, usa Whisper en OpenRouter con `OPENROUTER_API_KEY`. El texto se envía como mensaje.
- Betas puede responder con voz: `/api/speech` pide audio a la API de texto a voz de OpenRouter (`/api/v1/audio/speech`). Voz por defecto: Gemini 3.8 Flash TTS; respaldo: Azure MAI-Voice 2.1 Flash y Fish Audio gratis. La voz necesita saldo en OpenRouter.
- Cada respuesta tiene un botón de altavoz que reproduce el texto y un menú para oírlo con otra voz. El botón de ajustes (rueda) abre el panel donde se elige la voz y si Betas lee las respuestas solo.
- Modo **Live**: botón grande con rayas de voz. Escucha el micrófono, detecta cuando dejas de hablar, transcribe, pregunta al modelo y lee la respuesta en voz alta; después vuelve a escuchar hasta que lo detienes.
- Handy es una app de escritorio gratuita que dicta en cualquier campo de texto con modelos Whisper locales: https://handy.computer/download

## Setup

1. Instala dependencias:
   ```bash
   npm install
   ```
2. Crea tu archivo de entorno:
   ```bash
   cp .env.example .env.local
   ```
3. Pon tu clave de OpenRouter en `.env.local` (`OPENROUTER_API_KEY=...`).
4. Ejecuta:
   ```bash
   npm run dev
   ```
   Abre http://localhost:3000.

## Cómo funciona

- `src/app/api/chat/route.ts` ejecuta el bucle del agente: mensajes + herramientas, ejecuta llamadas y repite hasta la respuesta final.
- `src/app/api/transcribe/route.ts` convierte voz en texto con Whisper vía Cloudflare Workers AI (o OpenRouter como respaldo).
- `src/app/api/speech/route.ts` convierte texto en voz con OpenRouter TTS. Las voces están en `src/lib/voice.ts`.
- `src/components/Composer.tsx` graba con `MediaRecorder` y muestra el botón de voz.
- `src/components/SettingsPanel.tsx` configura la voz; `src/components/LiveConsole.tsx` ejecuta el modo Live.
- Las herramientas están en `src/lib/tools.ts`: `web_search` (DuckDuckGo + Wikipedia), `get_page`, `calculator`.
- El cliente LLM en `src/lib/llm.ts` elige el modelo según el modo.
- El Worker se llama `betas-ai` (`wrangler.toml`) y se despliega con Workers Builds desde GitHub.
