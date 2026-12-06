(() => {
  const ROOT_ID = "lc-floating-root";
  const existing = document.getElementById(ROOT_ID);
  if (existing) {
    existing.classList.toggle("lc-hidden");
    return;
  }

  const DEFAULT_LINKS = [
    { id: "1", label: "GitHub", url: "https://github.com" },
    { id: "2", label: "LinkedIn", url: "https://www.linkedin.com" },
    { id: "3", label: "Portfolio", url: "https://example.com" }
  ];

  let activeTab = "links";
  let copiedId = null;

  const root = document.createElement("div");
  root.id = ROOT_ID;
  root.innerHTML = `
    <div class="lc-header" id="lc-drag-handle" title="Drag to move • Drag bottom-right corner to resize">
      <div class="lc-title-wrap">
        <span class="lc-dot"></span>
        <span class="lc-title">Link & Note Canvas</span>
      </div>
      <div class="lc-header-btns">
        <button type="button" class="lc-icon-btn" id="lc-close-btn" title="Hide">✕</button>
      </div>
    </div>

    <div class="lc-tabs">
      <button type="button" class="lc-tab active" data-tab="links">Links</button>
      <button type="button" class="lc-tab" data-tab="notes">Sticky Notes</button>
    </div>

    <div class="lc-body">
      <div id="lc-links-view">
        <div class="lc-row" style="margin-bottom:10px;">
          <input id="lc-search" class="lc-input" type="search" placeholder="Filter links..." />
          <button id="lc-toggle-add" class="lc-btn-primary" type="button">+ Link</button>
        </div>

        <form id="lc-add-form" class="lc-form lc-hidden" style="margin-bottom:10px;">
          <input id="lc-label" class="lc-input" type="text" placeholder="Label (e.g. LinkedIn)" required />
          <input id="lc-url" class="lc-input" type="url" placeholder="https://..." required />
          <button type="submit" class="lc-btn-primary">Save Link</button>
        </form>

        <div id="lc-grid" class="lc-grid"></div>
      </div>

      <div id="lc-notes-view" class="lc-hidden">
        <div class="lc-form" style="margin-bottom:10px;">
          <textarea id="lc-note-input" class="lc-textarea" placeholder="Write a quick sticky note... (Ctrl+Enter to save)"></textarea>
          <button id="lc-save-note" type="button" class="lc-btn-primary">Save Sticky Note</button>
        </div>
        <div id="lc-notes-list" class="lc-notes-list"></div>
      </div>
    </div>
    <span class="lc-resize-hint">◢</span>
  `;

  document.body.appendChild(root);
  console.log("[LinkCanvas] content.js executing on:", window.location.href);
  console.log("[LinkCanvas] #lc-floating-root mounted on page");

  // Draggable header logic
  const header = root.querySelector("#lc-drag-handle");
  let isDragging = false;
  let offsetX = 0;
  let offsetY = 0;

  header.addEventListener("mousedown", (e) => {
    if (e.target.closest("button")) return;
    isDragging = true;
    const rect = root.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    root.style.right = "auto";
    root.style.left = `${rect.left}px`;
    root.style.top = `${rect.top}px`;
  });

  window.addEventListener("mousemove", (e) => {
    if (!isDragging) return;
    const x = Math.max(8, Math.min(window.innerWidth - 100, e.clientX - offsetX));
    const y = Math.max(8, Math.min(window.innerHeight - 60, e.clientY - offsetY));
    root.style.left = `${x}px`;
    root.style.top = `${y}px`;
  });

  window.addEventListener("mouseup", () => {
    isDragging = false;
  });

  root.querySelector("#lc-close-btn").addEventListener("click", () => {
    root.classList.add("lc-hidden");
  });

  // Tab switching
  const tabs = root.querySelectorAll(".lc-tab");
  const linksView = root.querySelector("#lc-links-view");
  const notesView = root.querySelector("#lc-notes-view");

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activeTab = tab.dataset.tab;
      tabs.forEach((t) => t.classList.toggle("active", t === tab));
      linksView.classList.toggle("lc-hidden", activeTab !== "links");
      notesView.classList.toggle("lc-hidden", activeTab !== "notes");
    });
  });

  async function getState() {
    return chrome.storage.sync.get({ links: DEFAULT_LINKS, notes: [] });
  }

  function getFaviconUrl(url) {
    try {
      const domain = new URL(url).hostname;
      return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
    } catch {
      return "";
    }
  }

  async function renderLinks() {
    const { links } = await getState();
    const q = root.querySelector("#lc-search").value.trim().toLowerCase();
    const filtered = q
      ? links.filter((x) => x.label.toLowerCase().includes(q) || x.url.toLowerCase().includes(q))
      : links;

    const grid = root.querySelector("#lc-grid");
    grid.innerHTML = "";

    for (const item of filtered) {
      const isCopied = copiedId === item.id;
      const tile = document.createElement("div");
      tile.className = isCopied ? "lc-tile copied" : "lc-tile";

      const top = document.createElement("div");
      top.className = "lc-tile-top";

      const iconBox = document.createElement("div");
      iconBox.className = "lc-favicon-box";
      const img = document.createElement("img");
      img.src = getFaviconUrl(item.url);
      img.onerror = () => {
        iconBox.innerHTML = `<span class="lc-badge">${item.label.slice(0, 2).toUpperCase()}</span>`;
      };
      iconBox.appendChild(img);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "lc-icon-btn";
      delBtn.textContent = "✕";
      delBtn.title = "Delete";
      delBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const curr = await getState();
        await chrome.storage.sync.set({
          links: curr.links.filter((x) => x.id !== item.id)
        });
        renderLinks();
      });

      top.append(iconBox, delBtn);

      const label = document.createElement("div");
      label.className = "lc-tile-label";
      label.textContent = item.label;

      const status = document.createElement("div");
      status.className = "lc-tile-status";
      status.textContent = isCopied ? "✓ Copied!" : "Click to copy";

      tile.append(top, label, status);

      tile.addEventListener("click", async () => {
        await navigator.clipboard.writeText(item.url);
        copiedId = item.id;
        renderLinks();
        setTimeout(() => {
          copiedId = null;
          renderLinks();
        }, 1200);
      });

      grid.appendChild(tile);
    }
  }

  async function renderNotes() {
    const { notes } = await getState();
    const list = root.querySelector("#lc-notes-list");
    list.innerHTML = "";

    for (const note of notes) {
      const card = document.createElement("div");
      card.className = "lc-note-card";

      const text = document.createElement("div");
      text.className = "lc-note-text";
      text.textContent = note.text;

      const footer = document.createElement("div");
      footer.className = "lc-note-footer";

      const date = document.createElement("span");
      date.textContent = new Date(note.createdAt).toLocaleDateString([], {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });

      const actions = document.createElement("div");
      actions.className = "lc-note-actions";

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "lc-mini-btn";
      copyBtn.textContent = copiedId === note.id ? "Copied!" : "Copy";
      copyBtn.addEventListener("click", async () => {
        await navigator.clipboard.writeText(note.text);
        copiedId = note.id;
        renderNotes();
        setTimeout(() => {
          copiedId = null;
          renderNotes();
        }, 1200);
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "lc-mini-btn";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", async () => {
        const curr = await getState();
        await chrome.storage.sync.set({
          notes: curr.notes.filter((n) => n.id !== note.id)
        });
        renderNotes();
      });

      actions.append(copyBtn, delBtn);
      footer.append(date, actions);
      card.append(text, footer);
      list.appendChild(card);
    }
  }

  // Link form handlers
  const addForm = root.querySelector("#lc-add-form");
  root.querySelector("#lc-toggle-add").addEventListener("click", () => {
    addForm.classList.toggle("lc-hidden");
    if (!addForm.classList.contains("lc-hidden")) {
      root.querySelector("#lc-label").focus();
    }
  });

  addForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const label = root.querySelector("#lc-label").value.trim();
    const url = root.querySelector("#lc-url").value.trim();
    if (!label || !url) return;

    const { links } = await getState();
    links.push({ id: crypto.randomUUID(), label, url });
    await chrome.storage.sync.set({ links });
    addForm.reset();
    addForm.classList.add("lc-hidden");
    renderLinks();
  });

  root.querySelector("#lc-search").addEventListener("input", renderLinks);

  // Sticky note save handlers
  const noteInput = root.querySelector("#lc-note-input");
  async function saveNote() {
    const text = noteInput.value.trim();
    if (!text) return;
    const { notes } = await getState();
    notes.unshift({
      id: crypto.randomUUID(),
      text,
      createdAt: Date.now()
    });
    await chrome.storage.sync.set({ notes });
    noteInput.value = "";
    renderNotes();
  }

  root.querySelector("#lc-save-note").addEventListener("click", saveNote);
  noteInput.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      saveNote();
    }
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === "TOGGLE_LINK_CANVAS") {
        console.log("[LinkCanvas] toggling floating root visibility");
      root.classList.toggle("lc-hidden");
      if (!root.classList.contains("lc-hidden")) {
        renderLinks();
        renderNotes();
      }
    }
  });

  renderLinks();
  renderNotes();
})();