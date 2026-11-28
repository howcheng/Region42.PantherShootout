// Unified Division Score Entry interactions & validation
(function () {
	"use strict";

	let isDirty = false;

	function initialize() {
		const yearSelect = document.getElementById("scoresYearSelect");
		const divisionSelect = document.getElementById("scoresDivisionSelect");
		const roundSelect = document.getElementById("scoresRoundSelect");

		if (yearSelect) {
			yearSelect.addEventListener("change", reloadFilterSelection);
		}
		if (divisionSelect) {
			divisionSelect.addEventListener("change", reloadFilterSelection);
		}
		if (roundSelect) {
			roundSelect.addEventListener("change", reloadFilterSelection);
		}

		const tabButtons = document.querySelectorAll("#scoresSectionTabs button[data-tab-name]");
		tabButtons.forEach(function (btn) {
			btn.addEventListener("shown.bs.tab", function (ev) {
				const tabName = ev.target.getAttribute("data-tab-name") || "pool";
				const activeTabInput = document.getElementById("activeTabInput");
				if (activeTabInput) {
					activeTabInput.value = tabName;
				}
			});
		});

		["divisionBatchScoresForm", "divisionBracketScoresForm"].forEach(function (formId) {
			const form = document.getElementById(formId);
			if (!form) {
				return;
			}

			form.addEventListener("input", function (event) {
				markDirty();
				syncChampionshipKftmVisibility(event.target);
			});
			form.addEventListener("change", function (event) {
				markDirty();
				syncChampionshipKftmVisibility(event.target);
			});
			form.addEventListener("submit", validateBatchScores);
		});

		document.querySelectorAll(".schedule-edit-toggle").forEach(function (button) {
			button.addEventListener("click", function () {
				toggleScheduleEditFields(button);
			});
		});

		document.querySelectorAll(".champ-score-card").forEach(function (card) {
			syncChampionshipKftmVisibilityForCard(card);
		});

		const deleteKftmForms = document.querySelectorAll(".remove-kftm-form");
		deleteKftmForms.forEach(function (form) {
			form.addEventListener("submit", function (event) {
				if (!globalThis.confirm("Remove this KFTM tiebreaker override?")) {
					event.preventDefault();
				}
			});
		});
	}

	function toggleScheduleEditFields(button) {
		const targetId = button.getAttribute("data-target");
		if (!targetId) {
			return;
		}

		const scheduleFields = document.getElementById(targetId);
		if (!scheduleFields) {
			return;
		}

		const isHidden = scheduleFields.classList.toggle("d-none");
		button.setAttribute("aria-expanded", isHidden ? "false" : "true");
	}

	function reloadFilterSelection() {
		const yearSelect = document.getElementById("scoresYearSelect");
		const divisionSelect = document.getElementById("scoresDivisionSelect");
		const roundSelect = document.getElementById("scoresRoundSelect");
		const activeTabInput = document.getElementById("activeTabInput");

		const params = [];
		if (yearSelect && yearSelect.value) {
			params.push(`year=${encodeURIComponent(yearSelect.value)}`);
		}
		if (divisionSelect && divisionSelect.value) {
			params.push(`division=${encodeURIComponent(divisionSelect.value)}`);
		}
		if (roundSelect && roundSelect.value) {
			params.push(`round=${encodeURIComponent(roundSelect.value)}`);
		}
		if (activeTabInput && activeTabInput.value) {
			params.push(`tab=${encodeURIComponent(activeTabInput.value)}`);
		}

		globalThis.location.href = params.length > 0 ? `/Scores?${params.join("&")}` : "/Scores";
	}

	function markDirty() {
		if (isDirty) {
			return;
		}

		isDirty = true;
		const badge = document.getElementById("unsavedChangesBadge");
		if (badge) {
			badge.classList.remove("d-none");
		}
	}

	function validateBatchScores(event) {
		const form = event.currentTarget;
		const errors = [];

		validateGoalPairs(form, ".pool-score-card", "Pool Play", true, errors);
		validateGoalPairs(form, ".champ-score-card", "Bracket", true, errors);
		validateChampionshipKftmPairs(form, errors);
		validatePsoPairs(form, ".pso-pair-group", errors);

		if (errors.length > 0) {
			event.preventDefault();
			globalThis.alert("Please fix the following before saving:\n\n• " + errors.join("\n• "));
			return false;
		}

		return true;
	}

	function syncChampionshipKftmVisibility(target) {
		if (!target || !target.classList) {
			return;
		}

		if (!target.classList.contains("home-goals-input") && !target.classList.contains("away-goals-input")) {
			return;
		}

		const card = target.closest(".champ-score-card");
		if (!card) {
			return;
		}

		syncChampionshipKftmVisibilityForCard(card);
	}

	function syncChampionshipKftmVisibilityForCard(card) {
		const homeInput = card.querySelector(".home-goals-input");
		const awayInput = card.querySelector(".away-goals-input");
		const kftmBand = card.querySelector(".champ-kftm-group");
		if (!homeInput || !awayInput || !kftmBand) {
			return;
		}

		const homeRaw = homeInput.value.trim();
		const awayRaw = awayInput.value.trim();
		const isTied =
			homeRaw !== "" &&
			awayRaw !== "" &&
			Number.parseInt(homeRaw, 10) === Number.parseInt(awayRaw, 10);

		kftmBand.classList.toggle("d-none", !isTied);

		if (!isTied) {
			const homePk = kftmBand.querySelector(".home-kftm-pk-input");
			const awayPk = kftmBand.querySelector(".away-kftm-pk-input");
			if (homePk) {
				homePk.value = "";
			}
			if (awayPk) {
				awayPk.value = "";
			}
		}
	}

	function validateGoalPairs(form, selector, sectionLabel, checkForfeit, errors) {
		const cards = form.querySelectorAll(selector);
		cards.forEach(function (card) {
			const label = card.getAttribute("data-match-label") || sectionLabel;
			const homeInput = card.querySelector(".home-goals-input");
			const awayInput = card.querySelector(".away-goals-input");
			if (!homeInput || !awayInput || homeInput.disabled) {
				return;
			}

			const homeRaw = homeInput.value.trim();
			const awayRaw = awayInput.value.trim();
			const hasHome = homeRaw !== "";
			const hasAway = awayRaw !== "";

			if (hasHome !== hasAway) {
				errors.push(`${label}: Enter both Home and Away goals (or leave both blank).`);
				return;
			}

			if (hasHome && hasAway) {
				const h = Number.parseInt(homeRaw, 10);
				const a = Number.parseInt(awayRaw, 10);
				if (!Number.isFinite(h) || !Number.isFinite(a) || h < 0 || a < 0) {
					errors.push(`${label}: Goals cannot be negative.`);
					return;
				}

				if (checkForfeit) {
					const forfeitBox = card.querySelector(".forfeit-checkbox");
					if (forfeitBox && forfeitBox.checked) {
						const validForfeit = (h === 1 && a === 0) || (h === 0 && a === 1);
						if (!validForfeit) {
							errors.push(`${label}: Forfeit games must be scored 1-0 or 0-1.`);
						}
					}
				}
			} else if (checkForfeit) {
				const forfeitBox = card.querySelector(".forfeit-checkbox");
				if (forfeitBox && forfeitBox.checked) {
					errors.push(`${label}: Checked Forfeit requires a 1-0 or 0-1 score.`);
				}
			}

			card.querySelectorAll(".card-count-input").forEach(function (cardInput) {
				const raw = cardInput.value.trim();
				if (raw !== "") {
					const c = Number.parseInt(raw, 10);
					if (!Number.isFinite(c) || c < 0) {
						errors.push(`${label}: Yellow/Red card counts cannot be negative.`);
					}
				}
			});
		});
	}

	function validateChampionshipKftmPairs(form, errors) {
		const cards = form.querySelectorAll(".champ-score-card");
		cards.forEach(function (card) {
			const label = card.getAttribute("data-match-label") || "Bracket";
			const homeInput = card.querySelector(".home-goals-input");
			const awayInput = card.querySelector(".away-goals-input");
			const homePk = card.querySelector(".home-kftm-pk-input");
			const awayPk = card.querySelector(".away-kftm-pk-input");
			if (!homeInput || !awayInput || !homePk || !awayPk || homeInput.disabled) {
				return;
			}

			const homeRaw = homeInput.value.trim();
			const awayRaw = awayInput.value.trim();
			const isTied =
				homeRaw !== "" &&
				awayRaw !== "" &&
				Number.parseInt(homeRaw, 10) === Number.parseInt(awayRaw, 10);

			const homePkRaw = homePk.value.trim();
			const awayPkRaw = awayPk.value.trim();
			const hasHomePk = homePkRaw !== "";
			const hasAwayPk = awayPkRaw !== "";

			if (!isTied) {
				return;
			}

			if (hasHomePk !== hasAwayPk) {
				errors.push(`${label}: Enter both Home and Away KFTM PK goals (or leave both blank).`);
				return;
			}

			if (!hasHomePk) {
				return;
			}

			const h = Number.parseInt(homePkRaw, 10);
			const a = Number.parseInt(awayPkRaw, 10);
			if (!Number.isFinite(h) || !Number.isFinite(a) || h < 0 || a < 0) {
				errors.push(`${label}: KFTM PK goals cannot be negative.`);
				return;
			}

			if (h === a) {
				errors.push(`${label}: KFTM must produce a winner; PK scores cannot be tied.`);
			}
		});
	}

	function validatePsoPairs(form, selector, errors) {
		const groups = form.querySelectorAll(selector);
		groups.forEach(function (group) {
			const label = group.getAttribute("data-pso-label") || "PSO Shootout";
			const homePk = group.querySelector(".home-pk-input");
			const awayPk = group.querySelector(".away-pk-input");
			if (!homePk || !awayPk || homePk.disabled) {
				return;
			}

			const homeRaw = homePk.value.trim();
			const awayRaw = awayPk.value.trim();
			const hasHome = homeRaw !== "";
			const hasAway = awayRaw !== "";

			if (hasHome !== hasAway) {
				errors.push(`${label}: Enter both Home PK and Away PK goals (or leave both blank).`);
				return;
			}

			if (hasHome && hasAway) {
				const h = Number.parseInt(homeRaw, 10);
				const a = Number.parseInt(awayRaw, 10);
				if (!Number.isFinite(h) || !Number.isFinite(a) || h < 0 || a < 0) {
					errors.push(`${label}: PK goals cannot be negative.`);
				}
			}
		});
	}

	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", initialize);
	} else {
		initialize();
	}
})();
