const adminById = id => document.getElementById(id);
const editor = adminById("room-editor");
const roomForm = adminById("room-form");
const deleteDialog = adminById("delete-dialog");
let adminRooms = [];
let editingId = null;
let creatingId = null;
let deletingRoom = null;
let adminUserId = null;
let adminBusy = false;
let accessVersion = 0;
let previewObjectUrl = null;
let selectedUpload = null;
let uploadId = null;
let uploadedPhoto = null;
const adminMoney = new Intl.NumberFormat("en-GB", { style: "currency", currency: "UAH" });

function setAdminBusy(value) {
  adminBusy = value;
  document.querySelectorAll(".admin-page button, #room-form input, #room-form textarea, #room-form select").forEach(el => { el.disabled = value; });
  adminById("edit-slug").disabled = value || !!editingId;
}
function hideManagement() {
  adminUserId = null;
  adminRooms = [];
  adminById("room-rows").replaceChildren();
  adminById("admin-content").hidden = true;
  adminById("access-actions").hidden = false;
  editor.close(); deleteDialog.close();
  clearUpload();
}
function renderRooms() {
  const rows = adminRooms.map(room => {
    const row = document.createElement("tr");
    const title = document.createElement("td");
    const name = document.createElement("strong"); name.textContent = room.name;
    const slug = document.createElement("small"); slug.textContent = room.slug;
    title.append(name, slug);
    const price = document.createElement("td"); price.textContent = adminMoney.format(room.price_per_night);
    const status = document.createElement("td"); status.textContent = room.is_active ? "Available" : "Unavailable";
    const actions = document.createElement("td"); actions.className = "room-actions";
    for (const [label, callback] of [["Edit", () => openEditor(room)], ["Delete", () => openDelete(room)]]) {
      const button = document.createElement("button"); button.type = "button"; button.textContent = label;
      button.setAttribute("aria-label", label + " " + room.name);
      button.addEventListener("click", () => { if (!adminBusy) callback(); }); actions.append(button);
    }
    row.append(title, price, status, actions); return row;
  });
  adminById("room-rows").replaceChildren(...rows);
  adminById("room-count").textContent = adminRooms.length + (adminRooms.length === 1 ? " room" : " rooms");
  adminById("empty-rooms").hidden = !!adminRooms.length;
}
async function checkAdminAccess() {
  if (adminBusy) return;
  const version = ++accessVersion;
  hideManagement(); setAdminBusy(true);
  adminById("admin-status").textContent = "Checking your access…";
  try {
    const user = await requireHotelAdmin();
    const rooms = await readAdminRooms();
    if (version !== accessVersion) return;
    adminUserId = user.id; adminRooms = rooms;
    renderRooms();
    adminById("admin-content").hidden = false;
    adminById("access-actions").hidden = true;
    adminById("admin-status").textContent = "Signed in as " + user.email;
  } catch (error) {
    if (version === accessVersion) adminById("admin-status").textContent = adminError(error);
  } finally { setAdminBusy(false); }
}
function previewImage() {
  if (previewObjectUrl) { URL.revokeObjectURL(previewObjectUrl); previewObjectUrl = null; }
  const filename = adminById("edit-image").value;
  const photo = adminById("image-preview");
  if (selectedUpload) {
    previewObjectUrl = URL.createObjectURL(selectedUpload);
    photo.onerror = () => { photo.onerror = null; adminById("editor-status").textContent = "The preview could not be displayed. Choose another photo."; };
    photo.src = previewObjectUrl;
    return;
  }
  photo.onerror = () => { photo.onerror = null; photo.src = globalThis.HotelImages ? HotelImages.url("hero.png", hotelRoot) : "assets/img/hero.png"; };
  photo.src = globalThis.HotelImages ? HotelImages.url(filename, hotelRoot) : "assets/img/" + encodeURIComponent(filename);
}
function clearUpload(resetInput = true) {
  if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
  previewObjectUrl = null; selectedUpload = null; uploadId = null; uploadedPhoto = null;
  if (resetInput) adminById("edit-upload").value = "";
  adminById("edit-upload").setCustomValidity("");
  adminById("edit-image").required = true;
  adminById("clear-upload").hidden = true;
}
function selectUpload() {
  const input = adminById("edit-upload");
  const file = input.files[0];
  if (!file) { clearUpload(); previewImage(); return; }
  clearUpload(false);
  if (!/\.(jpe?g|png|webp|avif)$/i.test(file.name) || !file.size || file.size > 8 * 1024 * 1024) {
    const message = "Choose a JPG, PNG, WebP or AVIF photo up to 8 MB.";
    input.setCustomValidity(globalThis.HotelI18n?.t(message) || message);
    adminById("clear-upload").hidden = false;
    adminById("editor-status").textContent = message;
    previewImage(); return;
  }
  selectedUpload = file; uploadId = crypto.randomUUID();
  adminById("edit-image").required = false;
  adminById("clear-upload").hidden = false;
  adminById("editor-status").textContent = "Photo selected: " + file.name;
  previewImage();
}
function openEditor(room = null) {
  if (!adminUserId || adminBusy) return;
  roomForm.reset(); clearUpload();
  editingId = room?.id || null; creatingId = editingId ? null : crypto.randomUUID();
  adminById("editor-title").textContent = room ? "Edit room" : "Add room";
  for (const [field, property] of [["name", "name"], ["slug", "slug"], ["description", "description"], ["price", "price_per_night"], ["alt", "image_alt"]]) {
    adminById("edit-" + field).value = room?.[property] ?? "";
    adminById("edit-" + field).setCustomValidity("");
  }
  if (!room) adminById("edit-slug").value = "room-" + creatingId.replaceAll("-", "").slice(0, 12);
  const images = adminById("edit-image");
  images.querySelectorAll("[data-current-photo]").forEach(option => option.remove());
  if (room?.image_file && ![...images.options].some(option => option.value === room.image_file)) {
    const option = new Option("Current photo", room.image_file); option.dataset.currentPhoto = ""; images.add(option);
  }
  images.value = room?.image_file || "roomonemain.png";
  adminById("edit-active").checked = room ? room.is_active : true;
  adminById("edit-slug").disabled = !!room;
  adminById("editor-status").textContent = "";
  previewImage(); editor.showModal();
}
function openDelete(room) {
  deletingRoom = room;
  adminById("delete-description").textContent = "Delete “" + room.name + "”?";
  adminById("delete-status").textContent = ""; deleteDialog.showModal();
}
async function verifySameAdmin() {
  const user = await requireHotelAdmin();
  if (user.id !== adminUserId) throw new Error("ADMIN_REQUIRED");
}
async function reloadAfterWrite(message, version) {
  try {
    const rooms = await readAdminRooms();
    if (version !== accessVersion) return;
    adminRooms = rooms; renderRooms();
    adminById("admin-status").textContent = message;
  } catch {
    if (version === accessVersion) adminById("admin-status").textContent = message + " The list could not refresh. Press Refresh to load the latest rooms.";
  }
}
roomForm.addEventListener("submit", async event => {
  event.preventDefault(); if (adminBusy || !adminUserId) return;
  const name = adminById("edit-name"); name.setCustomValidity(name.value.trim() ? "" : (globalThis.HotelI18n?.t("Enter a room name.") || "Enter a room name."));
  if (!roomForm.reportValidity()) return;
  const values = {
    name: name.value.trim(), slug: adminById("edit-slug").value.trim(),
    description: adminById("edit-description").value.trim(), price_per_night: Number(adminById("edit-price").value),
    image_file: adminById("edit-image").value, image_alt: adminById("edit-alt").value.trim(), is_active: adminById("edit-active").checked
  };
  const version = accessVersion;
  setAdminBusy(true); adminById("editor-status").textContent = "Saving…";
  try {
    await verifySameAdmin();
    if (version !== accessVersion) return;
    if (selectedUpload) {
      adminById("editor-status").textContent = "Uploading photo…";
      if (!uploadedPhoto) {
        const result = await uploadAdminPhoto(selectedUpload, uploadId);
        if (version !== accessVersion) return;
        uploadedPhoto = result.image_file;
      }
      if (version !== accessVersion) return;
      values.image_file = uploadedPhoto;
      adminById("editor-status").textContent = "Saving…";
    }
    await saveAdminRoom(editingId || creatingId, values, !!editingId);
    if (version !== accessVersion) return;
    editor.close(); await reloadAfterWrite("Room saved. Booking now uses the updated details.", version);
  } catch (error) {
    if (version === accessVersion) adminById("editor-status").textContent = adminError(error);
  } finally { setAdminBusy(false); }
});
adminById("confirm-delete").addEventListener("click", async () => {
  if (adminBusy || !deletingRoom || !adminUserId) return;
  const version = accessVersion;
  setAdminBusy(true); adminById("delete-status").textContent = "Deleting…";
  try {
    await verifySameAdmin();
    if (version !== accessVersion) return;
    await deleteAdminRoom(deletingRoom.id);
    if (version !== accessVersion) return;
    deleteDialog.close(); await reloadAfterWrite("Room deleted.", version);
  } catch (error) {
    if (version === accessVersion) adminById("delete-status").textContent = adminError(error);
  } finally { setAdminBusy(false); }
});
adminById("edit-name").addEventListener("input", () => adminById("edit-name").setCustomValidity(""));
adminById("edit-image").addEventListener("change", () => { clearUpload(); previewImage(); adminById("editor-status").textContent = ""; });
adminById("edit-upload").addEventListener("change", selectUpload);
adminById("clear-upload").addEventListener("click", () => { clearUpload(); previewImage(); adminById("editor-status").textContent = ""; });
editor.addEventListener("close", clearUpload);
adminById("add-room").addEventListener("click", () => openEditor());
for (const id of ["refresh-rooms", "retry-access"]) adminById(id).addEventListener("click", checkAdminAccess);
for (const id of ["close-editor", "cancel-editor"]) adminById(id).addEventListener("click", () => { if (!adminBusy) editor.close(); });
adminById("cancel-delete").addEventListener("click", () => { if (!adminBusy) deleteDialog.close(); });
for (const dialog of [editor, deleteDialog]) dialog.addEventListener("cancel", event => { if (adminBusy) event.preventDefault(); });
for (const dialog of [editor, deleteDialog]) dismissOnBackdrop(dialog, () => !adminBusy);
document.addEventListener("hotel-auth-change", ({ detail }) => {
  if (detail.event === "SIGNED_OUT" || (adminUserId && detail.session?.user.id !== adminUserId)) {
    ++accessVersion; hideManagement();
    adminById("admin-status").textContent = "Your session changed. Sign in and check access again.";
  }
});
checkAdminAccess();
