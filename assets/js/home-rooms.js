const roomSlider = document.getElementById("room-slider");
const roomCardTemplate = document.getElementById("public-room-card");
const roomSearch = document.getElementById("room-search");
const roomSort = document.getElementById("room-sort");
const catalogueStatus = document.getElementById("rooms-status");
const retryRooms = document.getElementById("retry-rooms");
const nextRoom = document.getElementById("next-room");
const roomPreviewFiles = new Map([
  ["roomonemain.png", "roomoneside.png"],
  ["roomtwomain.webp", "roomtwoside.webp"],
  ["roomthreemain.webp", "roomthreeside.webp"],
  ["roomfourmain.jpg", "roomfourside.jpg"]
]);
let catalogueRooms = [];
let visibleRooms = [];
let roomIndex = 0;
let catalogueLoading = false;
let catalogueReady = false;

let slideAnimations = [];
let slideGeneration = 0;
const roomCarousel = document.querySelector(".room-carousel");
const reducedSlideMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
function finishRoomTransition() {
  slideGeneration++;
  slideAnimations.forEach(animation => animation.cancel());
  slideAnimations = [];
  roomSlider.querySelectorAll(".is-leaving").forEach(slide => slide.remove());
  roomCarousel.classList.remove("is-transitioning");
  nextRoom.disabled = catalogueLoading || visibleRooms.length < 2;
}
reducedSlideMotion?.addEventListener("change", finishRoomTransition);

function renderRoomSlide(animate = false) {
  finishRoomTransition();
  const previousSlide = roomSlider.firstElementChild;
  if (!animate) roomSlider.replaceChildren();
  nextRoom.disabled = visibleRooms.length < 2;
  const room = visibleRooms[roomIndex];
  document.querySelector(".room-carousel").hidden = !room;
  document.querySelector(".room-current").textContent = room ? String(roomIndex + 1).padStart(2, "0") : "0";
  document.querySelector(".room-total").textContent = room ? String(visibleRooms.length).padStart(2, "0") : "0";
  if (!room) { roomSlider.replaceChildren(); return; }
  const fragment = roomCardTemplate.content.cloneNode(true);
  fragment.querySelector(".room-title-link").textContent = room.name;
  fragment.querySelector(".room-summary").textContent = room.description;
  fragment.querySelector(".room-price").textContent = publicRoomMoney.format(room.price_per_night) + " / night";
  fragment.querySelectorAll("[data-room-detail]").forEach(link => { link.href = roomPageUrl(room.slug); });
  fragment.querySelector(".room-photo-link").setAttribute("aria-label", "View " + room.name);
  fragment.querySelector("[data-book-room]").href = roomBookingUrl(room.slug);
  fragment.querySelectorAll("[data-room-image]").forEach(image => setRoomImage(image, room));
  const preview = fragment.querySelector("[data-room-preview]");
  const previewFile = roomPreviewFiles.get(room.image_file);
  preview.hidden = !previewFile;
  if (previewFile) {
    preview.alt = "Another view of " + room.name;
    preview.onerror = () => { preview.onerror = null; preview.hidden = true; };
    preview.src = roomImageUrl(previewFile);
  }
  const incomingSlide = fragment.firstElementChild;
  roomSlider.prepend(fragment);
  if (!animate || !previousSlide || reducedSlideMotion?.matches || !incomingSlide.animate) {
    if (previousSlide !== incomingSlide) previousSlide?.remove();
    return;
  }
  previousSlide.classList.add("is-leaving");
  previousSlide.inert = true;
  previousSlide.setAttribute("aria-hidden", "true");
  previousSlide.style.zIndex = "0";
  incomingSlide.style.zIndex = "1";
  roomCarousel.classList.add("is-transitioning");
  nextRoom.disabled = true;
  const generation = slideGeneration;
  const timing = {duration: 2000, easing: "cubic-bezier(.65, 0, .35, 1)", fill: "both"};
  slideAnimations = [
    incomingSlide.animate([{transform: "translateX(100%)"}, {transform: "translateX(0)"}], timing),
    previousSlide.animate([{transform: "translateX(0)"}, {transform: "translateX(-25%)"}], timing)
  ];
  Promise.all(slideAnimations.map(animation => animation.finished)).then(() => {
    if (generation === slideGeneration) finishRoomTransition();
  }).catch(() => {}); // Filtering, refresh or reduced-motion changes may cancel a transition.
}
function filterRoomSlides(preferredSlug) {
  visibleRooms = selectPublicRooms(catalogueRooms, roomSearch.value, roomSort.value);
  roomIndex = Math.max(0, visibleRooms.findIndex(room => room.slug === preferredSlug));
  catalogueStatus.textContent = !catalogueRooms.length ? "No rooms are currently available for booking." :
    !visibleRooms.length ? "No rooms match your search. Try another name or clear the search." :
    visibleRooms.length + (visibleRooms.length === 1 ? " room found" : " rooms found");
  renderRoomSlide();
}
async function refreshRoomCatalogue() {
  if (catalogueLoading) return;
  catalogueLoading = true; catalogueReady = false;
  const selectedSlug = visibleRooms[roomIndex]?.slug;
  roomSearch.disabled = roomSort.disabled = true;
  nextRoom.disabled = true;
  retryRooms.hidden = true;
  catalogueStatus.textContent = "Loading rooms…";
  roomSlider.setAttribute("aria-busy", "true");
  try {
    catalogueRooms = await loadRooms();
    catalogueReady = true;
    filterRoomSlides(selectedSlug);
  } catch {
    catalogueRooms = []; visibleRooms = []; renderRoomSlide();
    catalogueStatus.textContent = "We could not load the rooms. Check your connection and try again.";
    retryRooms.hidden = false;
  } finally {
    catalogueLoading = false;
    roomSearch.disabled = roomSort.disabled = !catalogueReady;
    roomSlider.setAttribute("aria-busy", "false");
  }
}
roomSearch.addEventListener("input", () => filterRoomSlides());
roomSort.addEventListener("change", () => filterRoomSlides());
retryRooms.addEventListener("click", refreshRoomCatalogue);
nextRoom.addEventListener("click", () => {
  if (nextRoom.disabled || visibleRooms.length < 2) return;
  roomIndex = (roomIndex + 1) % visibleRooms.length;
  renderRoomSlide(true);
});
document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshRoomCatalogue(); });
window.addEventListener("pageshow", event => { if (event.persisted) refreshRoomCatalogue(); });
refreshRoomCatalogue();
