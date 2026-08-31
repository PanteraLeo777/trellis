const canvas = document.getElementById('c');
const screen = canvas.getContext('2d');

let bgPixelBuffer = null;

// --- 1. ASPECT RATIO CROPPING (PREVENTS IMAGE SQUISHING) ---
function getBgDrawParams() {
  const targetW = window.innerWidth;
  const targetH = window.innerHeight * 0.63;
  const imgW = bgImage.naturalWidth;
  const imgH = bgImage.naturalHeight;

  const targetAR = targetW / targetH;
  const imgAR = imgW / imgH;

  let sx, sy, sWidth, sHeight;

  if (targetAR > imgAR) {
    // Screen is wider than image: crop top and bottom
    sWidth = imgW;
    sHeight = imgW / targetAR;
    sx = 0;
    sy = imgH - sHeight;
  } else {
    // Screen is narrower (mobile portrait): crop left and right
    sHeight = imgH;
    sWidth = imgH * targetAR;
    sx = (imgW - sWidth) / 2;
    sy = 0;
  }

  return { sx, sy, sWidth, sHeight, dx: 0, dy: 0, dWidth: targetW, dHeight: targetH };
}

// --- 2. HIGH-DPI CANVAS SCALING & PIXEL BUFFER ---
function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  
  screen.scale(dpr, dpr);
  updatePixelBuffer();
}

window.addEventListener('resize', resizeCanvas);

function updatePixelBuffer() {
  if (!bgImage.complete || bgImage.naturalWidth === 0) return;
  const offscreen = document.createElement('canvas');
  offscreen.width = window.innerWidth;
  offscreen.height = window.innerHeight;
  const ctx = offscreen.getContext('2d');

  // Draw crop slice into offscreen buffer so reflection sampling matches the screen perfectly
  const p = getBgDrawParams();
  ctx.drawImage(bgImage, p.sx, p.sy, p.sWidth, p.sHeight, p.dx, p.dy, p.dWidth, p.dHeight);

  bgPixelBuffer = ctx.getImageData(0, 0, window.innerWidth, window.innerHeight).data;
}

const bgImage = new Image();
bgImage.crossOrigin = "Anonymous"; 
bgImage.src = 'background.jpg'; 
bgImage.onload = () => updatePixelBuffer();

class Vec3 {
  constructor(x, y, z){
    this.x = x;
    this.y = y;
    this.z = z;
  }
}

class Vec2 {
  constructor(x, y){
    this.x = x;
    this.y = y;
  }
}

class Face {
  constructor(v1, v2, v3, color = '#002558', stroke = true){
    this.v1 = v1;
    this.v2 = v2; 
    this.v3 = v3; 
    this.color = color;
    this.stroke = stroke;
  }
}

// --- 3. FPS LIMITED RENDER LOOP ---
let t = 0;
let lastTime = 0;
const targetFPS = 30;
const frameInterval = 1000 / targetFPS;

function loop(currentTime){
  requestAnimationFrame(loop);

  // Throttle frame execution to 30 FPS
  const delta = currentTime - lastTime;
  if (delta < frameInterval) return;
  lastTime = currentTime - (delta % frameInterval);

  for (let point of point_queue){
    point.y = wave_function(point.x, point.z, t) + 100;
  }

  screen.clearRect(0, 0, window.innerWidth, window.innerHeight);
  draw_background();
  draw_faces(back_faces);
  reflect(water_face_queue);
  draw_faces(water_face_queue);
  
  t += 0.3; 
}

const WAVE_CONFIG = [
  { dfx:  0.81 * 0.009, dfz:  0.58 * 0.009, speed: 0.065, amp: 3, sharp: 2 },

  { dfx: -0.59 * 0.016, dfz:  0.80 * 0.016, speed: 0.10, amp:  2.5, sharp: 1.1 },
  
  { dfx:  0.2 * 0.028, dfz: -0.95 * 0.028, speed: 0.076, amp:  3.2, sharp: 1.0 },

  { dfx: -0.92 * 0.045, dfz: -0.38 * 0.045, speed: 0.26, amp:  1.7, sharp: 2.0 }
];

