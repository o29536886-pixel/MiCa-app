const STORE_ITEMS = [
  { diamonds: 100, price: 160 },
  { diamonds: 200, price: 320 },
  { diamonds: 400, price: 500 },
  { diamonds: 500, price: 600 }
];
const WHATSAPP_NUMBER = "213779102745";
const STORAGE_KEY = "sheep-gems-demo-v1";
const today = new Date().toISOString().slice(0, 10);
const GOOGLE_ACCOUNT_KEY = "sheep-gems-google-demo";
const PLAYER_NAME_KEY = "sheep-gems-player-name";
const OWNER_REWARD_TOKEN = "MiCa-50K-7D3A9F21";
const OWNER_REWARD_AMOUNT = 50000;
const POINTS_REWARD_TOKEN = "MiCa-5K-84B2D6A1";
const POINTS_REWARD_AMOUNT = 5000;

function freshState(referred = false) {
  return {
    points: 1500 + (referred ? 150 : 0),
    gems: 0,
    sheep: Array(16).fill(null),
    watched: 0,
    day: today,
    activeSeconds: 0,
    levelFourPurchases: 0,
    claimedTasks: [],
    promoGranted: false,
    claimedRewardTokens: []
  };
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || !Array.isArray(saved.sheep)) {
      return freshState(new URLSearchParams(location.search).has("ref"));
    }
    const state = { ...freshState(), ...saved };
    state.sheep = Array.from({ length: 16 }, (_, index) => {
      const level = saved.sheep[index];
      return Number.isInteger(level) && level > 0 ? level : null;
    });
    state.activeSeconds = Number.isFinite(state.activeSeconds) && state.activeSeconds > 0 ? Math.floor(state.activeSeconds) : 0;
    state.levelFourPurchases = Number.isInteger(state.levelFourPurchases) && state.levelFourPurchases > 0 ? state.levelFourPurchases : 0;
    state.claimedTasks = Array.isArray(state.claimedTasks) ? state.claimedTasks : [];
    state.promoGranted = Boolean(state.promoGranted);
    state.claimedRewardTokens = Array.isArray(state.claimedRewardTokens) ? state.claimedRewardTokens : [];
    if (state.promoGranted && !state.claimedRewardTokens.includes(OWNER_REWARD_TOKEN)) {
      state.claimedRewardTokens.push(OWNER_REWARD_TOKEN);
    }
    if (state.day !== today) {
      state.watched = 0;
      state.day = today;
    }
    return state;
  } catch {
    return freshState(new URLSearchParams(location.search).has("ref"));
  }
}

let state = loadState();
let toastTimer;
let activeDrag = null;
let activeVideoTimer = null;
let videoElapsed = 0;
let activeVideoDuration = 0;
let activeVideoReward = null;
let promoRewardJustGranted = false;

const rewardToken = new URLSearchParams(location.search).get("reward");
if (!state.claimedRewardTokens.includes(rewardToken)) {
  if (rewardToken === OWNER_REWARD_TOKEN) {
    state.gems += OWNER_REWARD_AMOUNT;
    state.promoGranted = true;
    promoRewardJustGranted = true;
  } else if (rewardToken === POINTS_REWARD_TOKEN) {
    state.points += POINTS_REWARD_AMOUNT;
    promoRewardJustGranted = true;
  }
  if (promoRewardJustGranted) {
    state.claimedRewardTokens.push(rewardToken);
  }
}
if (promoRewardJustGranted) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
}

