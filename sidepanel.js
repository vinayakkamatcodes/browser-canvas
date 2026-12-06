const DEFAULT_LINKS = [
  { id: "1", label: "GitHub", url: "https://github.com" },
  { id: "2", label: "LinkedIn", url: "https://www.linkedin.com" },
  { id: "3", label: "Portfolio", url: "https://example.com" }
];

const gridEl = document.getElementById("canvas-grid");
const emptyEl = document.getElementById("empty-state");
const searchInput = document.getElementById("search-input");
const formEl = document.getElementById("link-form");
const formTitleEl = document.getElementById("form-title");
const toggleBtn = document.getElementById("toggle-form-btn");
const cancelBtn = document.getElementById("cancel-form-btn");
const labelInput = document.getElementById("label-input");
const urlInput = document.getElementById("url-input");

let editingId = null;
let copiedId = null;
let copyTimer = null;

async function getLinks() {
  const data = await chrome.storage.sync.get({ links: DEFAULT_LINKS });
  return data.links;
}

async function saveLinks(links) {
  await chrome.storage.sync.set({ links });
}

function getDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function getFaviconUrl(url) {
  try {
    const domain = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
  } catch {
    return "";
  }
}

function makeShortBadge(label) {
  return label.trim().slice(0, 2).toUpperCase() || "LN";
}

function openForm(link = null) {
  editingId = link ? link.id : null;
  formTitleEl.textContent = link ? "Edit Link" : "Add Link";
  labelInput.value = link ? link.label : "";
  urlInput.value = link ? link.url : "";
  formEl.classList.remove("hidden");
  labelInput.focus();
}

function closeForm() {
  editingId = null;
  formEl.reset();
  formEl.classList.add("hidden");
}

function createTileIcon(item) {
  const wrap = document.createElement("div");
  wrap.className = "icon-wrap";

  const img = document.createElement("img");
  img.className = "favicon";
  img.alt = "";
  img.src = getFaviconUrl(item.url);

  img.onerror = () => {
    wrap.innerHTML = "";
    const badge = document.createElement("span");
    badge.className = "fallback-badge";
    badge.textContent = makeShortBadge(item.label);
    wrap.appendChild(badge);
  };

  wrap.appendChild(img);
  return wrap;
}

async function render() {
  const allLinks = await getLinks();
  const query = searchInput.value.trim().toLowerCase();
  const filtered = query
    ? allLinks.filter(
        (x) =>
          x.label.toLowerCase().includes(query) ||
          x.url.toLowerCase().includes(query)
      )
    : allLinks;

  gridEl.innerHTML = "";
  emptyEl.classList.toggle("hidden", filtered.length > 0);

  for (const item of filtered) {
    const isCopied = item.id === copiedId;
    const tile = document.createElement("div");
    tile.className = isCopied ? "tile copied" : "tile";
    tile.setAttribute("role", "button");
    tile.setAttribute("tabindex", "0");

    const top = document.createElement("div");
    top.className = "tile-top";

    const iconWrap = createTileIcon(item);

    const actions = document.createElement("div");
    actions.className = "tile-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "icon-btn";
    editBtn.title = "Edit link";
    editBtn.textContent = "✎";
    editBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openForm(item);
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "icon-btn delete";
    delBtn.title = "Delete link";
    delBtn.textContent = "✕";
    delBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const updated = (await getLinks()).filter((x) => x.id !== item.id);
      await saveLinks(updated);
      render();
    });

    actions.append(editBtn, delBtn);
    top.append(iconWrap, actions);

    const body = document.createElement("div");
    body.className = "tile-body";

    const title = document.createElement("div");
    title.className = "tile-label";
    title.textContent = item.label;

    const domain = document.createElement("div");
    domain.className = "tile-url";
    domain.textContent = getDomain(item.url);

    const status = document.createElement("div");
    status.className = "tile-status";
    status.textContent = isCopied ? "✓ Copied" : "Copy link";

    body.append(title, domain, status);
    tile.append(top, body);

    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(item.url);
        copiedId = item.id;
        clearTimeout(copyTimer);
        render();
        copyTimer = setTimeout(() => {
          copiedId = null;
          render();
        }, 1200);
      } catch (err) {
        status.textContent = "Copy failed";
        console.error("Clipboard error:", err);
      }
    };

    tile.addEventListener("click", handleCopy);
    tile.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleCopy();
      }
    });

    gridEl.appendChild(tile);
  }
}

toggleBtn.addEventListener("click", () => {
  if (formEl.classList.contains("hidden")) {
    openForm();
  } else {
    closeForm();
  }
});

cancelBtn.addEventListener("click", closeForm);
searchInput.addEventListener("input", render);

formEl.addEventListener("submit", async (e) => {
  e.preventDefault();
  const label = labelInput.value.trim();
  const url = urlInput.value.trim();
  if (!label || !url) return;

  const links = await getLinks();
  if (editingId) {
    const idx = links.findIndex((x) => x.id === editingId);
    if (idx !== -1) {
      links[idx] = { ...links[idx], label, url };
    }
  } else {
    links.push({ id: crypto.randomUUID(), label, url });
  }

  await saveLinks(links);
  closeForm();
  render();
});

render();