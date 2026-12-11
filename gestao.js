// Gestão do convite pelo link privado (enviado após a confirmação do pagamento).
// O cliente edita a lista de presentes: nome, descrição, categoria e foto.
(function () {
  "use strict";
  var API = "https://markys-convites-api.danielmarkpsn.workers.dev";
  var token = new URLSearchParams(location.search).get("t") || "";
  var editandoId = null;
  var fotoArquivo = null;

  var $ = function (id) { return document.getElementById(id); };

  function mostrarErro(msg) { var e = $("erro"); e.textContent = msg; e.hidden = !msg; }
  function mostrarAviso(msg) { var e = $("aviso"); e.textContent = msg; e.hidden = !msg; }

  function api(caminho, opcoes) {
    opcoes = opcoes || {};
    var headers = opcoes.headers || {};
    var corpo = opcoes.body;
    if (corpo !== undefined && typeof corpo !== "string") {
      corpo = JSON.stringify(corpo);
      headers["Content-Type"] = "application/json";
    }
    return fetch(API + caminho, { method: opcoes.method || "GET", headers: headers, body: corpo })
      .then(function (resposta) {
        return resposta.json().catch(function () { return null; }).then(function (dados) {
          if (!resposta.ok) throw new Error((dados && dados.erro) || ("Erro " + resposta.status));
          return dados;
        });
      });
  }

  function comprimirFoto(arquivo) {
    return new Promise(function (resolver) {
      var img = new Image();
      var url = URL.createObjectURL(arquivo);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var escala = Math.min(1, 1200 / Math.max(img.width, img.height));
        var canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(function (blob) { resolver(blob || arquivo); }, "image/webp", 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolver(arquivo); };
      img.src = url;
    });
  }

  function fotoUrlCompleta(url) {
    if (!url) return "";
    if (/^https?:\/\//i.test(url)) return url;
    return API + url;
  }

  function formatarData(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    return isNaN(d.getTime()) ? iso : d.toLocaleString("pt-BR");
  }

  function renderizarConvidados(convidados) {
    var sim = convidados.filter(function (g) { return g.resposta === "sim"; }).length;
    var acompanhantes = convidados.reduce(function (s, g) { return s + (Number(g.acompanhantes) || 0); }, 0);
    $("resumo-convidados").textContent = convidados.length + " confirmações · " + sim + " sim · " +
      (convidados.length - sim) + " não · " + acompanhantes + " acompanhantes no total";
    var caixa = $("lista-convidados");
    caixa.replaceChildren();
    $("convidados-vazio").hidden = convidados.length > 0;
    convidados.forEach(function (g) {
      var div = document.createElement("div");
      div.className = "item convidado";
      var info = document.createElement("div");
      info.className = "info";
      var b = document.createElement("b");
      b.textContent = g.nome;
      info.append(b);
      var resp = document.createElement("p");
      if (g.resposta === "sim") {
        var s = document.createElement("span");
        s.className = "sim";
        s.textContent = "Vai · " + (Number(g.acompanhantes) || 0) + " acompanhante(s)";
        resp.append(s);
      } else {
        var n = document.createElement("span");
        n.className = "nao";
        n.textContent = "Não vai";
        resp.append(n);
      }
      info.append(resp);
      if (g.restricao) {
        var r = document.createElement("p");
        r.textContent = "Restrição: " + g.restricao;
        info.append(r);
      }
      if (g.mensagem) {
        var m = document.createElement("p");
        m.textContent = "“" + g.mensagem + "”";
        info.append(m);
      }
      var data = document.createElement("p");
      data.className = "data";
      data.textContent = formatarData(g.criado_em);
      info.append(data);
      div.append(info);
      caixa.append(div);
    });
  }

  function renderizar(itens) {
    var caixa = $("itens");
    caixa.replaceChildren();
    if (!itens.length) {
      var vazio = document.createElement("p");
      vazio.className = "vazio";
      vazio.textContent = "Nenhum presente ainda. Adicione o primeiro abaixo.";
      caixa.append(vazio);
      return;
    }
    itens.forEach(function (item) {
      var div = document.createElement("div");
      div.className = "item";
      if (item.fotoUrl) {
        var img = document.createElement("img");
        img.src = fotoUrlCompleta(item.fotoUrl);
        img.alt = item.nome;
        div.append(img);
      }
      var info = document.createElement("div");
      info.className = "info";
      var b = document.createElement("b");
      b.textContent = item.nome;
      info.append(b);
      if (item.descricao) {
        var p = document.createElement("p");
        p.textContent = item.descricao;
        info.append(p);
      }
      var cat = document.createElement("span");
      cat.className = "cat";
      cat.textContent = item.categoria || "Geral";
      info.append(cat);
      div.append(info);
      var acoes = document.createElement("div");
      acoes.className = "acoes";
      var btnEditar = document.createElement("button");
      btnEditar.type = "button";
      btnEditar.textContent = "Editar";
      btnEditar.addEventListener("click", function () { comecarEdicao(item); });
      var btnExcluir = document.createElement("button");
      btnExcluir.type = "button";
      btnExcluir.textContent = "Excluir";
      btnExcluir.addEventListener("click", function () { excluir(item); });
      acoes.append(btnEditar, btnExcluir);
      div.append(acoes);
      caixa.append(div);
    });
  }

  function carregar() {
    return api("/api/gestao/" + encodeURIComponent(token) + "/presentes")
      .then(function (dados) { renderizar(dados.presentes || []); });
  }

  function comecarEdicao(item) {
    editandoId = item.id;
    $("f-nome").value = item.nome || "";
    $("f-categoria").value = item.categoria || "Geral";
    $("f-descricao").value = item.descricao || "";
    $("f-foto").value = "";
    fotoArquivo = null;
    var thumb = $("thumb");
    thumb.hidden = !item.fotoUrl;
    thumb.src = item.fotoUrl ? fotoUrlCompleta(item.fotoUrl) : "";
    $("titulo-form").textContent = "Editar presente";
    $("btn-salvar").textContent = "Salvar alterações";
    $("btn-cancelar").hidden = false;
    window.scrollTo({ top: $("titulo-form").offsetTop - 12, behavior: "smooth" });
  }

  function limparForm() {
    editandoId = null;
    fotoArquivo = null;
    $("form-presente").reset();
    $("f-categoria").value = "Geral";
    $("thumb").hidden = true;
    $("thumb").src = "";
    $("titulo-form").textContent = "Adicionar presente";
    $("btn-salvar").textContent = "Salvar presente";
    $("btn-cancelar").hidden = true;
  }

  function excluir(item) {
    if (!confirm("Excluir o presente \"" + item.nome + "\"?")) return;
    mostrarErro(""); mostrarAviso("");
    api("/api/gestao/" + encodeURIComponent(token) + "/presentes/" + item.id, { method: "DELETE" })
      .then(function () { mostrarAviso("Presente excluído."); return carregar(); })
      .catch(function (e) { mostrarErro(e.message); });
  }

  $("f-foto").addEventListener("change", function (evento) {
    var arquivo = evento.target.files[0];
    fotoArquivo = arquivo || null;
    var thumb = $("thumb");
    if (!arquivo) { thumb.hidden = true; thumb.src = ""; return; }
    thumb.src = URL.createObjectURL(arquivo);
    thumb.hidden = false;
  });

  $("btn-cancelar").addEventListener("click", limparForm);

  $("form-presente").addEventListener("submit", function (evento) {
    evento.preventDefault();
    mostrarErro(""); mostrarAviso("");
    var nome = $("f-nome").value.trim();
    if (!nome) { mostrarErro("Informe o nome do presente."); $("f-nome").focus(); return; }
    var dados = {
      nome: nome,
      categoria: $("f-categoria").value.trim() || "Geral",
      descricao: $("f-descricao").value.trim(),
    };
    var btn = $("btn-salvar");
    btn.disabled = true;
    var base = "/api/gestao/" + encodeURIComponent(token) + "/presentes";
    var requisicao = editandoId
      ? api(base + "/" + editandoId, { method: "PUT", body: dados })
      : api(base, { method: "POST", body: dados });
    requisicao
      .then(function (resposta) {
        var item = resposta.presente;
        if (!fotoArquivo) return item;
        return comprimirFoto(fotoArquivo).then(function (blob) {
          var form = new FormData();
          form.append("foto", blob, "foto.webp");
          return fetch(API + base + "/" + item.id + "/foto", { method: "POST", body: form })
            .then(function (res) {
              return res.json().catch(function () { return null; }).then(function (d) {
                if (!res.ok) throw new Error((d && d.erro) || ("Erro " + res.status));
                return item;
              });
            });
        });
      })
      .then(function () {
        mostrarAviso(editandoId ? "Presente atualizado." : "Presente adicionado à lista.");
        limparForm();
        return carregar();
      })
      .catch(function (e) { mostrarErro(e.message); })
      .finally(function () { btn.disabled = false; });
  });

  if (!token) {
    $("subtitulo").textContent = "Link inválido.";
    mostrarErro("Este link de gestão não é válido. Use o link enviado após a confirmação do pagamento.");
    return;
  }
  api("/api/gestao/" + encodeURIComponent(token))
    .then(function (dados) {
      var convite = dados.convite || {};
      var dadosConvite = convite.dados || {};
      $("subtitulo").textContent = "Convite de " + (dadosConvite.nome || convite.template || "") +
        " · " + (convite.template || "");
      renderizarConvidados(dados.convidados || []);
      $("secao-convidados").hidden = false;
      $("secao-lista").hidden = false;
      return carregar();
    })
    .catch(function (e) {
      $("subtitulo").textContent = "Não foi possível abrir a gestão.";
      mostrarErro(e.message);
    });
})();