function notify(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function getGoogleAccount() {
  try {
    return JSON.parse(localStorage.getItem(GOOGLE_ACCOUNT_KEY));
  } catch {
    return null;
  }
}

function renderGoogleAccount() {
  const container = document.querySelector("#google-account");
  if (!container) return;
  const account = getGoogleAccount();
  if (!account) {
    container.innerHTML = `
      <button class="google-signin" id="google-signin" type="button">
        <span class="google-g">G</span>
        <span>متابعة باستخدام Google</span>
      </button>`;
    document.querySelector("#google-signin").addEventListener("click", () => {
      document.querySelector("#google-dialog").showModal();
    });
    return;
  }
  container.innerHTML = `
    <div class="google-user">
      <span class="google-avatar">${account.initial}</span>
      <span class="google-user-copy">
        <strong>${account.name}</strong>
        <span>${account.email}</span>
      </span>
      <button class="google-signout" id="google-signout" type="button">تسجيل الخروج</button>
    </div>`;
  document.querySelector("#google-signout").addEventListener("click", () => {
    localStorage.removeItem(GOOGLE_ACCOUNT_KEY);
    renderGoogleAccount();
    notify("تم تسجيل الخروج تجريبيًا");
  });
}

function renderPlayerName() {
  const name = localStorage.getItem(PLAYER_NAME_KEY)?.trim();
  document.querySelector("#player-name").textContent = name || "اللاعب";
}

function getFarmLevel() {
  return Math.max(1, ...state.sheep.filter(level => level !== null));
}

function occupiedSheepCount() {
  return state.sheep.filter(level => level !== null).length;
}

function render() {
  document.querySelector("#point-balance").textContent = state.points;
  document.querySelector("#gem-balance").textContent = state.gems;
  document.querySelector("#store-gem-balance").textContent = state.gems;
  document.querySelector("#profile-points").textContent = state.points;
  document.querySelector("#profile-gems").textContent = state.gems;
  document.querySelector("#sheep-count").textContent = `${occupiedSheepCount()}/16`;
  document.querySelector("#video-count").textContent = `${state.watched}/12 اليوم`;
  document.querySelector("#tasks-video-count").textContent = `${state.watched}/12`;
  const farmLevel = getFarmLevel();
  document.querySelector("#farm-level").textContent = `مستوى الحظيرة — ${farmLevel}`;

  const grid = document.querySelector("#sheep-grid");
  grid.replaceChildren();
  for (let index = 0; index < 16; index += 1) {
    const sheep = state.sheep[index];
    const slot = document.createElement(sheep ? "div" : "button");
    slot.className = `sheep-slot${sheep ? " filled" : " empty"}`;
    if (sheep) {
      slot.innerHTML = `<span class="animal">🐑</span><span class="level">مستوى ${sheep}</span>`;
      slot.setAttribute("aria-label", `خروف مستوى ${sheep}`);
      slot.dataset.slot = index;
      slot.addEventListener("pointerdown", event => startSheepDrag(event, index, slot));
    } else {
      slot.textContent = "+";
      slot.setAttribute("aria-label", "خانة فارغة");
      slot.type = "button";
      slot.addEventListener("click", openLevelPicker);
    }
    grid.append(slot);
  }

  document.querySelector("#modal-points").textContent = state.points;
  const choices = document.querySelector("#level-choice-grid");
  choices.replaceChildren();
  for (let level = 1; level <= 16; level += 1) {
    const price = level * 100;
    const unlocked = level <= farmLevel;
    const choice = document.createElement("button");
    choice.type = "button";
    choice.className = `level-choice${unlocked ? " available" : " locked"}`;
    choice.innerHTML = unlocked
      ? `<span class="level-animal">🐑</span><span class="level-name">مستوى ${level}</span><span class="level-cost">${price} نقطة</span>`
      : `<span>🔒</span><span class="level-name">مستوى ${level}</span>`;
    choice.disabled = !unlocked;
    if (unlocked) choice.addEventListener("click", () => purchaseSheep(level));
    choices.append(choice);
  }

  const storeGrid = document.querySelector("#store-grid");
  storeGrid.replaceChildren();
  STORE_ITEMS.forEach(({ diamonds, price }) => {
    const card = document.createElement("article");
    card.className = "store-card";
    card.innerHTML = `
      <div class="diamond-badge"><span>${diamonds}</span></div>
      <h2>${diamonds} جوهرة</h2>
      <div class="store-price">💎 ${price}</div>
      <button type="button">اطلب عبر واتساب</button>`;
    card.querySelector("button").addEventListener("click", () => requestRedeem(diamonds, price));
    storeGrid.append(card);
  });
  renderTaskProgress();
  renderGoogleAccount();
}

function renderTaskProgress() {
  const hourMinutes = Math.floor(state.activeSeconds / 60);
  const videoCount = Math.min(state.watched, 12);
  document.querySelector("#hour-progress").textContent = `${Math.min(hourMinutes, 60)} / 60 دقيقة`;
  document.querySelector("#two-hour-progress").textContent = `${Math.min(hourMinutes, 120)} / 120 دقيقة`;
  document.querySelector("#level-four-progress").textContent = `${Math.min(state.levelFourPurchases, 2)} / 2`;
  document.querySelector("#hour-bar").style.width = `${Math.min(100, (state.activeSeconds / 3600) * 100)}%`;
  document.querySelector("#two-hour-bar").style.width = `${Math.min(100, (state.activeSeconds / 7200) * 100)}%`;
  document.querySelector("#level-four-bar").style.width = `${Math.min(100, (state.levelFourPurchases / 2) * 100)}%`;
  document.querySelector("#video-bar").style.width = `${(videoCount / 12) * 100}%`;
  updateTaskReward("hour", state.activeSeconds >= 3600, 10);
  updateTaskReward("two-hour", state.activeSeconds >= 7200, 20);
  updateTaskReward("level-four", state.levelFourPurchases >= 2, 30);
  const videoButton = document.querySelector("#watch-video");
  videoButton.disabled = videoCount >= 12 || activeVideoTimer !== null;
  videoButton.textContent = videoCount >= 12
    ? "اكتمل اليوم"
    : activeVideoTimer && activeVideoDuration === 4
      ? `${4 - videoElapsed} ثوانٍ`
      : "شاهد 4 ثوانٍ";
  const longVideoButton = document.querySelector("#watch-long-video");
  longVideoButton.disabled = videoCount >= 12 || activeVideoTimer !== null;
  longVideoButton.textContent = videoCount >= 12 ? "اكتمل اليوم" : activeVideoTimer && activeVideoDuration === 15 ? `${15 - videoElapsed} ثانية` : "شاهد 15 ثانية";
  document.querySelector("#long-video-count").textContent = `${videoCount}/12`;
  document.querySelector("#long-video-bar").style.width = `${(videoCount / 12) * 100}%`;
}

function updateTaskReward(task, complete, reward) {
  const button = document.querySelector(`#claim-${task}`);
  const claimed = state.claimedTasks.includes(task);
  button.disabled = !complete || claimed;
  button.className = `task-reward${claimed ? " claimed" : complete ? " claimable" : ""}`;
  button.textContent = claimed ? "تم الاستلام" : complete ? `استلام 💎 ${reward}` : `💎 +${reward}`;
}

function claimTask(task, complete, reward) {
  if (state.claimedTasks.includes(task)) return;
  if (!complete) return notify("أكمل المهمة أولًا");
  state.claimedTasks.push(task);
  state.gems += reward;
  save();
  notify(`استلمت ${reward} جوهرة`);
}

function openLevelPicker() {
  if (occupiedSheepCount() >= 16) return notify("الحظيرة ممتلئة؛ ادمج خرفانًا أولًا");
  document.querySelector("#level-dialog").showModal();
}

function purchaseSheep(level) {
  const price = level * 100;
  if (level > getFarmLevel()) return notify("ادمج خروفين من المستوى السابق لفتح هذا المستوى");
  if (occupiedSheepCount() >= 16) {
    document.querySelector("#level-dialog").close();
    return notify("الحظيرة ممتلئة؛ ادمج خرفانًا أولًا");
  }
  if (state.points < price) return notify("لا تملك نقاطًا كافية لهذا المستوى");
  state.points -= price;
  const emptySlot = state.sheep.indexOf(null);
  state.sheep[emptySlot] = level;
  if (level === 4) state.levelFourPurchases += 1;
  save();
  document.querySelector("#level-dialog").close();
  notify(`اشتريت خروف المستوى ${level}`);
}

function requestRedeem(diamonds, price) {
  if (state.gems < price) {
    notify(`تحتاج إلى ${price - state.gems} جوهرة إضافية`);
    return;
  }
  const playerId = document.querySelector("#player-id").value.trim();
  if (!/^[0-9]{5,20}$/.test(playerId)) {
    notify("تحقق من معرّف اللاعب؛ أدخل أرقامًا فقط");
    return;
  }
  const message = [
    "طلب استبدال جواهر Free Fire",
    `معرّف اللاعب: ${playerId}`,
    `الباقة: ${diamonds} جوهرة`,
    `التكلفة: ${price} جوهرة داخل التطبيق`,
    "أرجو تأكيد توفر الشحن قبل الخصم."
  ].join("\n");
  state.gems -= price;
  save();
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  notify(`خصم ${price} جوهرة وأُرسل طلبك إلى واتساب`);
}

document.querySelector("#close-level-dialog").addEventListener("click", () => {
  document.querySelector("#level-dialog").close();
});

function startSheepDrag(event, index, slot) {
  if (event.pointerType === "mouse" && event.button !== 0) return;
  event.preventDefault();
  const rect = slot.getBoundingClientRect();
  const ghost = slot.cloneNode(true);
  ghost.classList.add("drag-ghost");
  ghost.style.width = `${rect.width}px`;
  ghost.style.height = `${rect.height}px`;
  document.body.append(ghost);
  slot.classList.add("dragging");
  activeDrag = {
    index,
    pointerId: event.pointerId,
    source: slot,
    ghost,
    offsetX: event.clientX - rect.left,
    offsetY: event.clientY - rect.top
  };
  slot.setPointerCapture(event.pointerId);
}

function moveSheepDrag(event) {
  if (!activeDrag || activeDrag.pointerId !== event.pointerId) return;
  activeDrag.ghost.style.left = `${event.clientX - activeDrag.offsetX}px`;
  activeDrag.ghost.style.top = `${event.clientY - activeDrag.offsetY}px`;
}

function finishSheepDrag(event) {
  if (!activeDrag || activeDrag.pointerId !== event.pointerId) return;
  const drag = activeDrag;
  activeDrag = null;
  drag.source.classList.remove("dragging");
  drag.ghost.remove();
  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest(".sheep-slot");
  if (!target || !document.querySelector("#sheep-grid").contains(target)) return;
  const targetIndex = Number(target.dataset.slot ?? [...target.parentElement.children].indexOf(target));
  if (targetIndex === drag.index) return;

  const level = state.sheep[drag.index];
  const targetLevel = state.sheep[targetIndex];
  if (targetLevel === null) {
    state.sheep[targetIndex] = level;
    state.sheep[drag.index] = null;
    save();
    notify("تم نقل الخروف");
  } else if (targetLevel === level) {
    state.sheep[targetIndex] = level + 1;
    state.sheep[drag.index] = null;
    state.gems += 2;
    save();
    notify(`تم الدمج وربحت جوهرتين؛ فُتح المستوى ${getFarmLevel()}`);
  } else {
    state.sheep[targetIndex] = level;
    state.sheep[drag.index] = targetLevel;
    save();
    notify("تم تبديل مكان الخروفين");
  }
}

document.addEventListener("pointermove", moveSheepDrag);
document.addEventListener("pointerup", finishSheepDrag);
document.addEventListener("pointercancel", finishSheepDrag);

function watchVideo(duration, reward) {
  if (state.watched >= 12) return notify("وصلت إلى الحد اليومي للفيديوهات");
  if (activeVideoTimer !== null) return;
  videoElapsed = 0;
  activeVideoDuration = duration;
  activeVideoReward = reward;
  document.querySelector("#video-seconds").textContent = String(duration);
  document.querySelector("#video-player-bar").style.width = "0%";
  document.querySelector(".video-sheep").style.animationDuration = `${duration}s`;
  document.querySelector("#video-reward-message").textContent = reward.type === "gems"
    ? `أكمل المشاهدة لتحصل على ${reward.amount} جواهر`
    : `أكمل المشاهدة لتحصل على ${reward.amount} نقطة`;
  document.querySelector("#video-dialog").showModal();
  activeVideoTimer = setInterval(() => {
    if (document.visibilityState !== "visible") return;
    videoElapsed += 1;
    document.querySelector("#video-seconds").textContent = String(Math.max(0, activeVideoDuration - videoElapsed));
    document.querySelector("#video-player-bar").style.width = `${Math.min(100, (videoElapsed / activeVideoDuration) * 100)}%`;
    renderTaskProgress();
    if (videoElapsed >= activeVideoDuration) finishVideo();
  }, 1000);
  renderTaskProgress();
}

function finishVideo() {
  clearInterval(activeVideoTimer);
  activeVideoTimer = null;
  document.querySelector("#video-dialog").close();
  state.watched += 1;
  if (activeVideoReward.type === "gems") state.gems += activeVideoReward.amount;
  else state.points += activeVideoReward.amount;
  const rewardText = activeVideoReward.type === "gems"
    ? `${activeVideoReward.amount} جواهر`
    : `${activeVideoReward.amount} نقطة`;
  activeVideoReward = null;
  save();
  notify(`اكتمل الفيديو؛ ربحت ${rewardText}`);
}

function cancelVideo() {
  if (activeVideoTimer !== null) clearInterval(activeVideoTimer);
  activeVideoTimer = null;
  activeVideoReward = null;
  document.querySelector("#video-dialog").close();
  renderTaskProgress();
  notify("تم إلغاء مشاهدة الفيديو");
}
document.querySelector("#watch-video").addEventListener("click", () => watchVideo(4, { type: "gems", amount: 3 }));
document.querySelector("#watch-long-video").addEventListener("click", () => watchVideo(15, { type: "points", amount: 100 }));
document.querySelector("#cancel-video").addEventListener("click", cancelVideo);
document.querySelector("#video-dialog").addEventListener("cancel", event => {
  event.preventDefault();
  cancelVideo();
});
document.querySelector("#claim-hour").addEventListener("click", () => claimTask("hour", state.activeSeconds >= 3600, 10));
document.querySelector("#claim-two-hour").addEventListener("click", () => claimTask("two-hour", state.activeSeconds >= 7200, 20));
document.querySelector("#claim-level-four").addEventListener("click", () => claimTask("level-four", state.levelFourPurchases >= 2, 30));
document.querySelector("#google-close").addEventListener("click", () => {
  document.querySelector("#google-dialog").close();
});
document.querySelector("#google-select-account").addEventListener("click", () => {
  const emailInput = document.querySelector("#google-email");
  const email = emailInput.value.trim().toLowerCase();
  if (!emailInput.checkValidity() || !email) {
    emailInput.reportValidity();
    return;
  }
  const localPart = email.split("@")[0];
  const displayName = localPart.replace(/[._-]+/g, " ").trim() || "مستخدم";
  localStorage.setItem(GOOGLE_ACCOUNT_KEY, JSON.stringify({
    name: displayName,
    email,
    initial: displayName[0].toUpperCase()
  }));
  document.querySelector("#google-dialog").close();
  renderGoogleAccount();
  notify("تم تسجيل الدخول تجريبيًا");
});

const inviteUrl = `${location.origin}${location.pathname}?ref=DEMO`;
document.querySelector("#invite-url").value = inviteUrl;
document.querySelector("#copy-invite").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(inviteUrl);
    notify("تم نسخ رابط الدعوة التجريبي");
  } catch {
    prompt("انسخ رابط الدعوة:", inviteUrl);
  }
});
document.querySelector("#share-invite").addEventListener("click", async () => {
  if (navigator.share) {
    try {
      await navigator.share({ title: "حظيرة الخرفان", text: "انضم إلى حظيرة الخرفان واحصل على نقاط تجريبية", url: inviteUrl });
    } catch (error) {
      if (error.name !== "AbortError") notify("تعذرت مشاركة الرابط");
    }
    return;
  }
  try {
    await navigator.clipboard.writeText(inviteUrl);
    notify("تم نسخ رابط الدعوة التجريبي");
  } catch {
    prompt("انسخ رابط الدعوة:", inviteUrl);
  }
});

