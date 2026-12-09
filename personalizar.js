"use strict";

// Tela de personalização do convite (modo demonstração).
// O cliente preenche os dados, adiciona fotos e música e vê a prévia ao
// vivo: o config montado é gravado em sessionStorage
// ("markys_preview_config") e o template é carregado no iframe com
// "?preview=1" — o assets/convite-loader.js lê esse config de lá.
// O rascunho fica em sessionStorage ("markys_rascunho_<slug>"): dura
// enquanto a aba estiver aberta e é apagado ao fechá-la.
// Não há backend nesta etapa: o envio é um resumo por e-mail (mailto) e
// os arquivos (fotos/música) só existem na prévia até o checkout (Etapa 4).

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
  { id: "patinhas-felizes", name: "Patinhas Felizes", category: "aniversário",
   demo: { nome: "Thor", idade: "3", data: "2027-10-09", horario: "16:00", local: "Espaço Pet Festa (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Au au! Vai ter muita brincadeira, petisco e diversão. Venha celebrar comigo!", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Traje confortável e colorido — venha pronto para brincar e celebrar", musica: "", foto: "assets/aniversariante.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "miau-real", name: "Miau Real", category: "aniversário",
   demo: { nome: "Mimi", idade: "2", data: "2027-10-23", horario: "17:00", local: "Salão Real Pet (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Miau! Vai ter muita elegância, petisco e diversão. Venha celebrar comigo!", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Traje elegante — lilás, dourado ou branco são bem-vindos", musica: "", foto: "assets/aniversariante.webp", fotoFinal: "assets/encerramento.webp" } },
  { id: "cantinho-alado", name: "Cantinho Alado", category: "aniversário",
   demo: { nome: "Pipoca", idade: "1", data: "2027-11-06", horario: "15:00", local: "Jardim Alado Eventos (exemplo)", endereco: "Endereço ilustrativo", mensagem: "Piu piu! Vai ter muita alegria, flores e diversão. Venha celebrar comigo!", mapa: "https://www.google.com/maps/search/?api=1&query=Local%20do%20evento%20(exemplo)", pix: "exemplo@markys.com.br", pixValor: "R$ 50,00", manual: "Confirme sua presença e chegue com 30 minutos de antecedência. A festa começa pontualmente.", traje: "Traje leve e colorido — venha pronto para celebrar no jardim", musica: "", foto: "assets/aniversariante.webp", fotoFinal: "assets/encerramento.webp" } }
];

const CHAVES = ["nome", "data", "horario", "local", "endereco", "mensagem",
  "mapa", "pix", "pixValor", "manual", "traje", "musica", "foto", "idade", "iniciais"];
// Campos de texto simples ligados por id "f-<chave>" (musica é tratada à parte).
const CAMPOS_TEXTO = ["nome", "data", "horario", "local", "endereco", "mapa",
  "mensagem", "traje", "manual", "pix", "pixValor", "idade", "iniciais"];
const LIMITE_MUSICA = 4 * 1024 * 1024; // 4 MB
const CHAVE_PREVIA = "markys_preview_config";
// Dados de venda da loja (Pix): preencher com a chave oficial e o preço do convite.
const PIX_LOJA = { chave: "", preco: "" };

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
  // Idade só em aniversário (15 anos é fixo em 15); iniciais só em casamento.
  $("#campo-idade").hidden = modeloAtual().category !== "aniversário";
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

/* ---------- Envio (demonstração, por e-mail) ---------- */
function formatarData(iso) {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return partes ? partes[3] + "/" + partes[2] + "/" + partes[1] : (iso || "");
}

async function enviarEmail() {
  const modelo = modeloAtual();
  const cfg = montarConfig();
  const comprador = {
    nome: $("#f-comprador").value.trim(),
    telefone: $("#f-telefone").value.trim(),
    email: $("#f-email").value.trim(),
    pagador: $("#f-pagador").value.trim(),
    chavePagador: $("#f-chavepagador").value.trim()
  };
  if (!comprador.nome || comprador.email.indexOf("@") < 1 || comprador.telefone.replace(/\D/g, "").length < 8) {
    mostrarErro("Para comprar com Pix, preencha seu nome, um e-mail válido e seu telefone/WhatsApp na seção \"Comprar com Pix\".");
    $("#f-comprador").focus();
    return;
  }
  ocultarErro();
  let pedidoId = "";
  try {
    const resposta = await fetch("https://markys-convites-api.danielmarkpsn.workers.dev/api/pedidos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: comprador.email, templateSlug: modelo.id })
    });
    if (resposta.ok) { const dados = await resposta.json(); pedidoId = dados.id || ""; }
  } catch (e) { /* sem API no momento: o pedido segue só por e-mail */ }
  const temFotoEnviada = cfg.foto.indexOf("data:") === 0;
  const linhas = [
    "PEDIDO DE COMPRA VIA PIX — BANCO DE SOLICITAÇÕES",
    "Pedido registrado: " + (pedidoId || "não registrado (API indisponível)") + " — situação: aguardando pagamento",
    "Comprador: " + comprador.nome,
    "Telefone/WhatsApp: " + comprador.telefone,
    "E-mail do comprador: " + comprador.email,
    "Nome de quem pagou o Pix: " + (comprador.pagador || "—"),
    "Chave Pix usada no pagamento: " + (comprador.chavePagador || "—"),
    "",
    "Modelo escolhido: " + modelo.name + " (" + modelo.id + ")",
    "Nome: " + (cfg.nome || "—"),
    ...(cfg.idade ? ["Idade: " + cfg.idade + (cfg.idade === "1" ? " ano" : " anos")] : []),
    ...(cfg.iniciais ? ["Iniciais do casal: " + cfg.iniciais] : []),
    "Data: " + (formatarData(cfg.data) || "—"),
    "Horário: " + (cfg.horario || "—"),
    "Local: " + (cfg.local || "—"),
    "Endereço: " + (cfg.endereco || "—"),
    "Localização (mapa): " + (cfg.mapa || "—"),
    "Mensagem: " + (cfg.mensagem || "—"),
    "Dress code: " + (cfg.traje || "—"),
    "Manual do convidado: " + (cfg.manual || "—"),
    "Chave Pix (sugestão de presente): " + (cfg.pix || "—"),
    "Valor sugerido (Pix): " + (cfg.pixValor || "—"),
    "Música: " + (musicaArquivo ? "arquivo enviado pelo cliente (o envio definitivo do arquivo chega com o checkout)" : (cfg.musica || "—")),
    "Fotos: " + (temFotoEnviada ? "fotos enviadas pelo cliente (o envio definitivo dos arquivos chega com o checkout)" : "fotos de demonstração do modelo"),
    "",
    "Enviado pela tela de personalização da loja MARKYS (modo demonstração)."
  ];
  const assunto = "Pedido Pix — " + modelo.name + " — " + comprador.nome;
  window.location.href = "mailto:danielmarkpsn@gmail.com?subject=" +
    encodeURIComponent(assunto) + "&body=" + encodeURIComponent(linhas.join("\n"));
  mostrarStatus("Seu pedido entrou no nosso banco de solicitações. Abrimos seu programa de e-mail com os detalhes — é só revisar e enviar: fazemos as edições finais e, com o Pix confirmado, liberamos o link do convite para o seu e-mail.");
}

/* ---------- Inicialização e eventos ---------- */
MODELOS.forEach((modelo) => {
  const opt = document.createElement("option");
  opt.value = modelo.id;
  opt.textContent = modelo.name + " · " + (modelo.category === "casamento" ? "Casamento" : modelo.category === "aniversário" ? "Aniversário" : "15 anos");
  selectModelo.appendChild(opt);
});
selectModelo.value = slugAtual;
aplicarModelo();
atualizarPrevia(false);

selectModelo.addEventListener("change", () => {
  slugAtual = selectModelo.value;
  estado = carregarEstado(slugAtual);
  $("#f-foto").value = "";
  inputMusicaArquivo.value = "";
  aplicarModelo();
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
$("#btn-enviar").addEventListener("click", enviarEmail);

// Proteção da prévia: sem menu de contexto sobre a moldura do celular.
document.querySelector(".pz-phone").addEventListener("contextmenu", (ev) => ev.preventDefault());

// Compra via Pix: mostra os dados da loja e copia a chave.
(function () {
  const chaveEl = document.querySelector("#pz-chave-loja");
  const precoEl = document.querySelector("#pz-preco");
  if (PIX_LOJA.chave) chaveEl.textContent = PIX_LOJA.chave;
  if (PIX_LOJA.preco) precoEl.textContent = PIX_LOJA.preco;
  document.querySelector("#btn-copiar-pix").addEventListener("click", () => {
    if (!PIX_LOJA.chave) { mostrarStatus("A chave Pix da loja ainda será cadastrada."); return; }
    navigator.clipboard.writeText(PIX_LOJA.chave).then(() => mostrarStatus("Chave Pix copiada."));
  });
})();
