export function readData(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// A movie's picture in its tray: an early frame, past any opening black.
export function posterOf(src, wait = 5000) {
  return new Promise(resolve => {
    const video = document.createElement('video');
    const finish = value => { clearTimeout(timer); video.removeAttribute('src'); video.load(); resolve(value); };
    const timer = setTimeout(() => finish(null), wait);
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.onerror = () => finish(null);
    video.onloadeddata = () => { video.currentTime = Math.min(1, (Number.isFinite(video.duration) ? video.duration : 0) / 4); };
    video.onseeked = () => {
      const scale = Math.min(1, 240 / Math.max(video.videoWidth, video.videoHeight, 1));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
      finish(canvas.toDataURL('image/jpeg', .8));
    };
    video.src = src;
  });
}
