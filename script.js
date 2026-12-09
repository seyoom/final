
const poster = document.querySelector("#poster");
const room = document.querySelector(".room");
const scene = document.querySelector(".scene");
const slider = document.querySelector("#slider");
const afterMask = document.querySelector("#afterMask");
const divider = document.querySelector("#divider");
const detail = document.querySelector("#detailView");
const category = document.querySelector("#detailCategory");
const name = document.querySelector("#detailName");
const description = document.querySelector("#detailDescription");
const link = document.querySelector("#detailLink");
const productMeta = document.createElement("p");
productMeta.className = "detail-product-meta";
description.after(productMeta);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const items = [...room.querySelectorAll("[data-product]")];

// 중심 x·y와 조명의 가로·세로 반경. 모두 원본 이미지에 대한 비율.
const focalPoints = {
  "도넛조명.png": [.52, .36, .68, .39],
  "시계.png": [.47, .49, .67, .68],
  "티비.png": [.50, .50, .63, .53],
  "테이블 5.png": [.51, .43, .63, .33],
  "수납장.png": [.49, .49, .30, .64],
  "폴딩도어.png": [.50, .50, .28, .59],
};

let selected = null;
const view = { yaw: 0, pitch: 0 };
let drag = null;
let suppressClick = false;

function updateComparison() {
  const percentage = Number(slider.value);
  afterMask.style.clipPath = `inset(0 ${100 - percentage}% 0 0)`;
  divider.style.left = `${percentage}%`;
}

slider.addEventListener("input", updateComparison);
updateComparison();

function clamp(value, limit) {
  return Math.max(-limit, Math.min(limit, value));
}

const layout = room.querySelector(".room-layout");

function setView(yaw, pitch) {
  view.yaw = yaw;
  view.pitch = pitch;
  layout.style.setProperty("--view-yaw", `${yaw}deg`);
  layout.style.setProperty("--view-pitch", `${pitch}deg`);
}

function trackLightDuringSettle() {
  const activeItem = selected;
  const finish = performance.now() + 270;

  function track(now) {
    if (selected !== activeItem) return;
    positionSpotlight();
    if (now < finish) requestAnimationFrame(track);
  }

  requestAnimationFrame(track);
}

scene.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  suppressClick = false;
  if (selected || reducedMotion.matches || poster.classList.contains("is-assembling")) return;
  drag = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    yaw: view.yaw,
    pitch: view.pitch,
    moved: false,
  };
});

scene.addEventListener("pointermove", (event) => {
  if (event.pointerId !== drag?.id) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;

  if (!drag.moved) {
    if (Math.hypot(dx, dy) < 8) return;
    drag.moved = true;
    scene.setPointerCapture(event.pointerId);
    scene.classList.add("is-dragging");
  }

  setView(clamp(drag.yaw + dx * .055, 8), clamp(drag.pitch - dy * .045, 5));
});

function finishDrag(event) {
  if (event.pointerId !== drag?.id) return;
  suppressClick = drag.moved;
  drag = null;
  scene.classList.remove("is-dragging");
}

window.addEventListener("pointerup", finishDrag);
window.addEventListener("pointercancel", finishDrag);
scene.addEventListener("lostpointercapture", finishDrag);

function positionSpotlight() {
  if (!selected) return;
  const rect = selected.getBoundingClientRect();
  const filename = decodeURIComponent(selected.getAttribute("src").split("/").pop());
  const [x, y, width, height] = focalPoints[filename] ?? [.5, .5, .65, .68];
  const cx = rect.left + rect.width * x;
  const cy = rect.top + rect.height * y;
  detail.style.setProperty("--spot-x", `${cx}px`);
  detail.style.setProperty("--spot-y", `${cy}px`);
  detail.style.setProperty("--spot-width", `${Math.max(36, rect.width * width)}px`);
  detail.style.setProperty("--spot-height", `${Math.max(34, rect.height * height)}px`);
  detail.dataset.side = cx > innerWidth / 2 ? "left" : "right";
}

function setSelected(item, active) {
  item.classList.toggle("is-selected", active);
  item.setAttribute("aria-pressed", String(active));
}

function closeDetail() {
  if (!selected) return;
  const previous = selected;
  setSelected(previous, false);
  selected = null;
  detail.classList.remove("active");
  detail.setAttribute("aria-hidden", "true");
  poster.classList.remove("details-open");
  if (document.activeElement === link) previous.focus({ preventScroll: true });
}

function openDetail(item) {
  if (selected) setSelected(selected, false);
  selected = item;
  setSelected(item, true);

  category.textContent = item.dataset.category || "OBJECT";
  name.textContent = item.dataset.name || item.alt;
  description.textContent = item.dataset.description || "";
  productMeta.hidden = !item.hasAttribute("data-catalog");
  productMeta.textContent = [
    item.dataset.store, item.dataset.color, item.dataset.size, item.dataset.price,
  ].filter(Boolean).join(" · ");
  link.hidden = !item.dataset.url;
  if (item.dataset.url) link.href = item.dataset.url;

  positionSpotlight();
  poster.classList.add("details-open");
  detail.setAttribute("aria-hidden", "false");
  detail.classList.remove("active");
  void detail.offsetWidth;
  detail.classList.add("active");
  trackLightDuringSettle();
}

function toggleDetail(item) {
  if (item === selected) closeDetail();
  else openDetail(item);
}

// 접점은 PNG의 높이에 대한 비율이다. 벽걸이와 폴딩도어는 방에 고정한다.
const anchors = {
  "수납장.png": ["98%", .05],
  "모서리진열장.png": ["99%", .16],
  "티비수납장.png": ["96%", .08],
  "테이블 5.png": ["77%", .14],
  "초록소파.png": ["99%", .18],
  "컴퓨터.png": ["97%", .09],
  "개체-9.png": ["98%", .14],
  "테이블.png": ["97%", .10],
  "조명.png": ["99%", .16],
  "꽃병.png": ["94%", .16],
  "빨간소파.png": ["97%", .18],
  "행거.png": ["99%", .15],
};

const lastItem = items.at(-1);
function finishAssembly() {
  if (!poster.classList.contains("is-assembling")) return;
  poster.classList.replace("is-assembling", "is-lettering");
}

if (reducedMotion.matches || !lastItem) {
  finishAssembly();
} else {
  lastItem.addEventListener("animationend", finishAssembly, { once: true });
  setTimeout(finishAssembly, (items.length - 1) * 205 + 950);
}

for (const [index, item] of items.entries()) {
  item.style.setProperty("--entry-delay", `${index * 205}ms`);
  const filename = decodeURIComponent(item.getAttribute("src").split("/").pop());
  const [foot, lean] = anchors[filename] ?? ["98%", 0];
  item.style.setProperty("--foot", foot);
  item.style.setProperty("--lean", lean);
  item.draggable = false;
  item.tabIndex = 0;
  item.setAttribute("role", "button");
  item.setAttribute("aria-controls", "detailView");
  item.setAttribute("aria-pressed", "false");
  item.addEventListener("transitionend", (event) => {
    if (item === selected && event.propertyName === "transform") positionSpotlight();
  });
  item.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (!event.repeat) toggleDetail(item);
  });
}

poster.addEventListener("click", (event) => {
  if (suppressClick && event.detail !== 0) {
    suppressClick = false;
    return;
  }
  const item = event.target.closest("[data-product]");
  if (item) toggleDetail(item);
  else if (!event.target.closest(".detail-copy")) closeDetail();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeDetail();
});

window.addEventListener("resize", positionSpotlight);



