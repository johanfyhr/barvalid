const $ = id => document.getElementById(id);
let scanner = null;

function show(code, format) {
  if (!code) return;
  const parsed = parseGS1(code, format);
  let v = validate(code.replace(/^\x1d/, ''), format);
  if (parsed?.gtin && !v.gtin) v = { ...validate(parsed.gtin, 'ITF'), type: v.type };
  $('result').replaceChildren(validationCard(v, code.replace(/\x1d/g, ' | ')));
  if (parsed) $('result').append(gs1Card(parsed));
}

async function stop() {
  if (!scanner) return;
  const active = scanner;
  scanner = null;
  await active.stop();
  active.clear();
  $('scan').textContent = 'Scan barcode';
}

async function start() {
  if (scanner) return stop();
  $('scan').disabled = true;
  $('result').replaceChildren();
  try {
    const F = Html5QrcodeSupportedFormats;
    const next = new Html5Qrcode('reader', {
      formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39,
        F.ITF, F.QR_CODE, F.DATA_MATRIX],
      experimentalFeatures: { useBarCodeDetectorIfSupported: true },
      verbose: false
    });
    let done = false;
    await next.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: (w, h) => ({ width: Math.floor(w * 0.9), height: Math.floor(h * 0.6) }) },
      async (code, result) => {
        if (done) return;
        done = true;
        await stop();
        show(code, result.result.format?.formatName);
        navigator.vibrate?.(100);
      }
    );
    scanner = next;
    $('scan').textContent = 'Close camera';
  } catch (err) {
    $('result').textContent = 'No camera. Allow camera access and try again. ' + err;
  }
  $('scan').disabled = false;
}

$('scan').addEventListener('click', start);
$('manual').addEventListener('submit', event => {
  event.preventDefault();
  stop();
  show($('code').value.trim());
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

let torch = null, lit = false;

async function setLight(on) {
  await torch.apply(on);
  lit = on;
  $('torch').textContent = on ? 'Light off' : 'Light on';
}

$('torch').addEventListener('click', () => setLight(!lit).catch(() => {}));

new MutationObserver(() => {
  const open = $('scan').textContent === 'Close camera';
  torch = open && scanner
    ? scanner.getRunningTrackCameraCapabilities().torchFeature() : null;
  $('torch').hidden = !torch?.isSupported();
  lit = false;
  $('torch').textContent = 'Light on';
}).observe($('scan'), { childList: true });
