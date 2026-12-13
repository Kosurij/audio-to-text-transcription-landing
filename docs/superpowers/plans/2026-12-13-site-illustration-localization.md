# Перевод текста внутри иллюстраций

Семь языков — русский, немецкий, французский, испанский для Испании, европейский португальский, японский и корейский. Английский остаётся исходником.

## Состояние на 13 декабря 2026 года

1. [x] Главная. Вкладки, кнопки и пример расшифровки в TranscriptIllustration.vue используют тексты из словарей. Подписи кнопок сверены с переводами расширения. Снимки трёх шагов демоверсии показывают актуальный интерфейс и лимит 100 МБ.
2. [x] Интерфейс восьми инструментов. Для каждой локали подключены 108 снимков с вариантами темы и ширины. Вместе с демоверсией это 114 файлов на язык. Примеры сняты на локальной сборке с тестовыми данными. Размеры в разметке учитывают переносы текста.
3. [x] Внешние интерфейсы. На 12 исходных снимках iPhone, Mac, Samsung, Pixel, YouTube и TikTok сохранены оригинальные меню. Переводы команд даны рядом в подписях. Поиск по уроку TikTok использует «work», по уроку YouTube — «taking a break» с переходом на 5:37. Для подкаста сохранено «one plus one» на 6:10.
4. [x] Девять обложек для ссылок на язык. Для обновления сначала собрать сайт, запустить `node scripts/localized-social-cards.mjs` с установленным Chromium для Playwright и заново собрать сайт. Файлы лежат в public/social/<язык>/.
5. [x] На странице приветствия анимация закрепления расширения использует локализованные подписи и учитывает настройку уменьшенного движения.
6. [ ] Отдельный этап для видео. Проверить ролики возможностей и доступные субтитры к демонстрации YouTube.

## Реестр

В английской сборке найдено 56 групп изображений, 143 исходных файла с вариантами. Для отбора использованы пути из HTML и распознавание текста на одном варианте каждой группы. Это список на проверку. Три рисунка без текста проверены и используются во всех языках. В реестр не входят неиспользуемые черновики, видеофайлы, аватары и внешние виджеты.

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

## Проверки

- [x] Сборка и тесты проверяют пути к светлым и тёмным вариантам, файлам для телефонов, обложкам и изображениям в карте сайта.
- [x] На локальной сборке проверены переключение тем, примеры с таймкодами и подписи к элементам интерфейса. Обложки всех языков имеют размер 1200 × 630.
- [x] Внешние запросы при съёмке заблокированы. Личные записи не использовались.
