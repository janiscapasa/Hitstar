// QR-Scan + YouTube-Preview für Hitstar Quiz

// Elemente aus dem DOM holen
const stepStart   = document.getElementById('step-start');
const stepPlaying = document.getElementById('step-playing');
const stepReveal  = document.getElementById('step-reveal');

const scanBtn          = document.getElementById('scan-btn');
const startFromUrlBtn  = document.getElementById('start-from-url-btn');
const revealBtn        = document.getElementById('reveal-btn');
const againBtn         = document.getElementById('again-btn');
const youtubeUrlInput  = document.getElementById('youtube-url-input');

const scanArea = document.getElementById('scan-area');
const video    = document.getElementById('preview-video');
const canvas   = document.getElementById('qr-canvas');
const ctx      = canvas.getContext('2d');

const songTitleEl   = document.getElementById('song-title');
const songArtistEl  = document.getElementById('song-artist');
const songCoverEl   = document.getElementById('song-cover');
const openYoutubeEl = document.getElementById('open-youtube-link');

// Zustands-Variablen
let ytPlayer      = null;
let currentVideoUrl = null;
let currentVideoId  = null;
let scanStream      = null;

// -----------------------------
// YouTube: ID aus URL holen
// -----------------------------
function extractYouTubeId(url) {
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? match[2] : null;
}

// -----------------------------
// YouTube-Preview: 30s abspielen
// -----------------------------
function playYouTubePreview(videoId) {
  currentVideoId  = videoId;
  currentVideoUrl = `https://youtu.be/${videoId}`;

  // Player bereits vorhanden? Dann nur neues Video laden
  if (ytPlayer) {
    ytPlayer.loadVideoById({
      videoId: videoId,
      startSeconds: 0,
      endSeconds: 30
    });
  } else {
    ytPlayer = new YT.Player('yt-player', {
      videoId,
      playerVars: {
        autoplay: 1,
        start: 0,
        end: 30,
        controls: 0,
        modestbranding: 1,
        rel: 0
      },
      events: {
        onReady: e => e.target.playVideo(),
        onStateChange: e => {
          if (e.data === YT.PlayerState.ENDED) {
            console.log('30 Sekunden sind vorbei');
          }
        }
      }
    });
  }

  stepStart.classList.add('hidden');
  stepPlaying.classList.remove('hidden');
  scanArea.classList.add('hidden');
}

// -----------------------------
// Start aus URL (Eingabefeld oder QR)
// -----------------------------
function startPreview(url) {
  const videoId = extractYouTubeId(url);
  if (!videoId) {
    alert('Kein gültiger YouTube-Link.\nBeispiel: https://youtu.be/dQw4w9WgXcQ');
    return;
  }
  stopScan();
  playYouTubePreview(videoId);
}

// -----------------------------
// QR-Scanner starten
// -----------------------------
async function startQrScan() {
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } }
    });

    video.srcObject = scanStream;
    video.setAttribute('playsinline', true);
    await video.play();

    scanArea.classList.remove('hidden');
    scanBtn.textContent = '📱 Scan stoppen';

    canvas.width  = video.videoWidth  || 640;
    canvas.height = video.videoHeight || 480;

    const scanLoop = () => {
      if (!scanStream) return; // schon gestoppt

      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, canvas.width, canvas.height);

        if (code && code.data) {
          stopScan();
          startPreview(code.data);
          return;
        }
      }
      requestAnimationFrame(scanLoop);
    };

    scanLoop();
  } catch (err) {
    console.error(err);
    alert('Kamera-Zugriff nicht möglich.\nBitte Berechtigungen prüfen.');
  }
}

// -----------------------------
// QR-Scanner stoppen
// -----------------------------
function stopScan() {
  if (scanStream) {
    scanStream.getTracks().forEach(t => t.stop());
    scanStream = null;
  }
  scanArea.classList.add('hidden');
  scanBtn.textContent = '📱 QR-Code scannen';
}

// -----------------------------
// Events
// -----------------------------
scanBtn.addEventListener('click', () => {
  if (scanStream) {
    stopScan();
  } else {
    startQrScan();
  }
});

startFromUrlBtn.addEventListener('click', () => {
  const url = youtubeUrlInput.value.trim();
  if (url) startPreview(url);
});

revealBtn.addEventListener('click', () => {
  if (ytPlayer) ytPlayer.stopVideo();
  stepPlaying.classList.add('hidden');
  stepReveal.classList.add('hidden');
  stepStart.classList.remove('hidden');
  youtubeUrlInput.value = '';
  currentVideoUrl = null;
  currentVideoId  = null;
  startQrScan(); // gleich wieder QR-Scan starten
});

againBtn.addEventListener('click', () => {
  stepReveal.classList.add('hidden');
  stepStart.classList.remove('hidden');
  youtubeUrlInput.value = '';
  currentVideoUrl = null;
  currentVideoId  = null;
  if (ytPlayer) ytPlayer.stopVideo();
});

// -----------------------------
// YouTube-API bereit
// -----------------------------
window.onYouTubeIframeAPIReady = function () {
  console.log('YouTube Player API bereit');
};

// Beim Verlassen: Scanner abschalten
window.addEventListener('pagehide', stopScan);