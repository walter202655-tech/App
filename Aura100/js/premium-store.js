/* Premium Store runtime corrections and integrations.
 * Loaded after script.js so the Aura100 app instance already exists.
 */
(function () {
  "use strict";
  const app = window.app;
  if (!app) return;
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

  app.filterShopItems = function () {
    const query = (document.getElementById("shop-search")?.value || "").trim().toLocaleLowerCase("es");
    const category = document.getElementById("shop-category-filter")?.value || "all";
    document.querySelectorAll("#view-shop .shop-item-card").forEach(card => {
      const section = card.closest(".premium-product-section");
      const grid = card.closest(".shop-grid");
      const heading = grid?.previousElementSibling;
      const label = (heading?.textContent || "").toLowerCase();
      card.dataset.shopCategory = section ? "premium" : label.includes("anki") ? "anki" : label.includes("premium") ? "premium" : "consumables";
      const text = ((card.querySelector("h4")?.textContent || "") + " " + (card.querySelector("p")?.textContent || "")).toLocaleLowerCase("es");
      card.hidden = !(text.includes(query) && (category === "all" || category === card.dataset.shopCategory));
    });
    document.querySelectorAll("#view-shop .shop-grid").forEach(grid => {
      const visible = Array.from(grid.querySelectorAll(".shop-item-card")).some(card => !card.hidden);
      const section = grid.closest(".premium-product-section");
      if (section) section.hidden = !visible;
      if (grid.previousElementSibling?.classList.contains("section-title")) grid.previousElementSibling.hidden = !visible;
      grid.hidden = !visible;
    });
  };

  const originalRenderShop = app.renderShop.bind(app);
  app.renderShop = function () {
    originalRenderShop();
    this.filterShopItems();
    this.renderPremiumStoreDashboard();
  };

  const originalRenderPremiumWriting = app.renderPremiumWriting.bind(app);
  app.renderPremiumWriting = function () {
    originalRenderPremiumWriting();
    this.renderPremiumWritingHistory();
  };

  const originalSelectPremiumWritingWorkshop = app.selectPremiumWritingWorkshop.bind(app);
  app.selectPremiumWritingWorkshop = function (index) {
    originalSelectPremiumWritingWorkshop(index);
    this.renderPremiumWritingHistory();
  };

  app.renderPremiumWritingHistory = function () {
    const feedback = document.getElementById("premium-writing-feedback");
    if (!feedback) return;
    const history = Array.isArray(this.state.premiumWritingHistory) ? this.state.premiumWritingHistory : [];
    feedback.querySelector(".premium-writing-history")?.remove();
    if (!history.length) return;
    const rows = history.slice(0, 5).map(item =>
      '<li><span>' + escapeHTML(String(item.title || "Taller")) + '</span><strong>' +
      escapeHTML(String(item.score ?? "—")) + '%</strong><small>' +
      escapeHTML(new Date(item.date).toLocaleDateString("es-PE", { day: "2-digit", month: "short" })) +
      '</small></li>'
    ).join("");
    feedback.insertAdjacentHTML("beforeend",
      '<section class="premium-writing-history"><h4>Evaluaciones recientes</h4><ul>' + rows + '</ul></section>'
    );
  };

  app.evaluatePremiumWriting = async function () {
    const input = document.getElementById("premium-writing-response");
    const feedback = document.getElementById("premium-writing-feedback");
    const button = document.getElementById("premium-writing-submit");
    const text = String(input?.value || "").trim();
    const words = text ? text.split(/\\s+/).length : 0;
    if (words < 120 || words > 220) {
      if (feedback) feedback.textContent = "La tarea requiere entre 120 y 220 palabras. Tu texto tiene " + words + ".";
      return;
    }
    if (this.premiumWritingBusy) return;
    if (!window.Aura100AI || typeof window.Aura100AI.evaluateWriting !== "function") {
      if (feedback) feedback.textContent = "El servicio de evaluación no está disponible. Comprueba la conexión e inténtalo más tarde.";
      return;
    }
    const workshop = this.premiumWritingWorkshops()[this.currentPremiumWritingWorkshop] || this.premiumWritingWorkshops()[0];
    if (!workshop) {
      if (feedback) feedback.textContent = "No se encontró el taller seleccionado. Vuelve a elegir una tarea.";
      return;
    }
    const submissionKey = String(this.currentPremiumWritingWorkshop) + ":" + text.toLocaleLowerCase("en").replace(/\\s+/g, " ");
    if (this.premiumWritingLastSubmission === submissionKey) {
      if (feedback) feedback.textContent = "Este mismo texto ya fue evaluado. Modifica tu respuesta para realizar un nuevo intento.";
      return;
    }
    this.premiumWritingBusy = true;
    if (button) button.disabled = true;
    if (feedback) feedback.textContent = "Evaluando organización, vocabulario, gramática y cumplimiento de la tarea...";
    const typeMap = { essay: "essay", report: "report", proposal: "other", review: "review", article: "article", "formal email": "email" };
    try {
      const evaluation = await window.Aura100AI.evaluateWriting({
        text,
        taskType: typeMap[workshop.type.toLowerCase()] || "other",
        level: this.state.targetCefr || "C1",
        taskPrompt: "[WRITING_PRO_WORKSHOP] " + workshop.prompt + " Target length: 120-220 words.",
        language: "es"
      });
      const score = Number.isFinite(Number(evaluation.overallScore)) ? Math.max(0, Math.min(100, Math.round(Number(evaluation.overallScore)))) : null;
      const summary = String(evaluation.summary || "Evaluación completada.");
      const nextSteps = Array.isArray(evaluation.nextSteps) ? evaluation.nextSteps.slice(0, 5) : [];
      if (feedback) feedback.innerHTML = '<div class="premium-writing-feedback"><strong>Resultado formativo: ' + escapeHTML(score === null ? "—" : String(score)) + '%</strong><p>' + escapeHTML(summary) + '</p><ul>' + nextSteps.map(step => '<li>' + escapeHTML(String(step)) + '</li>').join("") + '</ul><small>Evaluación orientativa generada por IA; no es una calificación oficial.</small></div>';
      this.state.premiumWritingSubmissions = (this.state.premiumWritingSubmissions || 0) + 1;
      if (!Array.isArray(this.state.premiumWritingHistory)) this.state.premiumWritingHistory = [];
      this.state.premiumWritingHistory.unshift({
        title: workshop.title,
        score,
        date: new Date().toISOString(),
        level: this.state.targetCefr || "C1"
      });
      this.state.premiumWritingHistory = this.state.premiumWritingHistory.slice(0, 10);
      this.premiumWritingLastSubmission = submissionKey;
      this.saveState();
      this.renderPremiumWritingHistory();
    } catch (error) {
      if (feedback) feedback.textContent = "No se pudo evaluar el texto. Comprueba la conexión con la IA e inténtalo de nuevo.";
    } finally {
      this.premiumWritingBusy = false;
      const currentButton = document.getElementById("premium-writing-submit");
      if (currentButton) currentButton.disabled = false;
    }
  };
})();
