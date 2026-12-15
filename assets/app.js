(function () {
  var activeFilter = "all";
  var search = document.getElementById("claimSearch");
  var sort = document.getElementById("claimSort");
  var note = document.getElementById("claimFilterNote");
  var list = document.getElementById("claimList");
  var copyBtn = document.getElementById("copyContract");
  var contract = document.getElementById("contractAddress");

  function cards() {
    return Array.prototype.slice.call(document.querySelectorAll("[data-claim-card]"));
  }

  function matches(card, query) {
    if (activeFilter === "final" && card.getAttribute("data-finality") !== "final") return false;
    if (activeFilter === "provisional" && card.getAttribute("data-finality") !== "provisional") return false;
    if (activeFilter === "awarded" && card.getAttribute("data-awarded") !== "yes") return false;
    if (activeFilter === "none" && card.getAttribute("data-awarded") !== "no") return false;
    if (query && (card.getAttribute("data-search") || "").indexOf(query) === -1) return false;
    return true;
  }

  function apply() {
    var all = cards();
    if (!all.length) return;
    var query = search ? search.value.trim().toLowerCase() : "";
    var visible = 0;
    all.forEach(function (card) {
      var show = matches(card, query);
      card.classList.toggle("isHidden", !show);
      if (show) visible += 1;
    });
    if (note) {
      note.textContent = "Showing " + visible + " of " + all.length +
        " claims read from chain. Filters act in this browser only and never change contract state.";
    }
  }

  function reorder() {
    if (!list || !sort) return;
    var all = cards();
    if (!all.length) return;
    var mode = sort.value;
    all.sort(function (a, b) {
      if (mode === "payout") return Number(b.getAttribute("data-payout") || 0) - Number(a.getAttribute("data-payout") || 0);
      if (mode === "oldest") return Number(a.getAttribute("data-claim-id") || 0) - Number(b.getAttribute("data-claim-id") || 0);
      return Number(b.getAttribute("data-claim-id") || 0) - Number(a.getAttribute("data-claim-id") || 0);
    });
    all.forEach(function (card) { list.appendChild(card); });
    apply();
  }

  document.querySelectorAll(".filterBtn").forEach(function (button) {
    button.addEventListener("click", function () {
      activeFilter = button.getAttribute("data-filter") || "all";
      document.querySelectorAll(".filterBtn").forEach(function (other) {
        other.classList.toggle("isActive", other === button);
      });
      apply();
    });
  });

  if (search) search.addEventListener("input", apply);
  if (sort) sort.addEventListener("change", reorder);
  document.addEventListener("claimsRendered", reorder);

  if (copyBtn && contract) {
    copyBtn.addEventListener("click", function () {
      var text = contract.textContent.trim();
      function done() {
        copyBtn.textContent = "Copied";
        window.setTimeout(function () { copyBtn.textContent = "Copy"; }, 1600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(function () {
          copyBtn.textContent = "Copy failed";
        });
      } else {
        copyBtn.textContent = "Copy unavailable";
      }
    });
  }
})();
