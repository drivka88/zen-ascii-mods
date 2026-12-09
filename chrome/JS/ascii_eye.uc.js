(function() {
  const urlbar = document.getElementById("urlbar");
  if (!urlbar) return;

  const canvas = document.createElement("canvas");
  canvas.id = "eyeCanvas";
  Object.assign(canvas.style, {
    position: "absolute",
    top: "-6px",
    left: "-10px",
    right: "-10px",
    bottom: "-6px",
    width: "calc(100% + 20px)",
    height: "calc(100% + 12px)",
    borderRadius: "16px",
    zIndex: "1",
    pointerEvents: "none",
    display: "none",
    backgroundColor: "#080000",
    filter: "brightness(0.65)"

  });

  urlbar.insertBefore(canvas, urlbar.firstChild);
  const ctx = canvas.getContext('2d');

  // Плотный набор буквенно-цифровых символов
  const asciiChars = ' .,:;i1tfLCG08@W#$MW&%B';
  const bgChars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ#$%&@';

  const fontSize = 9;
  const charWidth = fontSize * 0.62;
  const charHeight = fontSize * 0.95;

  let cols = 0;
  let rows = 0;

  // Параметры слежения за курсором
  let targetRotX = 0;
  let targetRotY = 0;
  let currentRotX = 0;
  let currentRotY = 0;

  // Автономное моргание 0.1 Гц (раз в 10 секунд) + ручное моргание по ЛКМ
  let blinkAmount = 0;
  const blinkPeriod = 10000;
  const blinkDuration = 220;
  let manualBlinkStart = -10000;

  // Глитч по нажатию клавиши
  let glitchIntensity = 0;
  let animId = null;

  // Угол наклона разреза глаз против часовой стрелки
  const eyeTiltAngle = -0.32;
  const cosTilt = Math.cos(-eyeTiltAngle);
  const sinTilt = Math.sin(-eyeTiltAngle);

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    if (canvas.width !== Math.round(rect.width) || canvas.height !== Math.round(rect.height)) {
      canvas.width = Math.round(rect.width);
      canvas.height = Math.round(rect.height);
      cols = Math.ceil(canvas.width / charWidth);
      rows = Math.ceil(canvas.height / charHeight);
    }
    ctx.font = `bold ${fontSize}px 'Courier New', Courier, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
  }

  window.addEventListener('resize', resize);

  // Слежение за курсором
  window.addEventListener('mousemove', (e) => {
    if (!urlbar.hasAttribute("open")) return;
    const normX = (e.clientX / window.innerWidth) * 2 - 1;
    const normY = (e.clientY / window.innerHeight) * 2 - 1;
    targetRotY = normX * 0.68;
    targetRotX = normY * 0.58;
  });

  window.addEventListener('mouseout', () => {
    targetRotX = 0;
    targetRotY = 0;
  });

  // Моргание при нажатии левой кнопки мыши (ЛКМ)
  window.addEventListener('mousedown', (e) => {
    if (urlbar.hasAttribute("open") && e.button === 0) {
      manualBlinkStart = performance.now();
    }
  });

  // Запуск глитча при нажатии любой клавиши на клавиатуре
  window.addEventListener('keydown', () => {
    if (urlbar.hasAttribute("open")) glitchIntensity = 1.0;
  });

  // Псевдослучайный шум для фона и глитча
  function hash2D(x, y) {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function render(time) {
    if (!urlbar.hasAttribute("open") || !urlbar.hasAttribute("zen-floating-urlbar")) {
      canvas.style.display = "none";
      animId = null;
      return;
    }

    canvas.style.display = "block";
    resize();

    ctx.fillStyle = '#070000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Плавная интерполяция взгляда
    currentRotX += (targetRotX - currentRotX) * 0.09;
    currentRotY += (targetRotY - currentRotY) * 0.09;

    // Затухание импульса глитча
    glitchIntensity *= 0.88;

    // Расчёт автономного моргания (0.1 Гц) и моргания по ЛКМ
    const autoCycle = time % blinkPeriod;
    const autoBlink = autoCycle < blinkDuration ? Math.sin((autoCycle / blinkDuration) * Math.PI) : 0;

    const manualElapsed = time - manualBlinkStart;
    const manualBlink = (manualElapsed >= 0 && manualElapsed < blinkDuration)
      ? Math.sin((manualElapsed / blinkDuration) * Math.PI)
      : 0;

    blinkAmount = Math.max(autoBlink, manualBlink);

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const eyeRadius = Math.min(canvas.width, canvas.height) * 0.42;

    const cosX = Math.cos(currentRotX);
    const sinX = Math.sin(currentRotX);
    const cosY = Math.cos(currentRotY);
    const sinY = Math.sin(currentRotY);

    // Источник света для яркой склеры
    const lightDir = { x: -0.35, y: -0.4, z: 0.85 };

    const timeStep = Math.floor(time * 0.012);

    for (let r = 0; r < rows; r++) {
      // Горизонтальный сдвиг строки при активном глитче с клавиатуры
      let rowSliceOffset = 0;
      let rowGlitchActive = false;
      if (glitchIntensity > 0.05) {
        const rowNoise = hash2D(r, Math.floor(time * 0.05));
        if (rowNoise > 0.65) {
          rowSliceOffset = (rowNoise - 0.82) * 180 * glitchIntensity;
          rowGlitchActive = true;
        }
      }

      const screenY = (r + 0.5) * charHeight;
      const py = screenY - centerY;

      for (let c = 0; c < cols; c++) {
        const screenX = (c + 0.5) * charWidth + rowSliceOffset;
        const px = (c + 0.5) * charWidth - centerX;

        const distSq = px * px + py * py;
        const isInsideSphere = distSq < eyeRadius * eyeRadius;

        let nx = px / eyeRadius;
        let ny = py / eyeRadius;

        // Поворот координат разреза век против часовой стрелки
        const tx = nx * cosTilt - ny * sinTilt;
        const ty = nx * sinTilt + ny * cosTilt;

        // Миндалевидный разрез век + моргание
        const eyeOpening = Math.max(0, 0.58 * (1 - Math.pow(tx * 0.92, 2))) * (1 - blinkAmount * 0.97);
        const isInsideEyelids = isInsideSphere && Math.abs(tx) < 1.05 && Math.abs(ty) < eyeOpening;

        // Темно-красный матричный фон за пределами разреза глаз
        if (!isInsideEyelids) {
          const nVal = hash2D(c + timeStep, r);
          const wave = Math.sin(c * 0.12 + time * 0.002) * Math.cos(r * 0.14 - time * 0.0015);
          const nearLid = isInsideSphere && Math.abs(tx) < 1.08 && Math.abs(ty) < eyeOpening + 0.055;

          if (nearLid) {
            ctx.fillStyle = '#3a0505';
            ctx.fillText('=', screenX, screenY);
          } else if (nVal > 0.35 || wave > 0.2) {
            const charIdx = Math.floor(hash2D(c * 3, r * 7 + timeStep) * bgChars.length);
            const redBrightness = Math.floor(38 + (wave + 1) * 28);
            ctx.fillStyle = rowGlitchActive
              ? `rgb(${redBrightness + 90}, 20, 20)`
              : `rgb(${redBrightness}, 4, 4)`;
            ctx.fillText(bgChars[charIdx], screenX, screenY);
          }
          continue;
        }

        // Вычисление 3D-нормали на сфере
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));

        // Поворот нормали вслед за курсором
        let rx = nx * cosY - nz * sinY;
        let rz = nx * sinY + nz * cosY;
        let ry = ny * cosX - rz * sinX;
        let finalZ = ny * sinX + rz * cosX;

        const angle = Math.acos(Math.max(-1, Math.min(1, finalZ)));
        const diffuse = Math.max(0.15, nx * lightDir.x + ny * lightDir.y + nz * lightDir.z);

        // Фиксированный размер зрачка без пульсации
        const pupilRadius = 0.21;
        const irisRadius = 0.48;

        // 1. Черный зрачок
        if (angle < pupilRadius) {
          if (rx < -0.08 && ry < -0.08 && angle > pupilRadius * 0.72) {
            ctx.fillStyle = '#ffffff';
            ctx.fillText('@', screenX, screenY);
          } else {
            ctx.fillStyle = '#0a0000';
            ctx.fillText('.', screenX, screenY);
          }
          continue;
        }

        // 2. Радужка
        if (angle < irisRadius) {
          const irisNorm = (angle - pupilRadius) / (irisRadius - pupilRadius);
          const fiber = Math.sin(Math.atan2(ry, rx) * 28 + irisNorm * 6) * 0.5 + 0.5;
          const intensity = Math.min(1, (0.35 + fiber * 0.5 + (1 - irisNorm) * 0.3) * diffuse * 1.3);
          const charIdx = Math.min(asciiChars.length - 1, Math.floor(intensity * (asciiChars.length - 1)));
          const rVal = Math.floor(140 + intensity * 115);
          const gbVal = Math.floor(intensity * 35);
          ctx.fillStyle = rowGlitchActive ? '#ff5555' : `rgb(${rVal}, ${gbVal}, ${gbVal})`;
          ctx.fillText(asciiChars[charIdx], screenX, screenY);
          continue;
        }

        // 3. Яркая склера с тенью по краям
        const scleraShade = Math.pow(diffuse, 0.85) * (1 - Math.pow(angle / 1.55, 2) * 0.35);
        const charIdx = Math.min(asciiChars.length - 1, Math.floor(scleraShade * (asciiChars.length - 1)));
        const sVal = Math.floor(160 + scleraShade * 95);
        ctx.fillStyle = rowGlitchActive ? '#ff8888' : `rgb(${sVal}, ${Math.floor(sVal * 0.92)}, ${Math.floor(sVal * 0.92)})`;
        ctx.fillText(asciiChars[charIdx], screenX, screenY);
      }
    }

    animId = requestAnimationFrame(render);
  }

  const observer = new MutationObserver(() => {
    if (urlbar.hasAttribute("open") && urlbar.hasAttribute("zen-floating-urlbar")) {
      if (!animId) animId = requestAnimationFrame(render);
    }
  });
  observer.observe(urlbar, { attributes: true, attributeFilter: ["open"] });
})();