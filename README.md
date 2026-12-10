# zen-ascii-mods
<img width="1110" height="783" alt="изображение" src="https://github.com/user-attachments/assets/a6df551c-d662-4bfe-9fd8-f7bfad04c07a" />


Два скрипта для Zen Browser:
- `chrome/JS/ascii_eye.uc.js` — 3D ASCII-глаз в плавающей строке `Ctrl + T` (следит за курсором, моргает по ЛКМ и раз в 10 с, глитч по клавишам).
- `chrome/JS/bg_spider.uc.js` — 3D ASCII-паук на пустой вкладке (идёт за курсором, рывок по двойному клику ЛКМ, скукоживается по клику на него).

## Установка
1. В `about:config` переключите `toolkit.legacyUserProfileCustomizations.stylesheets` в `true`.
2. Установите fx-autoconfig: https://github.com/MrOtherGuy/fx-autoconfig
   - `program/*` → в папку установки Zen (рядом с `zen.exe`);
   - `profile/chrome/*` → в `chrome` папки профиля (`about:support` → «Папка профиля»).
3. Скопируйте `chrome/JS/*.uc.js` из этого репозитория в `chrome/JS/` профиля.
4. Добавьте правила из `chrome/userChrome.css` в свой `chrome/userChrome.css`.
5. Откройте `about:support` → «Очистить кэш запуска...» и перезапустите браузер.

## Примечание
После обновлений Zen `config.js` и `defaults/pref/config-prefs.js` в папке установки могут слетать — профиль при этом остаётся.

тг проекта:t.me/asciinet
