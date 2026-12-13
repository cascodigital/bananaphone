/* BananaPhone 4 — web front end.
 * Python owns all state; it pushes patches through bp.apply(). The page only
 * renders them and sends actions back with api.act(name, args). */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const S = {};                 // last known state from Python
  let api = null;

  // ------------------------------------------------------------ helpers
  function seg(el, values, current, onPick) {
    // values: [{v,label}] — rebuilds buttons only when the set changes
    const key = values.map(x => x.v).join("|");
    if (el.dataset.key !== key) {
      $$("button", el).forEach(b => b.remove());
      values.forEach(x => {
        const b = document.createElement("button");
        b.dataset.v = x.v; b.textContent = x.label;
        b.onclick = () => onPick(x.v);
        el.appendChild(b);
      });
      el.dataset.key = key;
    }
    segSet(el, current);
  }
  function segSet(el, v) {
    let on = null;
    $$("button", el).forEach(b => { const hit = b.dataset.v === String(v); b.classList.toggle("on", hit); if (hit) on = b; });
    const pill = $(".pill", el);
    if (!pill) return;
    const place = () => {
      if (!on || !on.offsetWidth) { pill.style.width = "0"; return; }
      pill.style.left = on.offsetLeft + "px"; pill.style.width = on.offsetWidth + "px";
    };
    // Measure now, and again after layout settles (fonts, a sheet opening):
    // a pill measured once before layout stayed invisible.
    place(); requestAnimationFrame(place); setTimeout(place, 120);
  }
  window.addEventListener("resize", () => $$(".seg").forEach(el => { const on = $("button.on", el); if (on) segSet(el, on.dataset.v); }));
  function fillSelect(sel, items, current) {
    const key = items.map(x => x.v + ":" + x.label).join("|");
    if (sel.dataset.key !== key) {
      sel.innerHTML = "";
      items.forEach(x => { const o = document.createElement("option"); o.value = x.v; o.textContent = x.label; sel.appendChild(o); });
      sel.dataset.key = key;
    }
    if (current !== undefined) sel.value = current;
  }
  let toastTimer = 0;
  function toast(text) {
    const t = $("#toast"); t.textContent = text; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2300);
  }
  function tone(el, t) { el.classList.remove("ok", "info", "warn", "error", "muted", "plain"); if (t) el.classList.add(t); }
  function esc(s) { return String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

  // ------------------------------------------------------------ text mirrors
  const TEXTS = ["result", "customer", "internal", "raw_notes", "paste"];
  const pendingText = {};
  let textTimer = 0;
  function queueText(name, value) {
    pendingText[name] = value;
    clearTimeout(textTimer); textTimer = setTimeout(flushText, 140);
  }
  async function flushText() {
    clearTimeout(textTimer);
    const names = Object.keys(pendingText);
    for (const n of names) { const v = pendingText[n]; delete pendingText[n]; await api.text_changed(n, v); }
  }
  async function act(name, ...args) { await flushText(); return api.act(name, args); }

  TEXTS.forEach(n => {
    const ta = $("#t_" + n);
    ta.addEventListener("input", () => queueText(n, ta.value));
  });
  function setText(n, v) {
    const ta = $("#t_" + n);
    if (!ta || ta.value === v) return;
    // never clobber what he is typing right now
    if (document.activeElement === ta && !ta.readOnly && pendingText[n] !== undefined) return;
    ta.value = v;
    if (v && ["result", "customer", "internal"].includes(n)) { ta.classList.remove("flash"); void ta.offsetWidth; ta.classList.add("flash"); }
  }

  // edit toggles (Transcript / Customer / Internal)
  $$("[data-edit]").forEach(b => b.onclick = () => {
    const ta = $("#t_" + b.dataset.edit);
    const editing = ta.readOnly;
    ta.readOnly = !editing;
    b.textContent = editing ? "Done" : "Edit";
    b.classList.toggle("on", editing);
    if (editing) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } else flushText();
  });
  function resetEdit(n) {
    const ta = $("#t_" + n); if (ta) ta.readOnly = true;
    const b = $(`[data-edit="${n}"]`); if (b) { b.textContent = "Edit"; b.classList.remove("on"); }
  }

  // ------------------------------------------------------------ tabs
  function showTab(group, t) {
    const view = group === "d" ? $("#vDictate") : $("#vJira");
    $$(".tab", view).forEach(x => x.classList.toggle("on", x.dataset.t === t));
    $$("[data-pane]", view).forEach(p => p.classList.toggle("hide", p.dataset.pane !== t));
  }
  $$("#dTabs .tab").forEach(b => b.onclick = () => { S.dictate_tab = b.dataset.t; showTab("d", b.dataset.t); });
  $$("#jTabs .tab").forEach(b => b.onclick = () => { S.jira_tab = b.dataset.t; showTab("j", b.dataset.t); });

  // ------------------------------------------------------------ wave
  const wave = $("#wave"); const BARS = 28; const bars = [];
  for (let i = 0; i < BARS; i++) { const s = document.createElement("span"); wave.appendChild(s); bars.push(s); }
  let target = 0, shown = 0, t0 = 0;
  function waveTick(ts) {
    t0 = ts / 1000;
    shown += (target - shown) * 0.35;
    const rec = $("#mic").classList.contains("rec");
    bars.forEach((b, i) => {
      const c = 1 - Math.abs(i - (BARS - 1) / 2) / (BARS / 2);       // taller centre
      let h;
      if (rec) h = 4 + shown * 34 * (0.35 + 0.65 * c) * (0.6 + 0.4 * Math.abs(Math.sin(t0 * 7 + i * 0.9)));
      else h = 4 + Math.sin(t0 * 1.4 + i * 0.35) * 1.4 + 1.4;
      b.style.height = h.toFixed(1) + "px";
    });
    target *= 0.92;
    requestAnimationFrame(waveTick);
  }
  requestAnimationFrame(waveTick);

  // ------------------------------------------------------------ apply()
  const STATUS_TOAST = /copied|saved|reopened/i;
  function apply(p) {
    Object.assign(S, p);
    if (p.texts) for (const [n, v] of Object.entries(p.texts)) setText(n, v);
    if (p.edit_reset) p.edit_reset.forEach(resetEdit);

    if (p.app) { $("#ver").textContent = "v" + p.app.version; }
    if (p.title) document.title = p.title;

    if (p.languages) {
      const items = p.languages.map(l => ({ v: l.key, label: l.label }));
      fillSelect($("#inputSel"), items, S.input); fillSelect($("#outputSel"), items, S.output);
    }
    if (p.input !== undefined) $("#inputSel").value = p.input;
    if (p.output !== undefined) $("#outputSel").value = p.output;
    if (p.styles || p.style !== undefined) {
      seg($("#styleSeg"), (S.styles || []).map(s => ({ v: s, label: s })), S.style, v => act("set_output_style", v));
    }
    if (p.jira_mode !== undefined) {
      segSet($("#modeSeg"), p.jira_mode ? "jira" : "dictate");
      $("#vDictate").classList.toggle("hide", p.jira_mode);
      $("#vJira").classList.toggle("hide", !p.jira_mode);
      $("#jiraCtl").classList.toggle("hide", !p.jira_mode);
      $("#mic").classList.toggle("jira", p.jira_mode);
      renderRoute();
    }
    if (p.route) renderRoute();
    if (p.dictate_tab) showTab("d", p.dictate_tab);
    if (p.jira_tab) showTab("j", p.jira_tab);

    if (p.talk) {
      const m = $("#mic");
      ["idle", "rec", "busy", "loading", "fail"].forEach(c => m.classList.toggle(c, p.talk.state === c));
      $("#talkText").textContent = p.talk.text || "";
      $("#orb").title = p.talk.state === "rec" ? "Click to stop" : "Click to talk · Ctrl+Shift+D";
      if (p.talk.state !== "rec") target = 0;
    }
    if (p.status) {
      const st = $("#status"); st.textContent = p.status.text; tone(st, p.status.tone);
      if (p.status.tone === "ok" && STATUS_TOAST.test(p.status.text)) toast(p.status.text);
    }
    if (p.busy !== undefined) $$("[data-lock]").forEach(el => el.classList.toggle("locked", !!p.busy));

    if (p.privacy) {
      const s = $("#pSpeech"), t = $("#pText");
      s.textContent = p.privacy.speech + (p.privacy.audio_leaves ? " · leaves" : " · local");
      s.className = "badge " + (p.privacy.audio_leaves ? "cloud" : "local");
      t.textContent = p.privacy.text + (p.privacy.text_leaves ? " · leaves" : " · local");
      t.className = "badge " + (p.privacy.text_leaves ? "cloud" : "local");
    }
    if (p.cache) {
      const cs = $("#cacheSmall"), cm = $("#cacheMedium");
      cs.textContent = "Whisper small " + (p.cache.small ? "✓" : "—"); cs.className = "chip " + (p.cache.small ? "ok" : "miss");
      cm.textContent = "Whisper medium " + (p.cache.medium ? "✓" : "—"); cm.className = "chip " + (p.cache.medium ? "ok" : "miss");
    }
    if (p.defaults !== undefined) $("#defaults").textContent = p.defaults;

    // jira
    if (p.jira_status) {
      $("#notesCount").textContent = p.jira_status.notes;
      $("#lastGen").textContent = p.jira_status.last;
    }
    if (p.jira_validation) {
      const v = $("#validation"); v.textContent = p.jira_validation.text;
      v.className = "validation " + (p.jira_validation.ok ? "ok" : "warn");
    }
    if (p.jira_profiles || p.jira_profile !== undefined) {
      fillSelect($("#profileSel"), (S.jira_profiles || []).map(x => ({ v: x.id, label: x.name })), S.jira_profile);
    }
    if (p.regenerate_choices || p.regenerate_style !== undefined) {
      fillSelect($("#regenSel"), (S.regenerate_choices || []).map(x => ({ v: x, label: x })), S.regenerate_style);
    }
    if (p.history || p.history_sel !== undefined) renderHistory();

    // coach
    if (p.coach_visible !== undefined) $("#coach").classList.toggle("hide", !p.coach_visible);
    if (p.coach_title !== undefined) $("#coachTitle").textContent = p.coach_title;
    if (p.coach_weakness !== undefined) $("#coachWeak").textContent = p.coach_weakness;
    if (p.coach_body) renderCoach(p.coach_body);

    if (p.update) {
      $("#updTag").textContent = p.update.tag; $("#updCur").textContent = p.update.current;
      $("#updateBar").classList.remove("hide");
    }

    // sheets
    if (p.settings_test) { const e = $("#sTestStatus"); e.textContent = p.settings_test.text; tone(e, p.settings_test.tone); $("#sTest").disabled = !!p.settings_test.busy; }
    if (p.settings_pull) {
      const e = $("#sPullStatus"); e.textContent = p.settings_pull.text; tone(e, p.settings_pull.tone);
      $("#sPull").disabled = !!p.settings_pull.busy;
      $("#sPull").textContent = p.settings_pull.busy ? "Working…" : "Download offline models";
      const bar = $("#sPullBar");
      if (p.settings_pull.progress !== undefined && p.settings_pull.busy) { bar.classList.remove("hide"); $("i", bar).style.width = (p.settings_pull.progress * 100).toFixed(1) + "%"; }
      if (!p.settings_pull.busy) bar.classList.add("hide");
    }
    if (p.profiles_test) { const e = $("#pStatus"); e.textContent = p.profiles_test.text; tone(e, p.profiles_test.tone); }
    if (p.jira_profile_status !== undefined) $("#sJiraStatus").textContent = p.jira_profile_status;
  }

  function renderRoute() {
    const r = S.route; if (!r) return;
    const bits = [r.speech];
    if (r.text_ai) bits.push("Text AI: " + r.text_ai);
    bits.push("Silence " + r.silence);
    if (r.coach) bits.push("Coach on");
    bits.push("Ctrl+Shift+D");
    $("#routeSum").textContent = bits.join("  ·  ");
    $("#routeSum").title = r.text;
    $("#styleRow").classList.toggle("na", !!S.jira_mode || !r.style_applies);
    $("#styleRow").title = S.jira_mode ? "Jira Mode always writes professionally" : (!r.style_applies ? "Style applies when the text AI rewrites (polish or translation)" : "");
  }

  function renderHistory() {
    const box = $("#history"); const h = S.history || [];
    if (!h.length) { box.innerHTML = '<div class="empty">No generated tickets yet.</div>'; return; }
    box.innerHTML = h.map((e, i) => `<div class="h-item ${i === S.history_sel ? "on" : ""}" data-i="${i}">
      <span class="n">${i + 1}</span><span class="t">${esc(e.time)}</span><span class="p">${esc(e.preview)}</span></div>`).join("");
    $$(".h-item", box).forEach(el => {
      el.onclick = () => act("select_history_entry", +el.dataset.i);
      el.ondblclick = () => act("reopen_selected_jira");
    });
  }

  function renderCoach(c) {
    const body = $("#coachBody");
    body.classList.toggle("reason", !!c.reason);
    if (c.tips && c.tips.length) {
      body.innerHTML = c.tips.map(t => {
        const fix = t.wrong ? `<s>${esc(t.wrong)}</s> → <em>${esc(t.right)}</em>` : `<em>${esc(t.right)}</em>`;
        const seen = t.seen > 1 ? `<i>${t.seen}×</i>` : "";
        return `<div class="tip"><span class="fix">${fix}</span>${t.note ? `<span class="why">${esc(t.note)}</span>` : ""}<span class="cat">${esc(t.label)}${seen}</span></div>`;
      }).join("");
    } else body.textContent = c.text || "";
  }

  // ------------------------------------------------------------ main bindings
  $$("#modeSeg button").forEach(b => b.onclick = () => act("select_engine", b.dataset.v));
  $("#inputSel").onchange = e => act("set_input_language", e.target.value);
  $("#outputSel").onchange = e => act("set_output_target", e.target.value);
  $("#swap").onclick = () => act("swap_languages");
  $("#orb").onclick = () => { const st = S.talk && S.talk.state; if (st === "idle" || st === "rec") act("on_main_button_click"); };
  $("#copyResult").onclick = () => act("copy_transcript");
  $("#toJira").onclick = () => act("promote_transcript_to_jira");
  $("#pasteClip").onclick = () => act("paste_from_clipboard");
  $("#clearPaste").onclick = () => act("clear_paste_text");
  $("#translate").onclick = () => act("translate_pasted_text");
  $("#copyCustomer").onclick = () => act("copy_customer_comment");
  $("#copyInternal").onclick = () => act("copy_internal_note");
  $("#hReopen").onclick = () => act("reopen_selected_jira");
  $("#hCopyC").onclick = () => act("copy_selected_customer");
  $("#hCopyI").onclick = () => act("copy_selected_internal");
  $("#generate").onclick = () => act("generate_jira_from_notes");
  $("#clearNotes").onclick = () => act("clear_jira_notes");
  $("#regenerate").onclick = () => act("regenerate_jira_output");
  $("#regenSel").onchange = e => act("set_regenerate_style", e.target.value);
  $("#profileSel").onchange = e => act("select_jira_profile", e.target.value);
  $("#setDefault").onclick = () => act("save_current_as_default");
  $("#updOpen").onclick = () => act("open_update_page");
  $("#updClose").onclick = () => $("#updateBar").classList.add("hide");

  document.addEventListener("keydown", e => {
    const k = e.key.toLowerCase();
    if (e.ctrlKey && e.shiftKey && k === "d") { e.preventDefault(); act("start_hotkey_recording_command"); }
    else if (e.ctrlKey && e.shiftKey && k === "j") { e.preventDefault(); act("promote_transcript_to_jira"); }
    else if (e.ctrlKey && k === "enter" && document.activeElement === $("#t_paste")) { e.preventDefault(); act("translate_pasted_text"); }
    else if (k === "escape") { const open = $(".sheet:not(.hide)"); if (open) closeSheet(open); }
  });

  // ------------------------------------------------------------ sheets
  function openSheet(el) { el.classList.remove("hide"); }
  function closeSheet(el) { el.classList.add("hide"); }
  $$(".sheet").forEach(sh => {
    $$("[data-close]", sh).forEach(b => b.onclick = () => closeSheet(sh));
    sh.addEventListener("mousedown", e => { if (e.target === sh) closeSheet(sh); });
  });

  // ---- settings
  let SS = null;
  const isLocal = url => { const h = (url || "").split("//").pop().split("/")[0].split(":")[0].toLowerCase(); return ["", "localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(h); };
  function tierOf(id) { return (SS.tiers || []).find(t => t.id === id) || SS.tiers[0]; }
  function refreshProviderUI() {
    const prov = $("#sProvider").value, url = $("#sUrl").value;
    const ollama = prov === "ollama";
    const tier = tierOf($("#sTier").value);
    $("#sTierWrap").classList.toggle("hide", !ollama);
    $("#sModelWrap").classList.toggle("hide", ollama && tier.id !== "custom");
    $("#sUrlWrap").classList.toggle("hide", ollama && tier.id !== "custom" && isLocal(url));
    $("#sPullWrap").classList.toggle("hide", !(ollama || prov === "custom"));
    $("#sProviderHint").textContent = SS.provider_hints[prov] || "";
    let hint = tier.size ? `${tier.size} · ${tier.note}` : tier.note;
    if (tier.id === "quality") {
      if (isLocal(url)) hint += SS.gpu.present ? `\nGPU detected (${SS.gpu.name}) — this runs fast.` : "\nNo GPU detected — this will be very slow on CPU; the 7B tier is recommended instead.";
      else hint += "\nRemote server — make sure it has a GPU for this tier.";
    }
    $("#sTierHint").textContent = hint;
  }
  $("#openSettings").onclick = async () => {
    SS = await api.settings_get();
    if (SS.busy) { toast("Busy — try Settings again in a moment"); return; }
    seg($("#sSilence"), SS.silence_options.map(v => ({ v, label: v === "off" ? "Off" : v + " s" })), SS.silence, v => { SS.silence = v; segSet($("#sSilence"), v); });
    fillSelect($("#sProvider"), SS.providers.map(p => ({ v: p.key, label: p.label })), SS.provider);
    fillSelect($("#sTier"), SS.tiers.map(t => ({ v: t.id, label: t.label })), SS.tier);
    $("#sModel").value = SS.model; $("#sUrl").value = SS.base_url;
    $("#sOpenai").value = SS.openai_key; $("#sGemini").value = SS.gemini_key;
    const keySt = (el, ok) => { el.textContent = ok ? "●●●●● key detected" : "missing — paste a key"; tone(el, ok ? "ok" : "warn"); };
    keySt($("#sOpenaiSt"), SS.openai_detected); keySt($("#sGeminiSt"), SS.gemini_detected);
    const langs = SS.languages.map(l => ({ v: l.key, label: l.label }));
    fillSelect($("#sNative"), langs, SS.native_language);
    fillSelect($("#sCoachMode"), SS.coach_modes.map(m => ({ v: m, label: m })), SS.coach_mode);
    $("#sPolish").checked = SS.polish; $("#sCoach").checked = SS.coach;
    $("#sAuto").checked = SS.auto_generate; $("#sTrigger").checked = SS.trigger;
    $("#sTriggers").value = SS.trigger_phrases;
    $("#sVocab").value = SS.vocabulary || "";
    $("#sClips").checked = !!SS.keep_clips;
    $("#sClipsHint").textContent = "Saves the audio and what the engine heard, on this computer only" +
      (SS.clips_dir ? " (" + SS.clips_dir + ")" : "") + ". Off by default.";
    $("#sJiraStatus").textContent = SS.jira_status;
    ["#sTestStatus", "#sPullStatus"].forEach(s => $(s).textContent = "");
    $("#sPullBar").classList.add("hide");
    refreshProviderUI();
    openSheet($("#settings"));
    segSet($("#sSilence"), SS.silence);
  };
  $("#sProvider").onchange = () => {
    const key = $("#sProvider").value;
    $("#sUrl").value = SS.default_base_url[key] || "";
    $("#sModel").value = key === "ollama" ? (tierOf($("#sTier").value).model || $("#sModel").value) : (SS.default_model[key] || "");
    refreshProviderUI();
  };
  $("#sTier").onchange = () => { const t = tierOf($("#sTier").value); if (t.model) $("#sModel").value = t.model; refreshProviderUI(); };
  $("#sUrl").oninput = refreshProviderUI;
  function settingsForm() {
    return {
      silence: SS.silence, provider: $("#sProvider").value, tier: $("#sTier").value,
      model: $("#sModel").value, base_url: $("#sUrl").value,
      openai_key: $("#sOpenai").value, gemini_key: $("#sGemini").value,
      native_language: $("#sNative").value, coach_mode: $("#sCoachMode").value,
      polish: $("#sPolish").checked, coach: $("#sCoach").checked,
      auto_generate: $("#sAuto").checked, trigger: $("#sTrigger").checked,
      trigger_phrases: $("#sTriggers").value,
      vocabulary: $("#sVocab").value,
      keep_clips: $("#sClips").checked,
    };
  }
  $("#sTest").onclick = () => api.settings_test(settingsForm());
  $("#sPull").onclick = () => api.settings_pull(settingsForm());
  $("#sSave").onclick = () => { api.settings_save(settingsForm()); closeSheet($("#settings")); };
  $("#sProfiles").onclick = () => openProfiles();

  // ---- jira profiles (working copy lives here until Save)
  let PS = null, wp = [], selId = null;
  const findP = id => wp.find(p => p.id === id) || wp[0];
  function uniqueName(base, ignoreId) {
    const ex = new Set(wp.filter(p => p.id !== ignoreId).map(p => p.name));
    if (!ex.has(base)) return base;
    let i = 2; while (ex.has(`${base} ${i}`)) i++; return `${base} ${i}`;
  }
  const newId = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, "") : Date.now().toString(16) + Math.random().toString(16).slice(2));
  function collect() {
    const p = findP(selId); if (!p || p.builtin) return;
    p.name = uniqueName($("#pName").value.trim() || "Untitled", p.id);
    p.tone = $("#pTone").value; p.length = $("#pLength").value;
    p.sections = $("#pSections").value.split("\n").map(s => s.trim()).filter(Boolean);
    p.extra = $("#pExtra").value.trim();
  }
  function loadFields() {
    const p = findP(selId);
    fillSelect($("#pSel"), wp.map(x => ({ v: x.id, label: x.name + (x.builtin ? "  · built-in" : "") })), p.id);
    $("#pName").value = p.name; $("#pTone").value = p.tone; $("#pLength").value = p.length;
    $("#pSections").value = (p.sections || []).join("\n"); $("#pExtra").value = p.extra || "";
    const ro = !!p.builtin;
    ["#pName", "#pTone", "#pLength", "#pSections", "#pExtra"].forEach(s => { $(s).disabled = ro; $(s).closest(".field").classList.toggle("ro", ro); });
    $("#pBuiltin").textContent = ro ? "Built-in profile — read-only. Click Clone to make an editable copy." : "";
    $("#pDel").disabled = ro;
  }
  async function openProfiles() {
    PS = await api.profiles_get();
    wp = PS.profiles.map(p => ({ ...p, sections: [...(p.sections || [])] }));
    selId = PS.active_id;
    fillSelect($("#pTone"), PS.tones.map(t => ({ v: t, label: t })));
    fillSelect($("#pLength"), PS.lengths.map(t => ({ v: t, label: t })));
    $("#pAdv").checked = PS.advanced; $("#pCustom").value = PS.custom || "";
    $("#pAdvWrap").classList.toggle("hide", !PS.advanced);
    $("#pStatus").textContent = "";
    loadFields();
    openSheet($("#profiles"));
  }
  const pStatus = (t, c) => { const e = $("#pStatus"); e.textContent = t; tone(e, c); };
  $("#pSel").onchange = () => { collect(); selId = $("#pSel").value; loadFields(); };
  $("#pNew").onclick = () => { collect(); const p = { id: newId(), name: uniqueName("New Profile"), builtin: false, tone: "Professional", length: "Standard", sections: [], extra: "" }; wp.push(p); selId = p.id; loadFields(); pStatus("New profile created. Edit and Save.", "ok"); $("#pName").focus(); };
  $("#pClone").onclick = () => { collect(); const s = findP(selId); const p = { id: newId(), name: uniqueName(`${s.name} copy`), builtin: false, tone: s.tone, length: s.length, sections: [...(s.sections || [])], extra: s.extra || "" }; wp.push(p); selId = p.id; loadFields(); pStatus("Cloned to an editable profile.", "ok"); };
  $("#pDel").onclick = () => { const s = findP(selId); if (s.builtin) { pStatus("Built-in profiles cannot be deleted.", "error"); return; } wp = wp.filter(p => p.id !== s.id); selId = wp[0].id; loadFields(); pStatus("Profile deleted. Save to confirm.", "warn"); };
  $("#pAdv").onchange = () => $("#pAdvWrap").classList.toggle("hide", !$("#pAdv").checked);
  $("#pTest").onclick = () => { collect(); api.profiles_test({ profile: findP(selId), advanced: $("#pAdv").checked, custom: $("#pCustom").value }); };
  $("#pSave").onclick = async () => {
    collect();
    const r = await api.profiles_save({ profiles: wp.filter(p => !p.builtin), active_id: selId, advanced: $("#pAdv").checked, custom: $("#pCustom").value });
    if (r && r.ok) { closeSheet($("#profiles")); toast("Jira profiles saved"); } else pStatus((r && r.error) || "Not saved.", "error");
  };

  // ------------------------------------------------------------ boot
  window.bp = {
    apply,
    level(v) { target = Math.max(target, v); },
  };
  async function boot() {
    api = window.pywebview.api;
    apply(await api.ready());
    document.body.classList.remove("booting");
    // pills need real layout to measure
    setTimeout(() => { segSet($("#modeSeg"), S.jira_mode ? "jira" : "dictate"); segSet($("#styleSeg"), S.style); }, 60);
  }
  if (window.pywebview && window.pywebview.api) boot();
  else window.addEventListener("pywebviewready", boot);
})();
