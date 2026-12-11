"use strict";

// Tela de personalização do convite.
// O cliente preenche os dados, adiciona fotos e música e vê a prévia ao
// vivo: o config montado é gravado em sessionStorage
// ("markys_preview_config") e o template é carregado no iframe com
// "?preview=1" — o assets/convite-loader.js lê esse config de lá.
// O rascunho fica em sessionStorage ("markys_rascunho_<slug>"): dura
// enquanto a aba estiver aberta e é apagado ao fechá-la.
// Checkout (Etapa 4): o pedido é registrado em POST /api/pedidos e a
// cobrança Pix é gerada em POST /api/pedidos/:id/cobranca (Asaas); o QR
// Code aparece na tela e o pagamento é conferido em GET /api/pedidos/:id.
// Os arquivos (fotos/música) só existem na prévia até a confirmação.

// Modelos do catálogo e seus dados de demonstração (espelham app.js e o
// config.js de cada template; são o ponto de partida do formulário).
const MODELOS = [
  { id: "floresta-encantada", name: "Floresta Encantada", category: "15 anos",
    demo: { nome: "Isabella", data: "2027-06-20", horario: "19:00", local: "Espaço de Eventos (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Uma noite encantada espera por você.", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue no horário indicado.", traje: "Esporte fino — tons de verde e dourado são bem-vindos", musica: "", foto: "assets/debutante.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "princesa-real", name: "Princesa Real", category: "15 anos",
    demo: { nome: "Sofia", data: "2027-08-14", horario: "19:00", local: "Salão Real Eventos (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Uma noite de conto de fadas espera por você.", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Traje de gala — tons de rosa e dourado são bem-vindos", musica: "", foto: "assets/debutante.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "jardim-dos-sonhos", name: "Jardim dos Sonhos", category: "casamento",
    demo: { nome: "Alice & Rafael", iniciais: "A ❧ R", data: "2027-09-18", horario: "16:00", local: "Jardim Botânico Eventos (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Dois corações, um só jardim onde o amor floresce.", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A cerimônia será ao ar livre.", traje: "Esporte fino — tons claros são bem-vindos", musica: "", foto: "assets/casal.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "black-and-gold", name: "Black & Gold", category: "aniversário",
    demo: { nome: "Lucas", idade: "30", data: "2027-12-11", horario: "20:00", local: "Espaço Black Gold (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Uma noite de gala espera por você.", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Black tie — preto e dourado", musica: "", foto: "assets/aniversariante.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "noite-encantada", name: "Noite Encantada", category: "15 anos",
    demo: { nome: "Valentina", data: "2027-10-09", horario: "19:00", local: "Salão Estrela da Noite (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Uma noite de estrelas espera por você.", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Traje de gala — azul e prata são bem-vindos", musica: "", foto: "assets/debutante.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "amor-eterno", name: "Amor Eterno", category: "casamento",
    demo: { nome: "Gabriel & Helena", iniciais: "G ❧ H", data: "2027-11-20", horario: "17:00", local: "Espaço Roseira Eventos (exemplo)", endereco: "Endereço ilustrativo", mensagem: "O amor que floresce para sempre.", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A cerimônia será ao ar livre.", traje: "Esporte fino — tons terrosos são bem-vindos", musica: "", foto: "assets/casal.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "catedral-eterna", name: "Catedral do Amor", category: "casamento",
    demo: { nome: "Mariana & João", iniciais: "M ✝ J", data: "2027-10-23", horario: "17:00", local: "Catedral Metropolitana (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Diante de Deus, dois corações se tornam um só.", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A cerimônia será na igreja.", traje: "Traje social — tons claros e elegantes", musica: "", foto: "assets/casal.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "rose-chic", name: "Rosé Chic", category: "aniversário",
    demo: { nome: "Camila", idade: "35", data: "2027-11-06", horario: "20:00", local: "Espaço Rosé Eventos (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Uma noite rosé para celebrar a vida em grande estilo.", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Traje esporte fino — tons de rosa e nude são bem-vindos", musica: "", foto: "assets/aniversariante.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "anos-20-dourado", name: "Anos 20 Dourado", category: "aniversário",
    demo: { nome: "Ricardo", idade: "40", data: "2027-09-25", horario: "21:00", local: "Salão Gatsby Eventos (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Uma noite de jazz, brilho e glamour dos anos 20.", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Anos 20 — preto, dourado e franjas são bem-vindos", musica: "", foto: "assets/aniversariante.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "mundo-gamer", name: "Mundo Gamer", category: "aniversário",
    demo: { nome: "Pedro", idade: "10", data: "2027-08-14", horario: "16:00", local: "Espaço Gamer Eventos (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Prepare o controle: a maior aventura começa agora. Venha jogar e celebrar comigo!", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Traje confortável — camiseta do seu jogo favorito é bem-vinda", musica: "", foto: "assets/aniversariante.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "mundo-blox", name: "Mundo dos Blocos", category: "aniversário",
    demo: { nome: "Lucas", idade: "8", data: "2027-09-18", horario: "15:00", local: "Salão Bloquinhos Eventos (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Monte, explore e divirta-se: minha festa de bloquinhos vai ser incrível!", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Traje confortável — venha pronto para brincar e construir", musica: "", foto: "assets/aniversariante.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "circo-magico", name: "Circo Mágico", category: "aniversário",
    demo: { nome: "Miguel", idade: "7", data: "2027-10-02", horario: "17:00", local: "Circo Estrela Eventos (exemplo)", endereco: "Endereço ilustrativo", mensagem: "O espetáculo vai começar! Venha rir, se encantar e celebrar comigo sob a lona do circo!", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Traje colorido e confortável — venha pronto para brincar", musica: "", foto: "assets/aniversariante.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "boneca-fashion", name: "Boneca Fashion", category: "aniversário",
   demo: { nome: "Alice", idade: "7", data: "2027-11-13", horario: "16:00", local: "Salão Encanto Eventos (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Uma festa de boneca cheia de rosa, dourado e muito brilho. Venha celebrar comigo!", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Traje de festa — rosa, dourado e muito brilho são bem-vindos", musica: "", foto: "assets/aniversariante.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "kpop-star", name: "K-pop Star", category: "aniversário",
   demo: { nome: "Valentina", idade: "9", data: "2027-11-27", horario: "17:00", local: "Espaço Pop Eventos (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Luzes, música e coreografia: meu show de aniversário vai ser incrível!", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Traje pop — roxo, magenta ou neon é bem-vindo", musica: "", foto: "assets/aniversariante.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "unicornio-magico", name: "Unicórnio Mágico", category: "aniversário",
   demo: { nome: "Helena", idade: "6", data: "2027-12-11", horario: "15:00", local: "Salão Arco-íris Eventos (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Um dia mágico de arco-íris e unicórnios! Venha celebrar comigo!", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Traje lilás, rosa ou branco — venha pronto para brincar no jardim mágico", musica: "", foto: "assets/aniversariante.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "patinhas-felizes", name: "Patinhas Felizes", category: "pet",
   demo: { nome: "Thor", idade: "3", data: "2027-10-09", horario: "16:00", local: "Espaço Pet Festa (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Au au! Vai ter muita brincadeira, petisco e diversão. Venha celebrar comigo!", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Traje confortável e colorido — venha pronto para brincar e celebrar", musica: "", foto: "assets/aniversariante.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "miau-real", name: "Miau Real", category: "pet",
   demo: { nome: "Mimi", idade: "2", data: "2027-10-23", horario: "17:00", local: "Salão Real Pet (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Miau! Vai ter muita elegância, petisco e diversão. Venha celebrar comigo!", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Traje elegante — lilás, dourado ou branco são bem-vindos", musica: "", foto: "assets/aniversariante.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "cantinho-alado", name: "Cantinho Alado", category: "pet",
   demo: { nome: "Pipoca", idade: "1", data: "2027-11-06", horario: "15:00", local: "Jardim Alado Eventos (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Piu piu! Vai ter muita alegria, flores e diversão. Venha celebrar comigo!", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Traje leve e colorido — venha pronto para celebrar no jardim", musica: "", foto: "assets/aniversariante.webp", fotoFinal: "assets/encerramento.webp" } }
];

const CHAVES = ["nome", "data", "horario", "local", "endereco", "mensagem",
  "mapa", "pix", "pixValor", "manual", "traje", "musica", "foto", "idade", "iniciais"];
// Campos de texto simples ligados por id "f-<chave>" (musica é tratada à parte).
const CAMPOS_TEXTO = ["nome", "data", "horario", "local", "endereco", "mapa",
  "mensagem", "traje", "manual", "pix", "pixValor", "idade", "iniciais"];
const LIMITE_MUSICA = 4 * 1024 * 1024; // 4 MB
const CHAVE_PREVIA = "markys_preview_config";
// Base da API pública da loja (Worker Cloudflare).
const API_BASE = "https://markys-convites-api.danielmarkpsn.workers.dev";

const $ = (seletor) => document.querySelector(seletor);
const selectModelo = $("#f-modelo");
const coverModelo = $("#modelo-cover");
const iframe = $("#pz-iframe");
const erroEl = $("#pz-erro");
const statusEl = $("#pz-status");
const musicaInfo = $("#musica-info");
const inputMusicaArquivo = $("#f-musica-arquivo");

function modeloAtual() {
  return MODELOS.find((m) => m.id === slugAtual) || MODELOS[0];
}
function rotuloNome() {
  const categoria = modeloAtual().category;
  if (categoria === "casamento") return "Nome do casal";
  if (categoria === "aniversário") return "Nome do aniversariante";
  if (categoria === "pet") return "Nome do pet";
  return "Nome da debutante";
}
function chaveRascunho() {
  return "markys_rascunho_" + slugAtual;
}

/* ---------- Estado ---------- */
let slugAtual = (() => {
  const pedido = new URLSearchParams(window.location.search).get("modelo");
  return MODELOS.some((m) => m.id === pedido) ? pedido : MODELOS[0].id;
})();
let musicaArquivo = ""; // data URL do áudio enviado ("" = nenhum)
let musicaBlobUrl = ""; // URL temporária do arquivo enviado, só para a prévia (não ocupa a cota do sessionStorage)
// Migração de privacidade: versões anteriores salvavam o rascunho em
// localStorage (permanente). Apaga qualquer rascunho antigo ao abrir a tela.
try {
  Object.keys(window.localStorage)
    .filter((chave) => chave.indexOf("markys_rascunho_") === 0)
    .forEach((chave) => window.localStorage.removeItem(chave));
} catch (e) { /* ignore */ }

let estado = carregarEstado(slugAtual);

function carregarEstado(slug) {
  const modelo = MODELOS.find((m) => m.id === slug);
  const base = Object.assign({}, modelo.demo);
  musicaArquivo = "";
      musicaBlobUrl = "";
  let dataSalva = false;
  try {
    const bruto = window.sessionStorage.getItem("markys_rascunho_" + slug);
    if (bruto) {
      const salvo = JSON.parse(bruto);
      CHAVES.forEach((chave) => {
        if (typeof salvo[chave] === "string") base[chave] = salvo[chave];
      });
      if (typeof salvo.data === "string" && salvo.data) dataSalva = true;
      if (typeof salvo.musicaArquivo === "string") musicaArquivo = salvo.musicaArquivo;
    }
  } catch (e) { /* sem rascunho legível: usa a demonstração */ }
  // Só 15 anos tem data fixa de demonstração; nos outros modelos a data
  // começa vazia para o cliente escolher (salvo se ele já salvou uma).
  if (modelo.category !== "15 anos" && !dataSalva) base.data = "";
  return base;
}

let timerRascunho = null;
function salvarRascunho() {
  clearTimeout(timerRascunho);
  timerRascunho = setTimeout(() => {
    const dados = Object.assign({}, estado, { musicaArquivo: musicaArquivo });
    try {
      window.sessionStorage.setItem(chaveRascunho(), JSON.stringify(dados));
    } catch (e) {
      // Cota cheia (fotos/música grandes): tenta salvar sem o áudio enviado.
      try {
        const leve = Object.assign({}, dados, { musicaArquivo: "" });
        window.sessionStorage.setItem(chaveRascunho(), JSON.stringify(leve));
        mostrarStatus("Rascunho salvo sem o arquivo de música (grande demais para o armazenamento do navegador).");
      } catch (e2) { /* rascunho indisponível neste navegador */ }
    }
  }, 350);
}

/* ---------- Mensagens ---------- */
let timerStatus = null;
function mostrarStatus(texto) {
  statusEl.textContent = texto;
  clearTimeout(timerStatus);
  timerStatus = setTimeout(() => { statusEl.textContent = ""; }, 6000);
}
function mostrarErro(texto) {
  erroEl.textContent = texto;
  erroEl.hidden = false;
}
function ocultarErro() {
  erroEl.textContent = "";
  erroEl.hidden = true;
}

/* ---------- Config e prévia ---------- */
function montarConfig() {
  const cfg = {};
  CHAVES.forEach((chave) => { cfg[chave] = typeof estado[chave] === "string" ? estado[chave] : ""; });
  // Localização: se não for um link, monta a busca do Google Maps.
  const mapa = cfg.mapa.trim();
  if (mapa && !/^https?:\/\//i.test(mapa)) {
    cfg.mapa = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(mapa);
  }
  // Música: o arquivo enviado tem prioridade sobre o link. O arquivo vai
  // como URL temporária (blob) para a prévia não estourar a cota do
  // sessionStorage; a data URL fica só para o rascunho.
  cfg.musica = musicaBlobUrl || musicaArquivo || cfg.musica.trim();
  return cfg;
}

function urlPrevia() {
  return "templates/" + slugAtual + "/index.html?preview=1";
}

/* ---------- Ajustes da prévia no quadro de celular ---------- */
// A capa do convite usa 100svh e a barra de demonstração do template
// (~40px) empurra a pílula "Toque no envelope" para baixo do quadro, e
// a barra quebra em duas linhas no quadro de 390px. O iframe é do mesmo
// domínio, então a tela injeta um CSS só de prévia no documento do
// iframe a cada carregamento: barra em uma linha e capa com a altura
// descontada da barra, para a capa inteira caber no quadro sem rolagem.
const CSS_PREVIA =
  "body>aside{white-space:nowrap!important;font-size:12px!important;padding:8px 4px!important;overflow:hidden!important}" +
  ".opening{min-height:calc(100svh - 40px)!important}" +
  ".capa-convite{height:calc(100svh - 40px)!important}";
function aplicarAjustesPrevia() {
  try {
    const doc = iframe.contentDocument;
    if (!doc || !doc.head || doc.getElementById("markys-ajustes-previa")) return;
    const estilo = doc.createElement("style");
    estilo.id = "markys-ajustes-previa";
    estilo.textContent = CSS_PREVIA;
    doc.head.appendChild(estilo);
  } catch (e) { /* prévia indisponível: segue sem os ajustes */ }
}
iframe.addEventListener("load", aplicarAjustesPrevia);

function atualizarPrevia(avisar) {
  const cfg = montarConfig();
  if (avisar && !cfg.data) {
    mostrarErro("A data do evento está vazia — a contagem regressiva da prévia pode não aparecer. A prévia foi atualizada mesmo assim.");
  } else if (avisar) {
    ocultarErro();
  }
  try {
    window.sessionStorage.setItem(CHAVE_PREVIA, JSON.stringify(cfg));
  } catch (e) {
    // Áudio grande demais para o sessionStorage: grava a prévia sem ele.
    try {
      const leve = Object.assign({}, cfg, { musica: (estado.musica || "").trim() });
      window.sessionStorage.setItem(CHAVE_PREVIA, JSON.stringify(leve));
      mostrarErro("O arquivo de música é grande demais para a prévia; ela foi atualizada sem o áudio enviado (o link de música, se houver, continua valendo).");
    } catch (e2) {
      mostrarErro("Não foi possível gravar a prévia neste navegador (armazenamento cheio). Tente remover a música ou usar fotos menores.");
      return;
    }
  }
  // Recarrega o iframe mesmo se a URL for a mesma.
  iframe.src = "about:blank";
  setTimeout(() => { iframe.src = urlPrevia(); }, 30);
  mostrarStatus("Prévia atualizada com os dados do formulário.");
}

let timerPrevia = null;
function agendarPrevia() {
  clearTimeout(timerPrevia);
  timerPrevia = setTimeout(() => atualizarPrevia(false), 900);
}

/* ---------- Formulário ---------- */
function preencherFormulario() {
  CAMPOS_TEXTO.forEach((chave) => {
    const el = $("#f-" + chave);
    if (el) el.value = estado[chave] || "";
  });
  $("#f-musica-url").value = estado.musica || "";
  atualizarThumb("foto");
  atualizarInfoMusica();
}

function atualizarThumb(chave) {
  const img = $("#thumb-" + chave);
  const botao = $("#remover-" + chave);
  const enviada = typeof estado[chave] === "string" && estado[chave].indexOf("data:") === 0;
  if (enviada) {
    img.src = estado[chave];
    img.hidden = false;
  } else {
    img.hidden = true;
    img.removeAttribute("src");
  }
  botao.hidden = !enviada;
}

function atualizarInfoMusica() {
  musicaInfo.textContent = musicaArquivo
    ? "Arquivo de música carregado: ele toca na prévia e tem prioridade sobre o link."
    : "Arquivo de até 4 MB. Se enviar um arquivo, ele tem prioridade sobre o link.";
}

function aplicarModelo() {
  $("#label-nome").textContent = rotuloNome();
  // Idade em aniversário e pet (15 anos é fixo em 15); iniciais só em casamento.
  $("#campo-idade").hidden = modeloAtual().category !== "aniversário" && modeloAtual().category !== "pet";
  $("#campo-iniciais").hidden = modeloAtual().category !== "casamento";
  coverModelo.src = "assets/capas/" + slugAtual + ".webp";
  preencherFormulario();
}

/* ---------- Fotos (redução via canvas) ---------- */
function processarFoto(arquivo, chave) {
  if (!arquivo) return;
  if (arquivo.type.indexOf("image/") !== 0) {
    mostrarErro("O arquivo selecionado não é uma imagem. Escolha um arquivo de imagem (JPG, PNG, WebP…).");
    return;
  }
  const leitor = new FileReader();
  leitor.onload = () => {
    const img = new Image();
    img.onload = () => {
      const largura = img.naturalWidth || img.width;
      const altura = img.naturalHeight || img.height;
      const escala = Math.min(1, 1200 / largura);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(largura * escala));
      canvas.height = Math.max(1, Math.round(altura * escala));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      let url = canvas.toDataURL("image/webp", 0.82);
      if (url.indexOf("data:image/webp") !== 0) url = canvas.toDataURL("image/jpeg", 0.82);
      estado[chave] = url;
      atualizarThumb(chave);
      salvarRascunho();
      agendarPrevia();
      ocultarErro();
      mostrarStatus("Foto atualizada. Veja o resultado na prévia.");
    };
    img.onerror = () => mostrarErro("Não foi possível ler essa imagem. Tente outro arquivo.");
    img.src = leitor.result;
  };
  leitor.onerror = () => mostrarErro("Não foi possível ler o arquivo de imagem.");
  leitor.readAsDataURL(arquivo);
}

/* ---------- Música (arquivo) ---------- */
function processarMusica(arquivo) {
  if (!arquivo) return;
  if (arquivo.size > LIMITE_MUSICA) {
    mostrarErro("O arquivo de música tem " + (arquivo.size / 1048576).toFixed(1) +
      " MB e passa do limite de 4 MB para a prévia. Envie um arquivo menor ou use o campo de link.");
    inputMusicaArquivo.value = "";
    return;
  }
  const leitor = new FileReader();
  leitor.onload = () => {
    musicaArquivo = String(leitor.result);
    try {
      if (musicaBlobUrl) URL.revokeObjectURL(musicaBlobUrl);
      musicaBlobUrl = URL.createObjectURL(arquivo);
    } catch (e) { musicaBlobUrl = ""; }
    atualizarInfoMusica();
    salvarRascunho();
    agendarPrevia();
    ocultarErro();
    mostrarStatus("Música carregada. Ela toca na prévia do convite.");
  };
  leitor.onerror = () => mostrarErro("Não foi possível ler o arquivo de música.");
  leitor.readAsDataURL(arquivo);
}

/* ---------- Compra via Pix (checkout Asaas) ---------- */
function formatarData(iso) {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return partes ? partes[3] + "/" + partes[2] + "/" + partes[1] : (iso || "");
}
function formatarValor(centavos) {
  return (Number(centavos) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
// Preço do modelo: vem da API (campo precoCentavos) e aparece no botão
// "Gerar Pix e pagar"; sem a API, o botão fica sem o valor.
const precosModelos = new Map();
function atualizarRotuloEnviar() {
  const preco = precosModelos.get(slugAtual);
  $("#btn-enviar").textContent = preco != null
    ? "Gerar Pix e pagar · " + formatarValor(preco)
    : "Gerar Pix e pagar";
}
fetch(API_BASE + "/api/templates")
  .then((resposta) => (resposta.ok ? resposta.json() : null))
  .catch(() => null)
  .then((dados) => {
    const lista = dados && Array.isArray(dados.templates) ? dados.templates : [];
    lista.forEach((t) => {
      if (t && t.slug && t.precoCentavos != null) precosModelos.set(t.slug, t.precoCentavos);
    });
    atualizarRotuloEnviar();
  });
function formatarExpiracao(valor) {
  if (!valor) return "";
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? String(valor) : data.toLocaleString("pt-BR");
}
// CPF: 11 dígitos, rejeita sequências de dígitos iguais e valida os dois
// dígitos verificadores. Aceita com ou sem pontuação.
function cpfValido(cpf) {
  const digitos = (cpf || "").replace(/\D/g, "");
  if (digitos.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digitos)) return false;
  const digito = (base, pesoInicial) => {
    let soma = 0;
    for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (pesoInicial - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return digito(digitos.slice(0, 9), 10) === Number(digitos[9]) &&
    digito(digitos.slice(0, 10), 11) === Number(digitos[10]);
}

let pedidoAtualId = ""; // id do pedido com cobrança Pix gerada

async function gerarPix() {
  const modelo = modeloAtual();
  const cfg = montarConfig();
  const comprador = {
    nome: $("#f-comprador").value.trim(),
    telefone: $("#f-telefone").value.trim(),
    email: $("#f-email").value.trim(),
    emailConfirm: $("#f-email-confirm").value.trim(),
    cpf: $("#f-cpf").value.trim()
  };
  if (!comprador.nome || comprador.email.indexOf("@") < 1 || comprador.telefone.replace(/\D/g, "").length < 8) {
    mostrarErro("Para comprar com Pix, preencha seu nome, um e-mail válido e seu telefone/WhatsApp na seção \"Comprar com Pix\".");
    $("#f-comprador").focus();
    return;
  }
  if (comprador.email !== comprador.emailConfirm) {
    mostrarErro("Os e-mails não conferem. Digite o mesmo e-mail nos dois campos.");
    $("#f-email-confirm").focus();
    return;
  }
  if (!cpfValido(comprador.cpf)) {
    mostrarErro("Informe um CPF válido para gerar a cobrança Pix.");
    $("#f-cpf").focus();
    return;
  }
  ocultarErro();
  const botao = $("#btn-enviar");
  botao.disabled = true;
  botao.textContent = "Gerando Pix…";
  try {
    // 1) Registra o pedido (só texto: foto e música não vão — o envio
    // definitivo é combinado na confirmação do pagamento).
    const dadosPedido = {};
    ["nome", "idade", "iniciais", "data", "horario", "local", "endereco",
     "mensagem", "mapa", "traje", "manual", "pix", "pixValor"].forEach((chave) => {
      if (cfg[chave]) dadosPedido[chave] = cfg[chave];
    });
    let resposta;
    try {
      resposta = await fetch(API_BASE + "/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: comprador.email, templateSlug: modelo.id,
          nome: comprador.nome, telefone: comprador.telefone, dados: dadosPedido })
      });
    } catch (e) {
      mostrarErro("Não foi possível registrar seu pedido. Confira sua conexão e tente de novo.");
      return;
    }
    if (!resposta.ok) {
      mostrarErro("Não foi possível registrar seu pedido. Tente de novo em instantes.");
      return;
    }
    const pedido = await resposta.json().catch(() => ({}));
    if (!pedido.id) {
      mostrarErro("Não foi possível registrar seu pedido. Tente de novo em instantes.");
      return;
    }
    pedidoAtualId = pedido.id;
    // 2) Gera a cobrança Pix (Asaas) com o CPF do comprador (só dígitos).
    let cobrancaResp;
    try {
      cobrancaResp = await fetch(API_BASE + "/api/pedidos/" + encodeURIComponent(pedidoAtualId) + "/cobranca", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cpf: comprador.cpf.replace(/\D/g, "") })
      });
    } catch (e) {
      mostrarErro("Não foi possível gerar o QR Code Pix. Confira sua conexão e tente de novo.");
      return;
    }
    if (cobrancaResp.status === 404) {
      mostrarErro("Pedido não encontrado. Gere o Pix novamente.");
      return;
    }
    if (cobrancaResp.status === 409) {
      mostrarErro("Este pedido já foi pago. Se já recebeu o link do convite, confira seu e-mail.");
      return;
    }
    if (!cobrancaResp.ok) {
      mostrarErro("Não foi possível gerar o QR Code Pix. Tente de novo em instantes.");
      return;
    }
    const cobranca = await cobrancaResp.json().catch(() => ({}));
    if (!cobranca.qrCodeImagem || !cobranca.qrCodePayload) {
      mostrarErro("Não foi possível gerar o QR Code Pix. Tente de novo em instantes.");
      return;
    }
    // 3) Mostra o QR Code, o código copia e cola, a validade e o valor.
    $("#pz-qr-img").src = cobranca.qrCodeImagem;
    $("#pz-qr-payload").value = cobranca.qrCodePayload;
    const validade = formatarExpiracao(cobranca.expiracao || cobranca.expirationDate);
    $("#pz-qr-validade").textContent = validade ? "Pix válido até " + validade + "." : "";
    $("#pz-qr-valor").textContent = cobranca.valorCentavos != null
      ? "Valor: " + formatarValor(cobranca.valorCentavos) + "."
      : "";
    $("#pz-pagamento").hidden = false;
    const btnVerificar = $("#btn-verificar-pagamento");
    btnVerificar.hidden = false;
    btnVerificar.disabled = false;
    mostrarStatus("QR Code Pix gerado. Escaneie com o aplicativo do seu banco ou copie o código acima.");
    $("#pz-pagamento").scrollIntoView({ behavior: "smooth", block: "center" });
  } finally {
    botao.disabled = false;
    atualizarRotuloEnviar();
  }
}

async function verificarPagamento() {
  if (!pedidoAtualId) return;
  const botao = $("#btn-verificar-pagamento");
  botao.disabled = true;
  try {
    const resposta = await fetch(API_BASE + "/api/pedidos/" + encodeURIComponent(pedidoAtualId));
    if (resposta.status === 404) {
      mostrarErro("Pedido não encontrado. Gere o Pix novamente.");
      return;
    }
    if (!resposta.ok) {
      mostrarErro("Não foi possível verificar o pagamento agora. Tente de novo em instantes.");
      return;
    }
    const pedido = await resposta.json().catch(() => ({}));
    if (pedido.situacao === "pago") {
      ocultarErro();
      mostrarStatus("Pagamento confirmado! Vamos preparar seu convite e enviar o link para o seu e-mail.");
      botao.hidden = true;
    } else {
      mostrarStatus("Ainda não identificamos o pagamento. Se já pagou, aguarde alguns instantes e tente de novo.");
    }
  } catch (e) {
    mostrarErro("Não foi possível verificar o pagamento agora. Confira sua conexão e tente de novo.");
  } finally {
    if (!botao.hidden) botao.disabled = false;
  }
}

/* ---------- Inicialização e eventos ---------- */
MODELOS.forEach((modelo) => {
  const opt = document.createElement("option");
  opt.value = modelo.id;
  opt.textContent = modelo.name + " · " + (modelo.category === "casamento" ? "Casamento" : modelo.category === "aniversário" ? "Aniversário" : modelo.category === "pet" ? "Pet" : "15 anos");
  selectModelo.appendChild(opt);
});
selectModelo.value = slugAtual;
aplicarModelo();
atualizarRotuloEnviar();
atualizarPrevia(false);

selectModelo.addEventListener("change", () => {
  slugAtual = selectModelo.value;
  estado = carregarEstado(slugAtual);
  $("#f-foto").value = "";
  inputMusicaArquivo.value = "";
  aplicarModelo();
  atualizarRotuloEnviar();
  atualizarPrevia(false);
  mostrarStatus("Modelo trocado para " + modeloAtual().name + ". A prévia foi recarregada com os dados salvos dele.");
});

CAMPOS_TEXTO.forEach((chave) => {
  const el = $("#f-" + chave);
  if (!el) return;
  el.addEventListener("input", () => {
    estado[chave] = el.value;
    salvarRascunho();
    agendarPrevia();
  });
});
// Link de música: só arquivo de áudio direto toca no convite.
function ehAudioDireto(url) {
  if (!url) return true;
  if (url.indexOf("data:audio/") === 0 || url.indexOf("blob:") === 0) return true;
  return /\.(mp3|m4a|aac|ogg|oga|wav|flac)(\?|#|$)/i.test(url);
}
const MENSAGEM_LINK_MUSICA = "Esse link não é um arquivo de áudio direto (links de YouTube ou Spotify não tocam no convite). Cole o link direto do MP3 ou envie o arquivo de áudio abaixo.";

$("#f-musica-url").addEventListener("input", (evento) => {
  estado.musica = evento.target.value;
  const link = evento.target.value.trim();
  if (link && !ehAudioDireto(link)) {
    mostrarErro(MENSAGEM_LINK_MUSICA);
  } else if (erroEl.textContent === MENSAGEM_LINK_MUSICA) {
    ocultarErro();
  }
  salvarRascunho();
  agendarPrevia();
});
$("#f-foto").addEventListener("change", (evento) => processarFoto(evento.target.files[0], "foto"));
inputMusicaArquivo.addEventListener("change", (evento) => processarMusica(evento.target.files[0]));
$("#remover-foto").addEventListener("click", () => {
  estado.foto = modeloAtual().demo.foto;
  $("#f-foto").value = "";
  atualizarThumb("foto");
  salvarRascunho();
  agendarPrevia();
  mostrarStatus("Foto principal enviada removida; a prévia voltou à foto de demonstração do modelo.");
});

$("#btn-atualizar").addEventListener("click", () => atualizarPrevia(true));
$("#btn-limpar").addEventListener("click", () => {
  try { window.sessionStorage.removeItem(chaveRascunho()); } catch (e) { /* ignore */ }
  musicaArquivo = "";
  if (musicaBlobUrl) { try { URL.revokeObjectURL(musicaBlobUrl); } catch (e) { /* ignore */ } }
  musicaBlobUrl = "";
  estado = Object.assign({}, modeloAtual().demo);
  if (modeloAtual().category !== "15 anos") estado.data = "";
  $("#f-foto").value = "";
  inputMusicaArquivo.value = "";
  preencherFormulario();
  atualizarPrevia(false);
  ocultarErro();
  mostrarStatus("Rascunho apagado. O formulário voltou aos dados de demonstração do modelo " + modeloAtual().name + ".");
});
$("#btn-enviar").addEventListener("click", gerarPix);
$("#btn-verificar-pagamento").addEventListener("click", verificarPagamento);
$("#btn-copiar-qr").addEventListener("click", () => {
  const campo = $("#pz-qr-payload");
  const copiar = () => mostrarStatus("Código Pix copiado.");
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(campo.value).then(copiar).catch(() => {
      campo.select();
      try { document.execCommand("copy"); copiar(); }
      catch (e) { mostrarErro("Não foi possível copiar automaticamente. Selecione o código e copie manualmente."); }
    });
  } else {
    campo.select();
    try { document.execCommand("copy"); copiar(); }
    catch (e) { mostrarErro("Não foi possível copiar automaticamente. Selecione o código e copie manualmente."); }
  }
});

// Proteção da prévia: sem menu de contexto sobre a moldura do celular.
document.querySelector(".pz-phone").addEventListener("contextmenu", (ev) => ev.preventDefault());
