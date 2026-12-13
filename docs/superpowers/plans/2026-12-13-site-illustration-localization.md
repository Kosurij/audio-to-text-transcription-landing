# Перевод текста внутри иллюстраций

Следующий этап после перевода страниц. Языки по порядку — русский, немецкий, французский, испанский для Испании, европейский португальский, японский и корейский. Английский остаётся исходником.

## Что сделать

1. [ ] Начать с главной. Перевести вкладки, пример расшифровки и кнопки в светлой и тёмной иллюстрации, затем три шага демоверсии. Сверить формулировки с видимым интерфейсом, включая лимит 100 МБ.
2. [ ] Переснять интерфейс восьми инструментов на локальных страницах с тестовыми данными. Для каждого шага сохранить исходные размеры, рамки и указатели. В разделе диктовки уже есть четыре версии `public/speech-to-text-guide/ru/copy*.webp`. Сверить их перед повторным использованием.
3. [ ] Сверить снимки iPhone, Mac, Samsung, Pixel, YouTube и TikTok с локализованным интерфейсом соответствующего продукта. Если нужна замена, снять соответствующий экран. Подлинные фразы из уроков и выпусков, таймкоды и слова, которые требуется найти, оставить на языке записи. Перевод дать в подписи.
4. [ ] Подготовить девять локализованных обложек для предпросмотра ссылок. Проверить изображение, размеры, описание и адреса в Open Graph и Twitter для каждой страницы.
5. [ ] Отдельно проверить анимацию закрепления расширения, ролики возможностей и доступные субтитры к демонстрации YouTube. Внешние значки наград и аватары отзывов оставить в оригинале.

## Реестр

В английской сборке найдено 56 групп изображений, 143 исходных файла с вариантами. Для отбора использованы пути из HTML и распознавание текста на одном варианте каждой группы. Это список на проверку. Три рисунка без явного текста и GIF требуют визуальной проверки. В реестр не входят неиспользуемые черновики, видеофайлы, аватары и внешние виджеты.

| Где используется | Папка в public | Исходники без суффиксов темы и размера | Файлов |
|---|---|---|---:|
| Главная, первый экран | / | `hero_light.webp`, `hero_dark.webp` | 2 |
| Главная, демоверсия | `demo-guide/` | `choose-file.webp`, `click-transcribe.webp`, `copy-transcript.webp` | 6 |
| Видео в текст | `video-to-text-guide/` | `choose-video.webp`, `click-transcribe.webp`, `copy-transcript.webp`, `youtube-link.webp` | 16 |
| Записи диктофона | `voice-memos-guide/` | `choose-recording.webp`, `copy-text.webp`, `galaxy-share.jpg`, `galaxy-transcribe.png`, `iphone-save-to-files.png`, `iphone-select-memo.png`, `iphone-share.png`, `mac-drag-recording.jpg`, `pixel-recorder-access.jpg`, `pixel-recordings.jpg`, `transcribe.webp` | 20 |
| Диктовка | `speech-to-text-guide/` | `copy.webp`, `review.webp`, `start.webp`, `stop.webp` | 16 |
| MP4 | `mp4-to-text-guide/` | `choose.webp`, `ready.webp`, `result.webp` | 12 |
| YouTube | `youtube-video-transcript-guide/` | `copy.webp`, `file.webp`, `lesson.webp`, `link.webp`, `result.webp` | 14 |
| Instagram | `instagram-transcript-guide/` | `choose.webp`, `link.webp`, `ready.webp`, `result.webp` | 16 |
| TikTok | `tiktok-transcript-guide/` | `copy.webp`, `file.webp`, `lesson.webp`, `link.webp`, `result.webp` | 14 |
| Подкасты | `podcast-transcript-guide/` | `episode.webp`, `lookup.webp`, `result.webp` | 12 |
| Главная, иллюстрации без явных подписей | `transcription-guide/` | `audio-to-draft-drawn.webp`, `meeting-key-points.webp`, `recording-source-choice.webp` | 5 |
| Обложки ссылок | / | `og-image-neutral.jpg`, `og-instagram-transcript.jpg`, `og-mp4-to-text.jpg`, `og-podcast-transcript.jpg`, `og-speech-to-text.jpg`, `og-tiktok-transcript.jpg`, `og-video-to-text.jpg`, `og-voice-memos-to-text.jpg`, `og-youtube-video-transcript.jpg` | 9 |
| Страница приветствия | / | `how_to_pin.gif` | 1 |

## Приёмка

- [ ] Сохранить варианты рядом с исходниками в подпапке языка, например `public/mp4-to-text-guide/de/result.mobile.dark.webp`. Учитывать суффиксы `.mobile`, `.dark`, `.mobile.dark` и `.dark-transparent`.
- [ ] Подключить локализованные адреса в `src`, `data-light-src`, `data-dark-src`, предварительной загрузке главного изображения, метаданных и карте сайта. Обновить альтернативные тексты по фактическому содержанию.
- [ ] Сравнить каждую пару на телефоне и компьютере, в обеих темах. Проверить читаемость, переносы, порядок действий, время и положение указателей. Не использовать личные записи или данные пользователей.
- [ ] Проверить размер файлов, наличие всех вариантов в сборке и отсутствие лишних загрузок изображений для других языков.
