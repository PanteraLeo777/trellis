const canvas = document.getElementById('c');
const screen = canvas.getContext('2d');
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

window.addEventListener('resize', () => {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
});

// 1. SETUP THE BACKGROUND IMAGE
const bgImage = new Image();
bgImage.crossOrigin = "Anonymous"; 
// INSERT YOUR IMAGE FILE NAME / URL BELOW
bgImage.src = 'background.jpg'; 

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
    this.stroke = stroke
  }
}

let t = 0;
function loop(){
    for (let point of point_queue){
      point.y = wave_function(point.x, point.z, t) + 100;
    }

    screen.clearRect(0, 0, canvas.width, canvas.height);
    draw_background();
    draw_faces(back_faces);
    reflect(water_face_queue);
    draw_faces(water_face_queue);
    requestAnimationFrame(loop);
    t++;
}

function wave_function(x, z, t) {
  // Wave configurations: [dirX, dirZ, spatial frequency, speed, amplitude, crest sharpness]
  const waves = [
    { dx:  0.81, dz:  0.58, freq: 0.025, speed: 0.030, amp: 4.5, sharp: 2.0 },
    { dx: -0.59, dz:  0.80, freq: 0.047, speed: 0.042, amp: 2.3, sharp: 2.0 },
    { dx:  0.31, dz: -0.95, freq: 0.089, speed: 0.061, amp: 1.1, sharp: 1.5 },
    { dx: -0.92, dz: -0.38, freq: 0.153, speed: 0.088, amp: 0.5, sharp: 1.0 },
    { dx:  0.48, dz:  0.87, freq: 0.271, speed: 0.125, amp: 0.2, sharp: 1.0 }
  ];

  let totalHeight = 0;

  for (let i = 0; i < waves.length; i++) {
    const w = waves[i];
    
    // 1. Calculate dot product to steer wave along arbitrary angles
    const phase = (x * w.dx + z * w.dz) * w.freq + t * w.speed;
    
    // 2. Compute base sine wave mapped to range [0, 1]
    let wave = (Math.sin(phase) + 1) * 0.5;

    // 3. Apply power function to create sharp peak crests and broad flat troughs
    if (w.sharp > 1) {
      wave = Math.pow(wave, w.sharp);
    }

    // 4. Scale back to [-amp, amp] range and accumulate
    totalHeight += (wave * 2 - 1) * w.amp;
  }

  return totalHeight;
}

function draw_point(x, y, size = 4, color = '#ff0055') {
  screen.fillStyle = color;
  screen.fillRect(x - size / 2, y - size / 2, size, size);
}

function draw_line(x1, y1, x2, y2, color = '#ffffff', width = 10){
  screen.strokeStyle = color;
  screen.lineWidth = width;
  screen.beginPath();
  screen.moveTo(x1, y1);
  screen.lineTo(x2, y2);
  screen.stroke();
}

function flatten(face) {
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const FOCAL_RATIO = 1.3; 
  const focalLength = canvas.height * FOCAL_RATIO;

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
    if (f.stroke == false){
      screen.strokeStyle = f.color;
      screen.lineWidth = 1;
    } else {
      screen.strokeStyle = '#101010';
      screen.lineWidth = 0.2;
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

// 2. MODIFIED BACKGROUND DRAWING
function draw_background(){
  if (bgImage.complete && bgImage.naturalWidth !== 0) {
    // Draws the image to replace the sky area
    screen.drawImage(bgImage, 0, 0, canvas.width, canvas.height * 0.62);
  } else {
    // Fallback gradient while the image loads
    const grad = screen.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0.0, '#0a0d1a');
    grad.addColorStop(0.4, '#1e395c');
    grad.addColorStop(0.7, '#c07000');
    screen.fillStyle = grad;
    screen.fillRect(0, 0, canvas.width, canvas.height*0.62);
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

function get_color(x, y) {
  const px = Math.floor(x);
  const py = Math.floor(y);

  if (px < 0 || px >= canvas.width || py < 0 || py >= canvas.height) {
    return '#000000';
  }

  const pixel = screen.getImageData(px, py, 1, 1).data;
  const r = pixel[0];
  const g = pixel[1];
  const b = pixel[2];

  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function get_average_color(centerX, centerY, width = 16, height = 16) {
  // 1. Calculate top-left corner and clamp sampling area within canvas bounds
  const startX = Math.max(0, Math.floor(centerX - width / 2));
  const startY = Math.max(0, Math.floor(centerY - height / 2));
  const actualWidth = Math.min(canvas.width - startX, width);
  const actualHeight = Math.min(canvas.height - startY, height);

  if (actualWidth <= 0 || actualHeight <= 0) {
    return '#000000';
  }

  // 2. Retrieve all pixel data in the area at once
  const pixels = screen.getImageData(startX, startY, actualWidth, actualHeight).data;
  const totalPixels = actualWidth * actualHeight;

  let sumR = 0, sumG = 0, sumB = 0;

  // 3. Step through array in 4-byte chunks [R, G, B, A]
  for (let i = 0; i < pixels.length; i += 4) {
    // Squaring values prevents muddy color averages (gamma-accurate blending)
    sumR += pixels[i] ** 2;
    sumG += pixels[i + 1] ** 2;
    sumB += pixels[i + 2] ** 2;
  }

  // 4. Calculate root-mean-square averages
  const r = Math.round(Math.sqrt(sumR / totalPixels));
  const g = Math.round(Math.sqrt(sumG / totalPixels));
  const b = Math.round(Math.sqrt(sumB / totalPixels));

  // 5. Convert to 6-digit hex format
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

  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const focalLength = canvas.height;

  let screenX = (hitX * focalLength) / hitZ + cx;
  let screenY = (hitY * focalLength) / hitZ + cy;

  if (screenX >= 0 && screenX < canvas.width && screenY >= 0 && screenY < canvas.height) {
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
// Note: Original hardcoded mountains and sun have been removed 
// so your image background isn't blocked out.

loop();
