# YouTube AI Summary (Custom Prompt)

> Русский | [English](README.en.md) | [简体中文](README.zh-CN.md)

Форк расширения [zwWangcn/summarize_youtube_plugin](https://github.com/zwWangcn/summarize_youtube_plugin) v1.7.1 (лицензия MIT). Chrome-расширение (Manifest V3) для YouTube: саммари видео по субтитрам, вопросы по видео (вкладка Ask), перевод субтитров и саммари. Работает на своём API-ключе: DeepSeek, OpenAI, Anthropic, Gemini, Moonshot, DashScope, Zhipu, xAI.

## Что изменено относительно оригинала

Подробно — в [CHANGES.md](CHANGES.md). Кратко:

- **Промпт саммари по умолчанию** — `DEFAULT_SUMMARY_INSTRUCTION` в `src/service/prompts.ts`: универсальный англоязычный промпт со структурой «О чём видео / Что происходит / Вывод» (заголовки — на выбранном языке вывода), 180–260 слов. Применяется, когда не выбран пользовательский промпт.
- **Пользовательский промпт** (активный Custom Prompt в настройках) перекрывает дефолт и влияет **только на саммари** — не подставляется в Ask, переводы и промежуточное сжатие.
- **Встроенный пресет Simple** — доступен в списке Custom instruction: «Объясни суть видео простыми словами в 4–6 предложениях.» (применяется только к саммари).
- **DOMPurify обновлён 3.4.13 → 3.5.2** (было 7 advisories, стало 0 по `npm audit --omit=dev`).
- Расширение переименовано в **«YouTube AI Summary (Custom Prompt)»**.

## Сборка и тесты

```bash
npm install
npm run build        # -> dist/
npm test             # 520 тестов
npx tsc --noEmit     # проверка типов
```

## Установка в Chrome

1. `chrome://extensions` → включить «Режим разработчика».
2. «Загрузить распакованное» → выбрать папку `dist/` (после `npm run build`).
3. В настройках расширения выбрать провайдера (например, DeepSeek), вставить ключ и язык вывода.
4. Кастомный промпт не обязателен — дефолтный встроен.

> ID unpacked-расширения зависит от пути к папке: после смены пути Chrome считает расширение новым, ключ и настройки придётся ввести заново.

## Итог аудита безопасности

- Единственный сетевой канал наружу — API выбранного провайдера (адреса провайдеров заданы жёстко, подменить настройками нельзя).
- Ключ хранится в `chrome.storage.local` (не синхронизируется) и уходит только в заголовке запроса к провайдеру.
- Права: `storage`, `youtube.com` и домены 8 API-провайдеров. Аналитики и телеметрии нет, `eval` нет, `update_url` нет.
- `innerHTML`: только статические шаблоны либо `marked` → `DOMPurify.sanitize`.
- Внешние запросы идут из service worker; контент-скрипт общается с ним через порт.
- Логи без ключа и без контента.

## Лицензия и авторство

MIT. Оригинал: [zwWangcn/summarize_youtube_plugin](https://github.com/zwWangcn/summarize_youtube_plugin). Форк: [ferromaximum/summarize_youtube_plugin](https://github.com/ferromaximum/summarize_youtube_plugin).
