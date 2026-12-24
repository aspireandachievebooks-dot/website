(() => {
  "use strict";

  // Supabase publishable key is intended for browser applications.
  // Public data access is restricted by database grants and Row Level Security.
  const SUPABASE_URL = "https://xnbnhaqbwvysdgxqlrmj.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_lD2kyxCWu10iY450OAQxZg_aRt1IeYA";
  const WHATSAPP_NUMBER = "919640394677";
  const PAGE_SIZE = 60;

  const elements = {
    grid: document.getElementById("book-grid"),
    search: document.getElementById("book-search"),
    status: document.getElementById("catalogue-status"),
    count: document.getElementById("book-count"),
    empty: document.getElementById("empty-state"),
    loadMore: document.getElementById("load-more"),
    audienceButtons: document.querySelectorAll("[data-filter]"),
    category: document.getElementById("category-filter"),
    dialog: document.getElementById("book-dialog"),
    dialogContent: document.getElementById("dialog-content")
  };

  let allBooks = [];
  let visibleLimit = PAGE_SIZE;
  let selectedAudience = "all";

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  const formatPrice = (value) => {
    if (value === null || value === undefined || value === "") return "Price on request";
    const amount = Number(value);
    return Number.isFinite(amount)
      ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount)
      : "Price on request";
  };

  const whatsappUrl = (book) => {
    const message = "Hello Aspire & Achieve Books, I am interested in purchasing " +
      '"' + (book.title || "this book") + '"' +
      (book.book_code ? " (Book code: " + book.book_code + ")" : "") +
      ". Is it available?";
    return "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(message);
  };

  function booksForSelectedMode() {
    if (selectedAudience === "library") {
      return allBooks.filter((book) => (book.category || "").toLocaleLowerCase().includes("library"));
    }
    if (selectedAudience === "reminder") {
      return allBooks.filter((book) => (book.category || "").trim().toLocaleLowerCase() === "reminder books");
    }
    return allBooks.filter(matchesAudience);
  }

  function populateCategories() {
    // Category choices are generated dynamically from the books in the selected mode.
    const categories = [...new Set(
      booksForSelectedMode().map((book) => (book.category || "").trim()).filter(Boolean)
    )].sort((a, b) => a.localeCompare(b));

    const defaultLabel = selectedAudience === "library"
      ? "All Library Categories"
      : selectedAudience === "reminder"
        ? "All Reminder Books"
        : "All Categories";

    elements.category.innerHTML = '<option value="">'+ defaultLabel +'</option>' +
      categories.map((category) =>
        '<option value="' + escapeHtml(category) + '">' + escapeHtml(category) + '</option>'
      ).join("");
  }

  function matchesAudience(book) {
    const ageGroup = (book.age_group || "").trim().toLocaleLowerCase();
    if (selectedAudience === "adults") return ageGroup === "adults";
    // Kids includes non-adult age groups such as "13–18 Years".
    if (selectedAudience === "kids") return ageGroup !== "" && ageGroup !== "adults";
    if (selectedAudience === "library") return (book.category || "").toLocaleLowerCase().includes("library");
    if (selectedAudience === "reminder") return (book.category || "").trim().toLocaleLowerCase() === "reminder books";
    return true;
  }

  function renderBooks() {
    const term = elements.search.value.trim().toLocaleLowerCase();
    const selectedCategory = elements.category.value;

    const filtered = allBooks.filter((book) => {
      const searchableText = [book.title, book.author, book.category, book.language]
        .filter(Boolean).join(" ").toLocaleLowerCase();
      const matchesSearch = searchableText.includes(term);
      const matchesCategory = !selectedCategory || book.category === selectedCategory;
      return matchesSearch && matchesCategory && matchesAudience(book);
    });

    const shown = filtered.slice(0, visibleLimit);
    elements.count.textContent = filtered.length + (filtered.length === 1 ? " book" : " books");

    elements.grid.innerHTML = shown.map((book) => {
      const cover = book.image_url
        ? '<img src="' + escapeHtml(book.image_url) + '" alt="' + escapeHtml(book.title) + '" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false">' +
          '<span class="cover-placeholder" hidden>Book cover unavailable</span>'
        : '<span class="cover-placeholder">Book cover unavailable</span>';

      return '<article class="book-card">' +
        '<div class="cover-wrap">' + cover + '</div>' +
        '<div class="book-info">' +
          '<h3 class="book-title">' + escapeHtml(book.title) + '</h3>' +
          '<p class="book-author">' + escapeHtml(book.author || "Author not listed") + '</p>' +
          '<div class="book-actions">' +
            '<button class="view-button" type="button" data-view="' + escapeHtml(book.id) + '">View</button>' +
            '<a class="enquire-button" href="' + escapeHtml(whatsappUrl(book)) + '" target="_blank" rel="noopener">Enquire</a>' +
          '</div>' +
        '</div></article>';
    }).join("");

    elements.empty.hidden = filtered.length !== 0;
    elements.loadMore.hidden = shown.length >= filtered.length;
  }

  function updateAudienceButtons() {
    elements.audienceButtons.forEach((button) => {
      const isSelected = button.dataset.filter === selectedAudience;
      button.classList.toggle("active", isSelected);
      button.setAttribute("aria-pressed", String(isSelected));
    });
  }

  function showBookDetails(book) {
    const image = book.image_url
      ? '<img src="' + escapeHtml(book.image_url) + '" alt="' + escapeHtml(book.title) + ' cover">'
      : '<div class="cover-placeholder">Book cover unavailable</div>';
    const details = [
      book.author ? "<p><strong>Author:</strong> " + escapeHtml(book.author) + "</p>" : "",
      book.category ? "<p><strong>Category:</strong> " + escapeHtml(book.category) + "</p>" : "",
      book.language ? "<p><strong>Language:</strong> " + escapeHtml(book.language) + "</p>" : "",
      book.age_group ? "<p><strong>Age group:</strong> " + escapeHtml(book.age_group) + "</p>" : "",
      book.recommended_for ? "<p><strong>Recommended for:</strong> " + escapeHtml(book.recommended_for) + "</p>" : "",
      book.description ? '<p class="dialog-description">' + escapeHtml(book.description) + "</p>" : ""
    ].join("");

    elements.dialogContent.innerHTML =
      '<div class="dialog-book"><div>' + image + '</div><div>' +
      '<h2 id="dialog-title">' + escapeHtml(book.title) + '</h2>' +
      '<div class="dialog-meta">' + details + '</div>' +
      '<a class="whatsapp-button" href="' + escapeHtml(whatsappUrl(book)) + '" target="_blank" rel="noopener">Enquire on WhatsApp</a>' +
      '</div></div>';
    elements.dialog.showModal();
  }

  async function loadBooks() {
    if (!window.supabase || !window.supabase.createClient) {
      throw new Error("The catalogue service could not be loaded. Please refresh the page.");
    }

    const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    const { data, error } = await supabaseClient
      .from("books")
      .select("id,book_code,title,author,category,language,mrp,selling_price,image_url,description,age_group,recommended_for")
      .eq("available", true)
      .order("title", { ascending: true });

    if (error) throw error;
    allBooks = data || [];
    populateCategories();
    elements.status.hidden = true;
    renderBooks();

    if (allBooks.length === 0) {
      elements.status.hidden = false;
      elements.status.textContent = "There are no available books to display right now.";
    }
  }

  elements.search.addEventListener("input", () => {
    visibleLimit = PAGE_SIZE;
    renderBooks();
  });

  elements.audienceButtons.forEach((button) => {
    button.addEventListener("click", () => {
      selectedAudience = button.dataset.filter;
      visibleLimit = PAGE_SIZE;
      populateCategories();
      updateAudienceButtons();
      renderBooks();
    });
  });

  elements.category.addEventListener("change", () => {
    visibleLimit = PAGE_SIZE;
    renderBooks();
  });

  elements.loadMore.addEventListener("click", () => {
    visibleLimit += PAGE_SIZE;
    renderBooks();
  });

  elements.grid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-view]");
    if (!button) return;
    const book = allBooks.find((item) => String(item.id) === button.dataset.view);
    if (book) showBookDetails(book);
  });

  elements.dialog.querySelector(".dialog-close").addEventListener("click", () => elements.dialog.close());
  elements.dialog.addEventListener("click", (event) => {
    if (event.target === elements.dialog) elements.dialog.close();
  });
  document.getElementById("current-year").textContent = new Date().getFullYear();

  loadBooks().catch((error) => {
    console.error("Catalogue loading error:", error);
    elements.status.hidden = false;
    elements.status.classList.add("error");
    elements.status.textContent = "We couldn't load the book catalogue right now. Please try again later or contact us on WhatsApp.";
  });
})();
