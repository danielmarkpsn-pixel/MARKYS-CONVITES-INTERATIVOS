(() => {
  const c = window.CONVITE_CONFIG || {};
  const e = id => document.getElementById(id);
  const set = (id, v) => { e(id).textContent = v || ""; };
  const toggle = (id, on) => { e(id).hidden = !on; };

  const formattedDate = c.data
    ? new Date(c.data + "T12:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" })
    : "A definir";
  set("name", c.nome || "Os Noivos");
  // Iniciais do casal (editáveis na personalização; derivadas dos nomes se vazias)
  (function () {
    var markEl = document.querySelector(".couple-mark span");
    if (!markEl) return;
    var iniciais = String(c.iniciais || "").trim();
    if (!iniciais) {
      var partes = String(c.nome || "").split("&").map(function (s) { return s.trim(); }).filter(Boolean);
      if (partes.length >= 2 && partes[0] && partes[1]) {
        var meio = " ❧ ";
        var atual = markEl.textContent.trim();
        var m = /^(\S)(.*)(\S)$/.exec(atual);
        if (m && m[2]) meio = m[2];
        iniciais = partes[0][0].toUpperCase() + meio + partes[1][0].toUpperCase();
      }
    }
    if (iniciais) markEl.textContent = iniciais;
  })();
  set("message", c.mensagem);
  set("date", formattedDate);
  set("time", c.horario || "A definir");
  set("venue", c.local || "A definir");
  set("address", c.endereco);
  document.title = (c.nome || "Convite Especial") + " • Casamento";
  if (c.foto) { e("portraitPhoto").src = c.foto; e("portrait").hidden = false; }
  if (c.fotoFinal) { e("finalPhoto").src = c.fotoFinal; e("finalPortrait").hidden = false; }

  // Modal genérico
  const modal = e("modal");
  function showModal(title, content) {
    e("pixImage").hidden = true;
    e("artWrap").hidden = true; e("artText").hidden = true;
    e("copyPix").hidden = true;
    set("copyStatus", "");
    e("understood").hidden = true;
    modal.dataset.art = "";
    e("rsvpForm").hidden = true;
    set("modalTitle", title);
    set("modalContent", content);
    modal.hidden = false;
    e("closeModal").focus();
  }
  function hideModal() { modal.hidden = true; }
  e("closeModal").onclick = hideModal;
  modal.onclick = ev => { if (ev.target === modal) hideModal(); };
  document.addEventListener("keydown", ev => { if (ev.key === "Escape") hideModal(); });

  const link = (id, url) => { if (/^https:\/\//i.test(url || "")) { e(id).href = url; toggle(id, true); } };

  // RSVP: com slug (?i=) registra no backend; sem slug, é demonstração
  toggle("rsvp", true);
  e("rsvp").onclick = () => {
    showModal("Confirme sua presença", "");
    e("rsvpForm").reset();
    e("rsvpForm").hidden = false;
    if (c.data) {
      const limite = new Date(c.data + "T12:00:00");
      limite.setDate(limite.getDate() - 7);
      set("rsvpDeadline", "\u26a0 Confirme até " + limite.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }));
    }
    e("guestName").focus();
  };
  e("rsvpForm").onsubmit = async ev => {
    ev.preventDefault();
    const name = e("guestName").value.trim();
    if (!name) { e("guestName").focus(); return; }
    const answer = new FormData(e("rsvpForm")).get("attendance");
    if (!["sim", "nao"].includes(answer)) return;
    const btn = e("rsvpForm").querySelector('[type="submit"]');
    if (btn.disabled) return;
    btn.disabled = true;
    try {
            const slug = window.CONVITE_SLUG;
      if (!slug) {
        showModal("Demonstração", "Nenhuma resposta foi enviada ou armazenada.");
        return;
      }
      const acompanhantes = Math.max(0, Math.min(10, parseInt(e("guestCompanions").value, 10) || 0));
      const resposta = await fetch((window.MARKYS_API_BASE || "") + "/api/convites/" + encodeURIComponent(slug) + "/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: name,
          resposta: answer,
          acompanhantes,
          restricao: e("guestDietary").value.trim(),
          mensagem: e("guestMessage").value.trim()
        })
      });
      if (!resposta.ok) throw new Error("HTTP " + resposta.status);
      showModal("Resposta registrada!", answer === "sim"
        ? "Obrigado! Sua presença foi confirmada."
        : "Obrigado! Registramos que você não poderá participar.");
    } catch {
      showModal("Não foi possível registrar", "Sua resposta não foi registrada. Verifique sua conexão e tente novamente.");
    } finally {
      btn.disabled = false;
    }
  };

  // Mapa, Pix, manual e dress code
  link("map", c.mapa);
  toggle("giftsText", !!c.pix);
  const pixKey = c.pix || "";
  e("giftsText").onclick = () => {
    showModal("Sugestão de presente", "Pix sugerido: " + (c.pixValor || "A definir") + "\nChave Pix: " + pixKey);
    e("copyPix").hidden = false;
  };
  e("copyPix").onclick = async () => {
    try { await navigator.clipboard.writeText(pixKey); set("copyStatus", "Chave copiada!"); }
    catch { set("copyStatus", "Copie a chave exibida acima manualmente."); }
  };
  toggle("guide", !!c.manual);
  e("understood").onclick = hideModal;
  const regras = ["Confirme sua presença", "Seja pontual", "Convidado não convida", "Não atrapalhe o fotógrafo", "Tire muitas fotos e marque os anfitriões nas redes sociais", "Aproveite bastante a festa", "Espere os doces serem servidos", "Não cause confusões", "Evite comentários negativos", "Não leve itens da decoração"];
  function showArt(title, content, art) {
    showModal(title, content);
    modal.dataset.art = "image";
    if (art) { e("guestArt").alt = title; e("guestArt").src = art; e("artWrap").hidden = false; }
    if (content) { e("artText").textContent = content; e("artText").hidden = false; }
    e("understood").hidden = false;
  }
  e("guide").onclick = () => showArt("Manual do convidado", "", "assets/manual-convidado.webp");
  e("dress").onclick = () => showArt("Dress Code", c.traje || "Traje a definir.", "assets/dress-code.webp");

  // Música
  const audio = e("music");
  if (c.musica) audio.src = c.musica;
  let playing = false;
  e("musicControl").onclick = async () => {
    if (playing) audio.pause();
    else {
      try { await audio.play(); }
      catch { showModal("Música", "O arquivo de música não pôde ser reproduzido."); }
    }
    playing = !audio.paused;
    e("musicControl").textContent = playing ? "⏸ Parar música" : "▶ Tocar música";
  };

  // Abertura: imagem do convite → vídeo de abertura → convite
  const light = e("transitionLight");
  function brighten() { light.classList.remove("fade"); light.classList.add("lit"); }
  function fade() { light.classList.remove("lit"); light.classList.add("fade"); }
  let opened = false, finished = false, inCinema = false;
  const video = e("introVideo");
  function finish() {
    if (finished) return;
    finished = true;
    brighten();
    setTimeout(() => {
      video.pause();
      e("cinema").hidden = true;
      e("opening").hidden = true;
      e("invitation").hidden = false;
      toggle("musicControl", !!c.musica);
      window.scrollTo(0, 0);
      fade();
    }, 480);
  }
  function playVideo() {
    video.muted = true;
    if (!video.getAttribute("src")) video.src = video.dataset.src;
    video.play().catch(() => {
      if (!finished && inCinema) { toggle("playVideo", true); fade(); }
    });
  }
  function startCinema() {
    if (finished || inCinema) return;
    inCinema = true;
    brighten();
    setTimeout(() => {
      if (finished) return;
      e("opening").hidden = true;
      e("cinema").hidden = false;
      playVideo();
      setTimeout(() => {
        if (!finished && inCinema && video.paused) { toggle("playVideo", true); fade(); }
      }, 3500);
    }, 480);
  }
  let etapaVideo = 0;
  function proximoVideo() {
    if (etapaVideo === 0 && video.dataset.src2) {
      etapaVideo = 1;
      brighten();
      setTimeout(() => { video.src = video.dataset.src2; playVideo(); }, 500);
      return true;
    }
    return false;
  }
  video.onplaying = () => setTimeout(() => { if (inCinema && !finished) fade(); }, 500);
  video.onended = () => { if (!proximoVideo()) finish(); };
  video.onerror = () => { if (inCinema && !proximoVideo()) finish(); };
  e("skipVideo").onclick = finish;
  e("playVideo").onclick = () => { toggle("playVideo", false); playVideo(); };
  e("envelope").onclick = () => {
    if (opened) return;
    opened = true;
    e("envelope").classList.add("abrindo");
    audio.play().then(() => {
      playing = true;
      e("musicControl").textContent = "⏸ Parar música";
    }).catch(() => {});
    setTimeout(startCinema, 650);
  };

  // Retorno da lista de presentes: volta direto ao convite, na posição do botão
  if (window.CONVITE_SLUG) e("giftList").href = "presentes.html?i=" + window.CONVITE_SLUG;
  e("giftList").addEventListener("click", () => {
    try {
      sessionStorage.setItem("conviteReturnScroll", String(window.scrollY));
      sessionStorage.setItem("conviteReturn", "1");
    } catch {}
  });
  if (new URLSearchParams(location.search).get("retorno") === "presentes") {
    let restore = null;
    try {
      if (sessionStorage.getItem("conviteReturn") === "1") restore = Number(sessionStorage.getItem("conviteReturnScroll"));
      sessionStorage.removeItem("conviteReturn");
      sessionStorage.removeItem("conviteReturnScroll");
    } catch {}
    if (restore !== null) {
      opened = true; finished = true;
      e("opening").hidden = true;
      e("invitation").hidden = false;
      toggle("musicControl", !!c.musica);
      history.replaceState(null, "", location.pathname);
      const jump = () => e("giftList").scrollIntoView({ block: "center", behavior: "instant" });
      requestAnimationFrame(jump);
      window.addEventListener("load", jump, { once: true });
    }
  }

  // Contagem regressiva
  function countdown() {
    if (!c.data) { set("countdownCaption", "Data do casamento ainda não definida."); return; }
    const target = new Date(c.data + "T" + (/^([01]\d|2[0-3]):[0-5]\d$/.test(c.horario) ? c.horario : "19:00") + ":00-04:00").getTime();
    if (!Number.isFinite(target)) { set("countdownCaption", "Data inválida."); return; }
    const delta = Math.max(0, target - Date.now());
    if (delta === 0) set("countdownCaption", "Chegou o grande dia!");
    const s = Math.floor(delta / 1000);
    set("days", String(Math.floor(s / 86400)).padStart(2, "0"));
    set("hours", String(Math.floor(s / 3600) % 24).padStart(2, "0"));
    set("minutes", String(Math.floor(s / 60) % 60).padStart(2, "0"));
    set("seconds", String(s % 60).padStart(2, "0"));
  }
  countdown();
  setInterval(countdown, 1000);
})();
