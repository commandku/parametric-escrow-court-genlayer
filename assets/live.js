import { createClient } from "https://esm.sh/genlayer-js@2.2.1";
import { studionet } from "https://esm.sh/genlayer-js@2.2.1/chains";

// Deployed Studio contract address.
const CONTRACT = "0x6d2dd1FeD70a6f9392432302C63C4342dFF74078";
const CHAIN_ID = 61999;

const $ = (id) => document.getElementById(id);
const els = {
  status: $("liveStatus"),
  contract: $("contractAddress"),
  invariantBadge: $("invariantBadge"),
  healthValue: $("healthValue"),
  poolBar: $("poolBar"),
  legendAvailable: $("legendAvailable"),
  legendReserved: $("legendReserved"),
  legendPaid: $("legendPaid"),
  invariantValues: $("invariantValues"),
  bondValues: $("bondValues"),
  policyList: $("policyList"),
  claimList: $("claimList"),
  policyCountBadge: $("policyCountBadge"),
  claimCountBadge: $("claimCountBadge"),
  rpcLog: $("rpcLog"),
  refreshBtn: $("refreshBtn"),
};

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function safeUrl(value) {
  try {
    const url = new URL(String(value ?? ""));
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

function num(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function fmt(value) {
  const parsed = num(value);
  if (parsed === null) return value === "" || value == null ? "Not recorded" : String(value);
  return parsed.toLocaleString("en-US", { maximumFractionDigits: 6 });
}

function credits(value) {
  const parsed = num(value);
  return parsed === null ? fmt(value) : fmt(parsed) + " simulated credits";
}

function percent(value) {
  const parsed = num(value);
  return parsed === null ? "Not recorded" : fmt(Math.round(parsed * 10) / 10) + " percent";
}

function present(value) {
  return value !== null && value !== undefined && String(value).trim() !== "";
}

function setText(id, value) {
  const node = $(id);
  if (node) node.textContent = value;
}

function logRpc(title, detail, latencyMs, kind) {
  if (!els.rpcLog) return;
  const item = document.createElement("li");
  const time = new Date().toLocaleTimeString("en-GB", { hour12: false });
  const latency = latencyMs === null ? "No call made" : Math.round(latencyMs) + " ms";
  const latencyClass = kind === "wait" ? "rpcLatency rpcWait" : kind === "fail" ? "rpcLatency rpcFail" : "rpcLatency";
  item.innerHTML =
    "<time>" + esc(time) + "</time>" +
    '<span class="rpcMain"><strong>' + esc(title) + "</strong> " + esc(detail) + "</span>" +
    '<span class="' + latencyClass + '">' + esc(latency) + "</span>";
  els.rpcLog.prepend(item);
  while (els.rpcLog.children.length > 30) els.rpcLog.lastElementChild.remove();
}

function setStatus(text, kind) {
  els.status.textContent = text;
  els.status.className = "pill " + (kind === "live" ? "pillLive" : kind === "error" ? "pillError" : "pillWait");
}

function verdictClass(verdict) {
  const upper = String(verdict ?? "").toUpperCase();
  if (upper.includes("APPROV") || upper === "FULL") return "verdictApproved";
  if (upper.includes("PARTIAL")) return "verdictPartial";
  if (upper.includes("DEN") || upper.includes("REJECT")) return "verdictDenied";
  return "";
}

function statusClass(status) {
  const upper = String(status ?? "").toUpperCase();
  if (upper === "FINALIZED" || upper === "SETTLED") return "statusFinal";
  if (upper.includes("APPEAL")) return "statusAppealed";
  if (upper.includes("ACTIVE")) return "statusActive";
  if (upper.includes("EXPIRED")) return "statusExpired";
  if (upper.includes("CLOSED")) return "statusClosed";
  if (upper.includes("OPEN")) return "statusOpen";
  if (upper.includes("PENDING")) return "statusPending";
  return "";
}

function claimStatus(claim) {
  return String(claim.status ?? "").toUpperCase();
}

function isFinal(claim) {
  return claimStatus(claim) === "FINALIZED";
}

function pretty(value) {
  return String(value ?? "").replace(/_/g, " ");
}

function finalityLabel(claim) {
  const status = claimStatus(claim);
  if (status === "FINALIZED") return "Final and settled";
  if (status === "APPEAL_DECIDED") return "Appeal decided, awaiting final settlement";
  if (status === "APPEALED") return "Appeal in progress";
  if (status === "DECIDED") return "Provisional verdict, appeal window open";
  if (status === "FILED") return "Filed, awaiting judgement";
  return present(claim.verdict) ? "Provisional verdict" : "Awaiting judgement";
}

function effectiveVerdict(claim) {
  return present(claim.final_verdict) ? claim.final_verdict : claim.verdict;
}

function effectivePercent(claim) {
  // final_payout_percent defaults to zero in the contract, so it only counts
  // once a final verdict has actually been recorded.
  return present(claim.final_verdict) ? claim.final_payout_percent : claim.payout_percent;
}

function decided(claim) {
  return present(effectiveVerdict(claim)) && num(effectivePercent(claim)) !== null;
}

function fact(label, value, note, wide) {
  return '<div class="fact' + (wide ? " wideFact" : "") + '"><span>' + esc(label) + "</span><strong>" +
    esc(value) + "</strong>" + (note ? "<small>" + esc(note) + "</small>" : "") + "</div>";
}

function quoteBox(label, quote) {
  if (!present(quote)) return "";
  return '<div class="quoteBox"><span>' + esc(label) + "</span>&ldquo;" + esc(quote) + "&rdquo;</div>";
}

function evidenceLink(label, value) {
  const href = safeUrl(value);
  if (!href) return "";
  return '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + "</a>";
}

function renderPolicies(policies) {
  els.policyCountBadge.textContent = policies.length + (policies.length === 1 ? " policy on chain" : " policies on chain");
  if (!policies.length) {
    els.policyList.innerHTML = '<div class="emptyState"><strong>No policies recorded yet.</strong><p>The live read succeeded and returned an empty policy register.</p></div>';
    return;
  }
  els.policyList.innerHTML = policies.map((policy) => {
    const link = evidenceLink("Open policy page", policy.policy_url);
    return '<article class="policyCard">' +
      '<div class="cardTop"><div><h3>' + esc(policy.name || "Unnamed policy") + '</h3>' +
      '<p class="cardMeta">Policy ' + esc(policy.id ?? "Not recorded") + "</p></div>" +
      '<span class="statusBadge ' + statusClass(policy.status) + '">' + esc(pretty(policy.status) || "Status not recorded") + "</span></div>" +
      '<p class="cardText"><strong>Trigger.</strong> ' + esc(policy.trigger || "Not recorded") + "</p>" +
      '<div class="factGrid">' +
        fact("Threshold", present(policy.threshold) ? String(policy.threshold) : "Not recorded") +
        fact("Shared cost", percent(policy.shared_cost_percent), "borne by the claimant") +
        fact("Coverage", credits(policy.coverage), "maximum simulated award") +
        fact("Premium", credits(policy.premium), "simulated accounting") +
        fact("Start day", present(policy.start_day) ? "Day " + fmt(policy.start_day) : "Not recorded") +
        fact("Expiry day", present(policy.expiry_day) ? "Day " + fmt(policy.expiry_day) : "Not recorded") +
        fact("Exclusions", present(policy.exclusions) ? String(policy.exclusions) : "None recorded", "", true) +
      "</div>" +
      (link ? '<div class="evidenceLinks">' + link + "</div>" : '<p class="finePrint">No public policy page link recorded.</p>') +
      "</article>";
  }).join("");
}

function renderClaims(claims, policies) {
  const policyById = new Map(policies.map((policy) => [String(policy.id), policy]));
  els.claimCountBadge.textContent = claims.length + (claims.length === 1 ? " claim on chain" : " claims on chain");
  if (!claims.length) {
    els.claimList.innerHTML = '<div class="emptyState"><strong>No claims recorded yet.</strong><p>The live read succeeded and returned an empty claim docket.</p></div>';
    return;
  }
  els.claimList.innerHTML = claims.slice().reverse().map((claim) => {
    const final = isFinal(claim);
    const verdict = effectiveVerdict(claim);
    const payoutPercent = effectivePercent(claim);
    const payoutNumber = num(payoutPercent);
    const policy = policyById.get(String(claim.policy_id));
    const disagreement = num(claim.disagreement_score);
    const disagreementWidth = disagreement === null || !present(claim.verdict) ? null : Math.max(0, Math.min(100, disagreement));
    const awarded = decided(claim) && payoutNumber > 0;
    const searchText = [claim.id, claim.claim_key, claim.summary, claim.status, verdict, policy ? policy.name : ""].join(" ").toLowerCase();
    const links = [
      evidenceLink("Policy page", policy ? policy.policy_url : ""),
      evidenceLink("Incident evidence", claim.incident_url),
      evidenceLink("Second source", claim.second_url),
      evidenceLink("Counter evidence", claim.counter_url),
    ].filter(Boolean).join("");

    return '<article class="claimCard" data-claim-card data-finality="' + (final ? "final" : "provisional") +
      '" data-awarded="' + (awarded ? "yes" : decided(claim) ? "no" : "undecided") +
      '" data-claim-id="' + esc(num(claim.id) ?? 0) + '" data-payout="' + esc(payoutNumber ?? 0) +
      '" data-search="' + esc(searchText) + '">' +
      '<div class="cardTop"><div><h3>' + esc(claim.summary || "Claim summary not recorded") + "</h3>" +
      '<p class="cardMeta">Claim ' + esc(claim.id ?? "Not recorded") + " · Policy " + esc(claim.policy_id ?? "Not recorded") +
      (policy && present(policy.name) ? " · " + esc(policy.name) : "") + "</p>" +
      '<p class="cardMeta">Claim key <code>' + esc(claim.claim_key || "Not recorded") + "</code></p></div>" +
      '<span class="statusBadge ' + statusClass(claim.status) + '">' + esc(pretty(claim.status) || "Status not recorded") + "</span></div>" +

      '<div class="verdictRow">' +
        '<span class="verdictBadge ' + verdictClass(verdict) + '">' + esc(present(verdict) ? String(verdict) : "Awaiting verdict") + "</span>" +
        '<span class="verdictBadge ' + (final ? "finalityFinal" : "finalityProvisional") + '">' +
          esc(finalityLabel(claim)) + "</span>" +
        (present(claim.final_verdict) && present(claim.verdict) && String(claim.final_verdict) !== String(claim.verdict)
          ? '<span class="verdictBadge">Initial verdict ' + esc(claim.verdict) + "</span>" : "") +
      "</div>" +

      '<div class="awardLine"><span>' + (final ? "Awarded credits paid" : "Awarded share before settlement") +
        "<small>simulated accounting, never cash</small></span><strong>" +
        esc(final ? credits(claim.payout_amount) : decided(claim) ? percent(payoutPercent) + " of coverage" : "Awaiting verdict") +
        "<small>" + esc(final ? percent(payoutPercent) + " of coverage, settled on chain"
          : "recorded payout amount so far " + credits(claim.payout_amount) + ", credits move only at final settlement") +
        "</small></strong></div>" +

      '<div class="factGrid">' +
        fact("Provisional payout", present(claim.verdict) ? percent(claim.payout_percent) : "Awaiting judgement") +
        fact("Final payout", present(claim.final_verdict) ? percent(claim.final_payout_percent) : "Not decided yet") +
        fact("Claim bond", credits(claim.claim_bond)) +
        fact("Appeal bond", present(claim.appeal_bond) && num(claim.appeal_bond) > 0 ? credits(claim.appeal_bond) : "No appeal bond recorded") +
        fact("Disagreement score", present(claim.verdict) ? fmt(claim.disagreement_score) + " of 100" : "Awaiting judgement", "zero means sources agree, 100 means direct contradiction") +
        fact("Claimant", present(claim.claimant) ? String(claim.claimant) : "Not recorded") +
      "</div>" +
      (disagreementWidth === null ? "" : '<div class="disagreeBar" role="img" aria-label="Disagreement score bar"><i style="width:' + disagreementWidth + '%"></i></div>') +

      (present(claim.reasoning) ? '<p class="cardText"><strong>Validator reasoning.</strong> ' + esc(claim.reasoning) + "</p>" : "") +
      (present(claim.appeal_reasoning) ? '<p class="cardText"><strong>Appeal reasoning.</strong> ' + esc(claim.appeal_reasoning) + "</p>" : "") +
      quoteBox("Policy quote", claim.policy_quote) +
      quoteBox("Incident quote", claim.incident_quote) +
      quoteBox("Second source quote", claim.second_quote) +
      (links ? '<div class="evidenceLinks">' + links + "</div>" : '<p class="finePrint">No evidence links recorded.</p>') +
      "</article>";
  }).join("");
  document.dispatchEvent(new CustomEvent("claimsRendered"));
}

function renderTiers(claims) {
  const counts = { full: 0, major: 0, minor: 0, none: 0 };
  claims.forEach((claim) => {
    if (!decided(claim)) return;
    const value = num(effectivePercent(claim));
    if (value >= 100) counts.full += 1;
    else if (value >= 51) counts.major += 1;
    else if (value >= 1) counts.minor += 1;
    else counts.none += 1;
  });
  const label = (count) => count + (count === 1 ? " decided claim in this tier" : " decided claims in this tier");
  setText("tierFullCount", label(counts.full));
  setText("tierMajorCount", label(counts.major));
  setText("tierMinorCount", label(counts.minor));
  setText("tierNoneCount", label(counts.none));
}

function renderState(state, claims) {
  const funded = num(state.pool_total_funded);
  const available = num(state.pool_available);
  const reserved = num(state.pool_reserved);
  const paid = num(state.pool_paid);
  const bondHeld = num(state.bond_held);
  const bondReturned = num(state.bond_returned);
  const bondForfeited = num(state.bond_forfeited);

  setText("kpiFunded", credits(state.pool_total_funded));
  setText("kpiAvailable", credits(state.pool_available));
  setText("kpiReserved", credits(state.pool_reserved));
  setText("kpiPaid", credits(state.pool_paid));
  setText("kpiBondHeld", credits(state.bond_held));
  setText("kpiPolicies", fmt(state.policy_count));
  setText("kpiClaims", fmt(state.claim_count));

  const decidedClaims = claims.filter(decided);
  const awardedClaims = decidedClaims.filter((claim) => num(effectivePercent(claim)) > 0);
  setText("kpiOutcome", decidedClaims.length
    ? percent((awardedClaims.length / decidedClaims.length) * 100)
    : "No decided claims yet");

  if (funded !== null && funded > 0 && available !== null && reserved !== null && paid !== null) {
    const share = (value) => Math.max(0, Math.min(100, (value / funded) * 100));
    els.healthValue.textContent = percent(share(available));
    els.poolBar.children[0].style.width = share(available) + "%";
    els.poolBar.children[1].style.width = share(reserved) + "%";
    els.poolBar.children[2].style.width = share(paid) + "%";
    els.poolBar.setAttribute("aria-label",
      "Pool split. Available " + percent(share(available)) + ". Reserved " +
      percent(share(reserved)) + ". Paid " + percent(share(paid)) + ".");
  } else {
    els.healthValue.textContent = "Pool not funded yet";
  }
  els.legendAvailable.textContent = credits(state.pool_available);
  els.legendReserved.textContent = credits(state.pool_reserved);
  els.legendPaid.textContent = credits(state.pool_paid);

  if ([funded, available, reserved, paid].every((value) => value !== null)) {
    const accounted = available + reserved + paid;
    const difference = funded - accounted;
    els.invariantValues.textContent =
      fmt(funded) + " funded equals " + fmt(available) + " available plus " + fmt(reserved) +
      " reserved plus " + fmt(paid) + " paid. Difference " + fmt(difference) + " simulated credits.";
  } else {
    els.invariantValues.textContent = "Live state returned without complete pool figures.";
  }

  if ([bondHeld, bondReturned, bondForfeited].every((value) => value !== null)) {
    els.bondValues.textContent =
      fmt(bondHeld) + " held plus " + fmt(bondReturned) + " returned plus " + fmt(bondForfeited) +
      " forfeited equals " + fmt(bondHeld + bondReturned + bondForfeited) + " simulated credits in bonds accounted for.";
  } else {
    els.bondValues.textContent = "Live state returned without complete bond figures.";
  }

  const invariantOk = state.invariant_ok === true || String(state.invariant_ok).toLowerCase() === "true";
  els.invariantBadge.textContent = invariantOk ? "Invariant holds on chain" : "Invariant needs attention";
  els.invariantBadge.className = "badge " + (invariantOk ? "badgeOk" : "badgeBad");
}

function renderWaiting(reason) {
  setStatus("Waiting for contract address", "wait");
  els.contract.textContent = CONTRACT;
  els.invariantBadge.textContent = "Invariant waiting";
  els.invariantBadge.className = "badge badgeWait";
  logRpc("No RPC call made.", reason + " Chain " + CHAIN_ID + " will be read once a real address replaces the placeholder.", null, "wait");
}

async function readView(client, functionName) {
  const started = performance.now();
  try {
    const raw = await client.readContract({ address: CONTRACT, functionName, args: [] });
    const latency = performance.now() - started;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    logRpc(functionName + " succeeded.", "Read from Studio chain " + CHAIN_ID + " at " + CONTRACT + ".", latency, "ok");
    return parsed;
  } catch (error) {
    const latency = performance.now() - started;
    logRpc(functionName + " failed.", String(error && error.message ? error.message : error), latency, "fail");
    throw error;
  }
}

let reading = false;
async function loadLive() {
  if (reading) return;
  els.contract.textContent = CONTRACT;
  if (!/^0x[0-9a-fA-F]{40}$/.test(CONTRACT)) {
    renderWaiting("Contract address is not set, so this page invents no numbers.");
    return;
  }
  reading = true;
  els.refreshBtn.disabled = true;
  els.refreshBtn.textContent = "Reading chain";
  setStatus("Reading Studio chain " + CHAIN_ID, "wait");
  try {
    const client = createClient({ chain: studionet });
    const state = await readView(client, "get_state");
    const policies = await readView(client, "get_policies");
    const claims = await readView(client, "get_claims");
    const policyList = Array.isArray(policies) ? policies : [];
    const claimList = Array.isArray(claims) ? claims : [];
    renderState(state && typeof state === "object" ? state : {}, claimList);
    renderPolicies(policyList);
    renderClaims(claimList, policyList);
    renderTiers(claimList);
    setStatus("Live read succeeded on chain " + CHAIN_ID, "live");
  } catch (error) {
    setStatus("Live read failed. See activity log.", "error");
    els.invariantBadge.textContent = "Invariant unread";
    els.invariantBadge.className = "badge badgeBad";
  } finally {
    reading = false;
    els.refreshBtn.disabled = false;
    els.refreshBtn.textContent = "Refresh live read";
  }
}

els.refreshBtn.addEventListener("click", loadLive);
loadLive();
