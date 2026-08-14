# Запуск и проверка прототипа Stage 7

## 1. Подготовка

Требуются Node.js 22, npm, установленный Expo Go на телефоне и одна Wi-Fi сеть для телефона и Mac.

```bash
nvm use
npm install
npm run check
```

Узнать LAN IP Mac (обычно Wi-Fi `en0`):

```bash
ipconfig getifaddr en0
```

Ниже `<MAC_IP>` нужно заменить, например, на `192.168.1.20`. Не используйте `127.0.0.1` для
физического телефона: это адрес самого телефона.

## 2. Backend

В терминале 1:

```bash
HOST=0.0.0.0 PORT=4100 npm run start:api
```

Проверить сначала на Mac, затем в браузере Android:

```bash
curl http://127.0.0.1:4100/health
curl http://<MAC_IP>:4100/health
```

Ожидается `{"status":"ok","contractVersion":"2.1.0"}`. Если телефон не открывает URL,
проверить одну Wi-Fi сеть, guest/client isolation, VPN и разрешение macOS Firewall для Node.

## 3. Физический Android

В терминале 2:

```bash
EXPO_PUBLIC_API_URL=http://<MAC_IP>:4100 \
  npm --workspace @home/resident-mobile run start -- --lan
```

Открыть QR-код в Expo Go. Для Android Emulator вместо LAN IP обычно используется
`http://10.0.2.2:4100`:

```bash
EXPO_PUBLIC_API_URL=http://10.0.2.2:4100 npm run android:resident
```

## 4. iOS Simulator сейчас

Нужен установленный Xcode с iOS Simulator. Команда проверяет health и сама запускает локальный
backend, если порт 4100 ещё не поднят; simulator видит Mac через `127.0.0.1`:

```bash
EXPO_PUBLIC_API_URL=http://127.0.0.1:4100 npm run ios:resident
```

Это долгоживущий процесс: пока команда работает, работают Metro и запущенный ею backend. После
`Ctrl+C` оба процесса останавливаются. Если закрыть терминал, открытое в Expo Go приложение останется
без catalog/snapshot — достаточно снова выполнить ту же команду и нажать `r` в терминале Expo.

Команда заранее поднимает iPhone Simulator и отключает в Expo Go синий плавающий Tools button,
чтобы он не перекрывал элементы. По умолчанию выбирается уже запущенный simulator либо
`iPhone 17 Pro`; другое имя можно передать через `IOS_DEVICE`. Dev menu остаётся доступно через
`Cmd+D` в Simulator или клавишу `m` в терминале Metro.

Если simulator не стартует, открыть Xcode один раз, принять license/install components и выбрать
`Xcode → Open Developer Tool → Simulator`. Bundle можно независимо проверить командой
`npm run export:mobile`.

## 5. Физический iPhone завтра

Установить Expo Go, подключить iPhone и Mac к одной Wi-Fi сети и повторить Android LAN-команду из
раздела 3. Открыть QR камерой/Expo Go. `EXPO_PUBLIC_API_URL` должен содержать LAN IP Mac, не localhost.
Для этого prototype signing/Xcode не нужны; они потребуются только для standalone/dev build.

## 6. Сценарии приёмки

Перед новым прогоном можно перезапустить API либо сбросить simulator:

```bash
curl -X POST -H 'content-type: application/json' \
  -H 'x-demo-user-id: user-service-dispatcher' \
  -d '{"action":"reset"}' http://127.0.0.1:4100/v1/simulator/control
```

Полный iOS black-box flow хранится в `.maestro/resident-stage7-ios.yaml`. Он пройден на iPhone 17
Pro / iOS 26.3 Simulator и покрывает разделы A–E единым запуском. Flow использует стабильные
идентификаторы controls и в конце возвращает приложение из аварийного H04 showcase в обычный
`H01 supervisor`, чтобы ручная демонстрация начиналась с North House. После установки Maestro повтор:

```bash
maestro test .maestro/resident-stage7-ios.yaml
```

### A. Дом, план и свет

1. Стартовая identity — supervisor, дом H01.
2. На `Дом` убедиться, что видны H01/H03/H06 и live revision.
3. В `Помещения` выбрать этаж и комнату, включить свет/яркость/шторы.
4. Увидеть `desired`, затем после polling — изменённый `actual`.

### B. Свет и автоматизации

1. В `Сценарии` создать «Чтение», сделать Preview: actual не должен измениться.
2. Запустить сцену и дождаться результата.
3. Создать «Возвращение домой», выключить, снова включить и сохранить новую version.
4. Проверить plain-language summary, priority conflict и записи в журнале.

### C. Уборка — основной обязательный сценарий

1. В `Уборка` H01 проверить ровно 2 робота и presets quick/kitchen/floor/children.
2. Запустить full-floor, дождаться `Убирает`, выполнить pause/resume/skip/return/cancel.
3. Запустить два паттерна параллельно; третий должен вернуть `VALIDATION_FAILED`.
4. Выбрать H06 на вкладке `Дом`, открыть `Уборка`: причина `maintenance`, обычного Resume нет.
5. В `Настройки` переключить child: доступен только безопасный preset назначенной комнаты.
6. Переключить guest: запусков уборки нет.

Closed-door/partial воспроизводится API control: сначала установить следующий outcome `partial`,
затем запустить новый cleaning pattern и продвинуть clock на 1000 ms. Автотест покрывает точную
последовательность в `services/api/src/resident-stage7.test.ts`.

### D. Режим, климат, безопасность, сервис

1. Adult/supervisor меняет `Дома/Ушли/Ночь/Отпуск`; `Ушли` запускает cleaning automation.
2. Изменить климат 20/22/24 °C и увидеть desired/actual. Child ограничен 18–24 °C своей комнаты.
3. На H01 нажать «Я увидел»: карточка обязана явно сказать, что incident не resolved.
4. Для аварийного showcase выбрать identity `safety H04` и увидеть critical incident/emergency.
5. Создать сервисное обращение; supervisor выдаёт и отзывает диагностический grant.
6. Проверить power/energy/EV/water summary и notification preference.

### E. Privacy

1. Переключить child/guest: план и catalog показывают только назначенную комнату.
2. Журнал не показывает действия adult; смена identity очищает scoped query cache.
3. Child/guest не меняют primary mode, automations, service grants или чужие cleaning runs.

## 7. Technician client

Stage 7 меняет resident workflows, но regression bundle второго клиента обязателен:

```bash
EXPO_PUBLIC_API_URL=http://<MAC_IP>:4100 \
  npm --workspace @home/technician-mobile run start -- --lan
```

Полный technician workflow относится к Stage 8–9; сейчас проверить открытие portfolio из 8 домов,
карты, incidents и work orders без crash.