const titles = { farm: "حظيرة الخرفان", store: "المخزن", invites: "الدعوات", tasks: "المهام", profile: "ملفي" };
document.querySelectorAll("[data-nav]").forEach(button => {
  button.addEventListener("click", () => {
    const page = button.dataset.nav;
    document.querySelectorAll(".page").forEach(section => section.classList.toggle("active", section.id === `${page}-page`));
    document.querySelectorAll(".nav-button").forEach(nav => nav.classList.toggle("active", nav.dataset.nav === page));
    document.querySelector("#page-title").textContent = titles[page];
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

render();
renderPlayerName();
if (promoRewardJustGranted) {
  const amount = rewardToken === OWNER_REWARD_TOKEN ? OWNER_REWARD_AMOUNT : POINTS_REWARD_AMOUNT;
  const currency = rewardToken === OWNER_REWARD_TOKEN ? "جوهرة" : "نقطة";
  notify(`تمت إضافة ${amount.toLocaleString("ar")} ${currency} إلى هذا المتصفح`);
}
const savedPlayerName = localStorage.getItem(PLAYER_NAME_KEY)?.trim();
if (!savedPlayerName) {
  document.querySelector("#name-dialog").showModal();
}
document.querySelector("#name-form").addEventListener("submit", event => {
  event.preventDefault();
  const name = document.querySelector("#name-input").value.trim();
  if (!name) return;
  localStorage.setItem(PLAYER_NAME_KEY, name);
  renderPlayerName();
  document.querySelector("#name-dialog").close();
});
document.querySelector("#edit-player-name").addEventListener("click", () => {
  document.querySelector("#name-input").value = localStorage.getItem(PLAYER_NAME_KEY) || "";
  document.querySelector("#name-dialog").showModal();
});

let lastVisibleTick = document.visibilityState === "visible" ? Date.now() : null;
document.addEventListener("visibilitychange", () => {
  lastVisibleTick = document.visibilityState === "visible" ? Date.now() : null;
});
setInterval(() => {
  if (document.visibilityState !== "visible") {
    lastVisibleTick = null;
    return;
  }
  const now = Date.now();
  if (lastVisibleTick === null) {
    lastVisibleTick = now;
    return;
  }
  const elapsed = Math.floor((now - lastVisibleTick) / 1000);
  if (elapsed < 1) return;
  lastVisibleTick = now;
  state.activeSeconds += elapsed;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  renderTaskProgress();
}, 1000);
