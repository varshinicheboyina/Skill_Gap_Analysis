"use strict";

const API_BASE_URL = (window.SKILLPATH_API_BASE_URL || "http://localhost:8000").replace(/\/+$/, "");

const form = document.querySelector("#analysis-form");
const fileInput = document.querySelector("#resume-file");
const uploadZone = document.querySelector("#upload-zone");
const uploadTitle = document.querySelector("#upload-title");
const uploadSubtitle = document.querySelector("#upload-subtitle");
const submitButton = document.querySelector("#analyze-button");
const formMessage = document.querySelector("#form-message");
const resultsSection = document.querySelector("#results");
const recommendationsContainer = document.querySelector("#recommendations");
const recommendationMessage = document.querySelector("#recommendation-message");

fileInput.addEventListener("change", () => showSelectedFile(fileInput.files[0]));

["dragenter", "dragover"].forEach((eventName) => {
  uploadZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    uploadZone.classList.add("dragover");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  uploadZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    uploadZone.classList.remove("dragover");
  });
});

uploadZone.addEventListener("drop", (event) => {
  const [file] = event.dataTransfer.files;
  if (!file) return;
  if (!isPdf(file)) {
    showError("Please choose a PDF resume.");
    return;
  }
  const transfer = new DataTransfer();
  transfer.items.add(file);
  fileInput.files = transfer.files;
  showSelectedFile(file);
  clearError();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearError();

  const file = fileInput.files[0];
  const jobRole = document.querySelector("#job-role").value;
  if (!file || !isPdf(file)) {
    showError("Choose a resume in PDF format to continue.");
    return;
  }
  if (!jobRole) {
    showError("Choose the job role you’re aiming for.");
    return;
  }

  setLoading(true);
  resultsSection.hidden = true;
  recommendationMessage.textContent = "";
  recommendationsContainer.replaceChildren();

  try {
    const extracted = await extractSkills(file);
    const skills = normalizeSkills(extracted.skills);
    if (skills.length === 0) {
      throw new Error("We couldn’t find any skills in that resume. Try a resume with a skills or experience section.");
    }

    const match = await getMatch(skills, jobRole);
    renderResults(match, jobRole);
    resultsSection.hidden = false;

    try {
      const recommendationData = await getRecommendations(match.missing_skills || [], jobRole);
      renderRecommendations(recommendationData.recommendations);
    } catch (error) {
      recommendationMessage.textContent = `Your match results are ready, but recommendations could not be loaded: ${error.message}`;
    }
    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    showError(error.message);
  } finally {
    setLoading(false);
  }
});

document.querySelector("#start-over").addEventListener("click", () => {
  resultsSection.hidden = true;
  form.scrollIntoView({ behavior: "smooth", block: "center" });
});

async function extractSkills(file) {
  const data = new FormData();
  data.append("file", file);
  return request("/skills", { method: "POST", body: data });
}

async function getMatch(skills, jobRole) {
  return request("/match", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ skills, job_role: jobRole })
  });
}

async function getRecommendations(missingSkills, jobRole) {
  return request("/recommendations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ missing_skills: missingSkills, job_role: jobRole })
  });
}

async function request(path, options) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, options);
  } catch {
    throw new Error(`Can’t reach the analysis server at ${API_BASE_URL}. Make sure the FastAPI server is running and CORS is enabled.`);
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = body && (body.detail || body.message);
    throw new Error(typeof detail === "string" ? detail : `The server returned an error (${response.status}).`);
  }
  if (body === null) throw new Error("The server returned an unreadable response.");
  return body;
}

function renderResults(match, jobRole) {
  const matched = normalizeSkills(match.matched_skills);
  const missing = normalizeSkills(match.missing_skills);
  const percentage = Number(match.match_percentage);
  if (!Number.isFinite(percentage)) throw new Error("The matching service returned an invalid match percentage.");

  const boundedPercentage = Math.min(100, Math.max(0, percentage));
  document.querySelector("#role-name").textContent = roleLabel(jobRole);
  document.querySelector("#match-percentage").textContent = String(Math.round(boundedPercentage));
  document.querySelector("#match-bar").style.width = `${boundedPercentage}%`;
  document.querySelector("#matched-count").textContent = String(matched.length);
  document.querySelector("#missing-count").textContent = String(missing.length);
  renderSkills("#matched-skills", matched, "Your resume skills will appear here.");
  renderSkills("#missing-skills", missing, "You have all the required skills. Nice work!");
}

function renderSkills(selector, skills, emptyMessage) {
  const container = document.querySelector(selector);
  container.replaceChildren();
  if (skills.length === 0) {
    const empty = document.createElement("span");
    empty.className = "empty-skills";
    empty.textContent = emptyMessage;
    container.append(empty);
    return;
  }
  skills.forEach((skill) => {
    const chip = document.createElement("span");
    chip.className = "skill-chip";
    chip.textContent = skill;
    container.append(chip);
  });
}

function renderRecommendations(recommendations) {
  recommendationsContainer.replaceChildren();
  if (!Array.isArray(recommendations) || recommendations.length === 0) {
    recommendationMessage.textContent = "No additional recommendations were returned.";
    return;
  }

  recommendations.forEach((recommendation) => {
    const card = document.createElement("article");
    card.className = "recommendation-card";

    const top = document.createElement("div");
    top.className = "recommendation-top";
    const title = document.createElement("h3");
    title.textContent = recommendation.skill || "Skill to develop";
    top.append(title);
    if (recommendation.priority) {
      const priority = document.createElement("span");
      const normalizedPriority = String(recommendation.priority).toLowerCase();
      priority.className = `priority${["medium", "low"].includes(normalizedPriority) ? ` ${normalizedPriority}` : ""}`;
      priority.textContent = recommendation.priority;
      top.append(priority);
    }
    card.append(top);

    if (Array.isArray(recommendation.topics) && recommendation.topics.length > 0) {
      const heading = document.createElement("h4");
      heading.textContent = "Topics to explore";
      card.append(heading);
      const topics = document.createElement("div");
      topics.className = "topic-list";
      recommendation.topics.forEach((topic) => {
        const tag = document.createElement("span");
        tag.textContent = topic;
        topics.append(tag);
      });
      card.append(topics);
    }

    if (recommendation.project) {
      const project = document.createElement("div");
      project.className = "project-box";
      const label = document.createElement("strong");
      label.textContent = "Try building";
      project.append(label, document.createTextNode(recommendation.project));
      card.append(project);
    }
    recommendationsContainer.append(card);
  });
}

function normalizeSkills(skills) {
  if (!Array.isArray(skills)) return [];
  return skills.filter((skill) => typeof skill === "string" && skill.trim()).map((skill) => skill.trim());
}

function isPdf(file) {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

function showSelectedFile(file) {
  if (!file) return;
  if (!isPdf(file)) {
    fileInput.value = "";
    uploadTitle.textContent = "Drop your PDF here, or browse";
    uploadSubtitle.textContent = "PDF only · Your resume is only used for this analysis";
    showError("Please choose a PDF resume.");
    return;
  }
  uploadTitle.textContent = file.name;
  uploadSubtitle.textContent = `${formatFileSize(file.size)} · Ready to analyze`;
  clearError();
}

function formatFileSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function roleLabel(role) {
  return role.split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}

function setLoading(loading) {
  submitButton.disabled = loading;
  submitButton.querySelector(".button-label").textContent = loading ? "Analyzing your resume…" : "Analyze my skills";
  form.setAttribute("aria-busy", String(loading));
}

function showError(message) {
  formMessage.textContent = message;
}

function clearError() {
  formMessage.textContent = "";
}
