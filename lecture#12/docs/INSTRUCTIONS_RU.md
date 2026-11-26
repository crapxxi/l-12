# Инструкция: Appsmith, скриншоты, GitHub, отправка

## 0. Перед началом (2 минуты)
Распакуйте архив. Откройте терминал в папке `smart-campus` и запустите:
```
cd code-based
node tests.js
node security_checks.js
cd ..
node low-code/simulate_appsmith.js
```
(нужен Node.js: https://nodejs.org). Должно быть 8/8, "All security checks passed", 8/8. Это нужно, чтобы фраза в рефлексии "I re-ran..." была правдой.
Запустите секундомер на телефоне: он понадобится для замера времени.

## 1. Appsmith (бесплатный план, ничего не покупать)
1. Зайдите на https://www.appsmith.com, Start for free, зарегистрируйтесь, создайте workspace.
2. Create new → Application (пустое приложение). Засеките время: это Setup (до готового пустого приложения) и Implementation (дальше).
3. Перетащите виджеты на страницу и переименуйте каждый (клик по имени вверху панели свойств):
   - **Input** → имя `Input_Start`, Label "Start time", Placeholder `2030-03-12T11:30`, Data type Text.
   - **Input** → имя `Input_Duration`, Label "Duration in minutes", Data type Number.
   - **Switch** → имя `Switch_Blocked`, Label "Room is blocked".
   - **Button** → имя `Button_Check`, Label "Check availability".
   - **Text** → имя `Text_Verdict`; **Text** → имя `Text_Reason`.
   - **Table** → имя `Table_Bookings`.
4. В левой панели (Explorer) нажмите **+** рядом с "Queries/JS" → **New JS Object**. Назовите `JSObject1`. Удалите весь код по умолчанию и вставьте содержимое файла `low-code/appsmith_JSObject1.js` (только код, комментарии можно оставить). Сохранение автоматическое.
5. Привязки (поля, где есть `{{ }}`; в Appsmith нажмите на "JS" рядом с полем, если нужно):
   - `Button_Check` → onClick → `{{JSObject1.check()}}`
   - `Text_Verdict` → Text → `{{appsmith.store.result ? (appsmith.store.result.available ? "Available" : "Unavailable / invalid input") : ""}}`
   - `Text_Reason` → Text → `{{appsmith.store.result ? appsmith.store.result.message + " [" + appsmith.store.result.code + "]" : ""}}`
   - `Table_Bookings` → Table data → `{{JSObject1.bookings}}`
6. Прогоните 8 тестов руками (ввод в поля, нажать кнопку):
   | Тест | Start time | Duration | Blocked | Ожидаемо |
   |---|---|---|---|---|
   | T1 | 2030-03-12T11:30 | 60 | off | Available, OK |
   | T2 | 2030-03-12T10:30 | 60 | off | Unavailable, OVERLAP |
   | T3 | 2030-03-12T11:30 | 60 | on | Unavailable, ROOM_BLOCKED |
   | T4 | 2030-03-12T11:30 | 0 | off | DURATION_INVALID |
   | T5 | 2030-03-12T11:30 | 121 | off | DURATION_TOO_LONG |
   | T6 | 2020-01-01T11:30 | 60 | off | PAST_START |
   | T7 | 2030-03-12T11:00 | 60 | off | Available, OK |
   | T8 | после всех тестов смотрите таблицу Table_Bookings | | | 3 брони без изменений |
   Если что-то не сработало, запишите это честно (это тоже результат) и время на исправление (Debugging).
7. Проверка безопасности в вашем приложении: введите в Start time текст `<img src=x onerror=alert(1)>` и в Duration `abc`. Убедитесь, что скрипт не выполняется (должна быть ошибка INVALID_START). Только в своём приложении.
8. Настройки: Share (кнопка вверху справа) → посмотрите, приложение private или public. Запишите. Посмотрите, есть ли на вашем плане экспорт (меню приложения → Export / Git connection).

## 2. Скриншоты, которые нужно сделать самому (папка `screenshots/`)
Уже сделаны мной: 01, 02 (T1-T7), 03 (мобильный вид), 04, 05.
Ваши (Windows: Win+Shift+S):
- `06_appsmith_editor.png`: редактор с виджетами и открытым JSObject1.
- `07_appsmith_results_T1-T4.png` и `08_appsmith_results_T5-T8.png`: результаты тестов в Appsmith (можно по одному скриншоту на тест, назовите T1..T8).
- По желанию: свои скриншоты терминала с `node tests.js` (лучше свои, чем мои).
Не показывайте на скриншотах пароли, токены и email-ссылки с ключами.

## 3. Время (раздел 8 и матрица в report.md)
Заполните ячейки `[ ]` минутами по вашему секундомеру: Setup, Implementation, Debugging, Testing отдельно для code-based и low-code. Для code-based честно: время, которое вы потратили на запуск и проверку кода (если вы его не писали, так и укажите: "AI generated, my time = review and run").
Также замените в report.md: `[x / 8]`, `[X] / 8`, таблицу в разделе 6, и ссылку на репозиторий.

## 4. GitHub
Вариант A (терминал):
1. Установите Git: https://git-scm.com. Создайте аккаунт на https://github.com.
2. Нажмите **New repository**: имя `smart-campus-practice12`, **Public**, БЕЗ галочек README/.gitignore. Create.
3. В папке `smart-campus`:
```
git init
git add .
git commit -m "Practice 12: code-based vs low-code comparison"
git tag baseline-v1
git branch -M main
git remote add origin https://github.com/ВАШ_ЛОГИН/smart-campus-practice12.git
git push -u origin main --tags
```
Если спросит пароль: войдите через окно браузера или используйте Personal Access Token (GitHub → Settings → Developer settings → Tokens).
Вариант B (без Git): на странице пустого репозитория **uploading an existing file** → перетащите ВСЕ файлы и папки из `smart-campus` (не сам ZIP!) → Commit changes.
4. Добавьте свои скриншоты Appsmith и обновлённый report.md (после заполнения): `git add . && git commit -m "Add Appsmith evidence" && git push`.
5. Проверьте ссылку в режиме инкогнито: репозиторий должен открываться без входа.

## 5. Письмо
Кому: b.azimkhanov@kbtu.kz
Тема: `AI-Driven Software Engineering Practice #13, Alikhan Turugeldiyev, 24B032075`
Текст:
```
Class: Thursday, 13:00-16:00
AI tool: Claude, Sonnet 5.5, medium effort
Live demo (Claude artifact): https://claude.ai/artifact/6k83bd6EVMP7u1Qrh7UNaB
Repository: https://github.com/ВАШ_ЛОГИН/smart-campus-practice12
Included: requirement sheet, 8-case test table, comparison matrix, recommendation, security checklist, AI-use reflection (docs/report.md). Low-code logic was first simulated with mocked widgets (labeled), then run in Appsmith.
```
Прикрепите скриншоты (PNG). Без OneDrive, ZIP и WinRAR.
