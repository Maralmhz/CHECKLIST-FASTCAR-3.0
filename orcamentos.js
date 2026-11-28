
(function () {
  let modoAtual = "inicio";
  let orcamentoConvertidoId = null;
  const ler = (chave) => { try { return JSON.parse(localStorage.getItem(chave) || "[]"); } catch (_) { return []; } };
  const gravar = (chave, dados) => localStorage.setItem(chave, JSON.stringify(dados));
  const total = (itens) => (itens || []).reduce((s, i) => s + Number(i.valor || 0), 0);
  const moeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  function prepararOrcamentoRapido() {
    const aba = document.getElementById("orcamento");
    if (!aba || document.getElementById("dadosOrcamentoRapido")) return;
    const dados = document.createElement("section");
    dados.id = "dadosOrcamentoRapido";
    dados.className = "fastcar-budget-meta";
    dados.style.display = "none";
    dados.innerHTML = '<div class="section-title">DADOS DO ORÇAMENTO (OPCIONAL)</div><div class="form-row"><div class="form-group"><label for="orcCliente">Cliente</label><input id="orcCliente" type="text" placeholder="Nome do cliente"></div><div class="form-group"><label for="orcPlaca">Placa</label><input id="orcPlaca" type="text" maxlength="8" placeholder="ABC1D23"></div></div><div class="form-row"><div class="form-group"><label for="orcOrigemAtendimento">Associação / seguradora / particular</label><input id="orcOrigemAtendimento" type="text" list="lista-origens-orcamento" placeholder="Selecione ou digite o nome"><datalist id="lista-origens-orcamento"><option value="Porto Mais"></option><option value="FR Brasil"></option><option value="Bradesco Seguros"></option><option value="Porto Seguro"></option><option value="Particular"></option></datalist></div></div><div class="form-row"><div class="form-group"><label for="orcModelo">Veículo / Modelo</label><input id="orcModelo" type="text" placeholder="Marca e modelo"></div><div class="form-group"><label for="orcChassi">Chassi (opcional)</label><input id="orcChassi" type="text" maxlength="17" placeholder="Chassi"></div></div><p style="font-size:12px;color:#666">Você pode completar esses dados ao transformar o orçamento em checklist.</p>';
    const titulo = aba.querySelector(".section-title");
    titulo.insertAdjacentElement("afterend", dados);
    const tabela = aba.querySelector("#tabelaPecas");
    const bloco = tabela && tabela.closest("div[style]");
    const acoes = document.createElement("div");
    acoes.id = "acoesOrcamentoRapido";
    acoes.className = "action-buttons";
    acoes.style.display = "none";
    acoes.innerHTML = '<button type="button" class="btn-primary" id="btnPdfOrcamentoRapido">🖨️ Imprimir / salvar PDF</button><button type="button" class="btn-success" id="btnSalvarOrcamentoRapido">💾 Salvar orçamento</button><button type="button" class="btn-secondary" onclick="voltarInicioFastCar()">↩ Voltar ao início</button>';
    (bloco || aba.querySelector(".content")).appendChild(acoes);
    document.getElementById("btnSalvarOrcamentoRapido").addEventListener("click", salvarOrcamentoIndependente);
    document.getElementById("btnPdfOrcamentoRapido").addEventListener("click", imprimirOrcamentoRapido);
  }

  window.iniciarModoFastCar = function (modo) {
    modoAtual = Number(modo) === 1 ? "orcamento" : "checklist";
    document.getElementById("telaInicialFastCar").style.display = "none";
    document.querySelector(".tabs").style.display = "flex";
    prepararOrcamentoRapido();
    const dados = document.getElementById("dadosOrcamentoRapido");
    const acoes = document.getElementById("acoesOrcamentoRapido");
    if (dados) dados.style.display = modoAtual === "orcamento" ? "block" : "none";
    if (acoes) acoes.style.display = modoAtual === "orcamento" ? "flex" : "none";
    if (modoAtual === "orcamento") {
      ["orcCliente", "orcPlaca", "orcModelo", "orcChassi", "orcOrigemAtendimento"].forEach(id => { const e = document.getElementById(id); if (e) e.value = ""; });
      window.__fastcarOrcamentoEmConversao = null;
      itensOrcamento = [];
      renderizarTabela();
      switchTab("orcamento");
    } else {
      switchTab("novo-checklist");
      if (typeof showStep === "function") showStep(1);
    }
  };

  window.voltarInicioFastCar = function () {
    document.querySelectorAll(".tab-content").forEach(e => e.classList.remove("active"));
    document.querySelector(".tabs").style.display = "none";
    document.getElementById("telaInicialFastCar").style.display = "block";
    modoAtual = "inicio";
  };

  window.copiarItensOrcamento = async function (tipo) {
    const itens = (itensOrcamento || []).filter(i => i.tipo === tipo);
    const nome = tipo === "peca" ? "PEÇAS" : "SERVIÇOS";
    if (!itens.length) { alert("Não há " + nome.toLowerCase() + " cadastrados."); return; }
    const texto = [nome, ...itens.map(i => i.descricao + " — " + moeda(i.valor)), "", "TOTAL: " + moeda(total(itens))].join("\n");
    try { await navigator.clipboard.writeText(texto); alert("Lista de " + nome.toLowerCase() + " copiada!"); }
    catch (e) {
      const campo = document.createElement("textarea"); campo.value = texto; document.body.appendChild(campo); campo.select();
      const ok = document.execCommand("copy"); campo.remove(); alert(ok ? "Lista copiada!" : "Não foi possível copiar neste navegador.");
    }
  };

  function dadosFolhaPecasServicos() {
    const valor = id => (document.getElementById(id)?.value || "").trim();
    const pecas = (itensOrcamento || []).filter(i => i.tipo === "peca");
    const servicos = (itensOrcamento || []).filter(i => i.tipo === "servico");
    const cliente = valor("orcCliente") || valor("nome_cliente");
    const placa = (valor("orcPlaca") || valor("placa")).toUpperCase();
    const modelo = valor("orcModelo") || valor("modelo");
    const origem = valor("orcOrigemAtendimento") || valor("origem_atendimento");
    const idsTemporarios = {
      nome_cliente: cliente, placa, modelo, origem_atendimento: origem
    };
    const anteriores = {};
    Object.keys(idsTemporarios).forEach(id => {
      const el = document.getElementById(id);
      if (el) { anteriores[id] = el.value; el.value = idsTemporarios[id] || ""; }
    });

    try {
      if (typeof renderizarTabela === "function") renderizarTabela();
      if (typeof atualizarResumoOS === "function") atualizarResumoOS();
      const resumo = document.getElementById("resumoContainer");
      const pegar = seletor => resumo?.querySelector(seletor)?.cloneNode(true) || null;
      const cabecalho = pegar("#header-pag2");
      const tabelas = pegar("#containerTabelasOrcamento");
      const totalGeral = pegar(".os-total-row");
      const assinaturas = pegar("#assinaturas-pag2");
      const rodapes = resumo ? Array.from(resumo.querySelectorAll(".os-footer")) : [];
      const rodape = rodapes.length ? rodapes[rodapes.length - 1].cloneNode(true) : null;

      const originais = [resumo?.querySelector("#header-pag2 img"), resumo?.querySelector("#logoResumo")];
      const clones = [cabecalho?.querySelector("img")];
      clones.forEach((img, i) => {
        const src = originais[i]?.currentSrc || originais[i]?.src;
        if (img && src) img.setAttribute("src", src);
      });

      const folha = document.createElement("div");
      folha.className = "os-paper";
      [cabecalho, tabelas, totalGeral, assinaturas, rodape].forEach(el => {
        if (el) folha.appendChild(el);
      });
      const estilos = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
        .map(link => '<link rel="stylesheet" href="' + link.href + '">').join("");
      const esc = s => String(s || "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
      const data = new Date().toLocaleDateString("pt-BR");
      const texto = ["PEÇAS E SERVIÇOS", "Cliente: " + (cliente || "Não informado"),
        "Placa: " + (placa || "Não informada"), "Veículo: " + (modelo || "Não informado"),
        "Origem: " + (origem || "Não informada"), "", "PEÇAS",
        ...pecas.map(i => i.descricao + " — " + moeda(i.valor)), "",
        "SERVIÇOS", ...servicos.map(i => i.descricao + " — " + moeda(i.valor)), "",
        "TOTAL GERAL: " + moeda(total(pecas.concat(servicos)))].join("\\n");
      const html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Peças e serviços - ' +
        esc(placa) + '</title>' + estilos +
        '<style>@page{size:A4;margin:1cm}html,body{margin:0;padding:0;background:#fff;color:#333;-webkit-print-color-adjust:exact;print-color-adjust:exact}.os-paper{margin:0 auto!important;max-width:800px;box-shadow:none!important}.fastcar-budget-toolbar{display:flex;flex-wrap:wrap;gap:8px;margin:12px auto;max-width:800px}.fastcar-budget-toolbar button{padding:10px 13px;border:0;border-radius:6px;background:#2456a6;color:#fff;font-weight:bold}.fastcar-budget-toolbar .sec{background:#555}@media print{.fastcar-budget-toolbar{display:none!important}.os-total-row::before{content:none!important;display:none!important;page-break-before:auto!important;break-before:auto!important;margin:0!important}.os-total-row{margin-top:6px!important;padding:7px 10px!important}.os-total-value{font-size:16px!important}.os-assinaturas{margin-top:14px!important;gap:24px!important}.os-footer{margin-top:8px!important}.os-header{margin-bottom:8px!important;padding-bottom:7px!important}.os-header-left{gap:10px!important}.os-logo{width:68px!important;height:68px!important}#containerTabelasOrcamento{margin-bottom:4px!important}.os-table-header{margin-bottom:3px!important}.os-table th,.os-table td{padding:4px!important;font-size:10px!important;line-height:1.15!important}.os-table{font-size:10px!important}.os-table tr{break-inside:avoid!important;page-break-inside:avoid!important}}</style></head><body>' +
        '<div class="fastcar-budget-toolbar"><button onclick="window.print()">Imprimir / salvar PDF</button><button class="sec" id="baixarFolha">Baixar página</button><button class="sec" id="compartilharFolha">Compartilhar / enviar</button><button class="sec" id="copiarPecasPdf">Copiar peças</button><button class="sec" id="copiarServicosPdf">Copiar serviços</button></div>' +
        folha.outerHTML + '</body></html>';
      return { html, texto, placa: placa || "veiculo" };
    } finally {
      Object.keys(anteriores).forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = anteriores[id];
      });
    }
  }
  function imprimirOrcamentoRapido() {
    if (!itensOrcamento || !itensOrcamento.length) { alert("Adicione peças ou serviços antes de abrir a folha."); return; }
    const dados = dadosFolhaPecasServicos();
    const w = window.open("", "_blank");
    if (!w) { alert("Permita a abertura de janelas para abrir a folha de peças e serviços."); return; }
    w.document.open(); w.document.write(dados.html); w.document.close();
    // As ações são executadas dentro da própria janela aberta para preservar
    // a ativação do clique exigida por navigator.share e pelo clipboard.
    w.document.getElementById("baixarFolha").addEventListener("click", () => {
      const blob = new w.Blob([dados.html], { type: "text/html;charset=utf-8" });
      const url = w.URL.createObjectURL(blob);
      const a = w.document.createElement("a");
      a.href = url;
      a.download = "pecas-servicos-" + (dados.placa.replace(/[^A-Z0-9-]/g, "") || "veiculo") + ".html";
      w.document.body.appendChild(a); a.click(); a.remove();
      w.setTimeout(() => w.URL.revokeObjectURL(url), 1000);
    });
    w.document.getElementById("compartilharFolha").addEventListener("click", async () => {
      const nome = "pecas-servicos-" + (dados.placa.replace(/[^A-Z0-9-]/g, "") || "veiculo") + ".html";
      try {
        if (w.navigator.share) {
          const arquivo = new w.File([dados.html], nome, { type: "text/html" });
          if (!w.navigator.canShare || w.navigator.canShare({ files: [arquivo] })) {
            await w.navigator.share({ title: "Peças e serviços - " + dados.placa, text: dados.texto, files: [arquivo] });
          } else {
            await w.navigator.share({ title: "Peças e serviços - " + dados.placa, text: dados.texto });
          }
        } else {
          await w.navigator.clipboard.writeText(dados.texto);
          w.alert("Compartilhamento direto indisponível. A relação foi copiada; cole no WhatsApp ou outro aplicativo.");
        }
      } catch (e) {
        if (e.name !== "AbortError") {
          try {
            await w.navigator.clipboard.writeText(dados.texto);
            w.alert("Não foi possível abrir o compartilhamento. A relação foi copiada para você enviar.");
          } catch (_) {
            w.alert("Não foi possível compartilhar automaticamente. Use Baixar página ou copie as listas.");
          }
        }
      }
    });
    const copiarLista = async tipo => {
      const lista = (itensOrcamento || []).filter(i => i.tipo === tipo);
      const titulo = tipo === "peca" ? "PEÇAS" : "SERVIÇOS";
      if (!lista.length) { w.alert("Não há " + titulo.toLowerCase() + " cadastrados."); return; }
      const conteudo = [titulo, ...lista.map(i => i.descricao + " — " + moeda(i.valor)), "", "TOTAL: " + moeda(total(lista))].join("\\n");
      try { await w.navigator.clipboard.writeText(conteudo); w.alert("Lista de " + titulo.toLowerCase() + " copiada!"); }
      catch (_) {
        const campo = w.document.createElement("textarea");
        campo.value = conteudo; campo.style.position = "fixed"; campo.style.opacity = "0";
        w.document.body.appendChild(campo); campo.select();
        const ok = w.document.execCommand("copy"); campo.remove();
        w.alert(ok ? "Lista de " + titulo.toLowerCase() + " copiada!" : "Não foi possível copiar neste navegador.");
      }
    };
    w.document.getElementById("copiarPecasPdf").addEventListener("click", () => copiarLista("peca"));
    w.document.getElementById("copiarServicosPdf").addEventListener("click", () => copiarLista("servico"));
    w.focus();
  }

  // Impressão nativa: reaproveita integralmente o HTML original da OS.
  window.gerarPDFResumo = function () {
    const resumo = document.getElementById("resumoContainer");
    if (!resumo) { alert("Não foi possível localizar o checklist para impressão."); return; }
    if (!itensOrcamento || !itensOrcamento.length) {
      alert("Não há peças ou serviços cadastrados para imprimir.");
      return;
    }
    const somenteFolha = !window.confirm(
      "Como deseja gerar o PDF?\\n\\nOK — Checklist completo + folha separada de peças e serviços.\\nCancelar — Somente a folha de peças e serviços."
    );
    if (typeof atualizarResumoOS === "function") atualizarResumoOS();
    const dados = dadosFolhaPecasServicos();
    const parser = new DOMParser();
    const folhaDoc = parser.parseFromString(dados.html, "text/html");
    const toolbar = folhaDoc.querySelector(".fastcar-budget-toolbar");
    if (toolbar) toolbar.remove();

    const w = window.open("", "_blank");
    if (!w) { alert("Permita a abertura de janelas para gerar o PDF."); return; }
    const estilos = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      .map(link => '<link rel="stylesheet" href="' + link.href + '">').join("");
    const checklistClone = somenteFolha ? null : resumo.cloneNode(true);
    if (checklistClone) {
      const imagensOriginais = Array.from(resumo.querySelectorAll("img"));
      Array.from(checklistClone.querySelectorAll("img")).forEach((img, index) => {
        const original = imagensOriginais[index];
        const src = original?.currentSrc || original?.src || img.getAttribute("src");
        if (src) img.setAttribute("src", src);
      });
    }
    const conteudoChecklist = checklistClone ? checklistClone.outerHTML : "";
    const quebra = somenteFolha ? "" : '<div class="force-page-break"></div>';
    const html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>OS-' +
      String(dados.placa).replace(/[^A-Z0-9-]/gi, "") + '</title>' + estilos +
      '<style>@page{size:A4;margin:8mm}html,body{background:#fff!important;margin:0!important;padding:0!important;color:#222!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.force-page-break{break-before:page!important;page-break-before:always!important;height:0!important}@media print{button,.no-pdf,.tabs{display:none!important}.os-total-row::before{content:none!important;display:none!important;page-break-before:auto!important;break-before:auto!important;margin:0!important}.os-total-row{margin-top:6px!important;padding:7px 10px!important}.os-total-value{font-size:16px!important}.os-assinaturas{margin-top:14px!important;gap:24px!important}.os-footer{margin-top:8px!important}.os-header{margin-bottom:8px!important;padding-bottom:7px!important}.os-header-left{gap:10px!important}.os-logo{width:68px!important;height:68px!important}#containerTabelasOrcamento{margin-bottom:4px!important}.os-table-header{margin-bottom:3px!important}.os-table th,.os-table td{padding:4px!important;font-size:10px!important;line-height:1.15!important}.os-table{font-size:10px!important}.os-table tr{break-inside:avoid!important;page-break-inside:avoid!important}}</style></head><body>' +
      conteudoChecklist + quebra + folhaDoc.querySelector(".os-paper").outerHTML + '</body></html>';
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.onload = () => {
      const imagens = Array.from(w.document.images);
      Promise.all(imagens.map(img => img.complete ? Promise.resolve() : new Promise(resolve => {
        img.onload = resolve; img.onerror = resolve;
      }))).then(() => { w.focus(); w.print(); });
    };
  };

  window.baixarFolhaPecasServicos = function () {
    if (!itensOrcamento || !itensOrcamento.length) { alert("Adicione peças ou serviços antes de baixar."); return; }
    const dados = dadosFolhaPecasServicos();
    const blob = new Blob([dados.html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "pecas-servicos-" + (dados.placa.replace(/[^A-Z0-9-]/g, "") || "veiculo") + ".html";
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };

  window.compartilharFolhaPecasServicos = async function () {
    if (!itensOrcamento || !itensOrcamento.length) { alert("Adicione peças ou serviços antes de compartilhar."); return; }
    if (typeof window.html2pdf !== "function") {
      alert("O gerador de PDF não foi carregado. Use Imprimir / salvar PDF enquanto isso.");
      return;
    }
    const dados = dadosFolhaPecasServicos();
    const nome = "pecas-servicos-" + (dados.placa.replace(/[^A-Z0-9-]/g, "") || "veiculo") + ".pdf";
    const doc = new DOMParser().parseFromString(dados.html, "text/html");
    const folha = doc.querySelector(".os-paper");
    if (!folha) { alert("Não foi possível montar a folha para gerar o PDF."); return; }

    // Reutiliza o HTML e o CSS originais da folha para manter o visual aprovado.
    const area = document.createElement("div");
    area.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;background:#fff;z-index:-1;";
    area.appendChild(document.importNode(folha, true));
    document.body.appendChild(area);
    try {
      const imagens = Array.from(area.querySelectorAll("img"));
      await Promise.all(imagens.map(img => img.complete ? Promise.resolve() : new Promise(resolve => {
        img.onload = resolve; img.onerror = resolve;
      })));
      const blob = await window.html2pdf().set({
        margin: [8, 8, 8, 8],
        filename: nome,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff", scrollY: 0 },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        pagebreak: { mode: ["css", "legacy"] }
      }).from(area.firstElementChild).outputPdf("blob");

      const arquivo = new File([blob], nome, { type: "application/pdf" });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [arquivo] }))) {
        await navigator.share({ title: "Peças e serviços - " + dados.placa, text: "Segue o PDF de peças e serviços.", files: [arquivo] });
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url; link.download = nome;
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        alert("O compartilhamento de arquivos não está disponível neste navegador. O PDF foi baixado; anexe-o no WhatsApp ou em outro aplicativo.");
      }
    } catch (e) {
      if (e.name !== "AbortError") {
        console.error("Falha ao gerar/compartilhar PDF:", e);
        alert("Não foi possível gerar ou compartilhar o PDF. Tente novamente ou use Imprimir / salvar PDF.");
      }
    } finally {
      area.remove();
    }
  };

  async function salvarOrcamentoIndependente() {
    if (!itensOrcamento || !itensOrcamento.length) { alert("Adicione pelo menos uma peça ou serviço antes de salvar."); return; }
    const agora = new Date().toISOString();
    const orcamento = {
      id: "orc-" + Date.now(), tipo: "orcamento", data_criacao: agora, atualizado_em: agora,
      nome_cliente: document.getElementById("orcCliente").value.trim(),
      origem_atendimento: document.getElementById("orcOrigemAtendimento").value.trim(),
      placa: document.getElementById("orcPlaca").value.trim().toUpperCase(),
      modelo: document.getElementById("orcModelo").value.trim(),
      chassi: document.getElementById("orcChassi").value.trim(),
      itensOrcamento: itensOrcamento.map(i => ({ ...i })), status: "independente",
      oficina_id: window.OFICINA_CONFIG && window.OFICINA_CONFIG.oficina_id || "sem_identificacao"
    };
    const lista = ler("orcamentos"); lista.unshift(orcamento); gravar("orcamentos", lista);
    let retorno = " salvo neste dispositivo.";
    try {
      const firebase = await import("./firebase_app.js");
      if (firebase.salvarOrcamentoNoFirebase) { await firebase.salvarOrcamentoNoFirebase(orcamento); retorno = " salvo neste dispositivo e na nuvem."; }
    } catch (e) { console.warn("Falha ao sincronizar orçamento:", e); retorno += " A nuvem não respondeu; o registro local foi mantido."; }
    itensOrcamento = []; renderizarTabela();
    alert("Orçamento " + orcamento.id + retorno);
    switchTab("historico");
  }
  window.salvarOrcamentoIndependente = salvarOrcamentoIndependente;

  window.completarChecklistOrcamento = function (id) {
    const orcamento = ler("orcamentos").find(o => String(o.id) === String(id));
    if (!orcamento) return;
    orcamentoConvertidoId = orcamento.id;
    window.__fastcarOrcamentoEmConversao = orcamento.id;
    const preencher = (id, valor) => { const el = document.getElementById(id); if (el) el.value = valor || ""; };
    preencher("placa", orcamento.placa); preencher("modelo", orcamento.modelo);
    preencher("chassi", orcamento.chassi); preencher("nome_cliente", orcamento.nome_cliente); preencher("origem_atendimento", orcamento.origem_atendimento);
    itensOrcamento = (orcamento.itensOrcamento || []).map(i => ({ ...i }));
    renderizarTabela();
    document.getElementById("dadosOrcamentoRapido").style.display = "none";
    document.getElementById("acoesOrcamentoRapido").style.display = "none";
    modoAtual = "conversao";
    document.querySelector(".tabs").style.display = "flex";
    switchTab("novo-checklist");
    if (typeof showStep === "function") showStep(1);
    alert("Orçamento carregado no checklist. Complete a inspeção e os dados restantes e salve. As peças e serviços já foram preenchidos.");
  };

  const carregarOriginal = window.carregarHistorico;
  if (typeof carregarOriginal === "function") {
    window.carregarHistorico = function () {
      carregarOriginal();
      const destino = document.getElementById("checklistsList");
      if (!destino) return;
      const orcamentosLocais = ler("orcamentos");
      if (orcamentosLocais.length) { const vazio = document.getElementById("emptyMessage"); if (vazio) vazio.style.display = "none"; }
      orcamentosLocais.forEach(o => {
        const card = document.createElement("div"); card.className = "checklist-item";
        const info = document.createElement("div"); info.className = "checklist-info";
        const h = document.createElement("h4"); h.textContent = (o.placa || "SEM PLACA") + " — ORÇAMENTO";
        const p = document.createElement("p"); p.textContent = (o.nome_cliente || "Cliente não informado") + " | " + new Date(o.data_criacao).toLocaleDateString("pt-BR") + " | " + (o.status === "convertido" ? "Convertido em checklist" : "Orçamento independente") + " | " + moeda(total(o.itensOrcamento));
        info.append(h, p); card.appendChild(info);
        const acoes = document.createElement("div"); acoes.className = "checklist-actions";
        if (o.status !== "convertido") {
          const b = document.createElement("button"); b.className = "btn-small btn-primary"; b.textContent = "Completar checklist";
          b.addEventListener("click", () => window.completarChecklistOrcamento(o.id)); acoes.appendChild(b);
        }
        card.appendChild(acoes); destino.appendChild(card);
      });
      import("./firebase_app.js").then(async m => {
        const locais = ler("orcamentos");
        let alterou = false;
        for (const item of locais) {
          if (item.sincronizado === false && m.salvarOrcamentoNoFirebase) {
            try { await m.salvarOrcamentoNoFirebase(item); item.sincronizado = true; alterou = true; }
            catch (e) { console.warn("Orçamento aguardando sincronização:", item.id, e); }
          }
        }
        if (alterou) gravar("orcamentos", locais);
        if (!window.__fastcarOrcamentosNuvemConsultados) {
          window.__fastcarOrcamentosNuvemConsultados = true;
          const nuvem = m.buscarOrcamentosNuvem ? await m.buscarOrcamentosNuvem() : [];
          const mapa = new Map(locais.map(x => [String(x.id), x]));
          let mudou = false;
          (nuvem || []).forEach(x => {
            const atual = mapa.get(String(x.id));
            if (!atual || new Date(x.atualizado_em || x.data_criacao) > new Date(atual.atualizado_em || atual.data_criacao)) { mapa.set(String(x.id), x); mudou = true; }
          });
          if (mudou) { gravar("orcamentos", Array.from(mapa.values())); window.carregarHistorico(); }
        }
      }).catch(e => console.warn("Falha ao sincronizar orçamentos da nuvem:", e));
    };
  }

  const salvarChecklistOriginal = window.salvarChecklist;
  if (typeof salvarChecklistOriginal === "function") {
    window.salvarChecklist = async function () {
      const convertido = orcamentoConvertidoId;
      if (!document.getElementById("placa").value.trim()) { alert("Preencha a placa antes de salvar o checklist."); return; }
      await salvarChecklistOriginal();
      if (convertido) {
        const lista = ler("orcamentos");
        const o = lista.find(x => String(x.id) === String(convertido));
        const checks = ler("checklists");
        const checklistGerado = checks.find(c => String(c.orcamento_id) === String(convertido));
        if (o && checklistGerado) {
          o.status = "convertido"; o.checklist_id = checklistGerado.id; o.atualizado_em = new Date().toISOString(); gravar("orcamentos", lista);
          try { const firebase = await import("./firebase_app.js"); if (firebase.salvarOrcamentoNoFirebase) await firebase.salvarOrcamentoNoFirebase(o); }
          catch (e) { console.warn("Orçamento convertido localmente; atualização na nuvem pendente:", e); }
        }
        orcamentoConvertidoId = null; window.__fastcarOrcamentoEmConversao = null;
        window.carregarHistorico();
      }
    };
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelector(".tabs").style.display = "none";
    document.querySelectorAll(".tab-content").forEach(e => e.classList.remove("active"));
    prepararOrcamentoRapido();
  });
})();