function wave_function(x, z, t) {
  let totalHeight = 0;

  for (let i = 0; i < WAVE_CONFIG.length; i++) {
    const w = WAVE_CONFIG[i];
    const phase = x * w.dfx + z * w.dfz + t * w.speed;
    let wave = (Math.sin(phase) + 1) * 0.5;
    if (w.sharp !== 1.0) {
      wave = Math.pow(wave, w.sharp);
    }

    totalHeight += (wave * 2 - 1) * w.amp;
  }

  return totalHeight;
}

function flatten(face) {
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  const FOCAL_RATIO = 1.3; 
  const focalLength = window.innerHeight * FOCAL_RATIO;

  let v1 = new Vec2((face.v1.x * focalLength) / face.v1.z + cx, (face.v1.y * focalLength) / face.v1.z + cy);
  let v2 = new Vec2((face.v2.x * focalLength) / face.v2.z + cx, (face.v2.y * focalLength) / face.v2.z + cy);
  let v3 = new Vec2((face.v3.x * focalLength) / face.v3.z + cx, (face.v3.y * focalLength) / face.v3.z + cy);

  return new Face(v1, v2, v3, face.color, face.stroke);
}

function draw_faces(face_queue){
  let depth_queue = [];
  for (let face of face_queue){
    const avg_z = (face.v1.z + face.v2.z + face.v3.z) / 3;
    depth_queue.push([avg_z, face]);
  }

  for (let tuple of depth_queue.sort((a,b) => b[0] - a[0])){
    const f = flatten(tuple[1]);
    screen.fillStyle = f.color;
    
    if (f.stroke === false){
      screen.strokeStyle = f.color;
      screen.lineWidth = 1;
    } else {
      // Clean 1px stroke with low alpha for crisp, non-blurry wireframes
      screen.strokeStyle = 'rgba(16, 16, 16, 0.25)';
      screen.lineWidth = 1;
    }

    screen.beginPath();
    screen.moveTo(f.v1.x, f.v1.y);
    screen.lineTo(f.v2.x, f.v2.y);
    screen.lineTo(f.v3.x, f.v3.y);
    screen.closePath();

    screen.fill();
    screen.stroke();
  }
}

function draw_background(){
  if (bgImage.complete && bgImage.naturalWidth !== 0) {
    const p = getBgDrawParams();
    screen.drawImage(bgImage, p.sx, p.sy, p.sWidth, p.sHeight, p.dx, p.dy, p.dWidth, p.dHeight);
  } else {
    const grad = screen.createLinearGradient(0, 0, 0, window.innerHeight);
    grad.addColorStop(0.0, '#0a0d1a');
    grad.addColorStop(0.4, '#1e395c');
    grad.addColorStop(0.7, '#c07000');
    screen.fillStyle = grad;
    screen.fillRect(0, 0, window.innerWidth, window.innerHeight * 0.62);
  }
}

function get_normal_vec(face){
  let dir1 = new Vec3(face.v1.x - face.v2.x, face.v1.y - face.v2.y, face.v1.z - face.v2.z);
  let dir2 = new Vec3(face.v3.x - face.v2.x, face.v3.y - face.v2.y, face.v3.z - face.v2.z);
  let normal = new Vec3(dir1.y*dir2.z - dir1.z*dir2.y, dir1.z*dir2.x - dir1.x*dir2.z, dir1.x*dir2.y - dir1.y*dir2.x);
  return normal;
}

function mix_colors(hex1, hex2) {
  const ratio = 0.1;
  const r1 = parseInt(hex1.slice(1, 3), 16), g1 = parseInt(hex1.slice(3, 5), 16), b1 = parseInt(hex1.slice(5, 7), 16);
  const r2 = parseInt(hex2.slice(1, 3), 16), g2 = parseInt(hex2.slice(3, 5), 16), b2 = parseInt(hex2.slice(5, 7), 16);

  const r = Math.min(Math.round(Math.sqrt((1 - ratio) * (r1 ** 2) + ratio * (r2 ** 2))), 150);
  const g = Math.min(Math.round(Math.sqrt((1 - ratio) * (g1 ** 2) + ratio * (g2 ** 2))), 150);
  const b = Math.min(Math.round(Math.sqrt((1 - ratio) * (b1 ** 2) + ratio * (b2 ** 2))), 150);

  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}


function get_average_color(centerX, centerY, width = 16, height = 16) {
  if (!bgPixelBuffer) return '#1e3960';

  const w = Math.floor(window.innerWidth);
  const h = Math.floor(window.innerHeight);

  const startX = Math.max(0, Math.floor(centerX - width / 2));
  const startY = Math.max(0, Math.floor(centerY - height / 2));
  const actualWidth = Math.min(w - startX, width);
  const actualHeight = Math.min(h - startY, height);

  if (actualWidth <= 0 || actualHeight <= 0) return '#1e3960';

  let sumR = 0, sumG = 0, sumB = 0, count = 0;

  for (let y = startY; y < startY + actualHeight; y++) {
    for (let x = startX; x < startX + actualWidth; x++) {
      const idx = (y * w + x) * 4;
      sumR += bgPixelBuffer[idx];
      sumG += bgPixelBuffer[idx + 1];
      sumB += bgPixelBuffer[idx + 2];
      count++;
    }
  }

  if (count === 0) return '#1e3960';

  const r = Math.round(sumR / count);
  const g = Math.round(sumG / count);
  const b = Math.round(sumB / count);

  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function intersect_with_backplane(point, vector){
  if (vector.z <= 0) {
    return "#d6d7d0";
  }

  const t = (2000 - point.z) / vector.z;
  if (t < 0) {
    return "#d6d7d0";
  }

  const hitX = point.x + vector.x * t;
  const hitY = point.y + vector.y * t;
  const hitZ = 2000;

  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  const focalLength = window.innerHeight;

  let screenX = (hitX * focalLength) / hitZ + cx;
  let screenY = (hitY * focalLength) / hitZ + cy;

  if (screenX >= 0 && screenX < window.innerWidth && screenY >= 0 && screenY < window.innerHeight) {
    return get_average_color(screenX, screenY);
  } else {
    return "#d6d7d0";
  }
}

function get_reflected_ray(normal, dir){
  let len1 = Math.hypot(dir.x, dir.y, dir.z);
  if (len1 > 0) {
    dir.x /= len1;
    dir.y /= len1;
    dir.z /= len1;
  }

  let len2 = Math.hypot(normal.x, normal.y, normal.z);
  if (len2 > 0) {
    normal.x /= len2;
    normal.y /= len2;
    normal.z /= len2;
  }

  let dot_prod = normal.x*dir.x + normal.y*dir.y + normal.z*dir.z;
  let x = dir.x - 2 * dot_prod * normal.x;
  let y = dir.y - 2 * dot_prod * normal.y;
  let z = dir.z - 2 * dot_prod * normal.z;

  return new Vec3(x,y,z);
}

function reflect(face_queue){
  for (let face of face_queue){
    let normal = get_normal_vec(face); 
    let dir = new Vec3(face.v1.x, face.v1.y, face.v1.z);
    let ray = get_reflected_ray(normal, dir);
    let color_reflect = intersect_with_backplane(face.v1, ray);
    face.color = mix_colors(color_reflect, '#05142a');
  }
}

let point_queue = [];
const size_x = 70;
const size_z = 50;
const step = 30;

for (let z = 200; z < size_z*step + 200 ; z += step) {
  for (let x = -(size_x * step/2); x < size_x*step/2; x += step) {
    let v = new Vec3(x + 20 * Math.random() + 10, 230, z + 20 * Math.random() + 10);
    point_queue.push(v);
  }
}

let water_face_queue = [];
for (let r = 0; r < size_z - 1; r++) {
  for (let c = 0; c < size_x - 1; c++) {
    const top_l_idx = r * size_x + c;
    const top_r_idx = top_l_idx + 1;
    const bot_l_idx = (r + 1) * size_x + c;
    const bot_r_idx = bot_l_idx + 1;

    let top_l = point_queue[top_l_idx];
    let top_r = point_queue[top_r_idx];
    let bot_l = point_queue[bot_l_idx];
    let bot_r = point_queue[bot_r_idx];

    let upper = new Face(top_l, top_r, bot_l, '#3388ff', true);
    let lower = new Face(top_r, bot_r, bot_l, '#3388ff', true);

    water_face_queue.push(upper);
    water_face_queue.push(lower);
  }
}

let back_faces = [];

resizeCanvas();
requestAnimationFrame(loop);
